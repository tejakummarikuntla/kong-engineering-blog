#!/usr/bin/env node
// Check a post against the blog's rules before opening a pull request:
//
//   npm run check:post -- <slug>
//
// "Fix before the PR" lists what the build or the release checklist depends on: frontmatter
// gaps, a leftover H1, code blocks with no language, images with no alt text or not stored
// next to the post, and anything shaped like a credential. "Review with the author" lists
// judgement calls: calls to action and promotional wording (the charter has no room for
// them), dashes, private IP addresses and internal hostnames, plain-http and tracking links.
// It never edits the post. Exits 1 when there's something to fix.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseTopics } from './topics.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const slug = process.argv[2]?.replace(/\/$/, '');
if (!slug) {
  console.error('Usage: npm run check:post -- <slug>');
  process.exit(2);
}
const dir = path.join(ROOT, 'src/content/posts', slug);
const file = path.join(dir, 'index.md');
if (!existsSync(file)) {
  console.error(`No post at src/content/posts/${slug}/index.md`);
  process.exit(2);
}

const text = readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
const offset = fm ? fm[0].split('\n').length - 1 : 0;
const lines = text.slice(fm?.[0].length ?? 0).split('\n');
const fix = [];
const review = [];

// ---------------------------------------------------------------- frontmatter

