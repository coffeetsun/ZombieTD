import { pieceOf, type PieceId } from '../furniture.ts';

/**
 * How rooms are furnished, as data: a pattern is a short list of sets, and a set is a few pieces that stand together,
 * with a rule for where it goes. `src/sim/building/furnish.ts` finds the places.
 */

/** What a room is, for whoever furnishes it: uses of plans, with bedrooms told apart by who sleeps there, and shops by what they sell. */
export type Role =
  | 'living' | 'open' | 'studio' | 'bedsit' | 'bedroom' | 'child' | 'kitchen' | 'bath' | 'wc' | 'dining' | 'study' | 'utility'
  | 'closet' | 'entry' | 'landing' | 'balcony' | 'cellar' | 'corridor' | 'lobby' | 'store'
  | 'washing' | 'cycles' | 'lockers' | 'plant' | 'residents' | 'refuse';

/**
 * Where a set goes: along any wall, into a corner, along a wall without glass, before glass, against the wall that
 * the set before it looks at, beside a door, or free in the middle.
 */
export type At = 'wall' | 'corner' | 'blank' | 'glass' | 'facing' | 'door' | 'middle';

/** One piece of a set. `u` goes along the wall and `v` away from it, to the middle of the piece. */
export interface Part {
  piece: PieceId;
  u: number;
  v: number;
  /** Quarter turns. 0 has its back to the wall. */
  turn: 0 | 1 | 2 | 3;
  /** Metres over the floor, when it does not stand on it or hang at its own height. */
  y?: number;
  /** The set is as good without it. */
  may?: boolean;
}

export interface Group {
  at: At;
  /** Ways to make it, the best first: whichever finds a place. */
  ways: readonly (readonly Part[])[];
  /** The pattern is as good without it. */
  may?: boolean;
}

/** Rows of the same things in the open floor, straight and side by side, with a way around each end of every one. */
export interface Rows {
  /** What a row is made of, piece after piece: each a set around its own middle, `u` along the row. */
  units: readonly (readonly Part[])[];
  /** Metres of free floor between two rows, and between a row and whatever stands at a wall. */
  aisle: number;
  /** The same at the ends of rows. As wide as an aisle when it is left out. */
  end?: number;
  /** Metres behind the door that stay free of rows. */
  front?: number;
  /** After so many metres a row is broken by a way through. */
  gap?: number;
  most?: number;
  /** Whether rows lead away from the door, lie across the way in, or go along the room. */
  lie?: 'in' | 'across' | 'long';
}

export type Who = 'one' | 'couple' | 'family' | 'old' | 'sharers';
export interface Pattern {
  name: string;
  groups: readonly Group[];
  /** They come after everything else, in what is left of the middle. */
  rows?: Rows;
  /** Square metres of rooms that it is for. */
  size?: readonly [from: number, to: number];
  /** Only for these people. */
  who?: readonly Who[];
  /** Only in homes of this age. */
  era?: 'old' | 'new';
}

export const wide = (id: PieceId): number => pieceOf(id).size[0];
export const deep = (id: PieceId): number => pieceOf(id).size[1];
/** Between pieces that stand side by side. */
export const GAP = 0.02;

/** One piece with its back to the wall. */
export const one = (piece: PieceId): Part[] => [{ piece, u: 0, v: deep(piece) / 2, turn: 0 }];
/** Pieces side by side along the wall. One with a `?` may be missing. */
export function row(...names: (PieceId | `${PieceId}?`)[]): Part[] {
  const ids = names.map((n) => n.replace('?', '') as PieceId);
  let u = -ids.reduce((s, id) => s + wide(id), 0) / 2;
  return ids.map((piece, i) => {
    const part: Part = { piece, u: u + wide(piece) / 2, v: deep(piece) / 2, turn: 0, ...(names[i]?.endsWith('?') ? { may: true } : {}) };
    u += wide(piece) + 0.004;
    return part;
  });
}
export const with_ = (parts: readonly Part[], ...more: readonly Part[]): Part[] => [...parts, ...more];
export const may = (part: Part): Part => ({ ...part, may: true });

/** A bed with its head to the wall, and things on both sides of it. */
export function bed(piece: PieceId, left: PieceId | null = 'bedside', right: PieceId | null = left): Part[] {
  const side = (id: PieceId, way: 1 | -1): Part => may({ piece: id, u: way * (wide(piece) / 2 + wide(id) / 2 + 0.04), v: deep(id) / 2, turn: 0 });
  return [...one(piece), ...(left ? [side(left, -1)] : []), ...(right ? [side(right, 1)] : [])];
}
/** A bed with its long side to the wall. */
export const along = (piece: PieceId, ...more: Part[]): Part[] => [{ piece, u: 0, v: wide(piece) / 2 + 0.01, turn: 1 }, ...more];

