import { FURNITURE, type Piece, pieceOf, stops } from '../../src/content/furniture.ts';
import { contains } from '../../src/core/poly.ts';
import { fill, type WalkMap } from '../../src/sim/city/walk.ts';
import { reachSteps } from '../../src/sim/building/floorWalk.ts';
import { runAll } from '../../src/core/steps.ts';
import type { Frame } from '../../src/sim/building/frame.ts';
import type { Placed } from '../../src/sim/building/furnish.ts';
import type { FloorPlan, Room, Wall } from '../../src/sim/building/plan.ts';
import { homesOf } from '../../src/sim/building/home.ts';
import { NEEDS } from '../../src/content/patterns.ts';
import { shopsOn } from '../../src/sim/building/shop.ts';
import { wingOn } from '../../src/sim/building/wing.ts';
import { windowsOf } from '../../src/sim/building/windows.ts';
import { meet, type Quad, quadOf } from '../../src/sim/building/fit.ts';

type P = [number, number];
/** The corners of a thing seen from above, `less` smaller on every side. */
export function cornersOf(p: Placed, less = 0): P[] {
  const [w, d] = pieceOf(p.piece).size;
  const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => {
    const [u, v] = [a * (w / 2 - less), b * (d / 2 - less)];
    return [p.x + c * v - s * u, p.z + s * v + c * u];
  });
}
/** Whether two shapes with straight sides and no dents lie over each other: written apart from the game's own way of asking. */
export function lap(a: readonly P[], b: readonly P[]): boolean {
  for (const shape of [a, b]) {
    for (let i = 0; i < shape.length; i++) {
      const [[ax, az], [bx, bz]] = [shape[i] as P, shape[(i + 1) % shape.length] as P];
      const [nx, nz] = [bz - az, ax - bx];
      const on = (list: readonly P[]): P => {
        const v = list.map(([x, z]) => x * nx + z * nz);
        return [Math.min(...v), Math.max(...v)];
      };
      const [p, q] = [on(a), on(b)];
      if (p[1] <= q[0] + 1e-9 || q[1] <= p[0] + 1e-9) return false;
    }
  }
  return true;
}
const thick = (w: Wall): readonly [number, number] => (w.outer ? (w.rooms[0] >= 0 ? [0, 0.3] : [-0.3, 0]) : [-0.075, 0.075]);
/** A wall as a shape, its thickness on the side that it has it. */
function wallBox(w: Wall, less: number): P[] {
  const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
  const [dx, dz] = [(w.bx - w.ax) / long, (w.bz - w.az) / long];
  const [from, to] = thick(w);
  const p = (t: number, off: number): P => [w.ax + dx * t + dz * off, w.az + dz * t - dx * off];
  return [p(0, from + less), p(long, from + less), p(long, to - less), p(0, to - less)];
}

/** Metres. No two things whose middles are further apart than this touch: the longest is a fire engine. */
const NEXT_TO = 8;

