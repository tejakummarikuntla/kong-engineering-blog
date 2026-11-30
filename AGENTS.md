# AGENTS.md

Guidance for AI agents and people working in this repository.

## What this is

A prototype of Kong Engineering (engineering.konghq.com), built as a static site with Astro 7. Posts are Markdown files in `src/content/posts/`. A pull request gets a Netlify deploy preview, and merging to `main` publishes. The repository is private, and the prototype is kept out of search engines.

## Adding a post

Use the `kong-engineering-post` skill in `.claude/skills/kong-engineering-post/`. It takes a Markdown file, pasted text, a Google Doc, a Claude artifact or a URL, brings it into the blog's format and style, runs the checks and opens a pull request. Don't push posts to `main` directly.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Local server at http://localhost:4321. Drafts are shown. |
| `npm run check` | Type and content-schema checks. |
| `npm run build` | Production build into `dist/`, then Pagefind indexes the posts for search into `dist/pagefind/`. Netlify runs `check`, then `build`. |
| `npm run preview` | Serves `dist/`. Use it to test the Content-Security-Policy and full-text search, which dev mode doesn't have. |
| `npm run new -- "Title" --author <id> --tags <topic>` | Starts an empty draft. |
| `npm run import:md -- <file or Google Doc link>` | Creates a post from a Markdown draft and saves its images beside it. |
| `npm run import:konghq -- <url>` | Moves a post from konghq.com/blog. |
| `npm run check:post -- <slug>` | Lists what to fix before the PR and what to review with the author. |
| `npm run portable` | A copy of the site with relative links, for opening from any folder. |

## Layout

```
src/content/posts/<slug>/index.md   one folder per post, images beside it
src/content/authors/<id>.yaml       authors; headshot beside the file
src/content.config.ts               frontmatter schemas
src/data/topics.json                the topics a post can file under (its `tags`)
src/data/about.md                   the About page text, shared by /about/ and /about.md
src/pages/                          home, [slug], authors, topics, about, rss.xml, llms.txt, og images, robots.txt,
                                    and a .md route beside each page
src/components/HeroArt.astro        the home page drawing
src/components/AgentView.astro      the Agent view: the page's Markdown, shown when the header toggle is on Agent
src/components/Search.astro         search dialog (Cmd+K) on Pagefind; posts mark what's indexed with data-pagefind-body
src/components/PostIndex.astro      home and /page/<n>/ post list, topic sidebar (multi-select, filters via /posts.json)
src/styles/global.css               design tokens and styles
astro.config.mjs                    Markdown pipeline, code blocks, Content-Security-Policy
scripts/                            importers, post checker, new-post, portable build
netlify.toml                        build, headers (including X-Robots-Tag), redirects
netlify/edge-functions/             serves the .md version to requests with Accept: text/markdown
```

## Rules

- **No third-party scripts, trackers, embeds or fonts.** The Content-Security-Policy in `astro.config.mjs` blocks them on purpose. Don't loosen it to make something work; ask first. Its one allowance, `'wasm-unsafe-eval'`, is there because Pagefind's search runs as WebAssembly from `/pagefind/`.
- **Prototype mode.** Keep `PUBLIC_PROTOTYPE=true` and the `X-Robots-Tag` header in `netlify.toml` until launch is approved. They keep every page and file out of search results.
- **Topics.** A post's `tags` are one to four ids from `src/data/topics.json`; the schema rejects anything else. Add a topic only when no existing one fits.
- **Featured posts.** `featured: true` pins a post to the top of the home page. Keep it to two or three; the page shows at most three, newest first.
- **Every page has a Markdown version.** A new page gets a `.md` route beside it (see `src/lib/markdown.ts`) and passes `markdownUrl` to `Base`, which feeds the Agent view and the `Accept: text/markdown` edge function.
- **Markdown pipeline.** Astro 7 renders Markdown with Sätteri. Markdown plugins go in `markdown.processor`, not the deprecated `rehypePlugins`.
- **Author files.** These hold professional information only: never email addresses or personal details. Bios need the author's confirmation, and someone who has left Kong gets `former: true`.
- **Design.** Colour and spacing tokens live in `src/styles/global.css`. Light mode uses a black lockup; dark mode uses the Navy Green background with a lime lockup. Lime is a highlighter, never a fill.
- **Don't commit build output:** `dist/`, `dist-portable/` and `snapshots/`.
