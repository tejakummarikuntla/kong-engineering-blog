// Every post as plain Markdown at /<slug>.md, for people who prefer it and for AI tools.
import type { APIRoute, GetStaticPaths } from 'astro';
import { getImage } from 'astro:assets';
import { getPosts, getPostAuthors, isoDate, readingMinutes, roleOf, type Post } from '../lib/content';

const images = import.meta.glob<{ default: ImageMetadata }>('/src/content/posts/*/*.{png,jpg,jpeg,gif,webp,avif}', {
  eager: true,
});

export const getStaticPaths = (async () => {
  const posts = await getPosts();
  return posts.map((post) => ({ params: { slug: post.id }, props: { post } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props, site }) => {
  const { post } = props as { post: Post };
  const authors = await getPostAuthors(post);
  let body = (post.body ?? '').trim();

  // Relative image paths point at the published, optimized image files instead.
  for (const match of body.matchAll(/!\[([^\]]*)\]\(\.\/([^)\s]+)\)/g)) {
    const meta = images[`/src/content/posts/${post.id}/${match[2]}`]?.default;
    if (!meta) continue;
    const image = await getImage({ src: meta, format: 'webp' });
    body = body.replace(match[0], `![${match[1]}](${new URL(image.src, site)})`);
  }
  // Keep only the language on code fences; display options mean nothing outside this site.
  body = body.replace(/^(`{3,})([\w+-]+)[^\n]*$/gm, '$1$2');

  const frontmatter = [
    '---',
    `title: ${JSON.stringify(post.data.title)}`,
    `description: ${JSON.stringify(post.data.description)}`,
    `authors: [${authors.map((a) => JSON.stringify(roleOf(a) ? `${a.data.name}, ${roleOf(a)}` : a.data.name)).join(', ')}]`,
    `published: ${isoDate(post.data.date)}`,
    ...(post.data.updated ? [`updated: ${isoDate(post.data.updated)}`] : []),
    `topics: [${post.data.tags.join(', ')}]`,
    `reading_time: ${readingMinutes(post.body)} min`,
    `url: ${new URL(`/${post.id}/`, site)}`,
    ...(post.data.origin ? [`originally_published: ${post.data.origin.url}`] : []),
    '---',
  ].join('\n');

  return new Response(`${frontmatter}\n\n# ${post.data.title}\n\n${body}\n`, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
