import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { getPosts, roleOf, type Author, type Post } from '../../lib/content';
import { frontmatter, markdownResponse, postList } from '../../lib/markdown';

export const getStaticPaths = (async () => {
  const posts = await getPosts();
  const authors = await getCollection('authors');
  return authors.map((author) => ({
    params: { id: author.id },
    props: { author, posts: posts.filter((post) => post.data.authors.some((ref) => ref.id === author.id)) },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props, site }) => {
  const { author, posts } = props as { author: Author; posts: Post[] };
  const role = roleOf(author);
  const { name, bio, links } = author.data;

  return markdownResponse(
    [
      frontmatter({
        name,
        role: role ? `${role} at Kong` : undefined,
        url: new URL(`/authors/${author.id}/`, site).href,
        posts: posts.length,
      }),
      '',
      `# ${name}`,
      '',
      ...(bio ? [bio, ''] : []),
      ...(links.length ? [...links.map((link) => `- ${link.label}: ${link.url}`), ''] : []),
      '## Posts',
      '',
      await postList(posts, site!),
    ].join('\n'),
  );
};
