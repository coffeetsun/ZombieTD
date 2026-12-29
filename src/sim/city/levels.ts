import type { Air } from '../climb/climb.ts';
import type { WalkMap } from './walk.ts';

/** Where in a building somebody is: on a floor, or on the stair that leads up from it. */
export interface Inside {
  /** Index into the place's buildings. */
  building: number;
  floor: number;
  /** Which core's stair, and which time around on it. `landing` is the one between two turns, before turn `turn`. */
  stair: { core: number; turn: number; landing: boolean } | null;
}

/** Where somebody stands: on the ground (0) or on the deck of a bridge (1), or inside a building. */
export interface Spot {
  x: number;
  z: number;
  level: 0 | 1;
  /** Left out or null outside. */
  inside?: Inside | null;
  /** On no floor at all: on a wall, a ladder, a rope, or a roof (`src/sim/climb/climb.ts`). Left out for whoever has the ground or a floor under them. */
  air?: Air | null;
}

/**
 * The decks that people walk on, over the same squares as the ground. A deck and the ground are one where the deck is
 * lower than `JOIN`; there anybody may change from one to the other. Around each foot of a ramp a little of the ground
 * counts as deck of height 0, so that there is no edge to step over.
 */
export interface Decks {
  /** Centimetres above the ground, or -1 where there is no deck. */
  high: Int16Array;
  /** As `clear` of the ground, for somebody on the deck. */
  clear: Int8Array;
  /** What a metre costs somebody who looks for a way, in tenths. */
  cost: Uint8Array;
}

/** Centimetres. */
export const JOIN = 30;
/** From one square to the next no deck climbs more than this. Two decks side by side at other heights are not one. */
export const STEP = 40;

/** Whether the ground and a deck are one at this square. */
export const joins = (map: WalkMap, i: number): boolean => {
  const high = map.decks?.high[i] ?? -1;
  return high >= 0 && high < JOIN;
};

/** Metres above the ground: 0, or the height of the deck, read between the squares. */
export function heightAt(map: WalkMap, { x, z, level }: Spot): number {
  const { decks, width, height } = map;
  if (!decks) return 0;
  const [u, v] = [(x - map.originX) / map.cell - 0.5, (z - map.originZ) / map.cell - 0.5];
  const [col, row] = [Math.floor(u), Math.floor(v)];
  if (!(col >= 0 && row >= 0 && col + 1 < width && row + 1 < height)) return 0;
  // Under a deck the ground is the ground. Only where they are one does the ground rise a little.
  if (level === 0 && !joins(map, Math.round(v) * width + Math.round(u))) return 0;
  let [sum, share] = [0, 0];
  for (const [dc, dr] of CORNERS) {
    const high = decks.high[(row + dr) * width + col + dc] as number;
    if (high < 0) continue;
    const by = Math.abs(1 - dc - (u - col)) * Math.abs(1 - dr - (v - row));
    sum += high * by;
    share += by;
  }
  const tall = share < 1e-6 ? 0 : sum / share / 100;
  return level === 0 ? Math.min(tall, JOIN / 100) : tall;
}

const CORNERS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;
