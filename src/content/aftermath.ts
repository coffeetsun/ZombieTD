import type { PieceId } from './furniture.ts';
import type { Story } from './outbreak.ts';
import type { AftermathId } from './pieces/aftermath.ts';

/** What was left lying since the morning it began, by what happened there. */
export interface Left {
  piece: AftermathId;
  /** So many for each ten square metres of a room, and the most in one of up to 60 m²: a larger one may hold more by its size. */
  each: number;
  most: number;
}
const left = (piece: AftermathId, each: number, most = 2): Left => ({ piece, each, most });

/** In rooms: of a building whose people had this happen to them, or of one home. */
export const LEFT_IN: Readonly<Record<Story, readonly Left[]>> = {
  none: [],
  early: [],
  shut: [],
  /** Somebody grabbed what they could and ran. */
  hurry: [left('chair-fallen', 0.08, 1), left('papers-strewn', 0.05), left('shoe-lost', 0.05, 1), left('coffee-spilt', 0.05, 1), left('bag-lost', 0.035, 1), left('phone-lost', 0.03, 1), left('cap-lost', 0.02, 1)],
  /** Somebody turned behind the door. */
  turned: [left('stain-drops', 0.13), left('stain-pool', 0.06, 1), left('stain-smear', 0.03, 1), left('chair-fallen', 0.025, 1), left('stain-steps', 0.05, 1), left('glass-strewn', 0.035, 1), left('papers-strewn', 0.03, 1), left('shoe-lost', 0.03, 1)],
  died: [left('stain-pool', 0.1, 14), left('stain-drops', 0.13, 18), left('stain-smear', 0.05, 8), left('stain-steps', 0.05, 8), left('bag-lost', 0.05, 8), left('shoe-lost', 0.05, 8), left('shopping-lost', 0.03, 5), left('chair-fallen', 0.02, 3), left('papers-strewn', 0.05, 7), left('phone-lost', 0.04, 6), left('glass-strewn', 0.03, 5), left('cap-lost', 0.03, 5), left('coffee-spilt', 0.025, 5)],
};
/** In a home it is all closer together. */
export const LEFT_AT_HOME: Readonly<Partial<Record<Story, readonly Left[]>>> = {
  hurry: [left('chair-fallen', 0.12, 1), left('papers-strewn', 0.08, 1), left('shoe-lost', 0.1, 1), left('coffee-spilt', 0.07, 1), left('bag-lost', 0.05, 1), left('cap-lost', 0.04, 1), left('phone-lost', 0.04, 1)],
  turned: [left('stain-drops', 0.3), left('stain-pool', 0.14, 1), left('stain-smear', 0.06, 1), left('stain-steps', 0.08, 1), left('chair-fallen', 0.16, 1), left('glass-strewn', 0.06, 1), left('shoe-lost', 0.05, 1), left('papers-strewn', 0.04, 1)],
};
/** On one floor at most. */
export const MOST_ON_FLOOR = 170;

/**
 * In streets: `hurt` for each who was bitten, died or turned on that stretch, `ran` for each who came by there on the
 * way out, up to `most` of them on it.
 */
export const LEFT_IN_STREET: readonly { piece: AftermathId; hurt: number; ran: number; most: number }[] = [
  { piece: 'stain-pool', hurt: 0.3, ran: 0, most: 7 },
  { piece: 'stain-drops', hurt: 0.34, ran: 0, most: 8 },
  { piece: 'stain-smear', hurt: 0.12, ran: 0, most: 4 },
  { piece: 'stain-steps', hurt: 0.12, ran: 0, most: 4 },
  { piece: 'bag-lost', hurt: 0.06, ran: 0.05, most: 4 },
  { piece: 'shoe-lost', hurt: 0.05, ran: 0.05, most: 4 },
  { piece: 'shopping-lost', hurt: 0.03, ran: 0.03, most: 3 },
  { piece: 'papers-strewn', hurt: 0.02, ran: 0.05, most: 4 },
  { piece: 'phone-lost', hurt: 0.03, ran: 0.03, most: 3 },
  { piece: 'cap-lost', hurt: 0.03, ran: 0.02, most: 3 },
  { piece: 'glass-strewn', hurt: 0.03, ran: 0.02, most: 3 },
  { piece: 'coffee-spilt', hurt: 0.02, ran: 0.04, most: 3 },
];

/** In each car of a train that people ran out of, `few` things to `many`, and what they are. Where nobody ran there is nothing: it stands as it always does. */
export const LEFT_IN_CAR: Readonly<Partial<Record<Story, { few: number; many: number; of: readonly PieceId[] }>>> = (() => {
  const lost: PieceId[] = ['bag-lost', 'suitcase', 'shopping-lost', 'bag-lost', 'suitcase', 'papers-strewn', 'coffee-spilt', 'shoe-lost', 'cap-lost', 'phone-lost'];
  const hurt: PieceId[] = [...lost, 'stain-drops', 'stain-drops', 'stain-smear'];
  return { hurry: { few: 1, many: 4, of: lost }, turned: { few: 2, many: 5, of: hurt }, died: { few: 3, many: 6, of: hurt } };
})();
