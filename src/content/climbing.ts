import type { Kind } from './kinds.ts';
import type { Story } from './outbreak.ts';
import type { Region } from './regions.ts';
import type { ThingId } from './things.ts';
import type { Place, WoundKind } from './wounds.ts';

/**
 * Climbing: which windows open, how long a ladder and a rope are, how fast somebody goes up and down on them, what it
 * costs, and what a fall does. The rules in `src/sim/climb/` only use these numbers. Metres and seconds, and shares from
 * 0 to 1.
 */

/** Which panes are a window that somebody fits through. */
export const PANE = {
  /** The least that a body goes through. */
  wide: 0.5,
  high: 0.55,
  /** A wide window has one wing that opens, this wide. */
  wing: 1.05,
  /** From the ground somebody gets up to a sill this high by their hands, over the street. */
  byHand: 1.75,
} as const;

/** Walls whose glass does not open: whole fronts of it, shops, halls. It can only be broken. By how the picture's name begins. */
export const FIXED = ['front-', 'office-glass', 'office-banded', 'mall-', 'station-', 'hotel-', 'industrial-', 'parking-', 'hall-', 'door-'] as const;

/** How often a window that opens is latched, and how often it was left standing open, by what happened to the home or the building behind it. */
export const LATCHED: Readonly<Record<Story, number>> = { none: 0.8, early: 0.85, hurry: 0.45, shut: 0.98, turned: 0.7, died: 0.6 };
export const AJAR: { ground: Readonly<Record<Story, number>>; above: Readonly<Record<Story, number>> } = {
  ground: { none: 0.02, early: 0, hurry: 0.05, shut: 0, turned: 0.03, died: 0.04 },
  above: { none: 0.12, early: 0.05, hurry: 0.16, shut: 0.02, turned: 0.12, died: 0.12 },
};

/** Bars before windows at street level: the share of homes that have them, by region, and of other buildings by kind. */
export const BARRED: { home: Readonly<Partial<Record<Region, number>>>; kind: Readonly<Partial<Record<Kind, number>>> } = {
  home: { 'latin-america': 0.7, 'south-asia': 0.6, 'southeast-asia': 0.5, malaysia: 0.6, singapore: 0.45, africa: 0.45, 'middle-east': 0.4, china: 0.45, hongkong: 0.35, taiwan: 0.5, europe: 0.06, korea: 0.15, japan: 0.08 },
  kind: { police_fire: 0.7 },
};

/** Ways to go up and down, each at its pace in metres a second along it, with the share of all breath that a metre costs. */
export interface Pace {
  up: number;
  down: number;
  upTakes: number;
  downTakes: number;
}
const pace = (up: number, down: number, upTakes: number, downTakes: number): Pace => ({ up, down, upTakes, downTakes });
export const CLIMBING = {
  sill: pace(0.75, 0.75, 0.018, 0.018),
  ladder: pace(0.55, 0.7, 0.011, 0.006),
  rope: pace(0.28, 0.85, 0.062, 0.012),
  over: pace(1, 1, 0.014, 0.014),
} as const satisfies Record<string, Pace>;
export type ClimbKind = keyof typeof CLIMBING;

/** What a way by one counts for beside its seconds, in metres of walking: nobody goes by a sill to spare three steps, and up a rope only where it is far around. */
export const DETOUR: Readonly<Record<ClimbKind, readonly [up: number, down: number]>> = { sill: [7, 7], ladder: [10, 10], rope: [60, 22], over: [5, 5] };
/** A way around what stands low is this many times as long as straight over it before somebody climbs. */
export const AROUND = 1.35;
/** Of what they carry: with all that they can carry at their usual pace a metre costs so many times as much, and more beyond. */
export const LADEN = 1.8;
/** What a wound of an arm or a hand does to it at its worst: pace that is left, and how many times the breath. */
export const HURT_ARMS = { pace: 0.45, takes: 2.2 } as const;

/**
 * How often somebody slips, for each metre up or down: never while they have breath and whole arms, hardly on a ladder,
 * and on a rope soon once they have none left.
 */
