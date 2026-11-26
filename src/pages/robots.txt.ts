import type { APIRoute } from 'astro';
import { SITE } from '../site';

// Prototype builds ask crawlers to stay away; the launch build points them at the sitemap.
export const GET: APIRoute = ({ site }) =>
  new Response(
    SITE.prototype
      ? 'User-agent: *\nDisallow: /\n'
      : `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap-index.xml', site)}\n`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
