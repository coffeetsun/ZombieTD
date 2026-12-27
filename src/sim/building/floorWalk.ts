import { spotIn } from '../../core/planar.ts';
import { contains } from '../../core/poly.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import { type Chart, chartOf, chartSteps } from '../city/chart.ts';
import { fill, indexAt, isFree, type WalkMap } from '../city/walk.ts';
import { at, type Core, isStraight, longOf, offBox, OUTER, INNER, riseOf, stairBox, stepsBox, turnsOf, within } from './cores.ts';
import { moreDoors } from './cut.ts';
import type { Frame } from './frame.ts';
import { onMetro, pitsOf } from './metro.ts';
import type { FloorPlan, Wall } from './plan.ts';

/** Metres. A door is narrower than two squares outside. On very large floors, where all stairs are wide, a little coarser. */
const [FINE, COARSE] = [0.2, 0.25];
/** Square metres. */
const LARGE = 2500;
const STAIR_CELL = 0.125;
/** Between walls people turn a shoulder: they come this much nearer than outside. */
export const SHOULDER = 0.07;
/** Centimetres. */
const SEES = 100;
/** In a doorway people turn a shoulder: it is walked through as if it were this much wider. */
const EASY = 0.2;
/** The ground before a door to the street belongs to both sides of it, this far out. */
export const STOOP = 1.2;
/** Walls are written in pieces no longer than this. */
const PIECE = 3;
/** A rail along the sides of the stairs. */
const RAIL = 0.05;
const STOP = { done: 0, total: 1 };

function emptyMap(x0: number, z0: number, x1: number, z1: number, cell: number): WalkMap {
  const [width, height] = [Math.ceil((x1 - x0) / cell) + 1, Math.ceil((z1 - z0) / cell) + 1];
  const n = width * height;
  return { cell, originX: x0, originZ: z0, width, height, blocked: new Uint8Array(n).fill(1), clear: new Int8Array(n).fill(-SEES), cost: new Uint8Array(n).fill(10), decks: null, version: 0 };
}

/** Writes how near everything is to a box that begins at a spot and lies along a way: `long` metres of it, and across from `t0` to `t1`. */
function writeBox(map: WalkMap, x: number, z: number, dx: number, dz: number, long: number, t0: number, t1: number): void {
  const reach = SEES / 100;
  const cornersX = [x - dz * t0, x - dz * t1, x + dx * long - dz * t0, x + dx * long - dz * t1];
  const cornersZ = [z + dx * t0, z + dx * t1, z + dz * long + dx * t0, z + dz * long + dx * t1];
  const { cell, originX, originZ, width, height, clear } = map;
  const [c0, c1] = [Math.max(0, Math.floor((Math.min(...cornersX) - reach - originX) / cell)), Math.min(width - 1, Math.floor((Math.max(...cornersX) + reach - originX) / cell))];
  const [r0, r1] = [Math.max(0, Math.floor((Math.min(...cornersZ) - reach - originZ) / cell)), Math.min(height - 1, Math.floor((Math.max(...cornersZ) + reach - originZ) / cell))];
  for (let r = r0; r <= r1; r++) {
    const pz = originZ + (r + 0.5) * cell - z;
    let [from, to] = [c0, c1];
    if (Math.abs(dz) > 0.2) {
      // Only the squares near the wall's line, which goes slantwise through the box around it.
      const ends = [(pz * dx - t0 + reach) / dz, (pz * dx - t1 - reach) / dz].map((v) => (v + x - originX) / cell - 0.5);
      from = Math.max(from, Math.floor(Math.min(...ends)));
      to = Math.min(to, Math.ceil(Math.max(...ends)));
    }
    for (let c = from; c <= to; c++) {
      const px = originX + (c + 0.5) * cell - x;
      // Millions of squares for a large floor: no lists here.
      const u = px * dx + pz * dz;
      const v = pz * dx - px * dz;
      const ou = Math.max(-u, u - long);
      const ov = Math.max(t0 - v, v - t1);
      const off = ou > 0 && ov > 0 ? Math.sqrt(ou * ou + ov * ov) : Math.max(ou, ov);
      if (off >= reach) continue;
      const i = r * width + c;
      const cm = Math.max(-SEES, Math.floor(off * 100));
      if (cm < (clear[i] as number)) clear[i] = cm;
    }
  }
}

