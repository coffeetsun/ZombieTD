import type { ShelfKind } from '../../../content/pieces/shelves.ts';
import { SHELF_KINDS, type SHELVES } from '../../../content/pieces/shelves.ts';
import type { GoodsPicture } from '../pictures/goods.ts';
import type { Build } from './kit.ts';

/** Which of the three fronts of its goods a tier shows, by the piece's finish: so no two side by side are the same. */
const at = (kind: ShelfKind, n: number): GoodsPicture => `${kind}-${((n % 3) + 1) as 1 | 2 | 3}`;

/** Two tiers, the upper one further back, so that from above one sees what lies on the lower. */
const low = (kind: ShelfKind): Build => (s, w, d, h, f) => {
  const [side, step, back] = [w / 2, 0.74, -d / 2];
  s.box(back, 0, -side, d / 2 - 0.03, 0.08, side, { all: 'black', top: null });
  s.box(back, 0.08, -side + 0.01, d / 2, step, side - 0.01, { all: 'paint', front: at(kind, f), top: `${kind}-ledge` });
  return s.box(back, step, -side + 0.01, d / 2 - 0.13, h, side - 0.01, { all: 'paint', front: at(kind, f + 1), top: `${kind}-ledge` });
};
/** Three tiers against a wall. */
const high = (kind: ShelfKind): Build => (s, w, d, h, f) => {
  const [side, back] = [w / 2, -d / 2];
  s.box(back, 0, -side, d / 2 - 0.03, 0.08, side, { all: 'black', top: null });
  s.box(back, 0.08, -side + 0.01, d / 2, 0.74, side - 0.01, { all: 'paint', front: at(kind, f + 2), top: `${kind}-ledge` });
  s.box(back, 0.74, -side + 0.01, d / 2 - 0.12, 1.4, side - 0.01, { all: 'paint', front: at(kind, f), top: null });
  return s.box(back, 1.4, -side + 0.01, d / 2 - 0.12, h, side - 0.01, { all: 'paint', front: at(kind, f + 1), top: `${kind}-ledge` });
};

export const SHELF_MODELS = Object.fromEntries(SHELF_KINDS.flatMap((kind) => [[`shelf-${kind}`, low(kind)], [`wall-${kind}`, high(kind)]])) as Record<keyof typeof SHELVES, Build>;
