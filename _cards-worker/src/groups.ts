import { HttpError, type Env } from './core.ts';
import { card, notion } from './notion.ts';

const rules = [
  { key: 'auto:fundraise', label: 'Esmeralda fundraise', pattern: /\besmeralda numbers\b|\besmeralda\b.*\b(fundrais\w*|investor\w*|capitalization|equity|raise|irr)\b/i },
  { key: 'auto:esmeralda', label: 'Esmeralda project', pattern: /\besmeralda\b/i },
  { key: 'auto:places', label: 'Cities & development', pattern: /\b(chautauqua|healdsburg|land play|zoning|housing density)\b/i },
  { key: 'auto:world', label: 'World facts & economics', pattern: /^(japan|brazil|argentina|mexico)\s+[—–-]|\b(gdp per capita|life expectancy|top trading partners|literacy rate)\b/i },
  { key: 'auto:language', label: 'Language & Miami accent', pattern: /\b(miami accent|miami english|pronunciation|calque)\b/i },
  { key: 'auto:finance', label: 'Finance & investing', pattern: /\b(sequoia|venture capital|levered irr|equity multiple|fund return|fundrais\w*)\b/i },
];
const miscellaneous = { key: 'auto:misc', label: 'Miscellaneous & trivia' };
export const suggestedGroups = [...rules.map(({key, label}) => ({key, label})), miscellaneous];

export function groupsFor(item: { title: string; prompt: string; tags: string[] }) {
  const text = `${item.title}\n${item.prompt}`;
  const matches = rules.filter(rule => rule.pattern.test(text)).map(rule => rule.key);
  return [...(matches.length ? matches : [miscellaneous.key]), ...item.tags.map(tag => `tag:${tag}`)];
}

export async function groupOptions(env: Env) {
  const source = await notion(env, `data_sources/${env.NOTION_DATA_SOURCE}`);
  const tags: string[] = (source.properties?.Tags?.multi_select?.options ?? [])
    .map((option: { name: string }) => option.name);
  return { suggested: suggestedGroups, tags };
}

export async function updateCardTags(env: Env, input: {cardId?: unknown; version?: unknown; tags?: unknown}) {
  const {cardId, version, tags} = input;
  if (typeof cardId !== 'string' || !/^[\da-f-]{36}$/i.test(cardId) || typeof version !== 'string' ||
      !Array.isArray(tags) || tags.length > 30 ||
      tags.some(tag => typeof tag !== 'string' || !tag.trim() || tag.length > 100 || tag.includes(','))) {
    throw new HttpError(400, 'Enter up to 30 tags, each 100 characters or fewer.');
  }
  const path = `pages/${cardId}`;
  const page = await notion(env, path);
  if (page.parent?.data_source_id !== env.NOTION_DATA_SOURCE || page.archived || page.in_trash) {
    throw new HttpError(404, 'Card is not in this database.');
  }
  if (page.last_edited_time !== version) throw new HttpError(409, 'This card changed. Refresh the queue before editing its tags.');
  const pending = await env.DB.prepare("SELECT id FROM reviews WHERE card_id=? AND state='pending'").bind(cardId).first();
  if (pending) throw new HttpError(409, 'This card has a pending review. Finish syncing before editing tags.');
  const names = [...new Set(tags.map(tag => tag.trim()))];
  return card(await notion(env, path, 'PATCH', {
    properties: { Tags: { multi_select: names.map(name => ({name})) } },
  }));
}