/** The stretches of a wall that are not doors, in metres from its first end. `wider` is added to every door. */
export function solidParts(plan: FloorPlan, w: Wall, wider = 0): { from: number; to: number }[] {
  const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
  const [dx, dz] = [(w.bx - w.ax) / long, (w.bz - w.az) / long];
  const gaps = plan.doors
    .flatMap((d) => {
      const [px, pz] = [d.x - w.ax, d.z - w.az];
      const along = px * dx + pz * dz;
      const half = (d.width + wider) / 2;
      // A door in a round front goes over more than one stretch of wall.
      if (Math.abs(px * dz - pz * dx) > (d.outer === null ? 0.05 : 0.3) || Math.abs(d.nx * dx + d.nz * dz) > 0.5 || along + half <= 0 || along - half >= long) return [];
      return d.outer !== null !== w.outer ? [] : [{ from: Math.max(0, along - half), to: Math.min(long, along + half) }];
    })
    .sort((a, b) => a.from - b.from);
  const out: { from: number; to: number }[] = [];
  let at = 0;
  for (const g of gaps) {
    if (g.from > at) out.push({ from: at, to: g.from });
    at = Math.max(at, g.to);
  }
  if (at < long) out.push({ from: at, to: long });
  return out;
}

const walks = new WeakMap<FloorPlan, WalkMap>();

/** Made once for a plan: where somebody can stand on a floor, and right outside its doors to the street. Stairs have maps of their own. */
export function* walkSteps(plan: FloorPlan, frame: Frame): Steps<WalkMap> {
  const known = walks.get(plan);
  if (known) return known;
  const CELL = plan.rooms.reduce((sum, r) => sum + r.area, 0) > LARGE ? COARSE : FINE;
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { ring } of plan.rooms) {
    for (let i = 0; i < ring.length; i += 2) {
      [x0, z0, x1, z1] = [Math.min(x0, ring[i] as number), Math.min(z0, ring[i + 1] as number), Math.max(x1, ring[i] as number), Math.max(z1, ring[i + 1] as number)];
    }
  }
  const map = emptyMap(x0 - 2, z0 - 2, x1 + 2, z1 + 2, CELL);
  yield STOP;
  for (const [n, { ring, holes }] of plan.rooms.entries()) {
    fill(map, [ring, ...holes], (i) => (map.clear[i] = SEES));
    if (n % 40 === 39) yield STOP;
  }
  yield STOP;
  // The ground before a door, in the open and in the thickness of the wall.
  for (const d of plan.doors) {
    if (d.outer === null) continue;
    const half = (d.width + EASY) / 2;
    const p = (side: number, out: number): [number, number] => [d.x - d.nz * side + d.nx * out, d.z + d.nx * side + d.nz * out];
    fill(map, [[...p(-half - 1, -0.05), ...p(half + 1, -0.05), ...p(half + 1, STOOP + 1), ...p(-half - 1, STOOP + 1)]], (i) => {
      const [x, z] = [map.originX + ((i % map.width) + 0.5) * CELL, map.originZ + (Math.floor(i / map.width) + 0.5) * CELL];
      const [side, out] = [Math.abs((z - d.z) * d.nx - (x - d.x) * d.nz), (x - d.x) * d.nx + (z - d.z) * d.nz];
      const cm = Math.floor(Math.min(half - side, STOOP + 0.3 - out) * 100);
      map.clear[i] = Math.max(map.clear[i] as number, Math.max(-SEES, Math.min(SEES, cm)));
    });
  }
  for (const [n, w] of plan.walls.entries()) {
    if (n % 20 === 19) yield STOP;
    const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
    const [dx, dz] = [(w.bx - w.ax) / long, (w.bz - w.az) / long];
    // The room is left of the way from a to b, which is where `t` is less than 0.
    const [t0, t1] = w.outer ? (w.rooms[0] >= 0 ? [-OUTER, 0.02] : [-0.02, OUTER]) : [-INNER / 2, INNER / 2];
    for (const { from, to } of solidParts(plan, w, EASY)) {
      const pieces = Math.max(1, Math.ceil((to - from) / PIECE));
      const each = (to - from) / pieces;
      for (let k = 0; k < pieces; k++) writeBox(map, w.ax + dx * (from + each * k), w.az + dz * (from + each * k), dx, dz, each, t0, t1);
    }
    if (!w.outer) continue;
    // Where the outline turns inward the corner has the thickness of the wall all around it.
    for (const [x, z] of [[w.ax, w.az], [w.bx, w.bz]] as const) {
      if (!plan.doors.some((d) => d.outer !== null && Math.hypot(d.x - x, d.z - z) < d.width / 2 + OUTER - 0.02)) writeDisc(map, x, z, OUTER);
    }
  }
  for (const { core } of plan.stairs) {
    const c = frame.cores[core] as Core;
    const [x, z] = at(c, c.land, 0);
    writeBox(map, x, z, Math.cos(c.turn), Math.sin(c.turn), stepsBox(c)[2] - c.land, -c.lane - RAIL, c.lane + RAIL);
  }
  // Nobody gets down to the tracks below ground.
  if (frame.metro && plan.floor === frame.metro.floor) for (const { u0, u1, v0, v1 } of pitsOf(frame.metro)) {
    const [x, z] = onMetro(frame.metro, u0, 0);
    writeBox(map, x, z, frame.metro.dx, frame.metro.dz, u1 - u0, v0, v1);
  }
  for (let i = 0; i < map.clear.length; i++) {
    if (i % 400_000 === 399_999) yield STOP;
    const cm = map.clear[i] as number;
    if (cm > -SEES) map.clear[i] = Math.min(SEES, cm + SHOULDER * 100);
    map.blocked[i] = (map.clear[i] as number) >= 0 ? 0 : 1;
  }
  walks.set(plan, map);
  return map;
}

