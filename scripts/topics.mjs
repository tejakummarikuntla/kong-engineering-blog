// The topics a post can file under, from src/data/topics.json, shared by the post scripts.
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const TOPICS = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../src/data/topics.json'), 'utf8'));
export const TOPIC_IDS = TOPICS.map((topic) => topic.id);

/** Splits "a, b" or "[a, b]" into ids, and sorts them into known topics and unknown ones. */
export function parseTopics(value = '') {
  const ids = value
    .replace(/[[\]]/g, '')
    .split(',')
    .map((id) => id.trim().toLowerCase())
    .filter(Boolean);
  return { known: ids.filter((id) => TOPIC_IDS.includes(id)), unknown: ids.filter((id) => !TOPIC_IDS.includes(id)) };
}

export const topicList = () => TOPICS.map((topic) => `  ${topic.id.padEnd(20)} ${topic.name}`).join('\n');
