import type { APIRoute, GetStaticPaths } from 'astro';
import { getPosts, pageCount, pagePosts, pageUrl, type Post } from '../../lib/content';
import { frontmatter, markdownResponse, postList } from '../../lib/markdown';

export const getStaticPaths = (async () => {
  const posts = await getPosts();
  const lastPage = pageCount(posts);
  return Array.from({ length: lastPage - 1 }, (_, i) => i + 2).map((page) => ({
    params: { page: String(page) },
    props: { posts: pagePosts(posts, page), page, lastPage },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props, site }) => {
  const { posts, page, lastPage } = props as { posts: Post[]; page: number; lastPage: number };
  const url = (path: string) => new URL(path, site).href;
  return markdownResponse(
    [
      frontmatter({ title: `All posts, page ${page}`, url: url(pageUrl(page)), page, pages: lastPage }),
      '',
      `# All posts, page ${page} of ${lastPage}`,
      '',
      `Newest first. Every post is listed in ${url('/index.md')} and ${url('/llms.txt')}.`,
      '',
      await postList(posts, site!),
    ].join('\n'),
  );
};
