# Kong Engineering

A prototype of **engineering.konghq.com**, where Kong engineers write about how Kong is built. It's a static site built with [Astro](https://astro.build) 7.

Every page shows a PROTOTYPE banner and a `noindex` tag until you build with `PUBLIC_PROTOTYPE=false`.

## Run it

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # static site in dist/
npm run preview    # serves dist/
```

You need Node 22.23.4 or later. The Content-Security-Policy is added at build time, so check scripts and styles against `npm run preview`, not `npm run dev`.

## Publishing

The site deploys from GitHub to Netlify:

1. A post is a folder with a Markdown file. Add it on a branch and open a pull request.
2. Netlify builds the pull request and comments on it with a deploy preview link. Reviewers read the post there.
3. Merging to `main` publishes it.

**Staying out of search results:** every page and file carries `X-Robots-Tag: noindex` and a noindex meta tag. Deploy previews get Netlify's own noindex header as well. Crawling stays allowed so search engines can see those tags; a `robots.txt` block would hide the noindex from them. Share the link inside Kong only.

### Add a post with Claude Code

Open this repository in Claude Code and hand over the draft, for example "Add this to the engineering blog: <Google Doc link>". The `kong-engineering-post` skill does the rest:

- reads the Markdown, Google Doc, Claude artifact or URL;
- creates the post folder;
- edits for the blog's style and charter;
- runs the checks;
- opens the pull request.

It asks before pushing.

## Write a post

```bash
npm run new -- "How we cut p99 latency in half" --author your-id --tags debugging,luajit
```

This creates `src/content/posts/<slug>/index.md` as a draft. The folder name becomes the URL: `engineering.konghq.com/<slug>/`. Put images next to `index.md` and reference them as `./image.png`. Astro resizes them and converts them to WebP.

| Frontmatter | Required | Notes |
| --- | --- | --- |
| `title` | yes | |
| `description` | yes | One or two plain sentences, at most 240 characters. Shown in lists, feeds and link previews. |
| `date` | yes | `YYYY-MM-DD` |
| `authors` | yes | Author ids: file names in `src/content/authors/` |
| `tags` | yes | One to four topic ids from `src/data/topics.json`, such as `luajit`. A draft can leave them empty. |
| `updated` | no | The date of a correction |
| `editorNote` | no | Shown above the post |
| `origin.url` | no | For a moved post, where it first appeared |
| `draft` | no | `true` keeps the post out of builds |
| `featured` | no | `true` pins the post to the top of the home page. Keep two or three pinned; the home page shows at most three. |
| `toc` | no | `false` hides the table of contents |

Code blocks use [Expressive Code](https://expressive-code.com). Add a file name with ` ```lua title="kong/init.lua" `, line numbers with ` ```lua showLineNumbers `, and a diff with ` ```diff lang="lua" `.

Each author has a YAML file in `src/content/authors/` with `name` and optional `title`, `bio`, `links` and `avatar` (an image file next to it). Set `former: true` for someone who has left Kong, and their role reads "Formerly …". The current bios were drafted from public sources: Kong pages, GitHub and conference sites. Ask each author to confirm theirs before launch.

## Move a post from konghq.com

```bash
npm run import:konghq -- https://konghq.com/blog/engineering/<slug> --tags luajit,arm64
```

konghq.com runs on Payload CMS, and each post page embeds its CMS document. The importer reads that data instead of scraping HTML. It does four things:

- converts the post's Markdown, rich-text, image, code and video blocks;
- downloads the images;
- drops the calls to action that konghq.com inserts into posts;
- adds an author file for each new author, with name, job title and headshot only.

Then edit by hand:

- Rewrite `description`. The CMS one is search copy.
- Pick one to four topics from `src/data/topics.json`. The importer keeps only the konghq.com tags that match a topic id.
- Check code-block languages. The CMS often labels C, shell and gdb output as `lua`.
- Confirm the date and byline. Some older posts carry the date they were re-imported into the CMS.
- Add an `editorNote` if you removed or fixed anything.

A moved post keeps `origin.url`. The post shows "Originally published" with a link to that address, and its `rel="canonical"` points there, so search engines treat the konghq.com copy as the original. If konghq.com later redirects these posts here, drop the canonical override in `src/pages/[slug].astro`, or each page would point at an address that sends readers back.

## What the prototype includes

- **Posts:** four posts moved from konghq.com/blog. They include the KIC 3.4.0 incident write-up by Saju Pillai, Wanny Morellato, Andrew Jessup and Charly Molter.
- **Pages:**
  - a home page with up to three featured posts, then the latest posts by year, eight to a page (`/page/2/` and on);
  - post pages with a table of contents and a copy menu;
  - topic pages, author pages and an About page with the charter.