export const floorWalk = (plan: FloorPlan, frame: Frame): WalkMap => runAll(walkSteps(plan, frame));

/** The walk map of a floor with things in its way. Boxes come by their middle, the way their front looks and half their size. */
export function walkAround(bare: WalkMap, things: readonly { x: number; z: number; c: number; s: number; hw: number; hd: number }[]): WalkMap {
  const map: WalkMap = { ...bare, clear: bare.clear.slice(), blocked: bare.blocked.slice() };
  writeThings(map, things);
  return map;
}

/** Puts things in the way on a walk map itself. */
export function writeThings(map: WalkMap, things: readonly { x: number; z: number; c: number; s: number; hw: number; hd: number }[]): void {
  const { cell, originX, originZ, width, height, clear, blocked } = map;
  const reach = SEES / 100;
  for (const q of things) {
    const [ex, ez] = [Math.abs(q.c) * q.hd + Math.abs(q.s) * q.hw + reach, Math.abs(q.s) * q.hd + Math.abs(q.c) * q.hw + reach];
    for (let r = Math.max(0, Math.floor((q.z - ez - originZ) / cell)); r <= Math.min(height - 1, Math.floor((q.z + ez - originZ) / cell)); r++) {
      for (let c = Math.max(0, Math.floor((q.x - ex - originX) / cell)); c <= Math.min(width - 1, Math.floor((q.x + ex - originX) / cell)); c++) {
        const [px, pz] = [originX + (c + 0.5) * cell - q.x, originZ + (r + 0.5) * cell - q.z];
        const [ou, ov] = [Math.abs(px * q.c + pz * q.s) - q.hd, Math.abs(pz * q.c - px * q.s) - q.hw];
        const cm = Math.max(-SEES, Math.floor(((ou > 0 && ov > 0 ? Math.sqrt(ou * ou + ov * ov) : Math.max(ou, ov)) + SHOULDER) * 100));
        const i = r * width + c;
        if (cm >= (clear[i] as number)) continue;
        clear[i] = cm;
        if (cm < 0) blocked[i] = 1;
      }
    }
  }
}

function writeDisc(map: WalkMap, x: number, z: number, round: number): void {
  const reach = round + SEES / 100;
  const { cell, originX, originZ, width, height, clear } = map;
  for (let r = Math.max(0, Math.floor((z - reach - originZ) / cell)); r <= Math.min(height - 1, Math.floor((z + reach - originZ) / cell)); r++) {
    for (let c = Math.max(0, Math.floor((x - reach - originX) / cell)); c <= Math.min(width - 1, Math.floor((x + reach - originX) / cell)); c++) {
      const cm = Math.floor((Math.hypot(originX + (c + 0.5) * cell - x, originZ + (r + 0.5) * cell - z) - round) * 100);
      const i = r * width + c;
      if (cm < (clear[i] as number)) clear[i] = cm;
    }
  }
}

