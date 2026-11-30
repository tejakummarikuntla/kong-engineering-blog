import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { getPosts, roleOf } from '../lib/content';
import { frontmatter, markdownResponse } from '../lib/markdown';

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const count = (id: string) => posts.filter((post) => post.data.authors.some((ref) => ref.id === id)).length;
  const authors = (await getCollection('authors'))
    .filter((author) => count(author.id) > 0)
    .sort((a, b) => a.data.name.localeCompare(b.data.name));

  return markdownResponse(
    [
      frontmatter({ title: 'Authors', url: new URL('/authors/', site).href, authors: authors.length }),
      '',
      '# Authors',
      '',
      'Every post carries the names of the engineers who wrote it.',
      '',
      ...authors.map((author) => {
        const role = roleOf(author);
        const posts = count(author.id);
        return `- [${author.data.name}](${new URL(`/authors/${author.id}.md`, site)})${role ? `, ${role}` : ''} (${posts} ${posts === 1 ? 'post' : 'posts'})`;
      }),
    ].join('\n'),
  );
};
