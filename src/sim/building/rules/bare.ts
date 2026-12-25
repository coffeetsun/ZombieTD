import { layOut, type Seg, type Shape, segsOf, sizeOf, spotIn } from '../../../core/planar.ts';
import { contains } from '../../../core/poly.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import { Corridors } from '../corridors.ts';
import { at, type Core, corners, liftBox, longOf } from '../cores.ts';
import { clipLine, coreLines, coresOn, coreUse, cutFloor } from '../cut.ts';
import type { Door } from '../doors.ts';
import type { Frame } from '../frame.ts';
import type { FloorPlan } from '../plan.ts';
import { Ground, groundOf } from '../room.ts';
import type { Storey } from '../storeys.ts';

/**
 * The first rule, for every kind until it has one of its own: shop units and one space on the ground floor, a corridor
 * with rooms off it above, and nothing in any of them.
 */
export const BARE = 1;

/** Floors larger than this, in square metres, have a corridor. */
const CORRIDOR_FROM = 150;
/** Shops: the least they measure, how far back they go at most, and how far to each side of their door. */
const UNIT = { least: 12, deep: 11, shallow: 4, side: 4.5 } as const;
/** What is left behind the shops for somebody to walk through. */
const PASSAGE = 2.2;
const [ROOM_FROM, ROOM_TO] = [3.6, 6.2];

export function* bare(frame: Frame, storey: Storey, rng: Rng): Steps<FloorPlan> {
  const cores = coresOn(frame, storey.floor);
  if (storey.floor === 0) return yield* groundFloor(frame, storey, cores);
  if (storey.floor < 0) return yield* cutFloor(frame, storey, { lines: [], useAt: () => ({ use: 'hall', name: null }), order: ['hall', 'core', 'lift'] }, 'bare', BARE);
  const lines: Seg[] = [];
  const corridors: { shape: Ground; ways: Corridors }[] = [];
  for (const shape of storey.shapes) {
    const g = groundOf(shape);
    if (g.size <= CORRIDOR_FROM) continue;
    const own = cores.filter((c) => g.has(...at(c, c.land / 2, 0)));
    const ways = new Corridors(shape, own);
    yield* ways.grow();
    const boxes = ways.boxesOf().flatMap((b) => b.map((p, i): Seg => [...p, ...(b[(i + 1) % 4] as [number, number])]));
    lines.push(...boxes, ...walls(shape, own, ways, boxes, rng));
    corridors.push({ shape: g, ways });
    yield { done: 0, total: 1 };
  }
  const useAt = (x: number, z: number) => (corridors.some((c) => c.ways.has(x, z)) ? { use: 'corridor', name: 'corridor' } : { use: 'room', name: null });
  return yield* cutFloor(frame, storey, { lines, useAt, order: ['corridor', 'core', 'room', 'lift'] }, 'bare', BARE);
}

