import { DOOR_BOX, type DoorId, FRONTS, type FrontId, hasWideDoor, RAMP_GATE, type SurfaceId, type StyleId, STYLES_OF, type WallPart } from '../../content/surfaces.ts';
import type { Colour } from '../../core/colour.ts';
import { createRng } from '../../core/rng.ts';
import type { Building } from '../place/shape.ts';

/** Metres across one bay, and up one tile. */
export const BAY = 3;
/** Rows of a tile, and how many of them are a metre. */
const ROWS = 96;
const DENSE = 32;
/** The rows of plain wall that a storey takes more than once when it is higher than a tile. */
const [FILL_FROM, FILL_ROWS] = [8, 16];
/** Walls that turn by less than this at a corner go on as one: round towers have many short edges. */
const BEND = Math.cos((24 * Math.PI) / 180);
/** No storey is drawn higher than this. A hall of one room has rows of windows. */
const HIGHEST = 6;
const HALL_FIRST = 4.5;
const HALL_EACH = 4.2;

export const baysOf = (long: number): { bays: number; blank: number } => {
  const bays = long < 2 ? 0 : Math.floor(long / BAY + 1e-6);
  return { bays, blank: Math.max(0, long - bays * BAY) / 2 };
};

/**
 * The bays of a wall with doors at these metres along it: each door has the middle of a bay, so all are a whole number
 * of bays apart. `blank` is where the first bay begins. `cut` when a door is so near a corner that its bay goes past it.
 */
export function baysAround(long: number, doors: readonly number[]): { bays: number; blank: number; cut: boolean } {
  const first = doors[0];
  if (first === undefined) return { ...baysOf(long), cut: false };
  const from = Math.min(...doors) - BAY / 2;
  const to = Math.max(...doors) + BAY / 2;
  const blank = from < -1e-6 ? from : from - BAY * Math.floor(from / BAY + 1e-6);
  const bays = Math.max(Math.floor((long - blank) / BAY + 1e-6), Math.round((to - blank) / BAY));
  return { bays, blank, cut: from < -1e-6 || to > long + 1e-6 };
}

/** An edge of a ring, with where it lies along the whole wall that it is part of, in metres. */
export interface Edge {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  from: number;
  to: number;
  long: number;
  /** Edges of one wall share a number. */
  run: number;
}

/** The edges of a ring in order. A wall goes on around a corner that hardly turns. */
export function runsOf(ring: readonly number[]): Edge[] {
  const n = ring.length / 2;
  const raw = Array.from({ length: n }, (_, i) => {
    const j = (i + 1) % n;
    const [ax, az, bx, bz] = [ring[i * 2], ring[i * 2 + 1], ring[j * 2], ring[j * 2 + 1]] as [number, number, number, number];
    const size = Math.hypot(bx - ax, bz - az) || 1;
    return { ax, az, bx, bz, size, dx: (bx - ax) / size, dz: (bz - az) / size };
  });
  const goesOn = raw.map((e, i) => {
    const before = raw[(i + n - 1) % n] as (typeof raw)[number];
    return e.dx * before.dx + e.dz * before.dz > BEND;
  });
  const first = Math.max(0, goesOn.indexOf(false));
  const edges: Edge[] = [];
  let at = 0;
  let run = -1;
  for (let k = 0; k < n; k++) {
    const i = (first + k) % n;
    const e = raw[i] as (typeof raw)[number];
    if (k === 0 || !goesOn[i]) {
      run++;
      at = 0;
    }
    edges[i] = { ax: e.ax, az: e.az, bx: e.bx, bz: e.bz, from: at, to: at + e.size, long: 0, run };
    at += e.size;
  }
  const longs = new Map<number, number>();
  for (const e of edges) longs.set(e.run, Math.max(longs.get(e.run) ?? 0, e.to));
  for (const e of edges) e.long = longs.get(e.run) as number;
  return edges;
}

/** The storeys of a wall as they are drawn. `first` is 0 where a part begins above the ground floor. */
export interface Storeys {
  low: number;
  first: number;
  each: number;
  count: number;
}

