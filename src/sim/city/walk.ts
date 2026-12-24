import { runAll, type Steps } from '../../core/steps.ts';
import type { PlaceFile, Street } from '../place/shape.ts';
import { solidsOf } from './buildings.ts';
import { soundRings } from './mesh.ts';

/** Where a person can stand, in squares of half a metre. */
export interface WalkMap {
  cell: 0.5;
  originX: number;
  originZ: number;
  width: number;
  height: number;
  /** What is at the middle of each square: 0 free, 1 building, 2 water, 3 past the edge of the place, 4 rails, 5 something in the street. */
  blocked: Uint8Array;
  /**
   * Centimetres from the middle of each square to the nearest thing that blocks, less than 0 inside it, and never
   * further than `SEES`. Read between the squares it follows walls at any angle, where squares alone would be steps.
   */
  clear: Int8Array;
  /** Goes up with every change, so that whoever worked something out from the map knows to do it again. */
  version: number;
}

export interface Spot {
  x: number;
  z: number;
}

const CELL = 0.5;
const [BUILDING, WATER, EDGE, RAIL, THING] = [1, 2, 3, 4, 5] as const;
/** Centimetres. */
const SEES = 100;
/** A solid that begins this high leaves room to walk under. */
const HEADROOM = 2.5;
/** A way over water or rails is never narrower than this. */
const NARROWEST_WAY = 1.2;
/** Distances are written along pieces of wall no longer than this. */
const PIECE = 4;

export function* walkSteps(place: PlaceFile): Steps<WalkMap> {
  const { radius } = place;
  const width = Math.ceil((radius * 2) / CELL) + 2;
  const origin = (-width * CELL) / 2;
  const map: WalkMap = { cell: CELL, originX: origin, originZ: origin, width, height: width, blocked: new Uint8Array(width * width), clear: new Int8Array(width * width).fill(SEES), version: 0 };
  const total = place.buildings.length + place.streets.length;
  yield { done: 0, total };

  const ways = place.streets.filter((s) => s.level !== 'tunnel' && s.cls !== 'rail');
  const rails = place.streets.filter((s) => s.level === 'ground' && s.cls === 'rail');
  const wayWidth = (s: Street): number => Math.max(NARROWEST_WAY, s.width);
  // Only what is drawn can block: broken and tiny shapes are left out in the same way.
  const areas = (cls: 'water' | 'paved'): { rings: number[][] }[] =>
    place.ground.flatMap((g) => {
      const rings = g.cls === cls ? soundRings(g.rings) : null;
      return rings ? [{ rings }] : [];
    });
  const water = areas('water');
  const paved = areas('paved');

  const wet = new Uint8Array(water.length > 0 ? width * width : 0);
  for (const { rings } of water) fill(map, rings, (i) => (wet[i] = 1));
  const railed = new Uint8Array(rails.length > 0 ? width * width : 0);
  for (const s of rails) fillStrip(map, s.pts, s.width, (i) => (railed[i] = 1));
  yield { done: 0, total };
  // Whatever lies over water or rails can be walked on.
  const street = new Uint8Array(wet.length + railed.length > 0 ? width * width : 0);
  const pier = new Uint8Array(wet.length);
  if (street.length > 0) {
    for (let n = 0; n < ways.length; n++) {
      if (n % 100 === 0) yield { done: n, total };
      const s = ways[n] as Street;
      fillStrip(map, s.pts, wayWidth(s), (i) => (street[i] = 1));
    }
  }
  if (pier.length > 0) for (const { rings } of paved) fill(map, rings, (i) => (pier[i] = 1));
  for (let i = 0; i < street.length; i++) {
    if (i % 1_000_000 === 0) yield { done: ways.length, total };
    if (street[i]) continue;
    if (railed[i]) map.blocked[i] = RAIL;
    else if (wet[i] && !pier[i]) map.blocked[i] = WATER;
  }

  const near = (list: Uint8Array, x: number, z: number): boolean => list[indexAt(map, x, z)] === 1;
  if (wet.length > 0) {
    const crossed = (x: number, z: number): boolean => near(street, x, z) || near(pier, x, z);
    for (const { rings } of water) for (const ring of rings) edges(ring, true, (a, b, c, d) => stamp(map, a, b, c, d, (x, z) => !crossed(x, z)));
    const overWater = (x: number, z: number): boolean => near(wet, x, z) && !crossed(x, z);
    for (const s of ways) sides(s.pts, wayWidth(s), (a, b, c, d, nx, nz) => stamp(map, a, b, c, d, (x, z) => overWater(x + nx * 0.3, z + nz * 0.3)));
    for (const { rings } of paved) {
      for (const ring of rings) {
        edges(ring, true, (a, b, c, d) => {
          const long = Math.hypot(c - a, d - b) || 1;
          const [nx, nz] = [((d - b) / long) * 0.3, (-(c - a) / long) * 0.3];
          stamp(map, a, b, c, d, (x, z) => overWater(x + nx, z + nz) || overWater(x - nx, z - nz));
        });
      }
    }
  }
  if (railed.length > 0) {
    for (const s of rails) sides(s.pts, s.width, (a, b, c, d) => stamp(map, a, b, c, d, (x, z) => !near(street, x, z)));
    const overRail = (x: number, z: number): boolean => near(railed, x, z) && !near(street, x, z);
    for (const s of ways) sides(s.pts, wayWidth(s), (a, b, c, d, nx, nz) => stamp(map, a, b, c, d, (x, z) => overRail(x + nx * 0.3, z + nz * 0.3)));
  }

  for (let n = 0; n < place.buildings.length; n++) {
    if (n % 25 === 0) yield { done: place.streets.length + n, total };
    for (const solid of solidsOf(place.buildings[n] as PlaceFile['buildings'][number])) {
      const rings = solid.base < HEADROOM && solid.height > solid.base ? soundRings(solid.rings) : null;
      if (!rings) continue;
      fill(map, rings, (i) => (map.blocked[i] = BUILDING));
      for (const ring of rings) edges(ring, true, (a, b, c, d) => stamp(map, a, b, c, d));
    }
  }
  yield { done: total, total };

  for (let row = 0; row < width; row++) {
    if (row % 100 === 0) yield { done: total, total };
    const z = origin + (row + 0.5) * CELL;
    // Between these the edge of the place is out of sight.
    const inner = Math.sqrt(Math.max(0, (radius - SEES / 100) ** 2 - z * z));
    for (let i = row * width, x = origin + CELL / 2; i < (row + 1) * width; i++, x += CELL) {
      if (map.blocked[i] !== 0) map.clear[i] = -(map.clear[i] as number);
      if (x > -inner && x < inner) continue;
      const room = (radius - Math.hypot(x, z)) * 100;
      if (room < 0 && map.blocked[i] === 0) map.blocked[i] = EDGE;
      map.clear[i] = Math.max(-SEES, Math.min(map.clear[i] as number, Math.floor(room)));
    }
  }
  return map;
}

