// 1200x630 link-preview images, one per post plus /og/default.png, drawn at build time.
// This is the one place the site uses the brand's dark theme at full strength.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { APIRoute, GetStaticPaths } from 'astro';
import satori from 'satori';
import sharp from 'sharp';
import { getPosts, getPostAuthors, isoDate, joinNames } from '../../lib/content';

const root = process.cwd();
const font = (weight: number) =>
  readFileSync(join(root, `node_modules/@fontsource/funnel-sans/files/funnel-sans-latin-${weight}-normal.woff`));
const fonts = [
  { name: 'Funnel Sans', data: font(400), weight: 400 as const, style: 'normal' as const },
  { name: 'Funnel Sans', data: font(800), weight: 800 as const, style: 'normal' as const },
];
const logo = `data:image/svg+xml;base64,${Buffer.from(
  readFileSync(join(root, 'src/assets/kong-logo.svg'), 'utf8').replace(/currentColor/g, '#CCFF00'),
).toString('base64')}`;

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, ...children: (Node | string)[]): Node => ({
  type,
  props: { style: { display: 'flex', ...style }, children },
});

// A blueprint cross mark, centred on (x, y).
const tick = (x: number, y: number) =>
  h(
    'div',
    { position: 'absolute', left: x - 9, top: y - 9, width: 18, height: 18 },
    h('div', { position: 'absolute', left: 8, top: 0, width: 2, height: 18, background: '#54660A' }),
    h('div', { position: 'absolute', left: 0, top: 8, width: 18, height: 2, background: '#54660A' }),
  );

// Blocks are positioned absolutely: satori miscalculates space-between columns.
function card(title: string, byline: string) {
  const size = title.length > 90 ? 50 : title.length > 60 ? 58 : 66;
  return h(
    'div',
    {
      position: 'relative',
      width: 1200,
      height: 630,
      background: '#001408',
      backgroundImage: 'linear-gradient(#0d2612 1px, transparent 1px), linear-gradient(90deg, #0d2612 1px, transparent 1px)',
      backgroundSize: '40px 40px',
      fontFamily: 'Funnel Sans',
    },
    tick(40, 40),
    tick(1160, 40),
    tick(40, 590),
    tick(1160, 590),
    h(
      'div',
      { position: 'absolute', left: 80, top: 72, alignItems: 'center', gap: 16 },
      { type: 'img', props: { src: logo, width: 104, height: 33 } },
      h('div', { fontSize: 34, color: '#F2F6EF', letterSpacing: -0.5 }, 'Engineering'),
    ),
    h(
      'div',
      { position: 'absolute', left: 80, right: 120, top: 150, bottom: 140, alignItems: 'center' },
      h('div', { fontSize: size, fontWeight: 800, lineHeight: 1.08, letterSpacing: -1.5, color: '#F2F6EF' }, title),
    ),
    h(
      'div',
      { position: 'absolute', left: 80, right: 80, bottom: 72, alignItems: 'center', gap: 16, fontSize: 26, color: '#A1A69F' },
      h('div', { width: 14, height: 14, background: '#CCFF00' }),
      byline,
    ),
  );
}

export const getStaticPaths = (async () => {
  const posts = await getPosts();
  const paths = await Promise.all(
    posts.map(async (post) => {
      const names = (await getPostAuthors(post)).map((a) => a.data.name);
      return { params: { slug: post.id }, props: { title: post.data.title, byline: `${joinNames(names)} · ${isoDate(post.data.date)}` } };
    }),
  );
  return [
    ...paths,
    { params: { slug: 'default' }, props: { title: 'How Kong is built, by the people who build it.', byline: 'engineering.konghq.com' } },
  ];
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { title, byline } = props as { title: string; byline: string };
  const svg = await satori(card(title, byline) as never, { width: 1200, height: 630, fonts });
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