/** Storeys for a solid from `base` up to `top`. They always end exactly at the top. */
export function storeysOf(floors: readonly number[], base: number, top: number): Storeys {
  const tall = top - base;
  const ground = floors[0] ?? tall;
  const usual = Math.min(floors[1] ?? ground, HIGHEST);
  if (base > 0) {
    if (tall < 2) return { low: base, first: 0, each: Math.max(tall, 0.1), count: 0 };
    const count = Math.max(1, Math.round(tall / usual));
    return { low: base, first: 0, each: tall / count, count };
  }
  const hall = ground > HIGHEST;
  const first = hall ? HALL_FIRST : ground;
  const above = hall && floors.length < 2 ? HALL_EACH : usual;
  const more = Math.round((tall - first) / above);
  if (tall <= first || more < 1) return { low: 0, first: tall, each: above, count: 1 };
  return { low: 0, first, each: (tall - first) / more, count: more + 1 };
}

/**
 * What is drawn at one spot of a wall: `u` metres from its first bay and `y` above the ground. The shader of the walls
 * does the same (`src/render/city/material.ts`), so a change here is a change there. `row` counts down the tile. `door` is the bay
 * with a door; `doorRow` says what is seen there.
 */
export function spotOn({ low, first, each, count }: Storeys, bays: number, u: number, y: number, door = -1): { part: Extract<WallPart, 'door' | 'ground' | 'upper' | 'top' | 'blank'>; bay: number; storey: number; row: number } {
  const h = y - low;
  const above = first > 0 ? 1 : 0;
  const storey = h < first ? 0 : Math.floor((h - first) / each) + above;
  const tall = h < first ? first : each;
  const f = h < first ? h : (h - first) % each;
  let row = ROWS - f * DENSE;
  if (row < FILL_FROM + FILL_ROWS) {
    const down = (tall - f) * DENSE;
    if (tall * DENSE < ROWS - FILL_ROWS) row = ROWS - f * DENSE;
    else if (down < FILL_FROM) row = down;
    else row = FILL_FROM + ((((row - FILL_FROM) % FILL_ROWS) + FILL_ROWS) % FILL_ROWS);
  }
  const bay = Math.floor(u / BAY);
  const part = storey === 0 && above === 1 && bay === door ? 'door' : storey === count - 1 && row < FILL_FROM ? 'top' : bay < 0 || bay >= bays || storey >= count ? 'blank' : storey === 0 && above === 1 ? 'ground' : 'upper';
  return { part, bay, storey, row };
}

/**
 * Doors cut out of their own tile show the plain wall around them. The one for lorries is 3 m high whatever the storey is,
 * so no row of it is ever taken twice. Null where the plain wall is seen. The shader does the same.
 */
export function doorRow(tile: DoorId, x: number, h: number, row: number): number | null {
  const box = DOOR_BOX[tile];
  if (!box) return row;
  const own = ROWS - h * DENSE;
  return x >= box.from && x < box.to && own >= box.top ? own : null;
}

/** Styles with a wide door that have a narrow one as well. */
const SINGLES: ReadonlySet<StyleId> = new Set<StyleId>(['flats-slab', 'flats-tiled', 'flats-shophouse', 'police']);

/** The picture of a door, as wide as the door is. `front` is the shop front around it, if any, and `three` whether a wide one has three leaves in place of two. */
export function doorTileOf(style: StyleId, front: FrontId | null, { kind, width }: { kind: 'main' | 'shop' | 'back' | 'bay' | 'open' | 'ramp'; width: number }, three = false): SurfaceId {
  if (kind === 'ramp') return RAMP_GATE;
  if (kind === 'bay') return 'door-bay';
  // A wide way in is of glass that slides, whatever its house wears.
  if (width > 2) return three ? 'door-slide-three' : 'door-slide-two';
  if (kind === 'back') return 'door-back';
  const wide = width > 1;
  if (front || kind === 'shop') {
    if (wide) return 'front-glass-shut';
    return front && front !== 'front-glass' ? `${front}-shut` : 'front-glass-single';
  }
  if (hasWideDoor(style) === wide) return `${style}-door`;
  if (!wide && SINGLES.has(style)) return `${style}-single` as DoorId;
  return wide ? 'door-double' : 'door-single';
}

const TOWERS: readonly StyleId[] = ['office-banded', 'office-glass', 'hotel-panel', 'office-stone'];

const luckOf = (b: Building, seed: number, what: string): ReturnType<typeof createRng> => createRng(seed).fork(what, b.id);

