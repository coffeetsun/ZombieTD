import { layOut, type Seg, type Shape, segsOf, sizeOf, spotIn } from '../../../core/planar.ts';
import { inCorners } from '../../../core/poly.ts';
import { at, type Box, type Core, corners, INNER, liftBox, longOf, offBox, stairBox } from '../cores.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Corridors } from '../corridors.ts';
import { clipLine, coreUse } from '../cut.ts';
import type { Door } from '../doors.ts';
import type { Frame } from '../frame.ts';
import type { Plot } from '../plot.ts';
import { type Ground, groundOf } from '../room.ts';
import { boxAt } from './boxes.ts';

/** Cutting floors into blocks and halls, for every rule that lays rooms along a corridor or behind a door. */

/** Metres of floor before a stair. */
export const APRON = 1.35;
const PASSAGE = 1.6;
/** Square metres. On a floor smaller than this halls are narrow. */
const ONE = 90;

export const around = (corner: readonly (readonly [number, number])[]): Seg[] => corner.map((p, i): Seg => [...p, ...(corner[(i + 1) % corner.length] as readonly [number, number])]);
export const inBox = (box: readonly (readonly [number, number])[], x: number, z: number): boolean => inCorners(box, x, z);

/** A shape cut by lines, with pieces of one name that touch made one. */
export function pieces(shape: Shape, lines: readonly Seg[], nameAt: (x: number, z: number) => number): { shape: Shape; name: number }[] {
  const laid = layOut([...segsOf(shape), ...lines]);
  const g = groundOf(shape);
  const names = laid.faces.map((f) => {
    const spot = spotIn(f);
    return spot && g.has(spot.x, spot.z) ? nameAt(spot.x, spot.z) : -1;
  });
  const group = names.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : find(group[i] as number));
  for (const e of laid.edges) if (e.left >= 0 && e.right >= 0 && names[e.left] === names[e.right]) group[find(e.left)] = find(e.right);
  const roots = names.flatMap((n, i) => (n >= 0 && group[i] === i ? [i] : []));
  const net = laid.join(names.map((n, i) => (n < 0 ? -1 : roots.indexOf(find(i)))));
  return roots.map((r, i) => ({ shape: net.faces[i] ?? [], name: names[r] as number })).filter((p) => (p.shape[0]?.length ?? 0) >= 6);
}

/** What is left of a floor between corridors, stairs and halls. */
export const blocksOf = (shape: Shape, cores: readonly Core[], lines: readonly Seg[], shared: (x: number, z: number) => string | null): Shape[] =>
  pieces(shape, lines, (x, z) => (coreUse(cores, x, z) !== null || shared(x, z) !== null ? 1 : 0)).filter((p) => p.name === 0 && sizeOf(p.shape) > 2).map((p) => p.shape);

export type Line = [p0: number, q0: number, p1: number, q1: number];
export function cutBy(shape: Shape, plot: Plot, [p0, q0, p1, q1]: Line): Shape[] {
  const line = clipLine(shape, ...plot.fromOwn(p0, q0), ...plot.fromOwn(p1, q1));
  return pieces(shape, line, (x, z) => {
    const [p, q] = plot.toOwn(x, z);
    return p0 === p1 ? Number(p > p0) : Number(q > q0);
  }).map((h) => h.shape);
}

/** The box around an open stair with the landing before it, which a floor of flats closes off. */
const WELL = 1.15;
export const wellOf = (c: Core): Box => {
  const lift = liftBox(c);
  const [, v0, , v1] = stairBox(c);
  return [-WELL, lift ? Math.min(v0, lift[1]) : v0, longOf(c), lift ? Math.max(v1, lift[3]) : v1];
};

export interface Hall {
  use: 'lobby' | 'corridor';
  box: [x: number, z: number][];
}

/** What is in the way behind a door, in squares counted from it, summed up so that a box is asked about in one go. */
class Ahead {
  private static readonly CELL = 0.2;
  private static readonly SIDE = 13;
  private readonly cols = Math.ceil((Ahead.SIDE * 2) / Ahead.CELL);
  private readonly rows: number;
  private readonly sums: Int32Array;

  private constructor(rows: number) {
    this.rows = rows;
    this.sums = new Int32Array((this.cols + 1) * (rows + 1));
  }

