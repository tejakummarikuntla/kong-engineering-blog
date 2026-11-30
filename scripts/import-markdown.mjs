#!/usr/bin/env node
// Create a post from a Markdown draft:
//
//   npm run import:md -- <file.md | url | Google Doc link> [--title "..."] [--slug ...]
//                        [--authors id,id] [--tags a,b] [--date YYYY-MM-DD] [--force]
//
// Sources: a local Markdown file, a URL that serves Markdown, or a Google Doc shared with
// "Anyone with the link" (fetched with Google's Markdown export). The script writes
// src/content/posts/<slug>/index.md as a draft and saves every image next to it: images
// embedded as data URIs (Google's export does this), remote images, and images given
// relative to the source file. The first "# Heading" becomes the title unless --title is
// set. Frontmatter already in the draft (title, description, date, tags) is reused. Tags are
// topic ids from src/data/topics.json; tags in the draft that aren't topics are dropped.
//
// This only moves content into place. The editorial pass is in
// .claude/skills/kong-engineering-post/SKILL.md, and `npm run check:post -- <slug>` lists
// what still needs attention.

import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { parseTopics, topicList } from './topics.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const UA = 'Mozilla/5.0 (compatible; kong-engineering-import/0.1)';
const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/avif': 'avif' };

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    title: { type: 'string' },
    slug: { type: 'string' },
    authors: { type: 'string' },
    tags: { type: 'string' },
    date: { type: 'string' },
    force: { type: 'boolean', default: false },
  },
});

const source = positionals[0];
if (!source) {
  fail('Usage: npm run import:md -- <file.md | url | Google Doc link> [--title "..."] [--authors id,id] [--tags a,b]');
}

const topics = parseTopics(opts.tags);
if (topics.unknown.length) fail(`Not a topic: ${topics.unknown.join(', ')}. Use ids from src/data/topics.json:\n${topicList()}`);

const warnings = [];

// ---------------------------------------------------------------- read the draft

let markdown;
let sourceDir = null; // relative images resolve against the file's folder...
let sourceUrl = null; // ...or against the URL it came from
const googleDoc = source.match(/^https:\/\/docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([\w-]+)/);

if (googleDoc) {
  const res = await fetch(`https://docs.google.com/document/d/${googleDoc[1]}/export?format=md`, { headers: { 'user-agent': UA } });
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok || type.includes('text/html')) {
    fail(
      `Google didn't return the document (${res.status}, ${type || 'no content type'}). It isn't shared with "Anyone with the link".\n` +
        'Share it that way, or download it with File > Download > Markdown (.md) and pass the downloaded file.',
    );
  }
  markdown = await res.text();
} else if (/^https?:\/\//.test(source)) {
  const res = await fetch(source, { headers: { 'user-agent': UA } });
  if (!res.ok) fail(`${res.status} fetching ${source}`);
  if ((res.headers.get('content-type') ?? '').includes('text/html')) {
    fail('That URL serves an HTML page, not Markdown. Convert the article to Markdown first, save it as a .md file and pass the file.');
  }
  markdown = await res.text();
  sourceUrl = source;
} else {
  markdown = await readFile(source, 'utf8');
  sourceDir = path.dirname(path.resolve(source));
}
markdown = markdown.replace(/^﻿/, '').replace(/\r\n?/g, '\n');

// ---------------------------------------------------------------- frontmatter and title

