import type { Part } from '../../content/people.ts';
import type { Wardrobe } from '../../content/wear.ts';
import type { Climb } from '../climb/climb.ts';
import type { Core } from '../building/cores.ts';
import type { Spot } from '../city/levels.ts';
import type { Seen } from '../person/crowd.ts';

/** What one of them is about. `feeding` is for when there is something to feed on. */
export const STATES = ['still', 'wandering', 'drawn', 'hunting', 'beating', 'feeding'] as const;
export type State = (typeof STATES)[number];

/** Who one of them was, short enough to be kept: the look follows from it. */
export interface Who {
  /** Who they are for chance: the same look comes for it each time. */
  id: string;
  wardrobe: Wardrobe;
  old: boolean;
}

/** The place in the counts that one of them was taken from: the name of a stretch of street or a floor, and the how-manieth there. */
export interface Origin {
  from: string;
  nth: number;
}

/**
 * What a fight does with one of them, or what they do in it. While it lasts they do nothing else: they draw back to
 * lurch, hold somebody, stagger from a blow, fall, lie there and get up.
 */
export const ACTS = ['winds', 'holds', 'staggers', 'falls', 'lies', 'rises'] as const;
export interface Act {
  is: (typeof ACTS)[number];
  /** Between which seconds of the crowd. */
  from: number;
  until: number;
  /** For one that falls: the way from their feet to their head, one metre long, and whether they lie on their back. */
  hx: number;
  hz: number;
  up: boolean;
}
export const isDown = (act: Act | null): boolean => act !== null && (act.is === 'falls' || act.is === 'lies' || act.is === 'rises');

/** One of them, with a place of their own. */
export interface Body {
  readonly who: Who;
  readonly origin: Origin;
  readonly seen: Seen;
  readonly part: Part | null;
  at: Spot;
  /** Where they look, one metre long. */
  hx: number;
  hz: number;
  /** Metres a second just now. */
  speed: number;
  /** Their own share of the pace of all. */
  readonly pace: number;
  state: State;
  /** When this state ends by itself. */
  until: number;
  /** What they want to get to, by its number among the goals of the crowd. Null for nowhere. */
  goal: number | null;
  /** When they last knew of a person, and whether they reach for them just now. */
  sure: number;
  reaches: boolean;
  /** When they last got on toward their goal, and how far it was then. */
  gained: number;
  left: number;
  /** When they are thought of next, moved next, and strike next. */
  thinks: number;
  moves: number;
  strikes: number;
  /** Wandering: whether they walk just now, or stand and look, and until when. */
  strolls: boolean;
  turns: number;
  /** For whoever draws them: where they were before, and between which times they went from there to `at`. */
  was: { x: number; z: number };
  went: number;
  comes: number;
  /** How much harm they take until they lie for good, and how much of it they have taken. */
  readonly tough: number;
  taken: number;
  act: Act | null;
  /** They do not lurch before this. */
  again: number;
  /** On a stair: the way along it, how far they are and how long it is. Through a pane that is open or broken there is no stair but `sill`. */
  climb: { core: Core | null; sill?: { climb: Climb; up: boolean }; way: readonly Spot[]; gone: number; long: number; to: number } | null;
}

/** Where a body is drawn at a time. */
export function shownAt(b: Body, time: number): { x: number; z: number } {
  const t = b.comes <= b.went ? 1 : Math.max(0, Math.min(1, (time - b.went) / (b.comes - b.went)));
  return { x: b.was.x + (b.at.x - b.was.x) * t, z: b.was.z + (b.at.z - b.was.z) * t };
}