/**
 * Where somebody can stand on a stair, from the landing before its first flight, up, around at the back, and up again
 * to the landing above. Seen from above no spot of one turn lies over another, so its height is `heightOnStair`. One that
 * goes straight on has a landing at both ends and the rail between its lanes.
 */
export function stairWalk(c: Core): WalkMap {
  const box = stairBox(c);
  const ends = [at(c, box[0], box[1]), at(c, box[2], box[1]), at(c, box[2], box[3]), at(c, box[0], box[3])];
  const [xs, zs] = [ends.map((p) => p[0]), ends.map((p) => p[1])];
  const map = emptyMap(Math.min(...xs) - 0.5, Math.min(...zs) - 0.5, Math.max(...xs) + 0.5, Math.max(...zs) + 0.5, STAIR_CELL);
  for (let i = 0; i < map.clear.length; i++) {
    const [x, z] = [map.originX + ((i % map.width) + 0.5) * STAIR_CELL, map.originZ + (Math.floor(i / map.width) + 0.5) * STAIR_CELL];
    const [u, v] = within(c, x, z);
    // To the walls, and to the rail between the two flights, which runs on over the landing.
    const walls = Math.min(u - box[0], box[2] - u, v - box[1], box[3] - v);
    const rail = Math.hypot(Math.max(0, u - c.land - c.run, isStraight(c) ? c.land - u : 0), v);
    map.clear[i] = Math.max(-SEES, Math.min(SEES, Math.floor((Math.min(walls, rail) + SHOULDER) * 100)));
    map.blocked[i] = (map.clear[i] as number) >= 0 ? 0 : 1;
  }
  return map;
}

/** The landing between two turns of a stair. */
export function landingWalk(c: Core): WalkMap {
  const map = stairWalk(c);
  for (let i = 0; i < map.clear.length; i++) {
    const [x, z] = [map.originX + ((i % map.width) + 0.5) * STAIR_CELL, map.originZ + (Math.floor(i / map.width) + 0.5) * STAIR_CELL];
    const [u, v] = within(c, x, z);
    map.clear[i] = Math.max(-SEES, Math.min(SEES, Math.floor((Math.min(u, c.land - u, v + c.lane, c.lane - v) + SHOULDER) * 100)));
    map.blocked[i] = (map.clear[i] as number) >= 0 ? 0 : 1;
  }
  return map;
}

/** How high a spot of one turn is over where the turn begins, in metres. `tall` is what the whole turn climbs. */
export function heightOnStair(c: Core, tall: number, x: number, z: number): number {
  const [u, v] = within(c, x, z);
  const share = Math.max(0, Math.min(1, (u - c.land) / c.run));
  if (isStraight(c)) return share * tall;
  return v < 0 ? (share * tall) / 2 : tall - (share * tall) / 2;
}

/** The heights of the turns of a stair from one floor to the next. */
export const turnHeight = (c: Core, storey: number): { turns: number; tall: number } => {
  const turns = turnsOf(c, storey);
  return { turns, tall: riseOf(c, storey) / turns };
};

/** The region of the floor right beside a spot, or -1. */
function regionNear(map: WalkMap, chart: Chart, x: number, z: number): number {
  let [best, off] = [-1, 1];
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const i = indexAt(map, x + dx * map.cell, z + dz * map.cell);
      const region = i < 0 ? -1 : chart.regionAt(i, 0);
      const far = Math.hypot(dx, dz) * map.cell;
      if (region >= 0 && far < off) [best, off] = [region, far];
    }
  }
  return best;
}

/**
 * Puts in more doors where a stair in the middle of a room cuts one part of it off from another. `allowed` says between
 * which rooms there may be one.
 */
