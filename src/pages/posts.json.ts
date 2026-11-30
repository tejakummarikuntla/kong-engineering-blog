// Every post's metadata in one small file: the home page filters on it across all pages,
// and the search dialog uses it for its empty state, author and topic matches, and result
// details.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { getPostAuthors, getPosts, isoDate, readingMinutes, roleOf, topicCounts } from '../lib/content';

export const GET: APIRoute = async () => {
  const posts = await getPosts();
  const entries = await Promise.all(
    posts.map(async (post) => ({
      url: `/${post.id}/`,
      title: post.data.title,
      description: post.data.description,
      date: isoDate(post.data.date),
      topics: post.data.tags,
      authors: (await getPostAuthors(post)).map((author) => ({ name: author.data.name, url: `/authors/${author.id}/` })),
      minutes: readingMinutes(post.body),
      featured: post.data.featured,
    })),
  );
  const topics = topicCounts(posts).map(({ id, name, count }) => ({ id, name, count }));
  const authors = (await getCollection('authors'))
    .map((author) => ({
      name: author.data.name,
      role: roleOf(author) ?? '',
      url: `/authors/${author.id}/`,
      count: posts.filter((post) => post.data.authors.some((ref) => ref.id === author.id)).length,
    }))
    .filter((author) => author.count > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
  return new Response(JSON.stringify({ posts: entries, topics, authors }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