export function styleOf(b: Building, seed: number): StyleId {
  const fits = STYLES_OF[b.kind].filter((style) => {
    if (style === 'flats-shophouse') return b.floors.length <= 4;
    if (style === 'flats-slab') return b.floors.length > 2;
    if (style === 'office-glass') return b.height > 14;
    if (style.startsWith('pencil-')) return b.height <= 45;
    if (style === 'flats-tiled') return b.height <= 60;
    return true;
  });
  const luck = luckOf(b, seed, 'style');
  // Towers of offices are mostly glass.
  if (b.height > 60 && (b.kind === 'office' || b.kind === 'mall') && luck.next() < 0.6) return 'office-glass';
  // A shop in a tower does not make the tower a shop.
  if (b.height > 45 && (b.kind === 'shop' || b.kind === 'food')) return luck.pick(TOWERS);
  if (b.height > 45 && b.kind === 'station') return luck.pick(TOWERS);
  return luck.pick(fits.length > 0 ? fits : STYLES_OF[b.kind]);
}

/** What the ground floor shows to the street when there is a shop in it. */
export function frontOf(b: Building, seed: number): FrontId | null {
  const shop = b.kind === 'shop' || b.kind === 'food' || b.kind === 'supermarket';
  const under = b.shops.length > 0 && (b.kind === 'flats' || b.kind === 'office' || b.kind === 'hotel' || b.kind === 'house');
  if (!shop && !under) return null;
  if (b.kind === 'supermarket') return 'front-glass';
  const luck = luckOf(b, seed, 'front');
  if (b.kind === 'food') return luck.pick(['front-awning', 'front-awning', 'front-stall', 'front-glass'] as const);
  return luck.pick([...FRONTS, 'front-glass'] as const);
}

/** Colours that walls are painted in, in hundredths of white. */
const PAINTS = [
  [100, 99, 97],
  [96, 89, 80],
  [86, 93, 90],
  [97, 86, 80],
  [84, 89, 97],
  [100, 95, 82],
  [90, 90, 92],
  [93, 81, 74],
  [80, 88, 84],
] as const;
const PAINTED: ReadonlySet<StyleId> = new Set<StyleId>(['flats-render', 'flats-shophouse', 'house-siding', 'house-render', 'pencil-panel', 'school', 'mall-panel', 'misc']);

/** What a building's walls are multiplied with. */
export function tintOf(b: Building, style: StyleId, seed: number): Colour {
  const luck = luckOf(b, seed, 'tint');
  const light = 0.88 + 0.12 * luck.next();
  const warm = (luck.next() - 0.5) * 0.05;
  const [r, g, bl] = PAINTED.has(style) ? luck.pick(PAINTS).map((v) => v / 100) as [number, number, number] : [1, 1, 1];
  const channel = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
  return [channel(r * light * (1 + warm)), channel(g * light), channel(bl * light * (1 - warm))];
}

/** The same luck as `luck` in the shader of the walls: a number in [0, 1) from three whole numbers. */
export function shaderLuck(x: number, y: number, z: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y + 911, 668265263) + Math.imul(z + 577, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return (h & 0xffff) / 65536;
}

/** What a piece of wall wears, as `buildings.ts` writes it for the shader. */
export interface Worn {
  door: number;
  tiles: readonly [ground: number, upper: number, top: number, blank: number];
  more: readonly [door: number, odd: number, surface: number, cut: number];
  facts: readonly [low: number, first: number, each: number, count: number];
  walls: readonly [bays: number, own: number, shut: number, base: number];
}

/** Which tile is seen in one bay of one storey, by the shader's own rule. A change there is a change here. */
export function tileIn({ door, tiles, more, facts: [low, first, each, count], walls: [bays, own, against] }: Worn, bay: number, storey: number): number {
  const above = first > 0 ? 1 : 0;
  const onGround = storey === 0 && above === 1;
  const tall = onGround ? first : each;
  const foot = low + (onGround ? 0 : first + (storey - above) * each);
  if (onGround && door !== 255 && bay === door) return more[0];
  if (foot + tall * 0.5 < against || bay < 0 || bay >= bays || storey >= count) return tiles[3];
  if (onGround && tiles[0] !== tiles[1]) return tiles[0];
  return shaderLuck(own, bay, storey) < (more[1] === tiles[3] ? 0.5 : 0.03 + 0.12 * shaderLuck(own, 0, 99)) ? more[1] : tiles[1];
}
