#!/usr/bin/env node
// Import a post from konghq.com/blog into src/content/posts/<slug>/index.md.
//
//   npm run import:konghq -- https://konghq.com/blog/engineering/<slug> [--tags a,b,c] [--force]
//
// --tags takes topic ids from src/data/topics.json. Without it, the post keeps only the
// konghq.com tags that match a topic id.
// konghq.com is a Next.js site backed by Payload CMS, and every post page embeds
// its CMS document in __NEXT_DATA__. This script reads that JSON instead of
// scraping the rendered HTML. Post bodies come in three shapes: raw Markdown
// blocks, rich-text (Slate) trees, and standalone image, code and video blocks.
// Each shape is converted to Markdown, and images and author headshots are
// downloaded next to the content so Astro can optimize them.
//
// Author records copy an allowlist of fields (name, job title, headshot). The CMS
// JSON also carries fields such as email addresses, which must never be copied.
//
// After importing, an editor still needs to: rewrite `description` as a plain
// one-line summary, pick its topics, check code-block languages, and confirm the
// date and byline against the original.

import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { parseTopics, topicList } from './topics.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const POSTS_DIR = path.join(ROOT, 'src/content/posts');
const AUTHORS_DIR = path.join(ROOT, 'src/content/authors');
const UA = 'Mozilla/5.0 (compatible; kong-engineering-import/0.1)';

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    tags: { type: 'string' },
    force: { type: 'boolean', default: false },
  },
});

const sourceUrl = positionals[0];
if (!sourceUrl || !/^https:\/\/konghq\.com\/blog\//.test(sourceUrl)) {
  console.error('Usage: npm run import:konghq -- https://konghq.com/blog/<category>/<slug> [--tags a,b] [--force]');
  process.exit(1);
}

const topics = parseTopics(opts.tags);
if (topics.unknown.length) {
  console.error(`Not a topic: ${topics.unknown.join(', ')}. Use ids from src/data/topics.json:\n${topicList()}`);
  process.exit(1);
}

const warnings = [];
const warn = (msg) => warnings.push(msg);

// ---------------------------------------------------------------- fetch + parse

const html = await fetchText(sourceUrl);
const nextData = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
if (!nextData) throw new Error('No __NEXT_DATA__ found. Has konghq.com changed how it renders posts?');
const page = JSON.parse(nextData[1])?.props?.pageProps?.page;
if (!page?.sections) throw new Error('No post document found in __NEXT_DATA__.');

const slug = page.slug;
const postDir = path.join(POSTS_DIR, slug);
if (!opts.force && (await exists(path.join(postDir, 'index.md')))) {
  console.error(`${path.relative(ROOT, postDir)}/index.md already exists. Use --force to overwrite.`);
  process.exit(1);
}

// Images are registered while converting and downloaded afterwards.
const images = new Map(); // remote URL -> local file name
function localImage(remoteUrl) {
  const url = remoteUrl.split('?')[0];
  if (!images.has(url)) {
    let name = decodeURIComponent(url.split('/').pop())
      .replace(/^[0-9a-f]{8}-/, '') // Payload prefixes uploads with an 8-hex id
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, '-');
    const taken = new Set(images.values());
    for (let i = 2; taken.has(name); i++) name = name.replace(/(-\d+)?(\.[a-z0-9]+)$/, `-${i}$2`);
    images.set(url, name);
  }
  return `./${images.get(url)}`;
}

// ---------------------------------------------------------------- rich text -> Markdown

function escapeText(text) {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/([*`[\]<])/g, '\\$1')
    .replace(/(^|\s)_|_(\s|$)/g, (m) => m.replace('_', '\\_'));
}

function wrap(text, marker, pad = '') {
  const [, lead, body, trail] = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return body ? `${lead}${marker}${pad}${body}${pad}${marker}${trail}` : text;
}

function leaf(node) {
  let text = (node.text ?? '').replace(/ /g, ' ');
  if (!text) return '';
  if (node.code) {
    text = text.replace(/\n/g, ' ');
    return text.includes('`') ? wrap(text, '``', ' ') : wrap(text, '`');
  }
  text = escapeText(text);
  if (node.bold) text = wrap(text, '**');
  if (node.italic) text = wrap(text, '_');
  if (node.strikethrough) text = wrap(text, '~~');
  return text;
}

// Merge neighbouring text leaves that carry the same marks, so "a" + "b" in bold
// becomes **ab** rather than **a****b**.
function mergeLeaves(children = []) {
  const marksOf = (n) => ['bold', 'italic', 'strikethrough', 'code'].filter((m) => n[m]).join();
  const out = [];
  for (const child of children) {
    const prev = out.at(-1);
    if (prev && 'text' in prev && 'text' in child && marksOf(prev) === marksOf(child)) {
      out[out.length - 1] = { ...prev, text: prev.text + child.text };
    } else out.push(child);
  }
  return out;
}

function inline(children = []) {
  return mergeLeaves(children)
    .map((node) => {
      if ('text' in node && !node.type) return leaf(node);
      if (node.type === 'link') {
        const label = inline(node.children) || node.url;
        const href = node.url || (node.doc?.value?.slug ? `https://konghq.com/${node.doc.value.slug}` : '');
        if (!href) warn(`link without a URL: "${label}"`);
        return href ? `[${label}](${href})` : label;
      }
      if (node.type === 'upload' || node.type === 'image') return block(node);
      return inline(node.children);
    })
    .join('');
}

