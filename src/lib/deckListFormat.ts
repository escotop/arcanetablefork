import { CardEntry, DetailedCardEntry } from './constants';
import { formatDeckListCustomArtSuffix } from './deckListCustomArt';

export function getCardCollectorNumber(card: CardEntry | DetailedCardEntry) {
  return (
    card.collector_number ??
    (card as DetailedCardEntry).detail?.collector_number ??
    undefined
  );
}

export function getCardSetCode(card: CardEntry | DetailedCardEntry) {
  return card.set ?? (card as DetailedCardEntry).detail?.set ?? undefined;
}

export function formatDeckListLine(card: CardEntry | DetailedCardEntry) {
  const parts = [`${card.qty}`, card.name];
  const set = getCardSetCode(card);
  if (set) parts.push(`[${set}]`);
  const collectorNumber = getCardCollectorNumber(card);
  // A collector number only identifies a printing together with its set.
  if (set && collectorNumber) parts.push(`#${collectorNumber}`);
  if (card.customArtUrl?.trim()) {
    parts.push(formatDeckListCustomArtSuffix(card.customArtUrl).trimStart());
  }
  return parts.join(' ');
}

export function formatDeckPlainListLine(card: CardEntry | DetailedCardEntry) {
  return `${card.qty} ${card.name}`;
}

export function formatDeckExportContent(deck: {
  cards: Record<string, DetailedCardEntry>;
  sideboard?: Record<string, DetailedCardEntry>;
}): string {
  let mainLines = Object.values(deck.cards)
    .filter(card => card.qty)
    .map(card => formatDeckListLine(card));

  const sideboardLines = Object.values(deck.sideboard ?? {})
    .filter(card => card.qty)
    .map(card => formatDeckListLine(card));

  if (sideboardLines.length > 0) {
    mainLines = [...mainLines, '', 'SIDEBOARD:', ...sideboardLines];
  }

  return mainLines.join('\n');
}

export function formatDeckPlainExportContent(deck: {
  cards: Record<string, DetailedCardEntry>;
  sideboard?: Record<string, DetailedCardEntry>;
}): string {
  let mainLines = Object.values(deck.cards)
    .filter(card => card.qty)
    .map(card => formatDeckPlainListLine(card));

  const sideboardLines = Object.values(deck.sideboard ?? {})
    .filter(card => card.qty)
    .map(card => formatDeckPlainListLine(card));

  if (sideboardLines.length > 0) {
    mainLines = [...mainLines, '', 'SIDEBOARD:', ...sideboardLines];
  }

  return mainLines.join('\n');
}
