import type { APIRoute } from 'astro';
import { getPosts, isoDate, topicCounts } from '../lib/content';
import { frontmatter, markdownResponse } from '../lib/markdown';

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const topics = topicCounts(posts);
  const url = (path: string) => new URL(path, site).href;

  const sections = topics.map((topic) =>
    [
      `## ${topic.name} (#${topic.id})`,
      '',
      topic.description,
      '',
      ...posts
        .filter((post) => post.data.tags.includes(topic.id))
        .map((post) => `- [${post.data.title}](${url(`/${post.id}.md`)}) (${isoDate(post.data.date)})`),
    ].join('\n'),
  );

  return markdownResponse(
    [
      frontmatter({ title: 'Topics', url: url('/topics/'), topics: topics.length, posts: posts.length }),
      '',
      '# Topics',
      '',
      `Each post files under one to four topics. Each topic has its own page at ${url('/topics/')}<id>.md.`,
      '',
      sections.join('\n\n'),
    ].join('\n'),
  );
};