/** What is wrong with how a floor is furnished. */
export function furnitureFlaws(plan: FloorPlan, frame: Frame, placed: readonly Placed[], map: WalkMap): string[] {
  const out: string[] = [];
  const things = placed.map((p, n) => ({ p, n, piece: pieceOf(p.piece), q: cornersOf(p, 0.01) }));
  const glass = windowsOf(frame, plan);
  for (const room of plan.rooms) {
    const own = things.filter((t) => t.p.room === room.id);
    if (own.length === 0) continue;
    const walls = plan.walls.filter((w) => w.rooms.includes(room.id) && Math.hypot(w.bx - w.ax, w.bz - w.az) > 0.05);
    const wrong = (t: (typeof own)[number], what: string): void => void out.push(`floor ${plan.floor}, room ${room.id} ${room.use}: ${t.p.piece} ${what}`);
    const rings = [room.ring, ...room.holes];
    // Seven thousand things stand in the largest hall: only those in the squares around one can touch it.
    const cellOf = (v: number): number => Math.floor(v / NEXT_TO);
    const cells = Map.groupBy(own, ({ p }) => `${cellOf(p.x)} ${cellOf(p.z)}`);
    const besides = ({ p }: (typeof own)[number]): typeof own => [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => cells.get(`${cellOf(p.x) + i} ${cellOf(p.z) + j}`) ?? []));
    for (const t of own) {
      const close = besides(t);
      const { p, piece, q } = t;
      const top = p.y + piece.size[2];
      if (piece.finishes[p.finish] === undefined) wrong(t, `has no finish ${p.finish}`);
      if (!q.every(([x, z]) => contains(rings, x, z))) wrong(t, 'is not in its room');
      if (walls.some((w) => lap(q, wallBox(w, 0.01)))) wrong(t, 'is in a wall');
      for (const o of close) {
        if (o.n <= t.n || piece.flat || o.piece.flat || Math.abs(o.p.x - p.x) > 4 || Math.abs(o.p.z - p.z) > 4) continue;
        if (o.p.y >= top - 0.01 || p.y >= o.p.y + o.piece.size[2] - 0.01) continue;
        if (lap(q, o.q)) wrong(t, `stands in ${o.p.piece}`);
      }
      if (p.y > 0.01 && piece.hangs === undefined && !close.some((o) => o.piece.top !== undefined && Math.abs(o.p.y + o.piece.top - p.y) < 0.01 && lap(q, o.q))) wrong(t, 'floats');
      if (piece.hangs !== undefined && !piece.hung && !walls.some((w) => near(w, p, piece))) wrong(t, 'hangs on nothing');
      if (!piece.flat) {
        for (const d of plan.doors) {
          if ((d.a !== room.id && d.b !== room.id) || p.y > 2.1) continue;
          const way = d.a === room.id ? -1 : 1;
          const deep = d.outer !== null ? 1.2 : 0.975;
          const at = (side: number, far: number): P => [d.x + d.nx * way * far - d.nz * side, d.z + d.nz * way * far + d.nx * side];
          if (lap(q, [at(-d.width / 2, 0), at(d.width / 2, 0), at(d.width / 2, deep - 0.02), at(-d.width / 2, deep - 0.02)])) wrong(t, 'is in the way of a door');
        }
        if (piece.is !== 'bed' && piece.is !== 'seat' && !piece.drape && !piece.show && top > 0.91) {
          for (const g of glass) {
            if (g.room !== room.id || top <= g.low + 0.01 || p.y >= g.high) continue;
            const w = plan.walls[g.wall] as Wall;
            const [nx, nz] = inward(w, room);
            const at = ([x, z]: P, far: number): P => [x + nx * far, z + nz * far];
            const [a, b] = [[g.ax, g.az] as P, [g.bx, g.bz] as P];
            // Right before it, a hand's breadth in from both of its ends.
            const [ma, mb] = [mix(a, b, 0.08), mix(a, b, 0.92)];
            if (lap(q, [at(ma, 0.3), at(mb, 0.3), at(mb, 0.6), at(ma, 0.6)])) wrong(t, 'stands before glass');
          }
        }
      }
      if (piece.stand === 'front' && p.y < 1.2) {
        const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
        const at = (u: number, v: number): P => [p.x + c * v - s * u, p.z + s * v + c * u];
        const d = piece.size[1] / 2;
        const before = [at(-0.29, d + 0.01), at(0.29, d + 0.01), at(0.29, d + 0.56), at(-0.29, d + 0.56)];
        if (close.some((o) => stops(o.piece, o.p.y) && lap(before, o.q)) || walls.some((w) => lap(before, wallBox(w, 0.03)))) wrong(t, 'cannot be stood before');
        if (!standable(map, before)) wrong(t, 'cannot be walked to');
      }
      if (piece.stand === 'any') {
        const wide = cornersOf(p, -0.55);
        if (!standable(map, wide)) wrong(t, 'cannot be walked to');
      }
    }
  }
  const bare = runAll(reachSteps(plan, frame));
  const full = runAll(reachSteps(plan, frame, { map, bare }));
  const cut = full.cutOff.filter((r) => !bare.cutOff.includes(r));
  if (cut.length > 0) out.push(`floor ${plan.floor}: furniture cuts off ${cut}`);
  return out;
}
const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function standable(map: WalkMap, ring: readonly P[]): boolean {
  let free = false;
  fill(map, [ring.flat()], (i) => (free ||= (map.clear[i] as number) >= 30));
  return free;
}
function inward(w: Wall, room: Room): P {
  const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
  const way = w.rooms[0] === room.id ? 1 : -1;
  return [((w.bz - w.az) / long) * way, (-(w.bx - w.ax) / long) * way];
}
/** Whether a thing has its back to a wall: within 5 cm of its face, and along it. */
export function near(w: Wall, p: Placed, piece: Piece): boolean {
  const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
  const [dx, dz] = [(w.bx - w.ax) / long, (w.bz - w.az) / long];
  const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
  const [bx, bz] = [p.x - c * (piece.size[1] / 2), p.z - s * (piece.size[1] / 2)];
  const off = Math.abs((bx - w.ax) * dz - (bz - w.az) * dx);
  const along = (bx - w.ax) * dx + (bz - w.az) * dz;
  return Math.abs(c * dx + s * dz) < 0.02 && Math.abs(off - (w.outer ? 0.3 : 0.075)) < 0.05 && along > -0.4 && along < long + 0.4;
}

