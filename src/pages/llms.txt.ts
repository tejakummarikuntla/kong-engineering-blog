// An index for AI tools (llmstxt.org), pointing at the Markdown copy of each post.
import type { APIRoute } from 'astro';
import { getPosts } from '../lib/content';
import { SITE } from '../site';

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const url = (path: string) => new URL(path, site).href;

  const text = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.description}`,
    '',
    'Posts are written and signed by Kong engineers. Every post is available as Markdown: replace the trailing slash of a post URL with `.md`.',
    '',
    '## Posts',
    '',
    ...posts.map((post) => `- [${post.data.title}](${url(`/${post.id}.md`)}): ${post.data.description}`),
    '',
    '## Optional',
    '',
    `- [About ${SITE.name}](${url('/about/')}): who writes here and the ground rules`,
    `- [RSS feed](${url('/rss.xml')}): every post in full`,
    '',
  ].join('\n');

  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