/** A table with chairs. `back` is how far it stands off the wall; `sides` counts chairs before, behind, left and right of it. */
export function table(piece: PieceId, chair: PieceId, sides: readonly [front: number, back: number, left: number, right: number], v0 = 0): Part[] {
  const [w, d] = [wide(piece), deep(piece)];
  const [cw, cd] = [wide(chair), deep(chair)];
  const v = v0 + d / 2 + (sides[1] > 0 ? cd + GAP : 0);
  const out: Part[] = [{ piece, u: 0, v, turn: 0 }];
  const inRow = (n: number, i: number): number => (n === 1 ? 0 : ((i + 0.5) / n - 0.5) * Math.max(w - 0.1, n * (cw + 0.06)));
  for (let i = 0; i < sides[0]; i++) out.push(may({ piece: chair, u: inRow(sides[0], i), v: v + d / 2 + cd / 2 + GAP, turn: 2 }));
  for (let i = 0; i < sides[1]; i++) out.push(may({ piece: chair, u: inRow(sides[1], i), v: v - d / 2 - cd / 2 - GAP, turn: 0 }));
  if (sides[2]) out.push(may({ piece: chair, u: -(w / 2 + cd / 2 + GAP), v, turn: 3 }));
  if (sides[3]) out.push(may({ piece: chair, u: w / 2 + cd / 2 + GAP, v, turn: 1 }));
  return out;
}

/** Somewhere to sit with a low table before it, a rug under it, and what stands at its ends. */
export function sitting(sofa: PieceId, low: PieceId | null, ends: readonly (PieceId | null)[] = [], rug: PieceId | null = 'rug'): Part[] {
  const [w, d] = [wide(sofa), deep(sofa)];
  const out = one(sofa);
  if (low) out.push(may({ piece: low, u: 0, v: d + 0.36 + deep(low) / 2, turn: 0 }));
  if (rug) out.push(may({ piece: rug, u: 0, v: d + 0.2 + deep(rug) / 2, turn: 0 }));
  ends.forEach((id, i) => {
    if (id) out.push(may({ piece: id, u: (i === 0 ? -1 : 1) * (w / 2 + wide(id) / 2 + 0.05), v: deep(id) / 2, turn: 0 }));
  });
  return out;
}
/** A chair that stands beside the low table and looks across it. */
export const across = (chair: PieceId, sofa: PieceId, side: 1 | -1): Part =>
  may({ piece: chair, u: side * (wide(sofa) / 2 + 0.35), v: deep(sofa) + 0.62, turn: side > 0 ? 1 : 3 });
/** A desk with its chair before it, and something on it. */
export const working = (desk: PieceId, chair: PieceId, on: PieceId | null = 'computer'): Part[] => [
  ...one(desk),
  may({ piece: chair, u: 0, v: deep(desk) + deep(chair) / 2 + 0.02, turn: 2 }),
  ...(on ? [may({ piece: on, u: 0, v: deep(on) / 2 + 0.05, turn: 0, y: pieceOf(desk).top ?? 0.75 })] : []),
];
/** Worktops with cupboards over them. */
export const under = (parts: readonly Part[], over: PieceId = 'wall-cupboard'): Part[] => [
  ...parts,
  ...parts.filter((p) => p.piece === 'worktop' || p.piece === 'washer').map((p): Part => ({ piece: over, u: p.u, v: deep(over) / 2, turn: 0, may: true })),
  ...parts.filter((p) => p.piece === 'hob').map((p): Part => ({ piece: 'hood', u: p.u, v: deep('hood') / 2, turn: 0, may: true })),
];

export const g = (at: At, ...ways: (readonly Part[])[]): Group => ({ at, ways });
export const maybe = (at: At, ...ways: (readonly Part[])[]): Group => ({ at, ways, may: true });

/** Two of a thing back to back, for a row in the open. */
export const back = (id: PieceId): Part[] => [{ piece: id, u: 0, v: deep(id) / 2 + 0.01, turn: 0 }, { piece: id, u: 0, v: -deep(id) / 2 - 0.01, turn: 2 }];
export const single = (id: PieceId): Part[] => [{ piece: id, u: 0, v: 0, turn: 0 }];
/** As many as fit side by side. */
export const run = (id: PieceId, most: number): Part[][] => Array.from({ length: most }, (_, i) => row(...Array.from({ length: most - i }, () => id)));