function plainText(children = []) {
  return children.map((n) => ('text' in n ? n.text : plainText(n.children))).join('');
}

function fence(code, language = '') {
  code = code.replace(/ /g, ' ').replace(/\s+$/, '');
  const ticks = code.includes('```') ? '````' : '```';
  return `${ticks}${language}\n${code}\n${ticks}`;
}

function image(url, alt = '') {
  if (!url) return '';
  return `![${(alt || '').replace(/[[\]]/g, '')}](${localImage(url)})`;
}

function list(node, depth) {
  const ordered = node.type === 'ol';
  return (node.children ?? [])
    .map((item, i) => {
      const marker = ordered ? `${i + 1}.` : '-';
      const nested = (item.children ?? []).filter((c) => c.type === 'ul' || c.type === 'ol');
      const text = inline((item.children ?? []).filter((c) => c.type !== 'ul' && c.type !== 'ol'));
      const indent = '   '.repeat(depth);
      const sub = nested.map((n) => list(n, depth + 1)).join('\n');
      return `${indent}${marker} ${text.replace(/\n/g, `\n${indent}   `)}${sub ? `\n${sub}` : ''}`;
    })
    .join('\n');
}

function block(node) {
  switch (node.type) {
    case undefined:
    case 'p':
    case 'paragraph': {
      // Line breaks inside a paragraph become Markdown hard breaks; breaks at its edges are noise.
      const text = inline(node.children).replace(/^\s*\n|\n\s*$/g, '').replace(/\n/g, '\\\n');
      return text.trim() ? text.replace(/^(\s*)([#>+-]|\d+\.)(\s)/, '$1\\$2$3') : '';
    }
    case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': {
      const level = Math.max(2, Number(node.type[1])); // the post title is the only h1
      const text = inline(node.children.map(({ bold, ...rest }) => rest));
      return `${'#'.repeat(level)} ${text.trim()}`;
    }
    case 'ul':
    case 'ol':
      return list(node, 0);
    case 'blockquote':
    case 'indent': // Payload's "indent" is used as a callout; a quote is the closest Markdown
      return (node.children ?? [])
        .map((child) => (child.type ? block(child) : inline([child])))
        .join('\n\n')
        .split('\n')
        .map((line) => `> ${line}`.trimEnd())
        .join('\n');
    case 'syntaxHighlight':
      return fence(plainText(node.children), node.language ?? '');
    case 'pre':
      return fence(plainText(node.children));
    case 'upload':
      return image(node.value?.url, node.value?.alt ?? node.value?.altText ?? '');
    case 'image':
      return image(node.src, node.alt);
    case 'hr':
      return '---';
    case 'link':
      return inline([node]);
    default:
      warn(`unknown rich-text node "${node.type}", kept its text`);
      return inline(node.children);
  }
}

function richText(nodes = []) {
  return nodes.map(block).filter(Boolean).join('\n\n');
}

// ---------------------------------------------------------------- CMS blocks -> Markdown

function youtubeUrl(source) {
  const [id, query = ''] = source.split('?');
  const t = new URLSearchParams(query).get('t');
  return `https://www.youtube.com/watch?v=${id}${t ? `&t=${t}` : ''}`;
}

// konghq.com inserts promotional blocks ("Get a Demo", "Start for Free") into
// posts. They carry buttons; the engineering blog's charter has no place for them.
const isCallToAction = (b) => Boolean(b.buttons?.length) || (b.columns ?? []).some((c) => c.blocks?.some(isCallToAction));
const dropped = [];
const introJson = JSON.stringify(page.intro?.content?.content ?? null);

function cmsBlock(b) {
  if (isCallToAction(b)) {
    const heading = b.heading?.text ?? b.columns?.flatMap((c) => c.blocks ?? []).find((x) => x.heading)?.heading?.text;
    dropped.push(heading ?? b.blockType);
    return '';
  }
  switch (b.blockType) {
    case 'section-header': {
      if (JSON.stringify(b.content?.content ?? null) === introJson) return ''; // same text as page.intro
      const heading = b.heading?.text ? `## ${b.heading.text.trim()}` : '';
      return [heading, richText(b.content?.content)].filter(Boolean).join('\n\n');
    }
    case 'column-wrapper':
      return (b.columns ?? []).flatMap((c) => (c.blocks ?? []).map(cmsBlock)).filter(Boolean).join('\n\n');
    case 'markdown':
      return (b.markdown?.content ?? '')
        .replace(/\r\n?/g, '\n') // some CMS posts are stored with CRLF
        .replace(/\u00a0/g, ' ')
        .replace(/!\[([^\]]*)\]\((https?:\/\/[^)\s]+)([^)]*)\)/g, (_, alt, url) => image(url, alt))
        .replace(/<img[^>]*src="(https?:\/\/[^"]+)"[^>]*?(?:alt="([^"]*)")?[^>]*>/g, (_, url, alt) => image(url, alt))
        .trim();
    case 'blog-rich-text': {
      // The section heading lives on the block, not in its rich text.
      const level = Math.max(2, Number(b.heading?.tag?.match(/^h([1-6])$/)?.[1] ?? 2));
      const heading = b.heading?.text ? `${'#'.repeat(level)} ${b.heading.text.trim()}` : '';
      return [heading, richText(b.content?.content)].filter(Boolean).join('\n\n');
    }
    case 'image': {
      const asset = b.image?.asset;
      return image(asset?.url, asset?.altText ?? '');
    }
    case 'code-block':
      return (b.blocks ?? []).map((c) => fence(c.code ?? '', c.language ?? '')).join('\n\n');
    case 'video': {
      if (b.video?.type !== 'youtube') {
        warn(`video block of type "${b.video?.type}" needs a manual link`);
        return '';
      }
      const url = youtubeUrl(b.video.source);
      const poster = b.images?.dark?.asset ?? b.image?.asset;
      const alt = poster?.altText || 'Video';
      return poster ? `[${image(poster.url, alt)}](${url})\n\n[Watch the video on YouTube](${url})` : `[Watch the video on YouTube](${url})`;
    }
    default:
      warn(`unknown block "${b.blockType}", skipped`);
      return '';
  }
}

