import { type Piece, pieceOf, stops } from '../../content/furniture.ts';
import type { Part } from '../../content/patterns.ts';
import type { Ranks } from '../../content/ranks.ts';
import type { Rng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import type { WalkMap } from '../city/walk.ts';
import { at as inCore, type Core, liftBox, longOf, OUTER } from './cores.ts';
import { meet, type Placed, type Quad, quadOf } from './fit.ts';
import type { FloorPlan, Room } from './plan.ts';
import { groundOf } from './room.ts';

/**
 * Straight ranks of the same things through a whole hall. Every block of them has free floor all around it, so nothing
 * is ever shut off, and nobody has to ask after each piece: a hall of thirty thousand square metres takes a moment.
 */

const STOP = { done: 0, total: 1 };
/** The walk map knows no further than this how far off a wall is, in metres. */
const KNOWN = 0.9;
/** Metres between two spots at which a block is asked about. */
const EACH = 0.45;
/** Metres that a place along a rank is moved by, to find where a hall that is not straight begins. */
const SLIDE = 0.25;
const BAY = 2.5;
/** In a hall up to so many square metres it matters where the first rank stands. */
const SMALL = 500;

type Finish = (piece: Piece) => number;

/** What the floor in front of doors and stairs asks for. */
export function zonesOf(plan: FloorPlan, room: Room, cores: readonly Core[], { front, bay = front, inner = Math.min(front, 1.6) }: { front: number; bay?: number; inner?: number }): Quad[] {
  const out: Quad[] = [];
  for (const d of plan.doors) {
    if (d.a !== room.id && d.b !== room.id) continue;
    const way = d.a === room.id ? -1 : 1;
    const lorries = d.outer !== null && d.width > BAY;
    const deep = lorries ? bay : d.outer !== null ? front : inner;
    out.push({ x: d.x + (d.nx * way * deep) / 2, z: d.z + (d.nz * way * deep) / 2, c: d.nx * way, s: d.nz * way, hd: deep / 2, hw: d.width / 2 + (lorries ? 1.6 : 0.3), y0: 0, y1: 9 });
  }
  const g = groundOf([room.ring, ...room.holes]);
  for (const c of cores) {
    if (!g.has(...inCore(c, -0.6, 0))) continue;
    const lift = liftBox(c);
    const [v0, v1] = [Math.min(-c.lane, lift?.[1] ?? 0), Math.max(c.lane, lift?.[3] ?? 0)];
    const [x, z] = inCore(c, -0.9, (v0 + v1) / 2);
    out.push({ x, z, c: Math.cos(c.turn), s: Math.sin(c.turn), hd: 0.95, hw: (v1 - v0) / 2 + 0.3, y0: 0, y1: 9 });
    if (c.open) {
      const [mx, mz] = inCore(c, longOf(c) / 2, 0);
      out.push({ x: mx, z: mz, c: Math.cos(c.turn), s: Math.sin(c.turn), hd: longOf(c) / 2 + 0.1, hw: c.lane + 0.1, y0: 0, y1: 9 });
    }
  }
  return out;
}

/** A hall as its ranks see it: `t` goes along them and `d` from one to the next, from the head or from a wall on. */
interface Seen {
  spot(t: number, d: number): [x: number, z: number];
  /** The way that `d` goes. */
  c: number;
  s: number;
  t0: number;
  t1: number;
  long: number;
}

/** Whether a box has so many metres of free floor on every side. */
export function clearAround(map: WalkMap, has: (x: number, z: number) => boolean, zones: readonly Quad[], q: Quad, along: number, across: number): boolean {
  for (const z of zones) if (meet(z, q, 0)) return false;
  // Beyond what the map knows the edge of a larger box is asked about.
  const [more, over] = [Math.max(0, along - KNOWN), Math.max(0, across - KNOWN)];
  const [hw, hd] = [q.hw + more, q.hd + over];
  const need = Math.min(KNOWN, along, across) * 100;
  const [nw, nd] = [Math.max(1, Math.ceil((hw * 2) / EACH)), Math.max(1, Math.ceil((hd * 2) / EACH))];
  for (let i = 0; i <= nw; i++) for (let j = 0; j <= nd; j++) {
    const edge = i === 0 || j === 0 || i === nw || j === nd;
    if (!edge && (i % 2 === 1 || j % 2 === 1)) continue;
    const a = -hw + (hw * 2 * i) / nw;
    const b = -hd + (hd * 2 * j) / nd;
    const x = q.x + q.c * b - q.s * a;
    const z = q.z + q.s * b + q.c * a;
    const col = Math.floor((x - map.originX) / map.cell);
    const row = Math.floor((z - map.originZ) / map.cell);
    if (col < 0 || row < 0 || col >= map.width || row >= map.height) return false;
    if ((map.clear[row * map.width + col] as number) < need || !has(x, z)) return false;
  }
  return true;
}

/** Puts the pieces of a set where they belong. */
export function setAt(parts: readonly Part[], x: number, z: number, nx: number, nz: number, room: number, finish: Finish): Placed[] {
  const turn = Math.atan2(nz, nx);
  return parts.map((p) => {
    const piece = pieceOf(p.piece);
    return { piece: p.piece, x: x + nx * p.v - nz * p.u, z: z + nz * p.v + nx * p.u, y: p.y ?? piece.hangs ?? 0, turn: turn + (p.turn * Math.PI) / 2, finish: finish(piece), room };
  });
}

/** Lays the ranks of one room. `tall` is its height: nothing reaches higher. */
export function* ranksIn(plan: FloorPlan, room: Room, map: WalkMap, cores: readonly Core[], spec: Ranks, rng: Rng, finish: Finish, tall: number): Steps<Placed[]> {
  const g = groundOf([room.ring, ...room.holes]);
  const has = (x: number, z: number): boolean => g.has(x, z);
  const zones = zonesOf(plan, room, cores, { front: spec.front, ...(spec.bay === undefined ? {} : { bay: spec.bay }) });
  const units = spec.units.filter((u) => u.every((p) => (p.y ?? 0) + pieceOf(p.piece).size[2] < tall - 0.08));
  if (units.length === 0) return [];
  let [half, deep] = [0, 0];
  for (const p of units.flat()) {
    const [w, d] = pieceOf(p.piece).size;
    const [a, b] = p.turn % 2 === 1 ? [d / 2, w / 2] : [w / 2, d / 2];
    [half, deep] = [Math.max(half, Math.abs(p.u) + a), Math.max(deep, Math.abs(p.v) + b)];
  }
  const wide = half * 2 + (spec.between ?? 0.01);
  const [u0, v0, u1, v1] = g.box;
  const seen: Seen[] = [];
  const see = (across: boolean, flip: boolean): Seen => {
    // `across`: `d` goes along the ground's first way.
    const [c, s] = [Math.cos(g.turn), Math.sin(g.turn)];
    const [nx, nz] = across ? [c, s] : [-s, c];
    const way = flip ? -1 : 1;
    const from = across ? (flip ? u1 : u0) : flip ? v1 : v0;
    return {
      c: nx * way, s: nz * way,
      spot: (t, d) => (across ? g.fromOwn(from + way * d, t) : g.fromOwn(t, from + way * d)),
      ...(across ? { t0: v0, t1: v1, long: u1 - u0 } : { t0: u0, t1: u1, long: v1 - v0 }),
    };
  };
  const longer = u1 - u0 >= v1 - v0;
  if (spec.head !== undefined) {
    // The end of the hall that is furthest from its main door.
    const own = plan.doors.filter((d) => d.a === room.id || d.b === room.id);
    const door = own.filter((d) => d.outer !== null).sort((a, b) => b.width - a.width)[0] ?? own.sort((a, b) => b.width - a.width)[0];
    const [du, dv] = door ? g.toOwn(door.x, door.z) : [u0, v0];
    const flip = longer ? du > (u0 + u1) / 2 : dv > (v0 + v1) / 2;
    seen.push(see(longer, !flip));
  } else {
    const across = spec.lie === 'short' ? longer : !longer;
    seen.push(see(across, false), see(!across, false));
  }
  let best: { placed: Placed[]; count: number } = { placed: [], count: 0 };
  for (const [n, view] of seen.entries()) {
    const facing = spec.head !== undefined;
    // Ranks with a head look back at it.
    const [nx, nz] = facing ? [-view.c, -view.s] : [view.c, view.s];
    const { from, middle } = facing ? headOf(view, has) : { from: 0, middle: (view.t0 + view.t1) / 2 };
    const focus: Placed[] = [];
    const inWay: Quad[] = [];
    for (const set of facing ? (spec.focus ?? []) : []) {
      const [x, z] = view.spot(middle, from + OUTER + 0.03);
      const put = setAt(set, x, z, view.c, view.s, room.id, finish).filter((p) => p.y + pieceOf(p.piece).size[2] < tall - 0.06);
      const quads = put.map((p) => quadOf(p, pieceOf(p.piece)));
      if (!quads.every((q, i) => pieceOf((put[i] as Placed).piece).flat || inside(q, has, map) && !zones.some((o) => meet(o, q, 0)))) continue;
      focus.push(...put);
      inWay.push(...quads.filter((_, i) => stops(pieceOf((put[i] as Placed).piece), (put[i] as Placed).y)));
      break;
    }
    yield STOP;
    const pitch = deep * 2 + spec.aisle;
    const phases = facing ? [0] : Array.from({ length: room.area < SMALL ? Math.ceil(pitch / 0.45) : 4 }, (_, i, n = room.area < SMALL ? Math.ceil(pitch / 0.45) : 4) => (i * pitch) / n);
    for (const phase of phases) {
      const luck = rng.fork('ranks', n);
      const placed: Placed[] = [...focus];
      let [count, ranks, turn] = [0, 0, 0];
      const first = from + (facing ? OUTER + (spec.head as number) : spec.edge + OUTER) + deep + phase;
      for (let d = first; d < view.long - deep && ranks < (spec.most ?? Infinity); d += pitch) {
        yield STOP;
        let put = 0;
        // Outward from the way through the middle, to both sides of it.
        for (const side of [1, -1]) for (let t = middle + side * (spec.cross / 2); side > 0 ? t < view.t1 : t > view.t0; t += side * (spec.block + spec.cross)) {
          let [kind, left] = [luck.int(0, units.length - 1), luck.int(2, 5)];
          const fits = Math.floor(spec.block / wide + 1e-6);
          // Every place by itself, all of them in one line from rank to rank.
          for (let k = 0; k < fits; k++) {
            if (left-- <= 0) [kind, left] = [kind + 1, luck.int(1, 4)];
            const empty = luck.next() < (spec.gaps ?? 0);
            const [x, z] = view.spot(t + side * (k + 0.5) * wide, d);
            const q: Quad = { x, z, c: nx, s: nz, hw: half, hd: deep, y0: 0, y1: 2 };
            if (empty || inWay.some((o) => meet(o, { ...q, hd: deep + 0.8, hw: half + 0.3 }, 0)) || !clearAround(map, has, zones, q, spec.edge, spec.edge)) continue;
            placed.push(...setAt(units[(spec.inTurn ? turn++ : kind) % units.length] as readonly Part[], x, z, nx, nz, room.id, finish));
            put++;
          }
        }
        count += put;
        if (put > 0) ranks++;
      }
      if (count > best.count * (n === 0 ? 1.02 : 1.35) || (best.placed.length === 0 && placed.length > 0)) best = { placed, count };
    }
    if (best.count > 0 && facing) break;
  }
  return best.placed;
}

/** Whether a thing stands wholly on free floor. */
function inside(q: Quad, has: (x: number, z: number) => boolean, map: WalkMap): boolean {
  for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, 0, 1]) {
    const [x, z] = [q.x + q.c * b * q.hd - q.s * a * q.hw, q.z + q.s * b * q.hd + q.c * a * q.hw];
    if (!has(x, z)) return false;
    const i = Math.floor((z - map.originZ) / map.cell) * map.width + Math.floor((x - map.originX) / map.cell);
    if ((map.clear[i] as number) < (b < 0 ? -20 : 8)) return false;
  }
  return true;
}

/** Where the wall at the head of a hall is, and the middle of the hall before it. An apse is part of it as far as it is wide enough. */
function headOf({ spot, t0, t1, long }: Seen, has: (x: number, z: number) => boolean): { from: number; middle: number } {
  const wideAt = (d: number): { wide: number; middle: number } => {
    let [best, run, end] = [0, 0, t0];
    for (let t = t0 + SLIDE / 2; t < t1; t += SLIDE) {
      run = has(...spot(t, d)) ? run + SLIDE : 0;
      if (run > best) [best, end] = [run, t + SLIDE / 2];
    }
    return { wide: best, middle: end - best / 2 };
  };
  const { wide, middle } = wideAt(long * 0.4);
  for (let d = 0.05; d < long * 0.4; d += 0.1) if (wideAt(d).wide > Math.min(5, wide * 0.6) && has(...spot(middle, d))) return { from: d - 0.05, middle };
  return { from: 0, middle };
}
