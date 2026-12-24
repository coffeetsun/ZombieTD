import { chartOf } from './chart.ts';
import type { WalkMap } from './walk.ts';

/** The pieces of ground that hang together, over bridges as well, as anybody may ask about them. */
export interface Regions {
  /** Whether somebody who stands here can walk to where most of the place is. */
  inLargest(x: number, z: number, level?: 0 | 1): boolean;
  /** How many squares can be reached from here. */
  sizeAt(x: number, z: number): number;
  /** Whether this square of the ground is in the largest piece. */
  isLargest(index: number): boolean;
}

const NEAR = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function regionsOf(map: WalkMap): Regions {
  const chart = chartOf(map);
  /** The square under a spot, or one beside it when that one's middle is too near a wall. */
  const at = (x: number, z: number, level: 0 | 1): number => {
    const [col, row] = [Math.floor((x - map.originX) / map.cell), Math.floor((z - map.originZ) / map.cell)];
    for (const [dc, dr] of NEAR) {
      const [c, r] = [col + dc, row + dr];
      const id = c < 0 || r < 0 || c >= map.width || r >= map.height ? -1 : chart.regionAt(r * map.width + c, level);
      if (id >= 0) return id;
    }
    return -1;
  };
  return {
    inLargest: (x, z, level = 0) => chart.count > 0 && at(x, z, level) === chart.largest,
    sizeAt: (x, z) => chart.size[at(x, z, 0)] ?? 0,
    isLargest: (index) => chart.count > 0 && chart.regionAt(index, 0) === chart.largest,
  };
}
