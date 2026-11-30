import { getCollection, getEntries, type CollectionEntry } from 'astro:content';
import topicsData from '../data/topics.json';

export type Post = CollectionEntry<'posts'>;
export type Author = CollectionEntry<'authors'>;

/** Published posts, newest first. Drafts show up only in `astro dev`. */
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** Posts per page of the home page list; /page/2/ and on hold the rest. */
export const PAGE_SIZE = 8;

export function pageCount(posts: Post[]): number {
  return Math.max(1, Math.ceil(posts.length / PAGE_SIZE));
}

/** The posts on a page of the list, counting from 1. */
export function pagePosts(posts: Post[], page: number): Post[] {
  return posts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
}

export const pageUrl = (page: number) => (page === 1 ? '/' : `/page/${page}/`);

/** Posts pinned to the home page, newest first, at most three. */
export function featuredPosts(posts: Post[]): Post[] {
  return posts.filter((post) => post.data.featured).slice(0, 3);
}

export async function getPostAuthors(post: Post): Promise<Author[]> {
  return getEntries(post.data.authors);
}

/** "SVP of Engineering", or "Formerly Director of Engineering" for someone who has left Kong. */
export function roleOf(author: Author): string | undefined {
  const { title, former } = author.data;
  if (!title) return undefined;
  return former ? `Formerly ${title}` : title;
}

/** Minutes to read, counting prose at 230 words a minute and code at a quarter of that. */
export function readingMinutes(markdown = ''): number {
  const code = [...markdown.matchAll(/```[\s\S]*?```/g)].map((m) => m[0]).join('\n');
  const prose = markdown.replace(/```[\s\S]*?```/g, ' ');
  const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words(prose) / 230 + words(code) / 920));
}

/** Non-blank lines inside fenced code blocks, leaving out plain-text output and logs. */
export function codeLines(markdown = ''): number {
  let count = 0;
  for (const [, lang = '', body] of markdown.matchAll(/^[ \t]*(?:```|~~~)[ \t]*([\w+-]*)[^\n]*\n([\s\S]*?)^[ \t]*(?:```|~~~)[ \t]*$/gm)) {
    if (['text', 'txt', 'plaintext', 'log', 'output', 'console'].includes(lang.toLowerCase())) continue;
    count += body.split('\n').filter((line) => line.trim()).length;
  }
  return count;
}

/** 2025-01-14 */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** 14 January 2025 */
export function longDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export type Topic = { id: string; name: string; description: string };
export const TOPICS: Topic[] = topicsData;

export function topicById(id: string): Topic {
  const topic = TOPICS.find((t) => t.id === id);
  if (!topic) throw new Error(`Unknown topic "${id}": add it to src/data/topics.json`);
  return topic;
}

/** Topics that have at least one post, with their counts: most-used first, then by name. */
export function topicCounts(posts: Post[]): (Topic & { count: number })[] {
  return TOPICS.map((topic) => ({ ...topic, count: posts.filter((p) => p.data.tags.includes(topic.id)).length }))
    .filter((topic) => topic.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * Every page has a Markdown version next to it: /x/ is at /x.md, and the home page is at
 * /index.md. The agent view, rel="alternate" links and the Netlify edge function share this.
 */
export function markdownPath(pathname: string): string {
  const path = pathname.replace(/\/+$/, '');
  return path ? `${path}.md` : '/index.md';
}

export function joinNames(names: string[]): string {
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