  /** Many squares are asked about, so a large one takes a few steps. */
  static *of(d: Door, g: Ground, cores: readonly Core[], others: readonly Door[], deep: number, before: number): Steps<Ahead> {
    const { CELL, SIDE } = Ahead;
    const out = new Ahead(Math.ceil((deep + 1.5) / CELL));
    const { rows, cols, sums } = out;
    const solids = cores.flatMap((c) => [[c.land, -c.lane, longOf(c), c.lane] satisfies Box, liftBox(c)].flatMap((b) => (b ? [{ c, b }] : [])));
    // Nor past the inside of somebody else's door.
    const kept = others.map((o) => boxAt(o, -0.95, 0.95, 0, before));
    for (let r = 0; r < rows; r++) {
      if (r % 8 === 7) yield { done: r, total: rows };
      let line = 0;
      for (let k = 0; k < cols; k++) {
        const [side, q] = [(k + 0.5) * CELL - SIDE, (r + 0.5) * CELL];
        const [x, z] = [d.x - d.nx * q - d.nz * side, d.z - d.nz * q + d.nx * side];
        if (!g.has(x, z) || solids.some(({ c, b }) => offBox(c, b, x, z) < 0.05) || kept.some((b) => inBox(b, x, z))) line++;
        sums[(r + 1) * (cols + 1) + k + 1] = (sums[r * (cols + 1) + k + 1] as number) + line;
      }
    }
    return out;
  }

  /** Whether nothing is in a box, but for a hair along its edges. */
  free(s0: number, s1: number, q0: number, q1: number): boolean {
    const { CELL, SIDE } = Ahead;
    const [k0, k1] = [Math.round((s0 + SIDE) / CELL + 0.4), Math.round((s1 + SIDE) / CELL - 0.4)];
    const [r0, r1] = [Math.max(0, Math.round(q0 / CELL + 0.4)), Math.min(this.rows, Math.round(q1 / CELL - 0.4))];
    if (k0 < 0 || k1 > this.cols) return false;
    const w = this.cols + 1;
    const v = (r: number, k: number): number => this.sums[r * w + k] as number;
    return v(r1, k1) - v(r0, k1) - v(r1, k0) + v(r0, k0) === 0;
  }
}

/** In from a door, aside, on past what is in the way, and to the goal: the shortest that fits. */
function aside(d: Door, ahead: Ahead, half: number, deep: number, side: number): { boxes: [number, number][][]; cost: number } | null {
  let best: { q: number; s: number; cost: number } | null = null;
  const across = (a: number, b: number): [number, number] => [Math.min(a, b) - half, Math.max(a, b) + half];
  for (let q = half + 0.2; q < deep - half; q += 0.5) {
    if (!ahead.free(-half, half, 0, q + half)) break;
    for (let s = -8; s <= 8; s += 0.4) {
      const cost = deep + (Math.abs(s) + Math.abs(side - s)) * 1.1 + 3;
      if (best !== null && cost >= best.cost) continue;
      if (ahead.free(...across(0, s), q - half, q + half) && ahead.free(...across(s, s), q - half, deep + half) && ahead.free(...across(s, side), deep - half, deep + half)) best = { q, s, cost };
    }
  }
  if (!best) return null;
  const { q, s, cost } = best;
  return { boxes: [boxAt(d, -half, half, -0.5, q + half), boxAt(d, ...across(0, s), q - half, q + half), boxAt(d, ...across(s, s), q - half, deep + half), boxAt(d, ...across(s, side), deep - half, deep + half)], cost };
}

/** Metres of floor behind a door before a way along the side wall begins, and as far aside as a wall is looked for. */
const [VESTIBULE, ASIDE] = [1.7, 12];
/**
 * In by a door, to one side of it as far as the wall there, and along that wall to a stair, `half` as wide to both
 * sides: what is left of the floor beside it is in one piece. All that can be walked, the shortest first.
 */
export function* sidePassages(d: Door, g: Ground, cores: readonly Core[], half: number, others: readonly Door[] = []): Steps<[number, number][][][]> {
  const found: { boxes: [number, number][][]; cost: number }[] = [];
  const goals = cores.map((c) => at(c, c.open ? -WELL / 2 : -APRON / 2, 0)).map(([x, z]) => ({ deep: (d.x - x) * d.nx + (d.z - z) * d.nz, side: (z - d.z) * d.nx - (x - d.x) * d.nz }));
  const far = Math.max(1, ...goals.map((o) => o.deep));
  const ahead = yield* Ahead.of(d, g, cores, others, far, 1.3);
  const between = (a: number, b: number): [number, number] => [Math.min(a, b) - half, Math.max(a, b) + half];
  for (const way of [-1, 1]) {
    // The last place beside the door where one still passes.
    let wall = 0;
    for (let s = 0; s <= ASIDE - half && ahead.free(...between(0, way * s), 0.4, VESTIBULE); s += 0.2) wall = way * s;
    for (const { deep, side } of goals) {
      if (deep < VESTIBULE) continue;
      // Where the wall comes nearer further in, the way keeps along that.
      for (let less = 0; less <= 1.21; less += 0.4) {
        const s = wall - way * less;
        if (s * way < 0 || !ahead.free(...between(s, s), 0.4, deep + half) || !ahead.free(...between(s, side), deep - half, deep + half)) continue;
        // Right up to the wall, and a little into it.
        const out = less === 0 ? 0.4 : 0;
        const [lo, hi] = between(s, s);
        const along: [number, number] = way < 0 ? [lo - out, hi] : [lo, hi + out];
        const first = between(0, s);
        found.push({ boxes: [boxAt(d, way < 0 ? first[0] - out : first[0], way < 0 ? first[1] : first[1] + out, -0.5, VESTIBULE), boxAt(d, ...along, -0.5, deep + half), boxAt(d, ...between(s, side), deep - half, deep + half)], cost: deep + Math.abs(s) + Math.abs(side - s) });
        break;
      }
    }
  }
  return found.sort((a, b) => a.cost - b.cost).map((f) => f.boxes);
}

