Kong Engineering is written by the people who build Kong. We share how our systems work, what broke, what we measured and what we learned, including the parts that didn't go well. Every post carries the names of the engineers who wrote it. There are no product pitches, gated downloads or sign-up forms here. When a post mentions a Kong product, it's because the story needs it.

## Ground rules

- Engineers write the posts and sign them with their own names.
- Someone who didn't write a post reviews it for technical accuracy. Code runs as shown, and numbers say how they were measured: hardware, versions and configuration.
- When a post is corrected, it shows the date of the change.
- The site runs no trackers or ads and sets no cookies. Its Content-Security-Policy blocks scripts and frames from other sites.
- The RSS feed carries every post in full. Each post is also available as Markdown at the same address with `.md` on the end, and [/llms.txt](/llms.txt) lists them all.

## For agents

Every page has a Markdown version with its metadata up front. Switch to the Agent view in the header to read it here, or fetch it directly:

- add `.md` to a post's address, without the trailing slash;
- send `Accept: text/markdown` with a request for any page;
- start from [/llms.txt](/llms.txt) or the full-text [RSS feed](/rss.xml).

## How a post gets here

Each post is a Markdown file in a Git repository. The author opens a pull request, and a preview of the site with the post builds automatically. A reviewer from the same area checks the technical content, and an editor edits for clarity and runs the release checklist: no customer names or data without approval, no unreleased roadmap or internal hostnames, Security review for incidents and vulnerabilities, and benchmarks that list their setup and link to their scripts. Merging the pull request publishes the post.

## Posts moved from konghq.com

Some posts first appeared on the konghq.com blog. A moved post keeps its original date and authors, and carries an editor's note when anything changed on the move.

## Colophon

Built with Astro as static pages. Set in Funnel Sans and Roboto Mono, the Kong brand typefaces. The colours are the Kong palette: Navy Green, Electric Lime and the Bay greys, with lime kept for highlights so the page stays quiet while you read.