/** Walls between the rooms of each block that the corridors leave, square to the longest side it has on one. */
function walls(shape: Shape, cores: readonly Core[], ways: Corridors, boxes: readonly Seg[], rng: Rng): Seg[] {
  const g = groundOf(shape);
  const { faces, edges } = layOut([...segsOf(shape), ...coreLines(cores), ...boxes]);
  const spots = faces.map(spotIn);
  const isWay = spots.map((s) => s !== null && ways.has(s.x, s.z));
  const isBlock = spots.map((s, i) => s !== null && !isWay[i] && g.has(s.x, s.z) && coreUse(cores, s.x, s.z) === null);
  const out: Seg[] = [];
  faces.forEach((face, i) => {
    if (!isBlock[i] || sizeOf(face) < ROOM_FROM * ROOM_FROM * 1.6) return;
    const sides = edges.filter((e) => (e.left === i && isWay[e.right]) || (e.right === i && isWay[e.left]));
    const along = new Map<number, number>();
    const [c, s] = [Math.cos(ways.ground.turn), Math.sin(ways.ground.turn)];
    for (const e of sides) {
      const [dx, dz] = [e.bx - e.ax, e.bz - e.az];
      const way = Math.abs(dx * c + dz * s) > Math.abs(dz * c - dx * s) ? 0 : 1;
      along.set(way, (along.get(way) ?? 0) + Math.hypot(dx, dz));
    }
    const own = (face[0] ?? []).length > 0 ? new Ground(face, ways.ground.turn) : null;
    if (!own) return;
    const [u0, v0, u1, v1] = own.box;
    // One that touches no corridor is cut along its length.
    const way = along.size === 0 ? (u1 - u0 > v1 - v0 ? 0 : 1) : (along.get(0) ?? 0) >= (along.get(1) ?? 0) ? 0 : 1;
    const [from, to, low, high] = way === 0 ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
    const wide = ROOM_FROM + (ROOM_TO - ROOM_FROM) * rng.next();
    const count = Math.max(1, Math.round((to - from) / wide));
    for (let n = 1; n < count; n++) {
      const t = from + ((to - from) * (n + (rng.next() - 0.5) * 0.24)) / count;
      const [a, b] = way === 0 ? [own.fromOwn(t, low - 1), own.fromOwn(t, high + 1)] : [own.fromOwn(low - 1, t), own.fromOwn(high + 1, t)];
      out.push(...clipLine(face, ...a, ...b));
    }
  });
  return out;
}

export interface Unit {
  corner: [x: number, z: number][];
  name: string;
}

/** One unit back from each shop's door, and what is left is the building's own. */
function* groundFloor(frame: Frame, storey: Storey, cores: readonly Core[]): Steps<FloorPlan> {
  const units = yield* unitSteps(frame, storey, cores);
  const lines = units.flatMap(linesOf);
  const useAt = (x: number, z: number) => {
    const unit = units.find((u) => contains([u.corner.flat()], x, z));
    return unit ? { use: 'unit', name: unit.name } : { use: 'hall', name: 'hall' };
  };
  yield { done: 0, total: 1 };
  return yield* cutFloor(frame, storey, { lines, useAt, order: ['hall', 'core', 'unit', 'lift'] }, 'bare', BARE);
}

/** The walls around a unit. */
export const linesOf = ({ corner: c }: Unit): Seg[] => c.map((p, i): Seg => [...p, ...(c[(i + 1) % 4] as [number, number])]);

/** The shops of a ground floor. */
export function* unitSteps(frame: Frame, storey: Storey, cores: readonly Core[]): Steps<Unit[]> {
  const units: Unit[] = [];
  const keep = frame.doors.filter((d) => d.kind !== 'shop').map((d) => boxAt(d, -d.width / 2 - 0.4, d.width / 2 + 0.4, -0.1, PASSAGE));
  const stairs = cores.flatMap((c) => [corners(c, [-1, -c.lane, longOf(c), c.lane], 1.2), ...(liftBox(c) ? [corners(c, [-1, ...(liftBox(c) as number[]).slice(1)] as [number, number, number, number], 1.2)] : [])]);
  for (const [i, d] of frame.doors.entries()) {
    if (d.kind !== 'shop') continue;
    if (i % 4 === 3) yield { done: 0, total: 1 };
    const g = storey.shapes.map(groundOf).find((o) => o.has(d.x - d.nx * 0.45, d.z - d.nz * 0.45));
    if (!g) continue;
    // Halfway to the next door on either side, on the same wall.
    const side = (way: 1 | -1): number => {
      let near: number = UNIT.side;
      for (const o of frame.doors) {
        if (o === d || o.nx * d.nx + o.nz * d.nz < 0.9) continue;
        const [out, along] = [(o.x - d.x) * d.nx + (o.z - d.z) * d.nz, ((o.x - d.x) * -d.nz + (o.z - d.z) * d.nx) * way];
        if (Math.abs(out) > 1.5 || along <= 0) continue;
        near = Math.min(near, o.kind === 'shop' ? along / 2 : along - o.width / 2 - 0.5);
      }
      return near;
    };
    let [left, right] = [side(-1), side(1)];
    // Nobody else's door may open into the side of it.
    const others = frame.doors.filter((o) => o !== d && o.kind === 'shop').map((o) => boxAt(o, -0.7, 0.7, 0.1, 1.2));
    const fits = (deep: number): boolean => {
      if ((left + right) * deep < UNIT.least) return false;
      const back = boxAt(d, -left + 0.05, right - 0.05, 0.35, deep);
      if (!g.holds(back)) return false;
      const whole = boxAt(d, -left + 0.05, right - 0.05, 0, deep);
      return ![...keep, ...others, ...stairs, ...units.map((u) => u.corner)].some((o) => overlap(whole, o));
    };
    search: for (let tries = 0; tries < 4; tries++) {
      for (let deep = Math.max(UNIT.deep, Math.min(16, UNIT.least / (left + right) + 1)); deep >= UNIT.shallow; deep -= 0.5) {
        if (!fits(deep)) continue;
        // All the way to the back wall, or with room enough behind it to pass.
        const behind = clearBehind(g, d, deep);
        const full = behind < PASSAGE;
        const real = !full ? deep : deep + behind <= UNIT.deep + PASSAGE && blind(g, d, left, right) ? deep + behind + 0.5 : deep - (PASSAGE - behind);
        if (real < UNIT.shallow || (left + right) * Math.min(real, deep + behind) < UNIT.least) continue;
        units.push({ corner: boxAt(d, -left, right, -1, real), name: `unit ${i}` });
        break search;
      }
      [left, right] = [Math.max(1.2, left * 0.75), Math.max(1.2, right * 0.75)];
    }
  }
  return units;
}

