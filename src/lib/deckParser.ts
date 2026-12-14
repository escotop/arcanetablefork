import * as a from 'arcsecond';
import type { CardEntry } from './constants';
import { stripDeckListCustomArt } from './deckListCustomArt';

const SECTION_COMMANDER = /^commander$/i;
const SECTION_DECK = /^deck$/i;
const SECTION_SIDEBOARD = /^sideboard:?$/i;

const cardCategory = (open, close) =>
  a
    .sequenceOf([
      a.choice([a.char(open), a.char(',')]),
      a.everyCharUntil(a.choice([a.char(','), a.char(close)])),
    ])
    .map(r => r?.[1]);

export const cardCategories = (open, close) =>
  a.sequenceOf([a.many1(cardCategory(open, close)), a.char(close)]).map(r => r?.[0]);

const inlineWhitespace = a.regex(/^[ \t]*/);

const collectorNumber = a
  .sequenceOf([
    inlineWhitespace,
    a.possibly(a.char('#')),
    a.regex(/^[0-9]+[a-z]*/i),
  ])
  .map(r => r?.[2]?.toLowerCase() || undefined);

function extractCollectorNumber(segment?: string | null) {
  if (!segment) return undefined;
  const match = segment.match(
    /(?:^|\))\s*#?\s*([0-9]+[a-z]*)(?:\s*\*[A-Za-z]+\*)?(?=\s*$)/i,
  );
  return match?.[1]?.toLowerCase();
}

function normalizeSetCode(set?: string) {
  if (!set) return undefined;
  const trimmed = set.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes(':')) {
    return trimmed.split(':')[0].toLowerCase();
  }
  return trimmed.toLowerCase();
}

export const card = a
  .sequenceOf([
    a.possibly(a.digits),
    a.possibly(a.char('x')),
    a.everyCharUntil(a.choice([a.char('('), a.char('\n'), a.char('['), a.char('<'), a.endOfInput])),
    a.possibly(
      a.sequenceOf([a.char('('), a.everyCharUntil(a.char(')')), a.char(')')]),
    ).map(r => r?.[1]),
    a.everyCharUntil(a.choice([a.char('['), a.char('\n'), a.char('<'), a.endOfInput])),

    a.possibly(cardCategories('<', '>')),
    a.everyCharUntil(a.choice([a.char('['), a.char('\n'), a.endOfInput])),
    a.possibly(cardCategories('[', ']')),
    a.possibly(collectorNumber),
  ])
  .map(([rawQty, _, name, parenSet, afterParen, cats1, betweenAngles, categories, trailingCollector]) => {
    let set = parenSet;
    let resolvedCategories = categories;
    if (categories?.length === 1 && !set) {
      set = categories[0];
      resolvedCategories = cats1 || [];
    }

    const setCollector = set?.includes(':') ? set.split(':') : undefined;
    if (setCollector?.length === 2) {
      set = setCollector[0];
    }

    const collector_number =
      extractCollectorNumber(afterParen) ||
      trailingCollector ||
      (setCollector?.length === 2 ? setCollector[1] : undefined);

    // "Sol Ring #499" with no set: a bare collector number is not part of the name
    // (older deck editor exports wrote it this way).
    let cardName = name.trim();
    const bareCollector = cardName.match(/\s+#[0-9]+[a-z]*$/i);
    if (bareCollector) cardName = cardName.slice(0, bareCollector.index).trimEnd();

    let qty = parseInt(rawQty, 10);
    return {
      qty: isNaN(qty) ? 1 : qty,
      name: cardName,
      set: normalizeSetCode(set),
      categories: resolvedCategories,
      collector_number: collector_number || undefined,
    };
  });

const comment = a
  .sequenceOf([a.str('//'), a.everyCharUntil(a.choice([a.char('\n'), a.endOfInput]))])
  .map(r => null);

const barComment = a
  .sequenceOf([a.str('=='), a.everyCharUntil(a.choice([a.char('\n'), a.endOfInput]))])
  .map(r => null);

export const deck = a
  .many(
    a
      .sequenceOf([
        a.optionalWhitespace,
        a.choice([comment, barComment, card]),
        a.everyCharUntil(a.choice([a.char('\n'), a.endOfInput])),
        a.optionalWhitespace,
      ])
      .map(r => r?.[1]),
  )
  .map(r => r.filter(Boolean));

function isCommentLine(trimmed: string) {
  return trimmed.startsWith('//') || trimmed.startsWith('==');
}

/** Moxfield and similar exports use this placeholder when a slot has custom art only. */
function isImportPlaceholderEntry(entry: Pick<CardEntry, 'name' | 'set' | 'collector_number' | 'id'>) {
  const name = entry.name.trim().toLowerCase();
  return name === 'custom card' && !entry.set && !entry.collector_number && !entry.id;
}

export interface ParsedImportedCardList {
  cards: CardEntry[];
  sideboard: CardEntry[];
  inPlayIndices: number[];
}

export function parseImportedCardList(cardList: string): ParsedImportedCardList {
  const cards: CardEntry[] = [];
  const sideboard: CardEntry[] = [];
  const inPlayIndices: number[] = [];
  let markNextInPlay = false;
  let section: 'deck' | 'sideboard' | 'done' = 'deck';

  for (const rawLine of cardList.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (section === 'sideboard') {
        section = 'done';
      }
      continue;
    }

    if (section === 'done') continue;

    if (isCommentLine(trimmed)) continue;

    if (SECTION_SIDEBOARD.test(trimmed)) {
      section = 'sideboard';
      markNextInPlay = false;
      continue;
    }

    if (section === 'deck') {
      if (SECTION_DECK.test(trimmed)) continue;

      if (SECTION_COMMANDER.test(trimmed)) {
        markNextInPlay = true;
        continue;
      }
    }

    const { line, customArtUrl } = stripDeckListCustomArt(rawLine);
    const parsed = card.run(line).result;
    if (!parsed?.name?.length) continue;
    if (isImportPlaceholderEntry(parsed as CardEntry)) continue;

    const entry = { ...(parsed as CardEntry), customArtUrl } as CardEntry;

    if (section === 'sideboard') {
      sideboard.push(entry);
      continue;
    }

    if (markNextInPlay) {
      inPlayIndices.push(cards.length);
      markNextInPlay = false;
    }

    cards.push(entry);
  }

  return { cards, sideboard, inPlayIndices };
}