/** What a room of each use has to have in it. */
const MUST: Record<string, readonly (readonly string[])[]> = {
  bedroom: [['bed']],
  kitchen: [['cooker'], ['sink'], ['fridge']],
  open: [['cooker'], ['sink'], ['fridge']],
  studio: [['bed'], ['cooker'], ['sink']],
  bedsit: [['bed']],
  bath: [['toilet'], ['sink']],
  wc: [['toilet']],
};
/** The same for the rooms of shops, hospitals and stations, by what the pieces are that they cannot do without. */
export const lackingShops = (plan: FloorPlan, frame: Frame, placed: readonly Placed[]): { rooms: number; lack: string[] } => {
  const out = { rooms: 0, lack: [] as string[] };
  for (const s of [...shopsOn(plan, frame, 1), ...[wingOn(plan, frame, 1)].filter((w) => w !== null)]) for (const [id, role] of s.rooms) {
    const needs = NEEDS[role] ?? [];
    if (needs.length === 0) continue;
    out.rooms++;
    const own = placed.filter((p) => p.room === id).map((p) => pieceOf(p.piece).is);
    const gone = needs.map((list) => pieceOf(list[0] as string).is).filter((is) => !own.includes(is));
    if (gone.length > 0) out.lack.push(`floor ${plan.floor}, room ${id}: a ${role} of ${plan.rooms[id]?.area.toFixed(1)} m² has no ${gone.join(', ')}`);
  }
  return out;
};
/** The rooms that lack something they are for. */
export function lacking(plan: FloorPlan, placed: readonly Placed[]): string[] {
  return plan.rooms.flatMap((r) => {
    const gone = (MUST[r.use] ?? []).filter((any) => !placed.some((p) => p.room === r.id && any.includes(pieceOf(p.piece).is)));
    return gone.length > 0 ? [`floor ${plan.floor}, room ${r.id}: a ${r.use} of ${r.area.toFixed(1)} m² has no ${gone.join(', ')}`] : [];
  });
}
export const COUNT = Object.keys(FURNITURE).length;

/** What came of furnishing many floors. */
export interface Furnishing {
  floors: number;
  homes: number;
  things: number;
  wrong: string[];
  lack: string[];
  rooms: number;
  /** Milliseconds for each floor, and which one took the longest. */
  times: number[];
  where: string;
}
export const noFurniture = (): Furnishing => ({ floors: 0, homes: 0, things: 0, wrong: [], lack: [], rooms: 0, times: [], where: '' });

/** Columns of a parking deck that stand in a bay, or so near a car that they look as if they went through it. */
export function columnFlaws(placed: readonly Placed[]): string[] {
  const quads = (is: (piece: string) => boolean): Quad[] => placed.filter((p) => is(p.piece)).map((p) => quadOf(p, pieceOf(p.piece)));
  const [bays, cars] = [quads((p) => p === 'bay-lines'), quads((p) => p.startsWith('car-'))];
  return quads((p) => p === 'column-deck').flatMap((c) => (bays.some((b) => meet(b, c, 0.04)) || cars.some((o) => meet({ ...o, hw: o.hw + 0.2 }, c, 0)) ? [`a column in a bay at ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`] : []));
}

/** Furnishes one more floor of building `i`, and looks for what is wrong with that. */
export function addFurnished(out: Furnishing, plan: FloorPlan, frame: Frame, i: number, furnish: () => { placed: readonly Placed[]; map: WalkMap }): void {
  const began = performance.now();
  const { placed, map } = furnish();
  const took = performance.now() - began;
  if (took > Math.max(0, ...out.times)) out.where = `building ${i}, floor ${plan.floor}, ${Math.round(plan.rooms.reduce((s, r) => s + r.area, 0))} m²`;
  out.times.push(took);
  out.floors++;
  out.things += placed.length;
  out.homes += homesOf(plan, frame).length;
  const shops = lackingShops(plan, frame, placed);
  out.rooms += plan.rooms.filter((r) => MUST[r.use]).length + shops.rooms;
  out.lack.push(...shops.lack.map((f) => `${i}: ${f}`));
  out.wrong.push(...[...furnitureFlaws(plan, frame, placed, map), ...columnFlaws(placed)].map((f) => `${i}: ${f}`));
  out.lack.push(...lacking(plan, placed).map((f) => `${i}: ${f}`));
}

export function sayFurnished(title: string, { floors, homes, things, lack, rooms, times, where }: Furnishing): void {
  const sorted = times.toSorted((a, b) => a - b);
  const mean = sorted.reduce((s, t) => s + t, 0) / Math.max(1, sorted.length);
  process.stdout.write(`${title}: ${floors} floors furnished, ${homes} homes, ${things} things (${(things / Math.max(1, homes)).toFixed(0)} a home), ${lack.length} of ${rooms} rooms lack something; mean ${mean.toFixed(1)} ms, half under ${(sorted[sorted.length >> 1] ?? 0).toFixed(1)}, worst ${(sorted.at(-1) ?? 0).toFixed(0)} (${where})\n`);
}
