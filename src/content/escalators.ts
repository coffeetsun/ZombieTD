import type { Kind } from './kinds.ts';

/**
 * Which buildings have escalators, and between which floors: malls (the map's department stores are among them) from
 * their lowest to their highest floor of shops, tall hotels and office towers only from the lobby to the first floor.
 * Stations have theirs between hall and platform (`src/sim/city/wells.ts`, `src/sim/building/metro.ts`).
 */
export interface Moving {
  /** Floors: the lowest and the highest that they may go to. */
  from: number;
  to: number;
  /** Square metres that each of these floors has at least, and how many floors the building has. */
  area: number;
  storeys: number;
  /** They stand in the open beside the main way, or behind walls of their own with their ends open. */
  open: boolean;
  /** One pair more for each so many square metres of the ground floor, up to three, and metres between two pairs. */
  each?: { area: number; apart: number };
}
export const MOVING_IN: Readonly<Partial<Record<Kind, Moving>>> = {
  mall: { from: -1, to: 8, area: 620, storeys: 2, open: true, each: { area: 14_000, apart: 45 } },
  hotel: { from: 0, to: 1, area: 520, storeys: 9, open: false },
  office: { from: 0, to: 1, area: 620, storeys: 11, open: false },
};
/** Metres a second that they carry whoever stands on them. */
export const CARRIES = 0.5;
