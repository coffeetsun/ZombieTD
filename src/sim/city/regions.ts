import type { WalkMap } from './walk.ts';

/** The person's own room, in centimetres from the middle of a square. */
export const PASSES = 30;

/** Which piece of open ground each square belongs to, -1 for none. */
export function labelRegions({ clear, width }: WalkMap, queue: Int32Array): { region: Int32Array; size: number[]; first: number[]; largest: number } {
  const region = new Int32Array(clear.length).fill(-1);
  const [size, first]: [number[], number[]] = [[], []];
  let largest = 0;
  for (let start = 0; start < clear.length; start++) {
    if (region[start] !== -1 || (clear[start] as number) < PASSES) continue;
    const id = size.length;
    let tail = 1;
    queue[0] = start;
    region[start] = id;
    for (let head = 0; head < tail; head++) {
      const i = queue[head] as number;
      for (let k = 0; k < 4; k++) {
        const next = k === 0 ? i - 1 : k === 1 ? i + 1 : k === 2 ? i - width : i + width;
        if (region[next] !== -1 || (clear[next] ?? -1) < PASSES) continue;
        region[next] = id;
        queue[tail++] = next;
      }
    }
    size.push(tail);
    first.push(start);
    if (tail > (size[largest] as number)) largest = id;
  }
  return { region, size, first, largest };
}

/** The pieces of ground that hang together, as anybody may ask about them. */
export interface Regions {
  /** Whether somebody who stands here can walk to where most of the place is. */
  inLargest(x: number, z: number): boolean;
  /** How many squares can be reached from here. */
  sizeAt(x: number, z: number): number;
  /** Whether this square is in the largest piece. */
  isLargest(index: number): boolean;
}

const known = new WeakMap<WalkMap, { version: number; regions: Regions }>();

/** Worked out once for a map, and again after it was changed. */
export function regionsOf(map: WalkMap): Regions {
  const found = known.get(map);
  if (found && found.version === map.version) return found.regions;
  const { region, size, largest } = labelRegions(map, new Int32Array(map.clear.length));
  /** The square under a spot, or one beside it when that one's middle is too near a wall. */
  const at = (x: number, z: number): number => {
    const [col, row] = [Math.floor((x - map.originX) / map.cell), Math.floor((z - map.originZ) / map.cell)];
    for (const [dc, dr] of NEAR) {
      const [c, r] = [col + dc, row + dr];
      const id = c < 0 || r < 0 || c >= map.width || r >= map.height ? -1 : (region[r * map.width + c] as number);
      if (id >= 0) return id;
    }
    return -1;
  };
  const regions: Regions = {
    inLargest: (x, z) => size.length > 0 && at(x, z) === largest,
    sizeAt: (x, z) => size[at(x, z)] ?? 0,
    isLargest: (index) => region[index] === largest,
  };
  known.set(map, { version: map.version, regions });
  return regions;
}

const NEAR = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;
