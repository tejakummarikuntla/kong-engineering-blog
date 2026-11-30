# Kong Engineering style

## Contents

- The charter
- What a post is
- Frontmatter
- Structure
- Code
- Images
- Links
- Wording
- The release checklist

## The charter

This is published on /about, and every edit serves it:

> Kong Engineering is written by the people who build Kong. We share how our systems work, what broke, what we measured and what we learned, including the parts that didn't go well. Every post carries the names of the engineers who wrote it. There are no product pitches, gated downloads or sign-up forms here. When a post mentions a Kong product, it's because the story needs it.

## What a post is

A post is written by the engineers who did the work, about the work. The usual kinds are:

- deep dives into how something works;
- debugging stories;
- postmortems and incident reports;
- benchmarks;
- design decisions;
- short notes of under 800 words.

Release announcements, feature tours and "what is X" explainers belong on konghq.com, not here. If a draft is one of those, say so before converting it.

## Frontmatter

| Field | Rule |
| --- | --- |
| `title` | Keep the author's title. Remove search-engine padding such as "with Kong API" and clickbait. Aim for 80 characters or fewer. |
| `description` | One or two plain sentences, at most 240 characters. Name the system, the problem and the outcome. No "Learn how", "In this post" or "Discover". |
| `date` | Publication date, `YYYY-MM-DD`. A moved post keeps the date it first appeared. |
| `authors` | Ids from `src/content/authors/`. The first author is the lead. |
| `tags` | One to four topic ids from `src/data/topics.json`, such as `luajit`, `ci` or `security`. Add a topic there only when none fits. |
| `featured` | Leave it out. Pinning a post to the home page is an editor's call, made in the pull request; two or three posts at a time. |
| `editorNote` | Only when substance changed on a move. Say what changed, for example "We removed product promotions and fixed a missing quote in the first curl command." |
| `origin.url` | Set for a post moved from another site; it's the address the redirect will point from. |
| `updated` | The date of a correction. Mention the correction in the text. |

These descriptions follow the rules:

- "A pull_request_target workflow left on an old branch let an attacker steal CI secrets and publish a cryptominer as the Kong Ingress Controller 3.4.0 image. The timeline, and the controls we changed."
- "Kong Gateway's CI failed about once in 100 runs on ARM64. Recording the failure with rr led to a LuaJIT peephole optimization that merged two stores whose offsets only looked adjacent."

These don't: "Learn how to implement a robust and scalable rate limiting algorithm using Kong API." and "Discover best practices for API management."

## Structure

- No H1 in the body, because the page prints the title. Sections are `##`, subsections `###` and rarely `####`. Don't skip levels; the table of contents is built from `##` and `###`.
- Open with the problem or the result, in the reader's terms. Cut warm-up openings such as "In today's world" or "As we all know".
- Keep the author's order and sections. Don't add a summary, a conclusion or a "key takeaways" list the author didn't write.
- A bold line used as a heading ("**The `conf_loader` sorting bug**") should become a real heading at the right level.

## Code

The site renders code blocks with a copy button, a language label and optional line numbers. Readers copy from them, so they have to be right.

- Give every fence a language: `bash`, `lua`, `c`, `go`, `rust`, `python`, `yaml`, `json`, `toml`, `nginx`, `diff`, or `text` for output and logs. Kong's CMS often labels C, shell and gdb output as `lua`; fix that.
- Leave `$ ` off commands people will copy, and put the output in its own `text` block. A block that deliberately mixes commands and output can stay as it is.
- Use `title="path/to/file.lua"` when the block is a file, and `showLineNumbers` when the text refers to line numbers.
- For a change, use ```` ```diff lang="lua" ```` when the block holds only `+`, `-` and context lines. For a full git patch with `diff --git`, `---`/`+++` or `@@` headers, use plain ```` ```diff ````, because Expressive Code drops the change markers from `lang=` blocks when it sees patch headers. You can also strip the headers and keep `lang=` with a `title=`.
- Code that appears as an image (a screenshot of a diff, an editor or a terminal) should become a code block. Transcribe it exactly. If it isn't legible, keep the image and flag it.
- Write placeholders as `<YOUR_TOKEN>` or `<CONTROL_PLANE_ID>`.
- A real credential or token is a stop. Remove it, and tell the person to rotate it if it ever worked.
- Replace real internal hostnames and private IP addresses with placeholders such as `<HOSTNAME>`. There's nothing to rotate. Example addresses such as `10.0.0.12` in a tutorial can stay.
- Inline code is for identifiers, commands, file paths and configuration keys.

## Images

- Store every image next to `index.md` and reference it as `./name.png`. `import:md` does this for you.
- Alt text says what the image shows. For a diagram, describe the parts and how they connect; for a chart, give the takeaway and the key numbers; for a screenshot, give the relevant text. Never leave it empty, and never write "image".
- Dark mode shows images on a light plate, so transparent diagrams stay readable.
- Screenshots must not show customer data, personal data, internal URLs or tokens.

## Links

- Use https, and strip tracking parameters such as `utm_`.
- Prefer primary sources: specs, pull requests, issues, papers, and Kong docs at developer.konghq.com.
- Links to konghq.com marketing pages are fine where the story needs them, never as a call to action.

## Wording

The register is an engineer writing for engineers: specific, plain and checkable. First person plural ("we found") is normal.

Fix these yourself:

- typos, broken Markdown, inconsistent code formatting, and Title Case or sentence case applied inconsistently within one post;
- calls to action: free trials, "request a demo", "contact sales", "sign up", "get started";
- promotional words: seamless, robust, best-in-class, cutting-edge, game-changing, unlock, leverage, supercharge, world-class, effortless, blazing fast, next-gen, industry-leading, state-of-the-art, empower.

Flag these for the author rather than rewriting them:

- **Claims a skeptical engineer would challenge:** numbers without their method (hardware, versions, configuration, load); universal claims ("always", "never", "every"); absolute promises ("zero downtime", "fully secure").
- **Comparisons with competitors:** these need Legal review, or they come out.
- **Unclear or unfinished passages.**

When a draft was clearly written with AI, rewrite the AI tells plainly:

- em and en dashes;
- contrastive aphorisms ("The fix was easy. Finding it was not.");
- bold-fragment bullets ("- **One endpoint.** Swap...");
- one-line punch paragraphs;
- rhetorical tics such as "here's the thing", "the good news is", "buys you", "the whole point".

When an engineer wrote it, these are their voice: leave them.

Never change the argument, add claims or examples, or rephrase the author's jokes.

## The release checklist

Each item matches the pull request template:

- **Verified:** tick an item only if you checked it.
- **Doesn't apply:** tick it with a reason, for example "(n/a: no benchmarks)".
- **Anything else:** list it under "Needs a decision".

- A technical reviewer who didn't write the post approves it.
- Code runs as shown, and versions are stated where they matter.
- No customer names, logos or data without written approval.
- No unreleased roadmap or pricing. No internal hostnames, IPs, tokens or credentials in text, screenshots or code.
- Incident and vulnerability posts are reviewed by Security and match Kong's advisory process.
- Benchmarks list hardware, versions and configuration, and link to their scripts. Competitor comparisons are reviewed by Legal or left out.
- Third-party images, quotes and code are licensed and attributed, and code samples carry a license note.
- Images have alt text, and diagrams are readable in dark mode.
- No product pitches, sign-up forms, demo requests or gated downloads.