const existing = {};
const fm = markdown.match(/^---\n([\s\S]*?)\n---\n/);
if (fm) {
  for (const key of ['title', 'description', 'date', 'tags']) {
    const m = fm[1].match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
    if (m) existing[key] = m[1].trim().replace(/^["']|["']$/g, '');
  }
  markdown = markdown.slice(fm[0].length);
}

// Only an H1 that opens the draft counts as its title; a "# comment" in a code block doesn't.
const h1 = markdown.match(/^\s*#\s+(.+?)\s*#*\s*(?:\n|$)/);
const title = (opts.title ?? existing.title ?? h1?.[1]?.replace(/\*\*|__/g, ''))?.trim();
if (!title) fail('No title: pass --title, or start the draft with a "# Title" line.');
// The page shows the title from frontmatter, so the leading H1 would print it twice.
if (h1) markdown = markdown.slice(h1[0].length);

const slug = (opts.slug ?? title)
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 80)
  .replace(/-$/, '');
const postDir = path.join(ROOT, 'src/content/posts', slug);
if (!opts.force && (await exists(path.join(postDir, 'index.md')))) {
  fail(`src/content/posts/${slug}/index.md already exists. Pick another --slug, or pass --force to overwrite.`);
}
await mkdir(postDir, { recursive: true });

// ---------------------------------------------------------------- headings

// Google Docs exports "Heading 1" as "#". The title is already in frontmatter, so if the
// sections still start at "#", move every heading down one level (outside code blocks).
{
  const lines = markdown.split('\n');
  let fence = null;
  const isHeading = [];
  lines.forEach((line, i) => {
    const f = line.match(/^\s*(`{3,}|~{3,})/);
    if (f) fence = fence ? (line.trim().startsWith(fence) ? null : fence) : f[1];
    else if (!fence && /^#{1,5}\s/.test(line)) isHeading.push(i);
  });
  if (isHeading.some((i) => /^#\s/.test(lines[i]))) {
    for (const i of isHeading) lines[i] = `#${lines[i]}`;
    markdown = lines.join('\n');
    warnings.push('sections started at "#"; every heading moved down one level');
  }
}

// ---------------------------------------------------------------- images

const taken = new Set();
let counter = 0;
function fileName(base, ext) {
  const clean = base.toLowerCase().replace(/^[0-9a-f]{8}-/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let name = `${clean || 'image'}.${ext}`;
  for (let i = 2; taken.has(name); i++) name = name.replace(/(-\d+)?\.(\w+)$/, `-${i}.$2`);
  taken.add(name);
  return name;
}

/** Saves one image next to the post and returns its new relative path, or null. */
async function localize(target) {
  try {
    if (target.startsWith('data:')) {
      const m = target.match(/^data:([\w/+.-]+);base64,([\s\S]+)$/);
      if (!m) throw new Error('unsupported data URI');
      const name = fileName(`image-${++counter}`, EXTENSIONS[m[1]] ?? 'png');
      await writeFile(path.join(postDir, name), Buffer.from(m[2].replace(/\s+/g, ''), 'base64'));
      return `./${name}`;
    }
    const remote = /^https?:\/\//.test(target) ? target : sourceUrl ? new URL(target, sourceUrl).href : null;
    if (remote) {
      const res = await fetch(remote, { headers: { 'user-agent': UA } });
      if (!res.ok) throw new Error(`${res.status}`);
      const fromPath = path.extname(new URL(remote).pathname).slice(1).toLowerCase();
      const ext = EXTENSIONS[(res.headers.get('content-type') ?? '').split(';')[0]] ?? (fromPath || 'png');
      const name = fileName(path.basename(new URL(remote).pathname, path.extname(new URL(remote).pathname)), ext);
      await writeFile(path.join(postDir, name), Buffer.from(await res.arrayBuffer()));
      return `./${name}`;
    }
    const file = path.resolve(sourceDir ?? process.cwd(), decodeURIComponent(target));
    const name = fileName(path.basename(file, path.extname(file)), path.extname(file).slice(1).toLowerCase() || 'png');
    await copyFile(file, path.join(postDir, name));
    return `./${name}`;
  } catch (error) {
    warnings.push(`couldn't save image ${target.slice(0, 80)}: ${error.message}`);
    return null;
  }
}

async function replaceAsync(text, pattern, fn) {
  const jobs = [];
  text.replace(pattern, (...m) => jobs.push(fn(...m)));
  const results = await Promise.all(jobs);
  return text.replace(pattern, () => results.shift());
}

// Reference definitions: "[image1]: <data:image/png;base64,...>" (Google Docs) or a URL.
const definitions = new Map();
markdown = markdown.replace(/^\[([^\]]+)\]:\s*<?(\S+?)>?(?:\s+"[^"]*")?\s*$/gm, (line, id, target) => {
  definitions.set(id.toLowerCase(), target);
  return target.startsWith('data:') ? '' : line; // drop the base64 lines; keep ordinary link definitions
});

// Reference-style images become ordinary inline images.
markdown = markdown.replace(/!\[([^\]]*)\]\[([^\]]*)\]/g, (m, alt, id) => {
  const target = definitions.get((id || alt).toLowerCase());
  return target ? `![${alt}](${target})` : m;
});

// HTML <img> tags become Markdown images.
markdown = markdown.replace(/<img\b[^>]*>/gi, (tag) => {
  const src = tag.match(/\ssrc=["']([^"']+)["']/i)?.[1];
  const alt = tag.match(/\salt=["']([^"']*)["']/i)?.[1] ?? '';
  return src ? `![${alt}](${src})` : tag;
});

let saved = 0;
let missingAlt = 0;
markdown = await replaceAsync(markdown, /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, async (m, alt, target) => {
  if (target.startsWith('./') && !target.includes('/', 2)) return m; // already next to the post
  const local = await localize(target);
  if (!local) return m;
  saved++;
  if (!alt.trim()) missingAlt++;
  return `![${alt}](${local})`;
});

// ---------------------------------------------------------------- authors and frontmatter

const authors = (opts.authors ?? '').split(',').map((a) => a.trim()).filter(Boolean);
for (const id of authors) {
  if (!(await exists(path.join(ROOT, 'src/content/authors', `${id}.yaml`)))) {
    warnings.push(`no author file for "${id}": create src/content/authors/${id}.yaml`);
  }
}
if (!authors.length) warnings.push('no --authors given: set authors in the frontmatter');

const draftTopics = parseTopics(existing.tags);
if (!opts.tags && draftTopics.unknown.length) warnings.push(`dropped tags that aren't topics: ${draftTopics.unknown.join(', ')}`);
const tags = (opts.tags ? topics.known : draftTopics.known).slice(0, 4);
if (!tags.length) warnings.push('no topics yet: pick one to four from src/data/topics.json');
const date = opts.date ?? (/^\d{4}-\d{2}-\d{2}/.test(existing.date ?? '') ? existing.date.slice(0, 10) : new Date().toISOString().slice(0, 10));
const description = existing.description ?? '';

const frontmatter = [
  '---',
  `title: ${JSON.stringify(title)}`,
  `description: ${JSON.stringify(description)}${description ? '' : ' # one or two plain sentences, at most 240 characters'}`,
  `date: ${date}`,
  `authors: [${authors.join(', ') || 'your-author-id'}]`,
  `tags: [${tags.join(', ')}]${tags.length ? '' : ' # one to four topics from src/data/topics.json'}`,
  'draft: true',
  '---',
  '',
].join('\n');

const body = `${markdown.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim()}\n`;
await writeFile(path.join(postDir, 'index.md'), frontmatter + body);

// Count opening fences that have no language; closing fences never do.
let unlabelled = 0;
let fence = null;
for (const line of body.split('\n')) {
  const m = line.match(/^(`{3,}|~{3,})\s*(\S*)/);
  if (!m) continue;
  if (!fence) {
    fence = m[1];
    if (!m[2]) unlabelled++;
  } else if (line.trim().startsWith(fence)) fence = null;
}

console.log(`Created src/content/posts/${slug}/index.md (draft) with ${saved} image${saved === 1 ? '' : 's'} saved beside it.`);
if (missingAlt) warnings.push(`${missingAlt} image${missingAlt === 1 ? ' has' : 's have'} no alt text`);
if (unlabelled) warnings.push(`${unlabelled} code block${unlabelled === 1 ? ' has' : 's have'} no language`);
for (const w of warnings) console.warn(`  warning: ${w}`);
console.log(`Next: write the description, then run \`npm run check:post -- ${slug}\`.`);

// ---------------------------------------------------------------- helpers

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
