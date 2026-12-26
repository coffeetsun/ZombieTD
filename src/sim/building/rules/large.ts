import type { HallUse, WingUse } from '../../../content/wings.ts';
import { sizeOf } from '../../../core/planar.ts';
import { inCorners } from '../../../core/poly.ts';
import type { Steps } from '../../../core/steps.ts';
import { type Core, INNER, liftBox, longOf, offBox } from '../cores.ts';
import type { Door } from '../doors.ts';
import { Ground } from '../room.ts';
import type { Storey } from '../storeys.ts';

/** A hall that nobody comes into from the street: it lies in a corner of the floor, with the corridors around it. */
export interface LargeWish {
  use: HallUse | WingUse;
  /** Square metres. */
  size: readonly [least: number, most: number];
  /** Metres across at least. */
  across: number;
  /** A part of it with a wall before it, all along one of its ends, so many metres deep. */
  behind?: { use: string; deep: number };
}
interface Found {
  box: [x: number, z: number][];
  behind: [x: number, z: number][] | null;
}

const CELL = 0.5;
/** Metres of floor that stay free before a stair and at its sides. */
const [BEFORE, BESIDE] = [3.1, 0.6];
/** Metres that a hall gives way to a wall that is near, so that nothing narrow is left between. */
const NEAR = 2.4;

