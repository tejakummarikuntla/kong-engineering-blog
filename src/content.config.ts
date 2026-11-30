import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import topics from './data/topics.json';

// Tags must be topic ids from src/data/topics.json, so every post files under a known topic.
const TOPIC_IDS = topics.map((topic) => topic.id) as [string, ...string[]];

// One folder per post: src/content/posts/<slug>/index.md, with its images beside it.
// The folder name is the URL: engineering.konghq.com/<slug>/
const posts = defineCollection({
  loader: glob({
    pattern: '*/index.{md,mdx}',
    base: './src/content/posts',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: z
    .object({
      title: z.string(),
      // One or two plain sentences: what the post covers. Shown in lists, feeds and link previews.
      description: z.string().min(1, 'Write a one- or two-sentence description').max(240),
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      authors: z.array(reference('authors')).min(1),
      tags: z.array(z.enum(TOPIC_IDS)).max(4, 'Use four topics at most').default([]),
      draft: z.boolean().default(false),
      // Pinned to the top of the home page. Keep it to two or three posts.
      featured: z.boolean().default(false),
      toc: z.boolean().default(true),
      // Shown above the post, for example to explain what changed when a post was moved here.
      editorNote: z.string().optional(),
      // For posts moved from another site: the old address, for setting up its redirect.
      origin: z.object({ url: z.url() }).optional(),
    })
    // A draft can wait for its topics; a published post needs at least one.
    .refine((post) => post.draft || post.tags.length > 0, {
      message: 'Add one to four topics from src/data/topics.json',
      path: ['tags'],
    }),
});

// One YAML file per author: src/content/authors/<id>.yaml, with an optional headshot beside it.
const authors = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/authors' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      title: z.string().optional(),
      // Set when the author no longer works at Kong; the role then reads "Formerly ...".
      former: z.boolean().default(false),
      bio: z.string().optional(),
      avatar: image().optional(),
      links: z.array(z.object({ label: z.string(), url: z.url() })).default([]),
    }),
});

export const collections = { posts, authors };