export const buildWalkMap = (place: PlaceFile): WalkMap => runAll(walkSteps(place));

/** Something that stands on the ground: a box around a spot, turned, with round corners of `round` metres. */
export interface Block {
  x: number;
  z: number;
  turn: number;
  halfLong: number;
  halfWide: number;
  round: number;
}

/** Puts one more thing in the way. */
export function block(map: WalkMap, { x, z, turn, halfLong, halfWide, round }: Block): void {
  map.version++;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const reach = SEES / 100 + Math.hypot(halfLong, halfWide) + round;
  const from = (v: number, origin: number): number => Math.max(0, Math.floor((v - reach - origin) / CELL));
  const to = (v: number, origin: number, size: number): number => Math.min(size - 1, Math.floor((v + reach - origin) / CELL));
  for (let row = from(z, map.originZ); row <= to(z, map.originZ, map.height); row++) {
    const dz = map.originZ + (row + 0.5) * CELL - z;
    for (let col = from(x, map.originX); col <= to(x, map.originX, map.width); col++) {
      const dx = map.originX + (col + 0.5) * CELL - x;
      const [u, v] = [Math.abs(dx * c + dz * s) - halfLong, Math.abs(dz * c - dx * s) - halfWide];
      const off = (u > 0 || v > 0 ? Math.hypot(Math.max(u, 0), Math.max(v, 0)) : Math.max(u, v)) - round;
      if (off >= SEES / 100) continue;
      const i = row * map.width + col;
      const cm = Math.max(-SEES, Math.floor(off * 100));
      if (cm < (map.clear[i] as number)) map.clear[i] = cm;
      if (off < 0 && map.blocked[i] === 0) map.blocked[i] = THING;
    }
  }
}