- **Topics:** every post files under one to four topics from `src/data/topics.json`. Each topic has a page. Beside the post list, a sidebar finds topics by name and filters by several at once (`/?topics=luajit,arm64`), across every page of posts, using `/posts.json`.
- **Search:** the search button in the header, or Cmd+K, Ctrl+K or `/`, searches the full text of every post, code included, and links to the matching section. It runs on [Pagefind](https://pagefind.app): `npm run build` indexes the built posts into `dist/pagefind/`, and the browser fetches only the parts of the index a query needs. There's no search server or service to run. The dev server has no index, so its search matches titles and summaries only; use `npm run build && npm run preview` for full-text search.
- **Themes:** light and dark. Readers can follow their system setting or pick one, and the site remembers the choice.
- **For agents:** every page has a Markdown version with its metadata up front, at the same address with `.md` instead of the trailing slash (`/index.md` for the home page). A request with `Accept: text/markdown` gets it from the page's own address, through `netlify/edge-functions/markdown-for-agents.js`. `/llms.txt` lists every post and topic, and `/rss.xml` carries every post in full.
- **Human and Agent views:** a header toggle swaps any page for its Markdown version, with line numbers and Copy and Raw buttons. `?mode=agent` opens one page that way.
- **Copy menu:** each post can be copied as Markdown, viewed as Markdown, or opened in ChatGPT or Claude with a question about it. Gemini has no supported way to take a question in its address, so that item copies the question and opens Gemini.
- **Search and sharing:** a sitemap, JSON-LD and generated link-preview images at `/og/<slug>.png`.
- **Privacy:** no trackers, no ads and no cookies. A Content-Security-Policy with build-time hashes blocks scripts and frames from other sites. On Netlify's free plan, Netlify adds a badge script to public pages; the policy blocks its inline parts, so the badge doesn't render and the script can't contact Netlify.

## Design

This is the Kong brand in a quieter register.

**Shared with the brand:**

- Navy Green `#001408` and Electric Lime `#CCFF00`
- the warm-green Bay greys
- Funnel Sans and Roboto Mono
- the official Kong lockup
- the blueprint line language: hairlines with cross marks

**Different from konghq.com:** the marketing site leads with Electric, with lime fields and glow. This site leads with Architect:

- a paper-coloured page;
- Navy Green type;
- lime only as a highlighter, for text selection, link hover and the active table-of-contents entry.

Dark mode uses the brand's Navy Green background. On light pages the lockup is black. The brand guide asks for grey on white, so check this one with Brand before launch.

The home page has a line drawing, `src/components/HeroArt.astro`:

- the Kong emblem in outline;
- a gear train turning behind it;
- requests that go into the gateway hollow and come out lime.

The gears mesh for real: each gear's phase and speed come from the tooth counts. The drawing is built from the logo's own path data, draws itself in once, then moves slowly. It holds still for readers who prefer reduced motion, and it's hidden on narrow screens.

The drawing has no text: no labels, dimensions or title block. It's cropped to what it covers, so the hero ends where the text does.

The design is for reading code:

- **Text:** prose is limited to about 80 characters a line.
- **Code:** blocks may run wider than the text and go edge to edge on phones. Long lines scroll instead of wrapping. Every block has a copy button and a language label.

All colour tokens are in `src/styles/global.css`, and the code-block surfaces are in `astro.config.mjs`.

## Versions

- **v1** is the first published version, as first shared inside Kong. It's a tag and a GitHub release, and Netlify keeps that deploy at https://6b079abd9b72b1eca58a9183--kong-eng-review-p7x3k9.netlify.app.
- **v2** adds topics, the Human and Agent views, Markdown for every page and the copy menu.
- **theme-1** and **theme-2** are tags for the two design rounds before v1: the minimal first prototype, then the home page drawing, the black lockup, a wider reading column and author bios.

To see a version again, run `git checkout v1 && npm run dev`, then `git checkout main` to come back. `snapshots/theme-1/` holds a static build of the first theme. It isn't in git; serve that folder to compare side by side.

## Deploy

Use Netlify, as developer.konghq.com does. `netlify.toml` holds the build command and the security headers. For engineering.konghq.com, add a CNAME record in Route 53 that points to the Netlify site.

## Layout

```
src/content/posts/<slug>/index.md   posts, with their images beside them
src/content/authors/<id>.yaml       authors, with their headshots beside them
src/data/topics.json                the topics a post can file under
src/pages/                          home, [slug], authors, topics, about, rss.xml, llms.txt, og images,
                                    and a .md route beside each page
src/components/HeroArt.astro        the home page drawing
src/components/PostIndex.astro      the post list with the topic sidebar and pagination
src/components/Search.astro         the search button and dialog (Pagefind)
src/components/AgentView.astro      the Agent view
src/styles/global.css               design tokens and styles
scripts/import-konghq.mjs           moves a post from konghq.com
scripts/new-post.mjs                starts a draft
```