/** A box seen from a door: from side to side along its wall, and from so deep to so deep into the building. */
export function boxAt(d: Pick<Door, 'x' | 'z' | 'nx' | 'nz'>, left: number, right: number, from: number, to: number): [x: number, z: number][] {
  const p = (side: number, deep: number): [number, number] => [d.x - d.nz * side - d.nx * deep, d.z + d.nx * side - d.nz * deep];
  return [p(left, from), p(right, from), p(right, to), p(left, to)];
}

function clearBehind(g: Ground, d: Door, deep: number): number {
  let far = 0;
  while (far < PASSAGE + 0.5 && g.has(d.x - d.nx * (deep + far + 0.25), d.z - d.nz * (deep + far + 0.25))) far += 0.25;
  return far;
}

/** Whether a unit that takes the whole depth cuts nothing off: it does so only at an end of the building. */
function blind(g: Ground, d: Door, left: number, right: number): boolean {
  const open = (side: number): boolean => [2, 4].some((deep) => g.has(...(boxAt(d, side, side, deep, deep)[0] as [number, number])));
  return !open(-left - 1) || !open(right + 1);
}

/** Whether two boxes share any floor. */
function overlap(a: readonly [number, number][], b: readonly [number, number][]): boolean {
  for (const [p, q] of [[a, b], [b, a]] as const) {
    for (let i = 0; i < 2; i++) {
      const [s, t] = [p[i] as [number, number], p[i + 1] as [number, number]];
      const [nx, nz] = [t[1] - s[1], s[0] - t[0]];
      const reach = (list: readonly [number, number][]): [number, number] => {
        const on = list.map(([x, z]) => x * nx + z * nz);
        return [Math.min(...on), Math.max(...on)];
      };
      const [[a0, a1], [b0, b1]] = [reach(p), reach(q)];
      if (a1 <= b0 + 1e-6 || b1 <= a0 + 1e-6) return false;
    }
  }
  return true;
}

/** Nothing but the stairs, for floors that a rule could not cut. */
export function* open(frame: Frame, storey: Storey): Steps<FloorPlan> {
  const plan = yield* cutFloor(frame, storey, { lines: [], useAt: () => ({ use: 'hall', name: 'hall' }), order: ['hall', 'core', 'lift'] }, 'bare', BARE);
  return { ...plan, fellBack: true };
}