const field = (key) => fm?.[1].match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'))?.[1].trim() ?? '';
const description = field('description').replace(/\s+#.*$/, '').replace(/^"(.*)"$/, '$1');
if (!description) fix.push('frontmatter: `description` is empty. Write one or two plain sentences on what the reader learns.');
else if (description.length > 240) fix.push(`frontmatter: \`description\` is ${description.length} characters; 240 at most.`);
const authors = field('authors').replace(/[[\]]/g, '').split(',').map((a) => a.trim()).filter(Boolean);
if (!authors.length || authors.includes('your-author-id')) fix.push('frontmatter: set `authors` to author ids from src/content/authors/.');
for (const id of authors.filter((a) => a !== 'your-author-id')) {
  if (!existsSync(path.join(ROOT, 'src/content/authors', `${id}.yaml`))) fix.push(`frontmatter: no author file src/content/authors/${id}.yaml.`);
}
if (/\bTODO\b/.test(fm?.[1] ?? '')) fix.push('frontmatter: a TODO is still there. Finish that field and delete the comment.');
if (field('draft') === 'true') fix.push('frontmatter: remove `draft: true`, or the deploy preview won\'t show the post.');
// Tags are topic ids from src/data/topics.json, written [a, b] or as a YAML list.
const tagBlock = fm?.[1].match(/^tags:\s*\n((?:[ \t]+-.*\n?)+)/m)?.[1] ?? '';
const tags = parseTopics(field('tags').replace(/\s+#.*$/, '') || tagBlock.replace(/^[ \t]+-[ \t]*/gm, '').split('\n').join(','));
if (tags.unknown.length) {
  fix.push(`frontmatter: not a topic: ${tags.unknown.join(', ')}. Use ids from src/data/topics.json, or add a topic there if none fits.`);
}
const topicCount = tags.known.length + tags.unknown.length;
if (!topicCount) fix.push('frontmatter: no topics. Set `tags` to one to four ids from src/data/topics.json.');
else if (topicCount > 4) fix.push(`frontmatter: ${topicCount} topics; four at most. Keep the ones a reader would browse for.`);

// ---------------------------------------------------------------- body

const CTA = /\b(free trial|start (?:your|a) (?:free )?trial|request a demo|book a demo|schedule a demo|get a demo|contact (?:our )?sales|talk to (?:sales|an expert)|sign up (?:now|today|for free)|get started (?:for free|today|now)|download the (?:e-?book|whitepaper|report|guide)|register (?:now|today))\b/i;
const PROMO = /\b(seamless(?:ly)?|robust|best[- ]in[- ]class|cutting[- ]edge|game[- ]chang(?:er|ing)|unlock(?:s|ed|ing)?|leverag(?:e|es|ed|ing)|revolutioni[sz](?:e|es|ing)|world[- ]class|effortless(?:ly)?|supercharg(?:e|es|ed|ing)|blazing(?:ly)? fast|next[- ]gen(?:eration)?|industry[- ]leading|state[- ]of[- ]the[- ]art|empower(?:s|ing)?)\b/i;
const PRIVATE_IP = /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/;
const INTERNAL_HOST = /\b[\w-]+(?:\.[\w-]+)*\.(?:internal|corp|intranet|lan)\b/i;
const SECRETS = [
  ['an AWS access key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['a GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,})\b/],
  ['a Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['a Konnect access token', /\b[ks]pat_[A-Za-z0-9]{20,}/],
  ['an OpenAI or Anthropic key', /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['a JWT', /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/],
];

let fence = null;
let language = '';
let level = 1;
const dashes = [];

lines.forEach((line, i) => {
  const n = i + 1 + offset;
  for (const [what, pattern] of SECRETS) {
    if (pattern.test(line)) fix.push(`line ${n}: looks like ${what}. Remove it, and rotate it if it was ever real.`);
  }
  if (PRIVATE_IP.test(line)) review.push(`line ${n}: private IP address ${line.match(PRIVATE_IP)[0]}. Fine in an example, not if it's a real internal address.`);
  if (INTERNAL_HOST.test(line)) review.push(`line ${n}: internal-looking hostname ${line.match(INTERNAL_HOST)[0]}.`);

  const opening = line.match(/^\s*(`{3,}|~{3,})\s*([^\s`]*)/);
  if (opening) {
    if (!fence) {
      fence = opening[1];
      language = opening[2];
      if (!language) fix.push(`line ${n}: code block has no language. Use \`text\` for output and logs.`);
    } else if (line.trim().startsWith(fence)) fence = null;
    return;
  }
  if (fence) {
    if (/^(?:bash|sh|shell|zsh|console)$/.test(language) && /^\s*(?:\([^)]*\)\s*)?\$(?:\s|[a-z])/.test(line)) {
      review.push(`line ${n}: shell prompt in a ${language} block. The copy button copies it too; drop it unless the block mixes commands and output.`);
    }
    if (/&(?:amp|lt|gt|quot|apos|#0*39|#x27);/.test(line)) {
      review.push(`line ${n}: HTML entity in code (${line.match(/&[#\w]+;/)[0]}), probably left over from a conversion.`);
    }
    return;
  }

  const heading = line.match(/^(#{1,6})\s/);
  if (heading) {
    const depth = heading[1].length;
    if (depth === 1) fix.push(`line ${n}: H1 in the body. The title comes from frontmatter; start sections at ##.`);
    else if (depth > level + 1) review.push(`line ${n}: heading jumps from h${level} to h${depth}.`);
    level = depth;
  }
  for (const [, alt, src] of line.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)/g)) {
    if (!alt.trim()) fix.push(`line ${n}: image has no alt text. Describe what it shows.`);
    if (/^https?:/.test(src)) fix.push(`line ${n}: image is remote. Save it next to the post: npm run import:md does this.`);
    else if (!src.startsWith('data:') && !existsSync(path.join(dir, src))) fix.push(`line ${n}: image file not found: ${src}`);
    if (src.startsWith('data:')) fix.push(`line ${n}: image is embedded as a data URI. Save it as a file next to the post.`);
  }
  const cta = line.match(CTA);
  if (cta) review.push(`line ${n}: call to action "${cta[0]}". The charter has no CTAs; cut it unless the story needs it.`);
  const promo = line.match(PROMO);
  if (promo) review.push(`line ${n}: promotional word "${promo[0]}". Say what it does instead.`);
  if (/[—–]/.test(line)) dashes.push(n);
  for (const [, href] of line.matchAll(/\]\((http:\/\/[^)\s]+)/g)) {
    if (!/^http:\/\/(?:localhost|127\.0\.0\.1)/.test(href)) review.push(`line ${n}: plain http link ${href}. Use https if the site supports it.`);
  }
  for (const [link, ref] of line.matchAll(/https?:\/\/github\.com\/[\w.-]+\/[\w.-]+\/blob\/([^/\s)]+)\/[^\s)]*#L\d+/g)) {
    if (!/^[0-9a-f]{7,40}$/.test(ref)) review.push(`line ${n}: ${link.slice(0, 90)} points at line numbers on the "${ref}" branch, which drift. Pin it to a commit.`);
  }
  if (/[?&]utm_[a-z]+=/.test(line)) review.push(`line ${n}: link with tracking parameters (utm_). Remove them.`);
});

if (dashes.length) {
  review.push(
    `em or en dashes on line${dashes.length === 1 ? '' : 's'} ${dashes.join(', ')}. ` +
      'If the draft was written with AI, rewrite those sentences; if an engineer wrote it, leave their voice alone.',
  );
}

// ---------------------------------------------------------------- report

console.log(`Checked src/content/posts/${slug}/index.md`);
console.log(fix.length ? `\nFix before the PR (${fix.length})` : '\nNothing to fix before the PR.');
for (const item of fix) console.log(`  - ${item}`);
console.log(review.length ? `\nReview with the author (${review.length})` : '\nNothing to review.');
for (const item of review) console.log(`  - ${item}`);
process.exit(fix.length ? 1 : 0);