/** Opens a way along a line of spots, through whatever is there, but not where `keep` says no. Its middle can be walked on. */
export function openWay(map: WalkMap, line: readonly Spot[], keep: (x: number, z: number) => boolean): void {
  map.version++;
  for (let n = 0; n < line.length; n++) {
    const [a, b] = [line[n] as Spot, line[n + 1] ?? (line[n] as Spot)];
    around(map, a.x, a.z, b.x, b.z, WAY, (i, off) => {
      const cm = Math.floor((WAY - off) * 100);
      if (off >= WAY || (map.blocked[i] === 0 && (map.clear[i] as number) >= cm)) return;
      const [x, z] = [map.originX + ((i % map.width) + 0.5) * CELL, map.originZ + (Math.floor(i / map.width) + 0.5) * CELL];
      if (!keep(x, z)) return;
      map.blocked[i] = 0;
      map.clear[i] = Math.max(map.clear[i] as number, cm);
    });
  }
}

/** Half the width of a way that is opened, in metres, with the room a person needs beside their middle. */
const WAY = 0.75;

export const indexAt = (map: WalkMap, x: number, z: number): number => {
  const [col, row] = [Math.floor((x - map.originX) / CELL), Math.floor((z - map.originZ) / CELL)];
  return col < 0 || row < 0 || col >= map.width || row >= map.height ? -1 : row * map.width + col;
};

/** Every square whose middle is inside the outline and in none of its holes. */
function fill(map: WalkMap, rings: readonly (readonly number[])[], mark: (index: number) => void): void {
  let [low, high] = [Infinity, -Infinity];
  for (const ring of rings) for (let i = 1; i < ring.length; i += 2) [low, high] = [Math.min(low, ring[i] as number), Math.max(high, ring[i] as number)];
  const first = Math.max(0, Math.ceil((low - map.originZ) / CELL - 0.5));
  const last = Math.min(map.height - 1, Math.floor((high - map.originZ) / CELL - 0.5));
  const cuts: number[] = [];
  for (let row = first; row <= last; row++) {
    const z = map.originZ + (row + 0.5) * CELL;
    cuts.length = 0;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [az, bz] = [ring[j + 1] as number, ring[i + 1] as number];
        if (az > z !== bz > z) cuts.push((ring[j] as number) + (((ring[i] as number) - (ring[j] as number)) * (z - az)) / (bz - az));
      }
    }
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const from = Math.max(0, Math.ceil(((cuts[k] as number) - map.originX) / CELL - 0.5));
      const to = Math.min(map.width - 1, Math.floor(((cuts[k + 1] as number) - map.originX) / CELL - 0.5));
      for (let col = from; col <= to; col++) mark(row * map.width + col);
    }
  }
}

/** Every square whose middle is within half the width of the line. The round ends are twelve-sided. */
function fillStrip(map: WalkMap, pts: readonly number[], width: number, mark: (index: number) => void): void {
  const half = width / 2;
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const [ax, az] = [pts[i] as number, pts[i + 1] as number];
    fill(map, [CIRCLE.map((v, k) => (k % 2 === 0 ? ax : az) + v * half)], mark);
    if (i + 3 >= pts.length) return;
    const [bx, bz] = [pts[i + 2] as number, pts[i + 3] as number];
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-6) continue;
    const [nx, nz] = [((bz - az) / long) * half, (-(bx - ax) / long) * half];
    fill(map, [[ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz]], mark);
  }
}

const CIRCLE = Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]).flat();

type Edge = (ax: number, az: number, bx: number, bz: number) => void;

/** Each stretch of a line, or of a ring with the one that closes it, in short pieces. */
function edges(pts: readonly number[], closed: boolean, each: Edge): void {
  const n = pts.length;
  for (let i = 0; i + (closed ? 1 : 3) < n; i += 2) {
    const j = (i + 2) % n;
    const [ax, az] = [pts[i] as number, pts[i + 1] as number];
    const [dx, dz] = [(pts[j] as number) - ax, (pts[j + 1] as number) - az];
    const pieces = Math.max(1, Math.ceil(Math.hypot(dx, dz) / PIECE));
    for (let k = 0; k < pieces; k++) each(ax + (dx * k) / pieces, az + (dz * k) / pieces, ax + (dx * (k + 1)) / pieces, az + (dz * (k + 1)) / pieces);
  }
}

