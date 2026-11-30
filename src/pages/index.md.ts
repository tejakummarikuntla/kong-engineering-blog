import type { APIRoute } from 'astro';
import { codeLines, getPosts, topicCounts } from '../lib/content';
import { frontmatter, markdownResponse, postList } from '../lib/markdown';
import { SITE } from '../site';

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const topics = topicCounts(posts);
  const engineers = new Set(posts.flatMap((post) => post.data.authors.map((author) => author.id))).size;
  const url = (path: string) => new URL(path, site).href;

  return markdownResponse(
    [
      frontmatter({
        title: SITE.name,
        description: SITE.description,
        url: url('/'),
        engineers,
        posts: posts.length,
        lines_of_code: posts.reduce((sum, post) => sum + codeLines(post.body), 0),
        topics: topics.length,
      }),
      '',
      `# ${SITE.name}`,
      '',
      "How Kong is built, by the people who build it. Debugging stories, design decisions, benchmarks and incident reports from Kong's engineers.",
      '',
      '## Posts',
      '',
      await postList(posts, site!),
      '',
      '## Topics',
      '',
      ...topics.map(
        (t) => `- [${t.name}](${url(`/topics/${t.id}.md`)}) (#${t.id}, ${t.count} ${t.count === 1 ? 'post' : 'posts'}): ${t.description}`,
      ),
      '',
      '## For agents',
      '',
      '- Every page has a Markdown version: replace the trailing slash in its address with `.md`, or request the page with `Accept: text/markdown`.',
      `- Index of every post: ${url('/llms.txt')}, or as JSON with topics and authors: ${url('/posts.json')}`,
      `- Every post in full: ${url('/rss.xml')}`,
    ].join('\n'),
  );
};
