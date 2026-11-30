// Content negotiation for agents: a request for a page that asks for Markdown
// (Accept: text/markdown) gets the page's Markdown version instead of its HTML.
// Browsers ask for text/html and get the designed page as before.
//
//   /a-post/      → /a-post.md
//   /topics/ci/   → /topics/ci.md
//   /             → /index.md
//
// The mapping matches markdownPath() in src/lib/content.ts.

export default async (request) => {
  const accept = request.headers.get('accept') ?? '';
  if (!/\btext\/markdown\b/i.test(accept)) return;

  const { pathname } = new URL(request.url);
  if (/\.[a-z0-9]+$/i.test(pathname)) return; // a file, not a page

  const path = pathname.replace(/\/+$/, '');
  return new URL(path ? `${path}.md` : '/index.md', request.url);
};

export const config = {
  path: '/*',
  excludedPath: ['/_astro/*', '/og/*', '/*.md', '/*.txt', '/*.xml'],
};