export function* mend(plan: FloorPlan, frame: Frame, allowed: (a: number, b: number) => boolean = () => true): Steps<FloorPlan> {
  const { cutOff, halves } = yield* reachSteps(plan, frame);
  const near = new Set([...cutOff, ...halves, ...plan.rooms.filter((r) => r.use === 'core').map((r) => r.id)]);
  const map = yield* walkSteps(plan, frame);
  const chart = yield* chartSteps(map);
  const groups = new Map<number, number>();
  const find = (i: number): number => {
    const up = groups.get(i) ?? i;
    return up === i ? i : find(up);
  };
  const more: FloorPlan['doors'] = [];
  let n = 0;
  for (const d of moreDoors(plan, frame, near)) {
    if (n++ % 50 === 49) yield STOP;
    if (!allowed(d.a, d.b)) continue;
    if ([...plan.doors, ...more].some((o) => Math.hypot(o.x - d.x, o.z - d.z) < d.width / 2 + o.width / 2 + 0.3)) continue;
    const [a, b] = [regionNear(map, chart, d.x - d.nx * 0.6, d.z - d.nz * 0.6), regionNear(map, chart, d.x + d.nx * 0.6, d.z + d.nz * 0.6)];
    if (a < 0 || b < 0 || find(a) === find(b)) continue;
    groups.set(find(a), find(b));
    more.push(d);
  }
  return more.length > 0 ? { ...plan, doors: [...plan.doors, ...more] } : plan;
}

