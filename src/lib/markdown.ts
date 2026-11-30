// Builders for the Markdown version of each page (/index.md, /topics.md, /authors/<id>.md ...).
// The Agent view shows these, and agents can fetch them directly.
import { getPostAuthors, isoDate, joinNames, readingMinutes, type Post } from './content';

type Value = string | number | string[] | undefined;

/** YAML frontmatter from plain values; undefined fields are left out. */
export function frontmatter(fields: Record<string, Value>): string {
  const lines = Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => {
      if (Array.isArray(value)) return `${key}: [${value.map((v) => JSON.stringify(v)).join(', ')}]`;
      return `${key}: ${typeof value === 'number' ? value : JSON.stringify(value)}`;
    });
  return ['---', ...lines, '---'].join('\n');
}

/** One list item per post, linking to the post's own Markdown version. */
export async function postList(posts: Post[], site: URL): Promise<string> {
  const items = await Promise.all(
    posts.map(async (post) => {
      const names = (await getPostAuthors(post)).map((author) => author.data.name);
      return [
        `- [${post.data.title}](${new URL(`/${post.id}.md`, site)}) (${isoDate(post.data.date)})`,
        `  ${post.data.description}`,
        `  By ${joinNames(names)} · ${readingMinutes(post.body)} min read · Topics: ${post.data.tags.join(', ')}`,
      ].join('\n');
    }),
  );
  return items.join('\n');
}

export function markdownResponse(text: string): Response {
  return new Response(text.endsWith('\n') ? text : `${text}\n`, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
}