/** Both sides of a strip along a line, each with the way out of it. */
function sides(pts: readonly number[], width: number, each: (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => void): void {
  edges(pts, false, (ax, az, bx, bz) => {
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-6) return;
    const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
    const half = width / 2;
    for (const way of [1, -1]) {
      const [ox, oz] = [nx * half * way, nz * half * way];
      each(ax + ox, az + oz, bx + ox, bz + oz, nx * way, nz * way);
    }
  });
}

/** Every square near a piece of a line, with how far its middle is from it. */
function around(map: WalkMap, ax: number, az: number, bx: number, bz: number, reach: number, each: (index: number, off: number) => void): void {
  const [dx, dz] = [bx - ax, bz - az];
  const long = dx * dx + dz * dz;
  const from = (low: number, origin: number): number => Math.max(0, Math.floor((low - reach - origin) / CELL));
  const to = (high: number, origin: number, size: number): number => Math.min(size - 1, Math.floor((high + reach - origin) / CELL));
  const [col0, col1] = [from(Math.min(ax, bx), map.originX), to(Math.max(ax, bx), map.originX, map.width)];
  const row1 = to(Math.max(az, bz), map.originZ, map.height);
  for (let row = from(Math.min(az, bz), map.originZ); row <= row1; row++) {
    const pz = map.originZ + (row + 0.5) * CELL - az;
    for (let col = col0; col <= col1; col++) {
      const px = map.originX + (col + 0.5) * CELL - ax;
      const t = long === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + pz * dz) / long));
      const [ox, oz] = [px - dx * t, pz - dz * t];
      each(row * map.width + col, Math.sqrt(ox * ox + oz * oz));
    }
  }
}

/** Writes how near this piece of wall is. With `keep`, only along the bits whose middle it says yes to. */
function stamp(map: WalkMap, ax: number, az: number, bx: number, bz: number, keep?: (x: number, z: number) => boolean): void {
  if (!keep) return write(map, ax, az, bx, bz);
  const bits = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / CELL));
  for (let k = 0; k < bits; k++) {
    const at = (t: number): [number, number] => [ax + ((bx - ax) * t) / bits, az + ((bz - az) * t) / bits];
    if (keep(...at(k + 0.5))) write(map, ...at(k), ...at(k + 1));
  }
}

const write = (map: WalkMap, ax: number, az: number, bx: number, bz: number): void =>
  around(map, ax, az, bx, bz, SEES / 100, (i, off) => {
    const cm = Math.floor(off * 100);
    if (cm < (map.clear[i] as number)) map.clear[i] = cm;
  });

/** Metres to the nearest thing that blocks, read between the four squares around. */
function room(map: WalkMap, x: number, z: number): number {
  const u = (x - map.originX) / CELL - 0.5;
  const v = (z - map.originZ) / CELL - 0.5;
  const [col, row] = [Math.floor(u), Math.floor(v)];
  if (!(col >= 0 && row >= 0 && col + 1 < map.width && row + 1 < map.height)) return -1;
  const [s, t] = [u - col, v - row];
  const i = row * map.width + col;
  const { clear, width } = map;
  const near = (clear[i] as number) * (1 - s) + (clear[i + 1] as number) * s;
  const far = (clear[i + width] as number) * (1 - s) + (clear[i + width + 1] as number) * s;
  return (near * (1 - t) + far * t) / 100;
}

/** Whether a person this wide, up to nearly a metre from middle to side, can stand here. */
export const isFree = (map: WalkMap, x: number, z: number, radius: number): boolean => room(map, x, z) >= radius;

/** Shorter than any wall is thick, seen by somebody who has a width. */
const STRIDE = 0.1;