/** From each door of the ground floor to the nearest corridor or stair, or to a corridor alone: a lobby behind the main one, passages behind others. */
export function* entrances(frame: Frame, g: Ground, cores: readonly Core[], ways: Corridors | null, { half: wide = null, only = () => true, stairs = true }: { half?: number | null; only?: (d: Door) => boolean; stairs?: boolean } = {}): Steps<Hall[]> {
  const out: Hall[] = [];
  const before = cores.filter((c) => stairs && !c.open).map((c) => ({ c, goal: at(c, -APRON / 2, 0) }));
  const goals: [number, number][] = [
    ...cores.filter((c) => stairs && c.open).map((c) => at(c, -WELL / 2, 0)),
    ...before.map((b) => b.goal),
    ...(ways?.strips ?? []).flatMap(({ way, line, from, to }) => Array.from({ length: Math.max(2, Math.ceil((to - from) / 1.5)) }, (_, i, n = Math.max(2, Math.ceil((to - from) / 1.5))) => {
      const v = from + 0.8 + ((to - from - 1.6) * i) / (n - 1);
      return g.fromOwn(...(way === 'u' ? ([v, line] as const) : ([line, v] as const)));
    })),
  ];
  for (const d of frame.doors) {
    if (d.kind === 'shop' || !only(d) || !g.has(d.x - d.nx * 0.45, d.z - d.nz * 0.45)) continue;
    const main = d.kind === 'main';
    const far = Math.max(1, ...goals.map(([x, z]) => (d.x - x) * d.nx + (d.z - z) * d.nz));
    // With room for a shop behind every other door, or at least for somebody to stand there.
    const aheads: Ahead[] = [];
    if (wide !== null) for (const before of [3.4, 1.3]) aheads.push(yield* Ahead.of(d, g, cores, frame.doors.filter((o) => o !== d), far, before));
    let best: { boxes: [number, number][][]; cost: number; goal: readonly [number, number] } | null = null;
    const half = main ? (wide ?? (g.size < ONE ? 0.85 : 1.7)) : Math.max(PASSAGE / 2, d.width / 2 + 0.35);
    for (const [gx, gz] of goals.length > 0 ? goals : [[d.x - d.nx * 3, d.z - d.nz * 3] as [number, number]]) {
      const [deep, side] = [(d.x - gx) * d.nx + (d.z - gz) * d.nz, (gz - d.z) * d.nx - (gx - d.x) * d.nz];
      if (deep < 0.3) continue;
      const first = boxAt(d, -half, half, -0.5, Math.max(main ? (g.size < ONE ? 1.5 : 2.6) : 1.2, deep + 0.75));
      const turn = Math.abs(side) > half - 0.5;
      const second = boxAt(d, Math.min(0, side) - (side < 0 ? 0.1 : 0), Math.max(0, side) + (side > 0 ? 0.1 : 0), deep - 0.75, deep + 0.75);
      const cost = deep + Math.abs(side) * 1.1 + (turn ? 1.5 : 0);
      // Not through a stair that stands with its back to the door.
      const [ahead] = aheads;
      if (ahead && wide !== null && !(ahead.free(-half, half, 0, deep + 0.75) && (!turn || ahead.free(Math.min(0, side), Math.max(0, side), deep - 0.75, deep + 0.75)))) {
        // Not where even the straightest way would be longer than one that is found.
        if (best !== null && deep + Math.abs(side) * 1.1 + 3 >= best.cost + 1e-6) continue;
        let round: ReturnType<typeof aside> = null;
        for (const o of aheads) {
          round = aside(d, o, wide, deep, side);
          yield { done: 0, total: 1 };
          if (round) break;
        }
        if (round && (best === null || round.cost < best.cost - 1e-6)) best = { ...round, goal: [gx, gz] };
        continue;
      }
      if (best === null || cost < best.cost - 1e-6) best = { boxes: turn ? [first, second] : [first], cost, goal: [gx, gz] };
    }
    // The floor before a stair is part of the way to it, as wide as the stair and its lift.
    const stair = before.find((b) => best !== null && Math.hypot(b.goal[0] - best.goal[0], b.goal[1] - best.goal[1]) < 1e-9)?.c;
    if (stair && best) {
      const lift = liftBox(stair);
      best.boxes.push(corners(stair, [-APRON, Math.min(-stair.lane, lift?.[1] ?? 0), -INNER / 2, Math.max(stair.lane, lift?.[3] ?? 0)]));
    }
    for (const box of best?.boxes ?? []) out.push({ use: main ? 'lobby' : 'corridor', box });
  }
  return out;
}
