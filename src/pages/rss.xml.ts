// Full-text RSS: every post in full, so people can read in their feed reader.
import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { render } from 'astro:content';
import { getPosts, getPostAuthors } from '../lib/content';
import { SITE } from '../site';

export const GET: APIRoute = async ({ site }) => {
  const container = await AstroContainer.create();
  const posts = await getPosts();

  const items = await Promise.all(
    posts.map(async (post) => {
      const { Content } = await render(post);
      const authors = await getPostAuthors(post);
      return {
        title: post.data.title,
        description: post.data.description,
        pubDate: post.data.date,
        link: `/${post.id}/`,
        categories: post.data.tags,
        content: forFeed(await container.renderToString(Content), site!),
        customData: authors.map((a) => `<dc:creator><![CDATA[${a.data.name}]]></dc:creator>`).join(''),
      };
    }),
  );

  return rss({
    title: SITE.name,
    description: SITE.description,
    site: site!,
    items,
    xmlns: { dc: 'http://purl.org/dc/elements/1.1/', atom: 'http://www.w3.org/2005/Atom' },
    customData: `<language>en</language><atom:link href="${new URL('/rss.xml', site)}" rel="self" type="application/rss+xml"/>`,
  });
};

/** Absolute URLs, and no site-only controls (copy buttons, heading anchors, scripts). */
function forFeed(html: string, site: URL): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<div class="copy">[\s\S]*?<\/div>/g, '')
    .replace(/<a[^>]*class="heading-anchor"[^>]*>[\s\S]*?<\/a>/g, '')
    .replace(/\s(src|href)="\/(?!\/)/g, (_, attr) => ` ${attr}="${site.origin}/`)
    .replace(/\ssrcset="[^"]*"/g, '');
}
