#!/usr/bin/env node
// Start a post as a draft:
//
//   npm run new -- "How we cut p99 latency in half" --author your-id --tags debugging,luajit
//
// --tags takes one to four topic ids from src/data/topics.json.
// Creates src/content/posts/<slug>/index.md. Put images in the same folder and
// reference them as ./image.png. Drafts show up in `npm run dev` but not in builds.

import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { parseTopics, topicList } from './topics.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { author: { type: 'string' }, tags: { type: 'string' } },
});
const title = positionals.join(' ').trim();
if (!title) {
  console.error('Usage: npm run new -- "Post title" [--author your-author-id] [--tags topic,topic]');
  process.exit(1);
}
const topics = parseTopics(values.tags);
if (topics.unknown.length) {
  console.error(`Not a topic: ${topics.unknown.join(', ')}. Use ids from src/data/topics.json:\n${topicList()}`);
  process.exit(1);
}

const slug = title
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 80);
const dir = path.resolve(import.meta.dirname, '..', 'src/content/posts', slug);

try {
  await access(dir);
  console.error(`src/content/posts/${slug} already exists.`);
  process.exit(1);
} catch {
  // Doesn't exist yet: good.
}

const post = `---
title: ${JSON.stringify(title)}
description: "One or two plain sentences: what the reader will learn."
date: ${new Date().toISOString().slice(0, 10)}
authors: [${values.author ?? 'your-author-id'}]
tags: [${topics.known.join(', ')}]${topics.known.length ? '' : ' # one to four topics from src/data/topics.json'}
draft: true
---

Open with the problem, in the reader's terms.

## What we found

## What we changed
`;

await mkdir(dir, { recursive: true });
await writeFile(path.join(dir, 'index.md'), post);
console.log(`Created src/content/posts/${slug}/index.md as a draft.`);
if (!values.author) console.log('Set `authors` to your id: the name of your file in src/content/authors/.');
