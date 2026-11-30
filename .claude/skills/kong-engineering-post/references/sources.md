# Getting a draft as Markdown

Every path ends with a Markdown file that `npm run import:md` can take, except konghq.com posts, which have their own importer.

## Markdown file or pasted text

- **A file:** pass its path to `import:md`. Images given relative to the file are copied next to the post, and remote images are downloaded.
- **Pasted text:** write it to a temporary file, for example `/tmp/<slug>.md`, and pass that.
- **Existing frontmatter:** if the file already has frontmatter from another site, `import:md` reuses its `title`, `description`, `date` and `tags`.

## Google Doc

- **Shared with "Anyone with the link":** pass the link as it is, for example `https://docs.google.com/document/d/<id>/edit`. The script downloads Google's Markdown export. Images arrive embedded in the file and are saved as separate files.
- **Restricted to people at Kong** (the usual case): the script reports that Google refused. Use the first option that works:
  1. Ask the person to download it with File > Download > Markdown (.md), and pass the downloaded file.
  2. If this session has a Google Drive or Docs connector, export the doc as Markdown with it, save the result to a temporary file and pass that.
  3. If the content isn't sensitive, ask the person to switch sharing to "Anyone with the link" for the import, and switch it back afterwards.
- **Cleanup after the export:** Google's Markdown export escapes characters that don't need it, such as `\-`, `\.`, `\_` and `\#`. Remove the escapes outside code, check that bold and italics survived, and check that tables came through as tables.
- **Docs with tabs or comments:** comments and suggestions aren't exported. Ask whether any open suggestions should be accepted first.

## Claude artifact or Claude Doc

- **A claude.ai artifact link** (`claude.ai/artifact/...` or `claude.ai/code/artifact/...`): read it with your artifact tool's `read` action. For artifacts the person owns, it returns the page's HTML.
- **A Claude Doc:** read it with the docs tool's `read` call.
- **Converting it:** convert the article into Markdown with headings, paragraphs, lists, tables, links, and code blocks with their languages. Drop the page furniture: navigation, buttons, scripts, styles and theme toggles.
- **Images:**
  - Embedded as `data:` URIs: keep them in the Markdown, and `import:md` saves them as files.
  - Stored as files inside the artifact: fetch each with the artifact tool's `read` call using `path`, save it to a temporary folder, and reference it relative to your temporary `.md` file.
- **No tool for it:** if you have no tool for the link, for example outside Claude Code, ask the person to paste the content or export it.

## konghq.com/blog URL

```bash
npm run import:konghq -- https://konghq.com/blog/<category>/<slug> --tags a,b   # topic ids from src/data/topics.json
```

The importer reads the CMS document embedded in the page instead of scraping the HTML. It converts Markdown, rich-text, image, code and video blocks, and downloads the images. It drops the calls to action that konghq.com inserts, and adds an author file for each new author, with name, job title and headshot only. After it runs:

- Rewrite `description`; the CMS one is search copy.
- Fix code-block languages.
- Check the date and byline against the original. Older posts sometimes carry the date they were re-imported into the CMS.
- Remove promotions and SEO link lists that were added to the page later, and record that in `editorNote`.

## Any other web page

- **Getting the article:** fetch the page and keep only the article body: no navigation, sidebars, comments or footers.
- **Converting it:** convert to Markdown. Leave images as their absolute URLs, so `import:md` downloads them.
- **Permission to republish:** only Kong's own writing, or the author's own writing with their consent (their personal blog, for example). For anything else, the post can link to the source instead of copying it.
