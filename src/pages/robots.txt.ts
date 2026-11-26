import type { APIRoute } from 'astro';
import { SITE } from '../site';

// In prototype builds every page and file is sent with "X-Robots-Tag: noindex" (see
// netlify.toml) and every page has a noindex <meta> tag. Crawling stays allowed on
// purpose: a crawler blocked by robots.txt never sees those, and could still list a
// linked URL. The launch build points crawlers at the sitemap.
export const GET: APIRoute = ({ site }) =>
  new Response(
    SITE.prototype
      ? 'User-agent: *\nAllow: /\n'
      : `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap-index.xml', site)}\n`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
