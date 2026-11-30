// An index for AI tools (llmstxt.org), pointing at the Markdown copy of each post.
import type { APIRoute } from 'astro';
import { getPosts, topicCounts } from '../lib/content';
import { SITE } from '../site';

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const url = (path: string) => new URL(path, site).href;

  const text = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.description}`,
    '',
    'Posts are written and signed by Kong engineers. Every page has a Markdown version with its metadata up front: replace the trailing slash of its URL with `.md` (the home page is /index.md), or request the page with `Accept: text/markdown`.',
    '',
    '## Posts',
    '',
    ...posts.map((post) => `- [${post.data.title}](${url(`/${post.id}.md`)}): ${post.data.description}`),
    '',
    '## Topics',
    '',
    ...topicCounts(posts).map(
      (topic) =>
        `- [${topic.name}](${url(`/topics/${topic.id}.md`)}): ${topic.description} ${topic.count} ${topic.count === 1 ? 'post' : 'posts'}.`,
    ),
    '',
    '## Optional',
    '',
    `- [About ${SITE.name}](${url('/about.md')}): who writes here and the ground rules`,
    `- [Authors](${url('/authors.md')}): the engineers who write here`,
    `- [Post index](${url('/posts.json')}): every post's title, date, summary, topics and authors as JSON`,
    `- [RSS feed](${url('/rss.xml')}): every post in full`,
    '',
  ].join('\n');

  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
