import type { APIRoute, GetStaticPaths } from 'astro';
import { getPosts, topicCounts, type Post, type Topic } from '../../lib/content';
import { frontmatter, markdownResponse, postList } from '../../lib/markdown';

export const getStaticPaths = (async () => {
  const posts = await getPosts();
  return topicCounts(posts).map((topic) => ({
    params: { topic: topic.id },
    props: { topic, posts: posts.filter((post) => post.data.tags.includes(topic.id)) },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props, site }) => {
  const { topic, posts } = props as { topic: Topic; posts: Post[] };
  return markdownResponse(
    [
      frontmatter({
        title: `${topic.name} (#${topic.id})`,
        description: topic.description,
        url: new URL(`/topics/${topic.id}/`, site).href,
        posts: posts.length,
      }),
      '',
      `# ${topic.name}`,
      '',
      topic.description,
      '',
      await postList(posts, site!),
    ].join('\n'),
  );
};
