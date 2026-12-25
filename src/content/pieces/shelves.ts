import type { Goods } from '../goods.ts';
import { type Piece, store } from './kit.ts';

/**
 * Shelves of a shop: what is on them is what tells one shop from another. Of each kind there is one as high as a
 * shoulder, for the middle of a room, and one for a wall.
 */
const SHELF_GOODS = {
  snacks: 'food',
  cups: 'food',
  tins: 'food',
  drinks: 'drink',
  spirits: 'drink',
  bread: 'food',
  household: 'home',
  cosmetics: 'home',
  medicine: 'medicine',
  toys: 'home',
  sacks: 'home',
  gifts: 'home',
  ceramics: 'home',
  kits: 'home',
  media: 'electronics',
  appliances: 'electronics',
  paper: 'home',
  magazines: 'books',
  novels: 'books',
  tools: 'tools',
  paint: 'tools',
  parts: 'tools',
  shoes: 'clothes',
  folded: 'clothes',
  files: 'records',
  cartons: 'home',
  linen: 'clothes',
} as const satisfies Record<string, Goods>;
export type ShelfKind = keyof typeof SHELF_GOODS;
export const SHELF_KINDS = Object.keys(SHELF_GOODS) as ShelfKind[];

/**
 * Boards of wood under these, and painted steel under the others. Each colour comes three times, because a finish is also
 * which of three lots of things lie there: a shop has one colour, and no two shelves alike.
 */
const ON_WOOD: ReadonlySet<ShelfKind> = new Set<ShelfKind>(['spirits', 'bread', 'gifts', 'ceramics', 'novels', 'folded', 'magazines', 'shoes']);
export const LOTS = 3;
const thrice = (...list: string[]): string[] => list.flatMap((f) => Array.from({ length: LOTS }, () => f));
const [STEEL, BOARDS] = [thrice('paint 2', 'metal 3', 'plaster 3', 'tile 3', 'metal 1'), thrice('wood 2', 'plaster 2', 'wood 1', 'paint 2', 'earth 3')];

type Shelves = Record<`shelf-${ShelfKind}` | `wall-${ShelfKind}`, Piece>;
export const SHELVES = Object.fromEntries(SHELF_KINDS.flatMap((kind) => {
  const finishes = ON_WOOD.has(kind) ? BOARDS : STEEL;
  return [
    [`shelf-${kind}`, store(1, 0.44, 1.46, 'own', finishes, { goods: SHELF_GOODS[kind] })],
    [`wall-${kind}`, store(1, 0.4, 2.05, 'own', finishes, { goods: SHELF_GOODS[kind] })],
  ];
})) as Shelves;
