import { getCollection, getEntries, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;
export type Author = CollectionEntry<'authors'>;

/** Published posts, newest first. Drafts show up only in `astro dev`. */
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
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

/** 2025-01-14 */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** 14 January 2025 */
export function longDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function tagSlug(tag: string): string {
  return tag.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function joinNames(names: string[]): string {
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