/** The squares of a room by which region of the floor they belong to: the largest region first. `among` says which squares count. */
function regionsIn(map: WalkMap, rings: readonly number[][], among: Reach['reached'] = () => true): [region: number, squares: number][] {
  const chart = chartOf(map);
  const count = new Map<number, number>();
  // One square in three tells enough.
  fill(map, rings, (i) => {
    if (i % 3 !== 0) return;
    const region = chart.regionAt(i, 0);
    if (region >= 0 && among(i)) count.set(region, (count.get(region) ?? 0) + 1);
  });
  return [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
}

/** What can be walked to on a floor. */
export interface Reach {
  /** Whether every room can. */
  ok: boolean;
  /** The rooms that cannot. */
  cutOff: number[];
  /** Rooms that can, but not all of them: a neck too narrow to pass, or a stair, shuts off an end that is worth a door. */
  halves: number[];
  /** Whether a square of the walk map can. */
  reached: (i: number) => boolean;
}
/** Square metres that are worth a door. */
const HALF = 6;

/**
 * Whether every room of a floor can be walked to. A floor begins at its stairs, and the ground floor at its doors as
 * well: they meet in the street. `furnished` is its walk map with what stands in the rooms, when that is to be asked,
 * and what could be reached without that: only there it can be in the way.
 */
export function* reachSteps(plan: FloorPlan, frame: Frame, furnished?: { map: WalkMap; bare: Reach }): Steps<Reach> {
  const map = furnished?.map ?? (yield* walkSteps(plan, frame));
  const chart = yield* chartSteps(map);
  yield STOP;
  const near = (x: number, z: number): number => regionNear(map, chart, x, z);
  const outer = plan.doors.filter((d) => d.outer !== null).map((d) => ({ room: d.a, region: near(d.x - d.nx * 0.65, d.z - d.nz * 0.65) }));
  const stairs = plan.stairs.map(({ core }) => {
    const c = frame.cores[core] as Core;
    const room = plan.rooms.find((r) => r.core === core && r.use === 'core')?.id ?? 0;
    // One that goes straight on is left at its other end by whoever comes up.
    const ends = !isStraight(c) ? [c.land * 0.45] : [...(c.to > plan.floor ? [c.land * 0.45] : []), ...(c.from < plan.floor ? [longOf(c) - c.land * 0.45] : [])];
    return ends.map((u) => ({ room, region: near(...at(c, u, 0)) }));
  }).flat();
  const cutOff = new Set<number>();
  const halves: number[] = [];
  // Everybody can go around by the street, so one door that leads on is enough.
  const home = new Set<number>([...outer, ...stairs.slice(0, outer.length > 0 ? 0 : 1)].map((s) => s.region));
  home.delete(-1);
  // Pieces of a floor that do not touch are joined by the stairs in them.
  const pieces = new Set<number>();
  for (const s of stairs) {
    if (s.region < 0) cutOff.add(s.room);
    else pieces.add(s.region);
  }
  for (const d of outer) if (d.region < 0) cutOff.add(d.room);
  const [least] = home;
  const joined = least === undefined ? pieces : home;
  for (const p of pieces) if (!joined.has(p) && separate(plan, frame, p, joined, map)) joined.add(p);
  for (const { id, ring, holes } of plan.rooms) {
    if (id % 12 === 11) yield STOP;
    const found = regionsIn(map, [ring, ...holes], furnished && !furnished.bare.cutOff.includes(id) ? furnished.bare.reached : undefined);
    if (!found[0] || !joined.has(found[0][0])) cutOff.add(id);
    // One square in three was counted.
    if (found.some(([region, n]) => !joined.has(region) && n * 3 * map.cell ** 2 > HALF)) halves.push(id);
  }
  for (const [i, s] of stairs.entries()) if (s.region >= 0 && !joined.has(s.region)) cutOff.add(stairs[i]?.room ?? 0);
  return { ok: cutOff.size === 0, cutOff: [...cutOff].sort((a, b) => a - b), halves: halves.filter((id) => !cutOff.has(id)), reached: (i) => joined.has(chart.regionAt(i, 0)) };
}

export const reaches = (plan: FloorPlan, frame: Frame): Reach => runAll(reachSteps(plan, frame));

/** Whether a region lies on a piece of floor that touches none of those reached. */
function separate(plan: FloorPlan, _frame: Frame, region: number, joined: ReadonlySet<number>, map: WalkMap): boolean {
  const groups = plan.rooms.map((r) => r.id);
  const find = (i: number): number => (groups[i] === i ? i : find(groups[i] as number));
  for (const w of plan.walls) if (w.rooms[0] >= 0 && w.rooms[1] >= 0) groups[find(w.rooms[0])] = find(w.rooms[1]);
  let own = -1;
  const taken = new Set<number>();
  for (const r of plan.rooms) {
    for (const [found] of regionsIn(map, [r.ring, ...r.holes])) {
      if (found === region) own = find(r.id);
      if (joined.has(found)) taken.add(find(r.id));
    }
  }
  return own >= 0 && !taken.has(own);
}

/** So many squares of free floor that hang together are more than a corner behind things. */
const OPEN = 25;

/**
 * The spot to stand on that is nearest to another, in the same room when there is one, or without one to the middle of
 * the largest room. It is never one that is shut in by furniture, nor in an end that nobody can walk to, where there is another.
 */
export function freeIn(plan: FloorPlan, map: WalkMap, near?: { x: number; z: number }): { x: number; z: number } {
  const chart = chartOf(map);
  const open = (i: number): boolean => i >= 0 && (chart.size[chart.regionAt(i, 0)] ?? 0) >= OPEN;
  if (near && isFree(map, near.x, near.z, 0.3) && open(indexAt(map, near.x, near.z))) return near;
  const own = near && plan.rooms.filter((r) => contains([r.ring, ...r.holes], near.x, near.z));
  const largest = plan.rooms.filter((r) => r.core === null).sort((a, b) => b.area - a.area).slice(0, 1);
  let best = { x: 0, z: 0, off: Infinity };
  const isMain = (i: number): boolean => i >= 0 && chart.regionAt(i, 0) === chart.largest;
  for (const [rooms, clear, fits] of [[own ?? largest, 40, isMain], [own ?? largest, 30, isMain], [own ?? largest, 40, open], [own ?? largest, 30, open], [plan.rooms, 40, open]] as const) {
    for (const room of rooms) {
      const goal = near ?? spotIn([room.ring, ...room.holes]) ?? { x: 0, z: 0 };
      fill(map, [room.ring, ...room.holes], (i) => {
        if ((map.clear[i] as number) < clear || !fits(i)) return;
        const [x, z] = [map.originX + ((i % map.width) + 0.5) * map.cell, map.originZ + (Math.floor(i / map.width) + 0.5) * map.cell];
        const off = Math.hypot(goal.x - x, goal.z - z);
        if (off < best.off) best = { x, z, off };
      });
    }
    if (best.off < Infinity) break;
  }
  return best.off < Infinity || !near ? { x: best.x, z: best.z } : near;
}

export const offLanes = (c: Core, x: number, z: number): number => offBox(c, stepsBox(c), x, z);
