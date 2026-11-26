#!/usr/bin/env node
// Copy dist/ to dist-portable/ with every root-relative URL ("/authors/") made relative
// ("../authors/index.html"), so the site works from any folder or file host: a zip,
// an internal file share, or a preview link. Run `npm run build` first.

import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const src = path.join(root, 'dist');
const out = path.join(root, 'dist-portable');

await rm(out, { recursive: true, force: true });
await cp(src, out, { recursive: true });

const files = (await readdir(out, { recursive: true })).map((f) => path.join(out, f));

/** "/authors/" seen from authors/saju-pillai/index.html -> "../../authors/index.html" */
function relative(url, fromFile) {
  const [, pathname, suffix = ''] = url.match(/^([^?#]*)(.*)$/);
  let target = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
  target = path.join(out, target);
  const rel = path.relative(path.dirname(fromFile), target).split(path.sep).join('/');
  return (rel || 'index.html') + suffix;
}

let changed = 0;
for (const file of files) {
  if (file.endsWith('.html')) {
    let html = await readFile(file, 'utf8');
    html = html
      .replace(/\s(href|src)="(\/(?!\/)[^"]*)"/g, (_, attr, url) => ` ${attr}="${relative(url, file)}"`)
      .replace(/\ssrcset="([^"]*)"/g, (_, set) =>
        ` srcset="${set.replace(/(^|,\s*)(\/(?!\/)[^\s,]+)/g, (m, sep, url) => sep + relative(url, file))}"`,
      );
    await writeFile(file, html);
    changed++;
  } else if (file.endsWith('.css')) {
    const css = (await readFile(file, 'utf8')).replace(/url\((["']?)(\/(?!\/)[^)"']+)\1\)/g, (_, q, url) => `url(${q}${relative(url, file)}${q})`);
    await writeFile(file, css);
    changed++;
  }
}

console.log(`dist-portable/: ${files.length} files, ${changed} rewritten. Open dist-portable/index.html from any web server.`);
