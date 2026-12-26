import type { Goods } from '../goods.ts';

/**
 * Everything that stands, lies or hangs in rooms. Sizes are metres: how wide it is, how deep from its back to its
 * front, and how high. A piece is drawn once and worn in one of its finishes: colours of the palette, by ramp and step.
 */
export type Is = 'bed' | 'storage' | 'seat' | 'table' | 'cooker' | 'fridge' | 'sink' | 'toilet' | 'bath' | 'screen' | 'light' | 'decor' | 'till' | 'counter' | 'machine' | 'engine' | 'wall';

/** What a home chooses its colours for, so that its things go together. `own` is chosen piece by piece, and `room` is one for all such things in a room. */
export type Wears = 'wood' | 'cloth' | 'paint' | 'room' | 'own';

export interface Piece {
  size: readonly [wide: number, deep: number, high: number];
  is: Is;
  /** There can be things in it. Later parts of the game search these. */
  holds: boolean;
  /** What is in it, for as long as nobody has been there. */
  goods: Goods;
  /** Where somebody has to be able to stand to use it: right before it, on any side of it, or nowhere. */
  stand: 'front' | 'any' | null;
  wears: Wears;
  /** Colours of the palette: a ramp and a place in it. */
  finishes: readonly string[];
  /** Metres over the floor, for what hangs on a wall. */
  hangs?: number;
  /** Small things can lie on it, at this height. */
  top?: number;
  /** It lies flat on the floor, and other things may stand on it. */
  flat?: boolean;
  /** It is small enough to lie on something else. */
  small?: boolean;
  /** It hangs before glass, as only curtains do. */
  drape?: boolean;
  /** It is meant to be seen from the street, and stands behind the glass of a shop. */
  show?: boolean;
  /** It hangs from the ceiling and needs no wall. */
  hung?: boolean;
  /** Metres to its left and right that no other such thing comes into. */
  apart?: number;
  /** Somebody left it on: it shines at night whether or not a lamp burns in the room. */
  on?: boolean;
}

export const WOOD = ['wood 2', 'wood 1', 'plaster 2', 'earth 3'] as const;
export const PAINTED = ['paint 2', 'tile 2', 'plaster 3', 'metal 2'] as const;
export const CLOTH = ['blue 1', 'red 1', 'green 1', 'plaster 2', 'glass 2', 'yellow 1'] as const;
export const PALE = ['paint 2', 'tile 3', 'plaster 3'] as const;
export const STEEL = ['metal 3', 'metal 1'] as const;
export const BRIGHT = ['red 1', 'blue 2', 'yellow 1', 'green 1'] as const;

type More = Partial<Pick<Piece, 'goods' | 'stand' | 'holds' | 'hangs' | 'top' | 'flat' | 'small' | 'drape' | 'show' | 'hung' | 'apart' | 'on'>>;
export const piece = (is: Is, wide: number, deep: number, high: number, wears: Wears, finishes: readonly string[], more: More = {}): Piece => ({ size: [wide, deep, high], is, holds: false, goods: more.holds ? 'home' : 'none', stand: null, wears, finishes, ...more });
export const store = (wide: number, deep: number, high: number, wears: Wears, finishes: readonly string[], more: More = {}): Piece => piece('storage', wide, deep, high, wears, finishes, { holds: true, stand: 'front', ...more });