/** Goes that way as far as it can, sliding along what blocks. Starting from a free spot it always ends on one. */
export function move(map: WalkMap, from: Spot, dx: number, dz: number, radius: number): Spot {
  const strides = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STRIDE));
  let { x, z } = from;
  for (let n = 0; n < strides; n++) {
    let [px, pz] = [x + dx / strides, z + dz / strides];
    // Pushed back out of the wall, straight away from it, which leaves the part of the step that goes along it.
    for (let tries = 0; tries < 4 && !isFree(map, px, pz, radius); tries++) {
      const gx = room(map, px + 0.2, pz) - room(map, px - 0.2, pz);
      const gz = room(map, px, pz + 0.2) - room(map, px, pz - 0.2);
      const steep = Math.hypot(gx, gz);
      if (steep < 1e-6) break;
      const short = radius - room(map, px, pz) + 0.002;
      px += (gx / steep) * short;
      pz += (gz / steep) * short;
    }
    if (!isFree(map, px, pz, radius)) break;
    x = px;
    z = pz;
  }
  return { x, z };
}

/** Somebody who can reach this many squares, or this share of a small place, is not shut in. */
const ROOMY = 40_000;
const ROOMY_SHARE = 0.2;

const [UNKNOWN, SHUT, OPEN] = [0, 1, 2] as const;
/** What has been found out about each square of a map, for one width of person. */
const rooms = new WeakMap<WalkMap, { radius: number; version: number; known: Uint8Array }>();

function knownRooms(map: WalkMap, radius: number): Uint8Array {
  let found = rooms.get(map);
  if (found?.radius !== radius || found.version !== map.version) {
    found = { radius, version: map.version, known: new Uint8Array(map.blocked.length) };
    rooms.set(map, found);
  }
  return found.known;
}

/** The nearest spot to stand on from which there is somewhere to go. A courtyard with no way out will do only when there is nothing else. */
export function nearestFree(map: WalkMap, x: number, z: number, radius: number): Spot {
  const real = Number.isFinite(x) && Number.isFinite(z);
  const reach = (map.width * CELL) / 2 - 1.5;
  const out = real ? Math.max(1, Math.hypot(x, z) / reach) : 1;
  const [sx, sz] = real ? [x / out, z / out] : [0, 0];

  const enough = Math.min(ROOMY, (Math.PI * reach * reach * ROOMY_SHARE) / (CELL * CELL));
  const need = radius * 100;
  const passable = (i: number): boolean => (map.clear[i] ?? -1) >= need;
  const known = knownRooms(map, radius);
  /** Whether this square is part of a large enough free area. */
  const roomy = (start: number): boolean => {
    if (known[start] !== UNKNOWN) return known[start] === OPEN;
    known[start] = SHUT;
    const mine = [start];
    let open = false;
    for (let at = 0; at < mine.length && !open; at++) {
      const i = mine[at] as number;
      for (const next of [i + 1, i - 1, i + map.width, i - map.width]) {
        if (known[next] === OPEN) open = true;
        else if (known[next] === UNKNOWN && passable(next)) {
          known[next] = SHUT;
          mine.push(next);
        }
      }
      open ||= mine.length >= enough;
    }
    if (open) for (const i of mine) known[i] = OPEN;
    return open;
  };

  const [col, row] = [Math.floor((sx - map.originX) / CELL), Math.floor((sz - map.originZ) / CELL)];
  let shut: Spot | null = null;
  if (isFree(map, sx, sz, radius)) {
    shut = { x: sx, z: sz };
    for (const dr of [0, -1, 1]) for (const dc of [0, -1, 1]) {
      const i = (row + dr) * map.width + col + dc;
      if (passable(i) && roomy(i)) return shut;
    }
  }
  let best: { spot: Spot; off: number } | null = null;
  // Outward in square rings, until no further ring can hold a nearer spot.
  for (let k = 0; k <= map.width && (best === null || (k - 1) * CELL < best.off); k++) {
    for (let r = row - k; r <= row + k; r++) {
      const step = r === row - k || r === row + k ? 1 : Math.max(1, 2 * k);
      for (let c = col - k; c <= col + k; c += step) {
        if (r < 0 || c < 0 || r >= map.height || c >= map.width) continue;
        const i = r * map.width + c;
        if (!passable(i)) continue;
        const spot = { x: map.originX + (c + 0.5) * CELL, z: map.originZ + (r + 0.5) * CELL };
        const off = Math.hypot(spot.x - sx, spot.z - sz);
        if (!isFree(map, spot.x, spot.z, radius)) continue;
        shut ??= spot;
        if ((best === null || off < best.off) && roomy(i)) best = { spot, off };
      }
    }
  }
  return best?.spot ?? shut ?? { x: sx, z: sz };
}
