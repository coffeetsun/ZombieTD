import type { Part, Role } from './patterns/kit.ts';
import { PUBLIC_RANKS } from './patterns/public.ts';
import { SMALL_RANKS } from './patterns/small.ts';
import { TERMINAL_RANKS } from './patterns/terminal.ts';
import { WORKS_RANKS } from './patterns/works.ts';

/**
 * What stands in straight ranks through a whole hall, however large: racks, pews, rows of seats. It is laid out once
 * for the room, before anything else, and `src/sim/building/ranks.ts` finds the places. A pattern of the same room
 * then has its walls and corners.
 */
export interface Ranks {
  /** What a rank is made of, piece after piece: each a set around its own middle. A few of one kind follow each other. */
  units: readonly (readonly Part[])[];
  /** Metres of free floor between two ranks. */
  aisle: number;
  /** After so many metres a rank is broken by a way through, so many metres wide. One of these ways lies in the middle of the hall. */
  block: number;
  cross: number;
  /** Metres of free floor to every wall, behind a door and behind one for lorries. */
  edge: number;
  front: number;
  bay?: number;
  /** All look at the wall furthest from the main door, which has so many metres free before it. */
  head?: number;
  /** Stands in the middle of that wall: the first that finds a place. */
  focus?: readonly (readonly Part[])[];
  /** Whether ranks go along the hall or across it. Those with a `head` lie across. */
  lie?: 'long' | 'short';
  /** One kind after the other, beginning in the middle with the first. */
  inTurn?: true;
  /** The share of places that stay empty. */
  gaps?: number;
  /** Metres between two places of a rank. */
  between?: number;
  /** Metres from floor to ceiling of rooms that it is for. */
  tall?: readonly [from: number, to: number];
  /** Ranks at most. */
  most?: number;
  /** Square metres of rooms that it is for. */
  size?: readonly [from: number, to: number];
}

/** What a room of a role has of these: one of the list, by luck, and another where that one finds no place. */
export const RANKS: Partial<Record<Role, readonly Ranks[]>> = { ...WORKS_RANKS, ...TERMINAL_RANKS, ...PUBLIC_RANKS, ...SMALL_RANKS };