export const SLIPS = {
  rope: { spent: 0.34, tired: 0.05, /** Tired is below this share of all breath. */ below: 0.16, arms: 0.09 },
  ladder: { spent: 0.035, tired: 0.004, below: 0.16, arms: 0.012 },
} as const;

/** A fall, by how many metres: the share of all health that it takes, and how many wounds come of it. Between two lines it is in between. */
export const FALLS_FROM: readonly (readonly [metres: number, takes: number, wounds: number])[] = [[1.6, 0, 0], [2.4, 0.02, 0.6], [3.2, 0.09, 1.3], [5, 0.3, 2.2], [7, 0.62, 3], [9.5, 1.1, 4]];
/** What it hurts, by how often. */
export const FALL_HURTS: readonly (readonly [WoundKind, Place, number])[] = [['sprain', 'foot-left', 14], ['sprain', 'foot-right', 14], ['sprain', 'leg-left', 10], ['sprain', 'leg-right', 10], ['sprain', 'hand-left', 5], ['sprain', 'hand-right', 5], ['bruise', 'chest', 5], ['bruise', 'arm-left', 4], ['bruise', 'arm-right', 4], ['bruise', 'head', 4], ['cut', 'head', 3], ['cut', 'arm-left', 2], ['cut', 'arm-right', 2]];
/** From this height on a hurt leg, foot or arm may be broken, and how often it is so high up. */
export const BREAKS: readonly (readonly [metres: number, share: number])[] = [[3.4, 0], [5, 0.3], [8, 0.7]];
/** Somebody who hangs at the end of a rope lets go by themselves when it is no further down than this, and is never sent where it is. */
export const DROPS = 1.6;

/** Whoever lets themselves down from the edge of a roof hangs by their hands first: metres that it spares them. */
export const HANGS = 1.9;
/** Arms that are hurt more than this are sent up no ladder unasked. */
export const LADDER_ARMS = 0.5;

/** The edges of a broken pane, for whoever climbs through: how often they cut, and not at all with something laid over them. */
export const EDGES = { cuts: 0.55, deep: 0.22 } as const;
/** What is thick enough to be laid over a sill with glass in it. It stays there. */
export const PADS: readonly ThingId[] = ['blanket', 'winter-coat', 'tarpaulin', 'towel', 'jumper'];

/** A ladder of two pieces that slide: how long it is, how steep it stands, and how far over its top somebody still gets a leg. */
export const LADDER = { long: 5, steep: 0.966, over: 0.35, sets: 4, takes: 3, pushes: 1.2 } as const;
/** Pieces of furniture with a ladder among them that somebody can take along, one of each: homes hardly ever keep one in a cupboard. */
export const LADDERS: ReadonlySet<string> = new Set(['ladders', 'ladder-wall']);
/** A rope: how long one is, what a knot between two takes, how much goes around what it is tied to, and seconds to tie it and to let it down. */
export const ROPE = { long: 10, knot: 0.6, tied: 1, ties: 7, looses: 4, /** Metres from the window to what it may be tied to. */ near: 3.2 } as const;

/** What a rope may be tied to: furniture that is heavy enough by what it is, or by its name, and what stands on roofs. */
export const ANCHORS = { is: ['bed', 'storage', 'bath', 'cooker', 'fridge', 'counter', 'machine', 'engine'], named: /^(radiator|sofa|piano|desk|washer|toilet|bench|pew|table-dining)/, roof: ['tank', 'acUnit', 'vent', 'railing', 'hatch', 'duct'] } as const;
/** What stands out in a street and is lower than somebody: how high each is. Nobody climbs over what is higher than `most`. */
export const LOW = { most: 1.5, height: { railing: 1.1, hedge: 1.15, stoneWall: 1.05 } } as const;
export type LowKind = keyof typeof LOW.height;

/** Those who turned come in by a window on the ground floor that is open or broken: in so many seconds, one after the other. */
export const TURNED_CLIMB = 7;
