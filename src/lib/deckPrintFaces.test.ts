import { expect, test, vi } from 'vitest';
import type { DetailedCardEntry } from './constants';
import { expandDeckForPrint } from './deckPrint';

// card.ts pulls in the UI; this mirrors its image lookup, which falls back to the
// card's own image when a face has none.
vi.mock('./card', () => ({
  getPrintCardImage: (card: DetailedCardEntry, face = 0) =>
    (card.detail?.card_faces?.[face]?.image_uris ?? card.detail?.image_uris)?.png,
}));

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
