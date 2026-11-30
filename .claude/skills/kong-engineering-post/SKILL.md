---
name: kong-engineering-post
description: Turn a draft into a Kong Engineering blog post and open a pull request for it in this repo, the prototype of engineering.konghq.com. Accepts a Markdown file or pasted text, a Google Doc link or its Markdown download, a Claude artifact or Claude Doc link, a web page, or a konghq.com/blog URL. Converts it to the blog's post format, saves its images next to the post, aligns it with the blog's style and charter (the engineers' own voice, no product pitches), runs the checks and the build, and opens a PR whose Netlify deploy preview is the review link. Use this whenever someone wants to add, publish, import, move, convert or submit a post, write-up, postmortem, incident report, benchmark or deep dive for Kong Engineering or this blog, even if they only paste a doc link and ask whether it can go on the blog.
---

# Kong Engineering post

Each post on Kong Engineering is one folder in this repo, `src/content/posts/<slug>/index.md`, with its images beside it. A pull request that adds the folder gets a Netlify deploy preview, and merging the pull request to `main` publishes the post. This skill takes a draft from wherever it lives, brings it into that shape and the blog's style, and opens the pull request.

The person handing you the draft is usually its author or the editor. The words and the argument belong to the author. Your job is the format, the structure, the charter and the release checklist, and finding whatever needs a human decision. Keep a running list of every change you make, because it goes into the pull request.

## 1. Get the draft as Markdown

Start on a fresh branch, so nothing lands on `main` by accident:

```bash
git switch main && git pull --ff-only && git switch -c post/<short-name>
```

Read `references/sources.md` for the details of your input type. In short:

| Input | What to do |
| --- | --- |
| Markdown file or pasted text | Use the file. Save pasted text to a temporary `.md` file first. |
| Google Doc link | Pass the link straight to `import:md` in step 2. It works when the doc is shared with "Anyone with the link"; sources.md covers restricted docs. |
| konghq.com/blog URL | Run `npm run import:konghq -- <url> --tags a,b` instead of step 2, with topic ids from `src/data/topics.json`. It reads Kong's CMS data, drops in-post calls to action and adds missing author files. Then go to step 3. |
| Claude artifact or Claude Doc link | Read it with your artifact or docs tool, convert the article to Markdown and save it to a temporary `.md` file. |
| Any other web page | Fetch it, keep only the article, convert it to Markdown and save it to a temporary `.md` file. Republish only Kong's own writing or the author's own, with their consent. |

## 2. Create the post folder

```bash
npm run import:md -- <draft.md or Google Doc link> --title "Post title" --authors <id>[,<id>] --tags <tag>[,<tag>]
```

The script writes `src/content/posts/<slug>/index.md` as a draft and saves every image next to it: images embedded in the file (Google's export embeds them), remote images and relative ones. It takes the title from a leading `# Heading` when you don't pass `--title`, and it moves the headings down a level when the sections start at `#`. Its warnings are your first to-do list.

Authors are the file names in `src/content/authors/` (run `ls src/content/authors`). For a new author, create `src/content/authors/<first-last>.yaml` with `name` and their job `title` at Kong, and put a headshot next to it as `avatar: ./<first-last>.jpg` if the person gives you one. Record professional information only: never email addresses or anything personal. If the author has left Kong, add `former: true`. Confirm names and titles with the person rather than guessing.

## 3. Edit for the blog

Read `references/style.md` and go through the post section by section:

1. **Frontmatter.**
   - Write `description`: one or two plain sentences, at most 240 characters, saying what happened or what the reader learns.
   - Set `tags` to one to four topic ids from `src/data/topics.json`: the topics a reader would browse to find this post. The build rejects anything else. If no topic fits, add one to that file with an `id`, `name` and one-line `description`, and say so in the pull request.
   - Set `date` to the publication date. A moved post keeps the date it first appeared.
2. **Structure.** Sections are `##` and subsections are `###`, with no H1 in the body and no skipped levels. Keep the author's headings unless they're promotional.
3. **Code.**
   - Every block needs a language. Use `text` for output and logs.
   - Copyable commands have no `$` prompts.
   - Use `title="path/to/file"` for files.
   - For a change, use ```` ```diff lang="lua" ```` when the block holds only `+`, `-` and context lines. For a full git patch with `diff --git`, `---`/`+++` or `@@` headers, use plain ```` ```diff ````: Expressive Code drops the change markers from `lang=` blocks when it sees patch headers.
   - Transcribe screenshots of code or terminals into code blocks when they're legible.
4. **Images.** Open each one and write alt text that says what it shows. Stock or decorative images that add nothing can go; ask first.
5. **Wording against the charter.**
   - Remove calls to action and product pitches.
   - Flag claims a skeptical engineer would question, such as numbers without a method or "always", "never" and "zero downtime".
   - Fix typos and broken Markdown.
   - Leave the author's voice alone. If the draft was clearly written with AI, rewrite the AI tells listed in style.md.
6. **Editor's note.** If you removed or changed substance in a moved post, add `editorNote` saying what changed.

## 4. Check it

```bash
npm run check:post -- <slug>   # repeat until "Nothing to fix before the PR"
npm run check                  # types and content schema
npm run build                  # the same build Netlify runs
```

`check:post` sorts problems into "Fix before the PR" and "Review with the author". Fix the first list yourself, including removing `draft: true`. Resolve the second list with the person, or carry it into the pull request under "Needs a decision".

Then look at the post. Run `npm run dev` and open `http://localhost:4321/<slug>/`. If you have a browser tool, check the table of contents, code blocks and images in light and dark mode.

## 5. Open the pull request

Ask before pushing, unless the person already asked you to open the PR. Then, from the branch you started in step 1:

```bash
git add src/content/posts/<slug> src/content/authors/<new-author-id>.*   # only authors this post added
git commit -m "Add post: <title>"
git push -u origin HEAD
gh pr create --title "Post: <title>" --body-file <filled-template.md>
```

Build the body from `.github/pull_request_template.md`:

- Fill in the title, the authors and the technical reviewer. Ask for the reviewer, or leave it blank.
- Tick only the checklist items you actually verified. An item that doesn't apply gets ticked with a reason, for example "(n/a: no benchmarks)".
- Add a **Changes made** section listing your edits.
- Add a **Needs a decision** section with everything you flagged.

Within a couple of minutes, Netlify comments on the PR with a deploy preview link. That link is what reviewers read. Merging the PR publishes the post. Never push to `main` directly.

## 6. Report back

Tell the person:

- the PR link, and that the preview link appears on the PR once Netlify finishes;
- the changes you made;
- what still needs their decision or the author's.

Keep it short. They'll read the post in the preview.