const parts = [];
if (page.intro?.content?.content) parts.push(richText(page.intro.content.content));
for (const section of page.sections) {
  for (const b of section.blocks ?? []) parts.push(cmsBlock(b));
}
const body = `${parts.filter(Boolean).join('\n\n').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;

// ---------------------------------------------------------------- authors

const authorIds = [];
for (const a of page.authors ?? []) {
  const id = a.slug;
  authorIds.push(id);
  const file = path.join(AUTHORS_DIR, `${id}.yaml`);
  if ((await exists(file)) && !opts.force) continue;
  const lines = [`name: ${yamlString((a.display_name || a.title).trim())}`];
  if (a.job_title) lines.push(`title: ${yamlString(a.job_title.trim())}`);
  if (a.image?.asset?.url) {
    const ext = path.extname(a.image.asset.url.split('?')[0]) || '.jpg';
    await download(a.image.asset.url, path.join(AUTHORS_DIR, `${id}${ext}`));
    lines.push(`avatar: ./${id}${ext}`);
  }
  await mkdir(AUTHORS_DIR, { recursive: true });
  await writeFile(file, `${lines.join('\n')}\n`);
}

// ---------------------------------------------------------------- write the post

const description = (page.meta?.description ?? '').replace(/\s+/g, ' ').trim();
// Newer CMS posts store tags as objects; older ones as plain strings.
const cmsTags = (page.tags ?? []).map((t) => (typeof t === 'string' ? t : (t.slug ?? t.title.toLowerCase().replace(/\s+/g, '-'))));
const tags = (opts.tags ? topics.known : parseTopics(cmsTags.join(',')).known).slice(0, 4);
if (!tags.length) {
  warn(`no topics yet: pick one to four from src/data/topics.json${cmsTags.length ? ` (konghq.com tags: ${cmsTags.join(', ')})` : ''}`);
}

const frontmatter = [
  '---',
  `title: ${yamlString(page.title.trim())}`,
  `description: ${yamlString(description)} # TODO: rewrite as a plain one-line summary`,
  `date: ${page.publishedAt.slice(0, 10)}`,
  `authors: [${authorIds.join(', ')}]`,
  `tags: [${tags.join(', ')}]${tags.length ? '' : ' # TODO: one to four topics from src/data/topics.json'}`,
  'origin:',
  `  url: ${sourceUrl.replace(/\/$/, '')}`,
  '---',
  '',
].join('\n');

await mkdir(postDir, { recursive: true });
for (const [url, name] of images) await download(url, path.join(postDir, name));
await writeFile(path.join(postDir, 'index.md'), frontmatter + body);

console.log(`Imported "${page.title.trim()}"`);
console.log(`  -> ${path.relative(ROOT, postDir)}/index.md (${body.length} chars, ${images.size} images)`);
console.log(`  authors: ${authorIds.join(', ')}`);
for (const d of dropped) console.log(`  dropped call to action: "${d}"`);
for (const w of warnings) console.warn(`  warning: ${w}`);

// ---------------------------------------------------------------- helpers

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA } });
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`);
  return res.text();
}

async function download(url, file) {
  const res = await fetch(url, { headers: { 'user-agent': UA } });
  if (!res.ok) {
    warn(`${res.status} downloading ${url}`);
    return;
  }
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

function yamlString(value) {
  return JSON.stringify(value); // a JSON string is a valid YAML scalar
}