export function* largeRoom({ use: _, size, across, behind }: LargeWish, storey: Storey, cores: readonly Core[], doors: readonly Door[], taken: readonly (readonly (readonly [number, number])[])[]): Steps<Found | null> {
  const shape = [...storey.shapes].sort((a, b) => sizeOf(b) - sizeOf(a))[0];
  if (!shape) return null;
  const quarter = Math.PI / 2;
  const [first] = cores;
  const g = new Ground(shape, first ? ((first.turn % quarter) + quarter) % quarter : undefined);
  const [u0, v0, u1, v1] = g.box;
  const [cols, rows] = [Math.ceil((u1 - u0) / CELL), Math.ceil((v1 - v0) / CELL)];
  const solid = (x: number, z: number): boolean =>
    cores.some((c) => offBox(c, [-BEFORE, -c.lane - BESIDE, longOf(c) + BESIDE, c.lane + BESIDE], x, z) <= 0 || (liftBox(c) !== null && offBox(c, liftBox(c) as [number, number, number, number], x, z) < BESIDE + INNER))
    || taken.some((b) => inCorners(b, x, z))
    || doors.some((d) => {
      const [deep, side] = [(d.x - x) * d.nx + (d.z - z) * d.nz, Math.abs((z - d.z) * d.nx - (x - d.x) * d.nz)];
      return d.kind === 'main' ? deep < 5.5 && deep > -1 && side < 4.5 : deep < 2.4 && deep > -1 && side < d.width / 2 + 1;
    });
  // How many squares nobody can have, summed up so that a box is asked about in one go.
  const sums = new Int32Array((cols + 1) * (rows + 1));
  const floor = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    if (r % 16 === 15) yield { done: r, total: rows };
    let line = 0;
    for (let c = 0; c < cols; c++) {
      const [x, z] = g.fromOwn(u0 + (c + 0.5) * CELL, v0 + (r + 0.5) * CELL);
      const has = g.has(x, z);
      if (has) floor[r * cols + c] = 1;
      if (!has || solid(x, z)) line++;
      sums[(r + 1) * (cols + 1) + c + 1] = (sums[r * (cols + 1) + c + 1] as number) + line;
    }
  }
  const at = (r: number, c: number): number => sums[r * (cols + 1) + c] as number;
  const free = (c0: number, r0: number, c1: number, r1: number): boolean => at(r1, c1) - at(r0, c1) - at(r1, c0) + at(r0, c0) === 0;
  const isFloor = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows && floor[r * cols + c] === 1;
  /** Whether a side of a box is an outer wall, or near one. */
  const atWall = (c0: number, r0: number, c1: number, r1: number, side: 0 | 1 | 2 | 3): number => {
    for (let off = 0; off <= NEAR / CELL; off++) {
      let [on, n] = [0, 0];
      const [from, to] = side % 2 === 0 ? [r0, r1] : [c0, c1];
      for (let i = from; i < to; i += 2) {
        n++;
        const edge = [c0 - 1 - off, r0 - 1 - off, c1 + off, r1 + off][side] as number;
        if (side % 2 === 0 ? isFloor(edge, i) : isFloor(i, edge)) on++;
      }
      if (on < n * 0.25) return off * CELL;
    }
    return Infinity;
  };
  const main = doors.find((d) => d.kind === 'main');
  let best: { b: [number, number, number, number]; walls: number[]; worth: number } | null = null;
  // The largest that there is a place for, in a corner if there is one.
  for (let area = size[1]; area >= size[0] && best === null; area *= 0.84) {
    yield { done: 0, total: 1 };
    for (const ratio of [1.5, 1.25, 1.8, 1, 2.2]) {
      const short = Math.max(across, Math.sqrt(area / ratio));
      for (const [w, h] of [[area / short, short], [short, area / short]] as const) {
        const [cw, rh] = [Math.round(w / CELL), Math.round(h / CELL)];
        if (cw > cols || rh > rows || Math.min(cw, rh) * CELL < across - 0.3) continue;
        for (let r = 0; r + rh <= rows; r += 2) for (let c = 0; c + cw <= cols; c += 2) {
          if (c === 0 && r % 12 === 10) yield { done: 0, total: 1 };
          if (!free(c, r, c + cw, r + rh)) continue;
          const [x, z] = g.fromOwn(u0 + (c + cw / 2) * CELL, v0 + (r + rh / 2) * CELL);
          const far = main ? Math.min(40, Math.hypot(x - main.x, z - main.z)) * 0.12 : 0;
          // Walls are long in the looking: not where even three of them would not make it the best.
          if (best !== null && 30 + far - Math.abs(ratio - 1.5) * 2 <= best.worth) continue;
          const walls = ([0, 1, 2, 3] as const).map((s) => atWall(c, r, c + cw, r + rh, s));
          const near = walls.filter((v) => v < Infinity).length;
          // Not all of its sides at walls, or nobody gets in.
          const worth = (near === 4 ? 0 : near) * 10 + far - Math.abs(ratio - 1.5) * 2 - walls.reduce((s, v) => s + (v < Infinity ? v : 0), 0) * 0.5;
          if (best === null || worth > best.worth) best = { b: [c, r, c + cw, r + rh], walls, worth };
        }
      }
    }
  }
  if (!best) return null;
  const { b, walls } = best;
  // Right up to the walls that are near, and through them.
  const grown = (i: number): number => ((walls[i] as number) < Infinity ? (walls[i] as number) + 1.2 : 0);
  const box = [u0 + b[0] * CELL - grown(0), v0 + b[1] * CELL - grown(1), u0 + b[2] * CELL + grown(2), v0 + b[3] * CELL + grown(3)] as [number, number, number, number];
  const corners = ([p, q, r, s]: [number, number, number, number]): [number, number][] => ([[p, q], [r, q], [r, s], [p, s]] as const).map(([u, v]) => g.fromOwn(u, v));
  if (!behind) return { box: corners(box), behind: null };
  // At an end that has an outer wall, and rather at a short one.
  const long = b[2] - b[0] >= b[3] - b[1];
  const side = ([0, 1, 2, 3] as const).map((i) => ({ i, worth: ((walls[i] as number) < Infinity ? 2 : 0) + ((i % 2 === 0) === long ? 1 : 0) })).sort((p, q) => q.worth - p.worth)[0]?.i ?? 0;
  const deep = behind.deep + grown(side);
  const strip = [...box] as [number, number, number, number];
  if (side < 2) strip[side + 2] = (box[side] as number) + deep;
  else strip[side - 2] = (box[side] as number) - deep;
  return { box: corners(box), behind: corners(strip) };
}
