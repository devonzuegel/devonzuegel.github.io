import {queueCheck,closeChecks} from './checks.ts';
import { isImportance } from './schedule.ts';
import { HttpError, type Env } from './core.ts';
import { answerParts, card, notion, reviewFlag, richPieces } from './notion.ts';

const rules = [
  { key: 'auto:fundraise', label: 'Esmeralda fundraise', pattern: /\besmeralda numbers\b|\besmeralda\b.*\b(fundrais\w*|investor\w*|capitalization|equity|raise|irr)\b/i },
  { key: 'auto:esmeralda', label: 'Esmeralda project', pattern: /\besmeralda\b/i },
  { key: 'auto:places', label: 'Cities & development', pattern: /\b(chautauqua|healdsburg|land play|zoning|housing density)\b/i },
  { key: 'auto:world', label: 'World facts & economics', pattern: /^(japan|brazil|argentina|mexico)\s+[—–-]|\b(gdp per capita|life expectancy|top trading partners|literacy rate)\b/i },
  { key: 'auto:language', label: 'Language & Miami accent', pattern: /\b(miami accent|miami english|pronunciation|calque)\b/i },
  { key: 'auto:income-figures', label: 'Income figures', pattern: /^income figures\s+—\s+/i },
  { key: 'auto:finance', label: 'Finance & investing', pattern: /\b(sequoia|venture capital|levered irr|equity multiple|fund return|fundrais\w*)\b/i },
];
const miscellaneous = { key: 'auto:misc', label: 'Miscellaneous & trivia' };
export const suggestedGroups = [...rules.map(({key, label}) => ({key, label})), miscellaneous];

export function groupsFor(item: { title: string; prompt: string; tags: string[] }) {
  const text = `${item.title}\n${item.prompt}`.replace(/[\uE000-\uE007]/g,'');
  const matches = rules.filter(rule => rule.pattern.test(text)).map(rule => rule.key);
  return [...(matches.length ? matches : [miscellaneous.key]), ...item.tags.map(tag => `tag:${tag}`)];
}

export async function groupOptions(env: Env) {
  const source = await notion(env, `data_sources/${env.NOTION_DATA_SOURCE}`);
  const tags: string[] = (source.properties?.Tags?.multi_select?.options ?? [])
    .map((option: { name: string }) => option.name)
    .filter((name: string) => name !== reviewFlag);
  return { suggested: suggestedGroups, tags };
}

export async function libraryPage(env: Env, after?: string) {
  const page = await notion(env, `data_sources/${env.NOTION_DATA_SOURCE}/query`, 'POST', {
    page_size: 100,
    ...(after ? {start_cursor: after} : {}),
    sorts: [{property:'Card', direction:'ascending'}],
  });
  return {
    cards: page.results.filter((item: { object: string }) => item.object === 'page').map((item: unknown) => {
      const entry = card(item);
      const keys = groupsFor(entry);
      return {...entry, groups: suggestedGroups.filter(group => keys.includes(group.key)).map(group => group.label)};
    }),
    cursor: page.has_more ? page.next_cursor : null,
  };
}

export async function updateCardTags(env: Env, input: {cardId?: unknown; version?: unknown; tags?: unknown}) {
  if (!Array.isArray(input.tags)) throw new HttpError(400, 'Tags must be a list.');
  return updateCard(env, {cardId: input.cardId, version: input.version, tags: input.tags});
}

export async function updateCard(env: Env, input: {
  cardId?: unknown; version?: unknown; tags?: unknown; title?: unknown; prompt?: unknown; answer?: unknown; importance?: unknown; issueNote?: unknown;
}, citation?:{label:string;href:string}) {
  const {cardId, version, tags} = input;
  const note=input.issueNote??'';
  if(typeof note!=='string'||note.length>2000)throw new HttpError(400,'Use up to 2,000 characters for your note.');
  if (typeof cardId !== 'string' || !/^[\da-f-]{36}$/i.test(cardId) || typeof version !== 'string') {
    throw new HttpError(400, 'Invalid card or version.');
  }
  if (tags !== undefined && (!Array.isArray(tags) || tags.length > 30 ||
      tags.some(tag => typeof tag !== 'string' || !tag.trim() || tag.length > 100 || tag.includes(',')))) {
    throw new HttpError(400, 'Enter up to 30 tags, each 100 characters or fewer.');
  }
  const properties: Record<string, unknown> = {};
  if (input.importance !== undefined) {
    if (!isImportance(input.importance)) throw new HttpError(400, 'Choose High, Medium, or Low importance.');
    properties.Importance = {select:{name:input.importance}};
  }
  for (const [key, property, type, value] of [
    ['title', 'Card', 'title', input.title],
    ['prompt', 'Prompt', 'rich_text', input.prompt],
    ['answer', 'Answer', 'rich_text', input.answer],
  ] as const) {
    if (value === undefined) continue;
    if (typeof value !== 'string' || value.length > 2000 || (key === 'title' && !value.trim())) {
      throw new HttpError(400, 'A title is required. Each text field can contain up to 2,000 characters.');
    }
    properties[property] = {[type]: type==='rich_text' ? richPieces(value) : value ? [{type:'text', text:{content:value}}] : []};
  }
  if (Array.isArray(tags)) {
    const names = [...new Set<string>(tags.map(tag => tag.trim()))];
    properties.Tags = {multi_select: names.map(name => ({name}))};
  }
  if (!Object.keys(properties).length) throw new HttpError(400, 'No card changes to save.');
  const path = `pages/${cardId}`;
  const page = await notion(env, path);
  if (page.parent?.data_source_id !== env.NOTION_DATA_SOURCE || page.archived || page.in_trash) {
    throw new HttpError(404, 'Card is not in this database.');
  }
  if (page.last_edited_time !== version) throw new HttpError(409, 'This card changed. Refresh before editing it again.');
  const pending = await env.DB.prepare("SELECT id FROM reviews WHERE card_id=? AND state='pending'").bind(cardId).first();
  if (pending) throw new HttpError(409, 'This card has a pending review. Finish syncing before editing it.');
  if (typeof input.answer === 'string') {
    const {sources} = answerParts(page.properties?.Answer?.rich_text);
    if(citation && !sources.some(s=>s.href===citation.href))sources.unshift(citation);
    if (sources.length) {
      const piece = (content: string, url?: string) => ({
        type:'text', text:{content, ...(url ? {link:{url}} : {})},
      });
      properties.Answer = { rich_text: [
        ...richPieces(input.answer), piece('\n\nSources: '),
        ...sources.flatMap(({label, href}, index) => [
          ...(index ? [piece(' · ')] : []), piece(label, href),
        ]),
      ] };
    }
  }
  const updated = card(await notion(env, path, 'PATCH', {properties}));
  if (Array.isArray(tags)) {
    const wasFlagged=card(page).tags.includes(reviewFlag);
    if(!wasFlagged && updated.tags.includes(reviewFlag)) await queueCheck(env,updated,note.trim());
    if(wasFlagged && !updated.tags.includes(reviewFlag)) await closeChecks(env,updated.id);
  }
  const keys = groupsFor(updated);
  return {...updated, groups: suggestedGroups.filter(group => keys.includes(group.key)).map(group => group.label)};
}
