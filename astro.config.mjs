// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import expressiveCode from 'astro-expressive-code';
import { pluginLineNumbers } from '@expressive-code/plugin-line-numbers';
import { satteri } from '@astrojs/markdown-satteri';
import GithubSlugger from 'github-slugger';
import { createHash } from 'node:crypto';
import { THEME_INIT } from './src/lib/theme-init.mjs';

/**
 * Gives every heading an id and puts an empty "#" link after each h2 to h4, so readers can
 * link to a section. The "#" itself comes from CSS, which keeps it out of the heading text
 * that Astro collects for the table of contents. Astro's own heading-id step runs after
 * this one and keeps the ids set here.
 */
const headingAnchors = () => {
  const slugger = new GithubSlugger();
  return {
    name: 'heading-anchors',
    element: {
      filter: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
      /** @param {any} node @param {any} ctx */
      visit(node, ctx) {
        const existing = node.properties?.id;
        const id = typeof existing === 'string' ? existing : slugger.slug(ctx.textContent(node));
        ctx.setProperty(node, 'id', id);
        if (!['h2', 'h3', 'h4'].includes(node.tagName)) return;
        ctx.appendChild(node, {
          type: 'element',
          tagName: 'a',
          properties: { className: ['heading-anchor'], href: `#${id}`, ariaHidden: 'true', tabIndex: -1 },
          children: [],
        });
      },
    },
  };
};

// Code-block surfaces for the two site themes: paper (light) and Navy Green (dark).
// Keep these in sync with the --code-* tokens in src/styles/global.css.
const codeSurfaces = {
  light: { bg: '#F3F6F1', border: '#D7DED4', chrome: '#E9EEE7', gutter: '#858983' },
  dark: { bg: '#04190C', border: '#1C3324', chrome: '#08220F', gutter: '#676B66' },
};
/** @param {'bg' | 'border' | 'chrome' | 'gutter'} key */
const surface = (key) => /** @param {{ theme: { type: string } }} ctx */ ({ theme }) => codeSurfaces[theme.type === 'dark' ? 'dark' : 'light'][key];

// On Netlify, URL is the site's main address and DEPLOY_PRIME_URL is the address of the
// deploy being built, so a deploy preview links to itself (canonical, feeds, link-preview
// images). Once the custom domain is set, URL becomes https://engineering.konghq.com.
const netlifySite = process.env.CONTEXT === 'production' ? process.env.URL : process.env.DEPLOY_PRIME_URL;

export default defineConfig({
  site: netlifySite ?? 'https://engineering.konghq.com',
  integrations: [
    // Must come before mdx() so it also handles code blocks in .mdx posts.
    expressiveCode({
      themes: ['github-light', 'github-dark'],
      // The site sets data-theme="light" | "dark" on <html>; with no attribute it follows the OS.
      themeCssSelector: (theme) => `[data-theme='${theme.type}']`,
      useDarkModeMediaQuery: true,
      minSyntaxHighlightingColorContrast: 5.5,
      plugins: [pluginLineNumbers()],
      defaultProps: { frame: 'code', showLineNumbers: false },
      styleOverrides: {
        borderRadius: '4px',
        borderColor: surface('border'),
        codeBackground: surface('bg'),
        codeFontFamily: "'Roboto Mono Variable', ui-monospace, SFMono-Regular, Menlo, monospace",
        codeFontSize: '0.84375rem',
        codeLineHeight: '1.75',
        codePaddingBlock: '1rem',
        codePaddingInline: '1.25rem',
        uiFontFamily: "'Funnel Sans Variable', system-ui, sans-serif",
        uiFontSize: '0.8125rem',
        frames: {
          frameBoxShadowCssValue: 'none',
          editorTabBarBackground: surface('chrome'),
          editorTabBarBorderBottomColor: surface('border'),
          editorActiveTabBackground: surface('bg'),
          editorActiveTabBorderColor: 'transparent',
          editorActiveTabIndicatorTopColor: 'transparent',
          editorActiveTabIndicatorBottomColor: 'transparent',
          tooltipSuccessBackground: '#CCFF00',
          tooltipSuccessForeground: '#001408',
        },
        lineNumbers: { foreground: surface('gutter') },
      },
    }),
    mdx(),
    sitemap(),
  ],
  markdown: {
    // Sätteri is Astro's native Markdown pipeline. Expressive Code adds its own plugin to this list.
    processor: satteri({ hastPlugins: [headingAnchors] }),
    // Expressive Code highlights code blocks; Astro's built-in Shiki isn't used.
    syntaxHighlight: false,
  },
  // The charter says no third-party scripts. The browser enforces it: scripts must be
  // our own files or carry a hash Astro computed at build time. Only inline style
  // attributes are allowed, because syntax highlighting colours tokens with them.
  // 'wasm-unsafe-eval' lets the search (Pagefind) compile its own WebAssembly from
  // /pagefind/; it doesn't allow eval() or scripts from anywhere else.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
      ],
      // Astro hashes the scripts it bundles. The one hand-written inline script is hashed here.
      scriptDirective: {
        resources: ["'self'", "'wasm-unsafe-eval'"],
        hashes: [`sha256-${createHash('sha256').update(THEME_INIT).digest('base64')}`],
      },
      styleDirective: {
        resources: [
          { resource: "'self'", kind: 'element' },
          { resource: "'unsafe-inline'", kind: 'attribute' },
        ],
      },
    },
  },
});
