import type { Piece } from '../pieces/kit.ts';

/** The share of a piece's box that things can lie in, by what it is: the drawers of a desk are little of it, the shelves of a cupboard most. */
const SHARE: Readonly<Partial<Record<Piece['is'], number>>> = { storage: 0.45, fridge: 0.55, sink: 0.4, cooker: 0.3, table: 0.12, counter: 0.3, till: 0.12, machine: 0.2, screen: 0.12, engine: 0.05, seat: 0.1, bed: 0.1 };
/** Bags and sacks are nothing but room, and rails need the air around what hangs there. */
const OWN: readonly (readonly [RegExp, number])[] = [[/^(suitcase|school-bag|bags-shop|bags|laundry-basket|box|boxes|parcels|cage)/, 0.7], [/^(rail|garment|coat|robe|wall-)/, 0.35], [/^(water-jugs|cage)/, 0.8], [/^microwave/, 0.4], [/^board-key|^first-aid/, 0.5]];
const [LEAST, MOST] = [6, 6000];

/** Litres that go into a piece of furniture. */
export function litresOf(name: string, { is, size: [w, d, h] }: Pick<Piece, 'is' | 'size'>): number {
  const share = OWN.find(([n]) => n.test(name))?.[1] ?? SHARE[is] ?? 0.2;
  return Math.max(LEAST, Math.min(MOST, Math.round(w * d * h * 1000 * share)));
}

/** A car's boot and the box before the seat beside the driver, by the shape of the body. */
export const BOOTS: Readonly<Record<string, number>> = { saloon: 420, hatchback: 300, boxy: 180, tall: 480, van: 900, estate: 520 };
export const GLOVEBOX = 9;

/** Seconds that a search takes: what lies in a drawer is seen sooner than what stands in a rack. */
const [AT_ONCE, A_LITRE, LONGEST] = [1.4, 0.006, 7];
export const searchSeconds = (litres: number): number => Math.min(LONGEST, AT_ONCE + litres * A_LITRE);
