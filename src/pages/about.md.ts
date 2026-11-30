import type { APIRoute } from 'astro';
import * as about from '../data/about.md';
import { frontmatter, markdownResponse } from '../lib/markdown';
import { SITE } from '../site';

export const GET: APIRoute = ({ site }) =>
  markdownResponse(
    [
      frontmatter({ title: `About ${SITE.name}`, url: new URL('/about/', site).href }),
      '',
      '# What this is',
      '',
      about.rawContent().trim(),
    ].join('\n'),
  );
