import { expect, test, vi } from 'vitest';
import type { DetailedCardEntry } from './constants';
import { expandDeckForPrint } from './deckPrint';

// card.ts pulls in the UI; this mirrors its image lookup, which falls back to the
// card's own image when a face has none.
vi.mock('./card', () => {
  const resolveImageUrl = (uris?: { png?: string }) => uris?.png;
  return {
    resolveImageUrl,
    getPrintCardImage: (card: DetailedCardEntry, face = 0) =>
      resolveImageUrl(card.detail?.card_faces?.[face]?.image_uris) ??
      resolveImageUrl(card.detail?.image_uris),
  };
});

const uris = (name: string) => ({ png: `https://cards.scryfall.io/png/${name}.png` });

test('split cards like Life // Death print as one card', () => {
  const lifeDeath = {
    name: 'Life // Death',
    qty: 2,
    detail: {
      image_uris: uris('life-death'),
      card_faces: [{ name: 'Life' }, { name: 'Death' }],
    },
  } as unknown as DetailedCardEntry;

  const slots = expandDeckForPrint([lifeDeath]);
  expect(slots).toHaveLength(2);
  expect(slots.every((slot) => slot.name === 'Life // Death')).toBe(true);
});

test('prepare cards imported with empty face images print as one card', () => {
  // Deck import maps a face without images to image_uris: {}.
  const sanguinist = {
    name: 'Stensian Sanguinist // Exsanguinate',
    qty: 1,
    detail: {
      image_uris: uris('stensian-sanguinist'),
      card_faces: [
        { name: 'Stensian Sanguinist', image_uris: {} },
        { name: 'Exsanguinate', image_uris: {} },
      ],
    },
  } as unknown as DetailedCardEntry;

  expect(expandDeckForPrint([sanguinist])).toHaveLength(1);
});

test('transform cards print both faces', () => {
  const delver = {
    name: 'Delver of Secrets // Insectile Aberration',
    qty: 1,
    detail: {
      card_faces: [
        { name: 'Delver of Secrets', image_uris: uris('delver-front') },
        { name: 'Insectile Aberration', image_uris: uris('delver-back') },
      ],
    },
  } as unknown as DetailedCardEntry;

  const slots = expandDeckForPrint([delver]);
  expect(slots.map((slot) => slot.name)).toEqual(['Delver of Secrets', 'Insectile Aberration']);
  expect(slots[0].imageUrl).not.toBe(slots[1].imageUrl);
});
