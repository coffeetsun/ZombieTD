import type { LeafLook } from './innerDoors.ts';
import type { Kind } from './kinds.ts';
import type { Story } from './outbreak.ts';

/** What holds a door shut against those who beat on it. */
export interface Hold {
  /** Blows of one of them until it gives. They strike some 40 times a minute, and an hour of the game is 100 seconds. */
  blows: number;
  /** One sees through it. */
  glass?: true;
}
export const HOLDS = {
  /** Between two rooms: gives after three minutes or so. */
  inner: { blows: 80 },
  'inner-glass': { blows: 50, glass: true },
  steel: { blows: 620 },
  bars: { blows: 4000, glass: true },
  /** The front door of a flat, of a house, and of a stair from the street: hours, against a few. */
  front: { blows: 1400 },
  house: { blows: 1000 },
  street: { blows: 560 },
  /** The glass door of a shop, and panes that slide. */
  shop: { blows: 90, glass: true },
  slide: { blows: 130, glass: true },
  /** The two leaves of a train's door, which nothing moves any more. */
  carriage: { blows: 160, glass: true },
  /** Rolled down before a bay or a shop. */
  shutter: { blows: 1800 },
  /** A pane that is climbed through. None of those who turned beats on one: `src/sim/climb/windows.ts`. */
  pane: { blows: 30, glass: true },
} as const satisfies Record<string, Hold>;
export type HoldKind = keyof typeof HOLDS;
export const holdOf = (kind: HoldKind): Hold => HOLDS[kind];

/** What a leaf between two rooms holds like. Doors that swing both ways and strips of plastic hold nobody. */
export const LEAF_HOLDS: Readonly<Record<LeafLook, HoldKind | null>> = { wood: 'inner', white: 'inner', dark: 'inner', ward: 'inner', glass: 'inner-glass', pane: 'inner-glass', steel: 'steel', bars: 'bars', swing: null, strips: null };

/** The doors to the street by whose building it is. What is not here has a door of wood or steel. */
export const GLASS_FRONTS: ReadonlySet<Kind> = new Set<Kind>(['shop', 'food', 'supermarket', 'mall', 'office', 'hotel', 'hospital', 'station']);

/** How often a door was left open where this is what happened: to the street, and of a home on its floor. */
export const LEFT_OPEN: Readonly<Record<Story, { street: number; home: number }>> = {
  none: { street: 0, home: 0 },
  early: { street: 0.06, home: 0.02 },
  shut: { street: 0, home: 0 },
  hurry: { street: 0.55, home: 0.66 },
  turned: { street: 0.3, home: 0.16 },
  died: { street: 0.6, home: 0.3 },
};
