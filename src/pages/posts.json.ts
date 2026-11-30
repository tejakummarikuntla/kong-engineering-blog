// Every post's metadata in one small file: the home page filters on it across all pages,
// and the search dialog uses it for its empty state, topic matches and result details.
import type { APIRoute } from 'astro';
import { getPostAuthors, getPosts, isoDate, readingMinutes, topicCounts } from '../lib/content';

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
  return new Response(JSON.stringify({ posts: entries, topics }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
