import { type FrontId, type StyleId, type SurfaceId, tileIndex, type WallPart } from '../../content/surfaces.ts';
import { shade } from '../../core/colour.ts';
import { area, centroid } from '../../core/poly.ts';
import { createRng, hash32 } from '../../core/rng.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import { type Around, lookAround } from './around.ts';
import { BAY, baysOf, type Edge, frontOf, runsOf, type Storeys, storeysOf, styleOf, tintOf } from './facades.ts';
import { CUT, fillRings, FLOOR, MeshBuilder, type MeshData, plain, SURFACE, soundRings } from './mesh.ts';
import { type Gable, gablesOf, inset } from './roofs.ts';
import { solidsOf } from './solids.ts';
import { awning, balconies, blades, gable, gableTrim, PARAPET, parapet, stairHead } from './trim.ts';

export { solidsOf } from './solids.ts';

/** Where one building is in its chunk's mesh, and the box around it. */
export interface BuildingRange {
  /** Index into the place's buildings. */
  building: number;
  firstIndex: number;
  indexCount: number;
  minY: number;
  /** The highest it is drawn: above the roof there is a parapet, or a ridge. */
  maxY: number;
  box: [minX: number, minZ: number, maxX: number, maxZ: number];
}

/** Strips on the ground, with one number for each corner. */
export interface Strip {
  positions: Float32Array;
  dark: Float32Array;
  indexes: Uint32Array;
}

/** A board with a building's name, over the front of its shop. */
export interface SignSpot {
  building: number;
  name: string;
  /** The middle of its lower edge, a hand's width out from the wall. */
  x: number;
  y: number;
  z: number;
  /** The way it faces. */
  nx: number;
  nz: number;
  /** The longest it may be, in metres. */
  wide: number;
}

export interface Chunk {
  cx: number;
  cz: number;
  /** Walls and roofs. */
  mesh: MeshData;
  /** What stands out from them, for drawing up close: parapets, balconies, awnings, eaves. */
  trim: MeshData;
  /** For each corner of the trim, the index of its building. */
  trimOf: Float32Array;
  ranges: BuildingRange[];
  /** The darker ground along the foot of walls: strips from `dark` 1 at the wall to 0 further out. */
  signs: SignSpot[];
  shade: Strip;
  /** The ground in front of shops, where their light falls: 1 at the wall to 0 further out. */
  spill: Strip;
}

/** Buildings made between two stops. */
const EACH_STEP = 25;
/** A street further than this from a wall, in metres, is not one the wall stands on. */
const FACES = 16;
/** Houses taller than this are blocks of flats in all but name. */
const HOUSE_HIGHEST = 13;
const NO_DOOR = 255;
/** One bay in so many has a door, where a wall is long. */
const DOOR_EVERY = 8;

/** What a wall looks at: a street, somebody else's wall up to some height, or neither. */
interface Outlook {
  front: boolean;
  shut: number;
  /** Close enough to the wall across for only small windows. */
  narrow: boolean;
}

function outlookOf(around: Around, building: number, ax: number, az: number, bx: number, bz: number, nx: number, nz: number): Outlook {
  const long = Math.hypot(bx - ax, bz - az);
  // The second lowest of three heights: one corner behind a neighbour is not a wall behind it.
  const tops = [0.15, 0.5, 0.85].map((t) => around.roofAt(ax + (bx - ax) * t + nx * 0.7, az + (bz - az) * t + nz * 0.7, building)).sort((p, q) => p - q);
  const shut = tops[1] as number;
  const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
  const narrow = [2.2, 4].some((off) => around.roofAt(mx + nx * off, mz + nz * off, building) > 2.5);
  if (shut > 2.5 || long < 1) return { front: false, shut, narrow };
  const road = around.streetNear(mx, mz, FACES, (s) => s.cls !== 'rail');
  if (!road) return { front: false, shut, narrow };
  const [tx, tz] = [road.x - mx, road.z - mz];
  const far = Math.hypot(tx, tz) || 1;
  return { front: (tx * nx + tz * nz) / far > 0.5, shut, narrow };
}

/** Every building as a true-size solid with its surfaces, in square chunks by where its middle is. */
export function* buildingSteps(place: PlaceFile, chunkSize: number, seed = 1): Steps<{ chunks: Chunk[] }> {
  const open = new Map<string, { cx: number; cz: number; mesh: MeshBuilder; trim: MeshBuilder; trimOf: number[]; foot: Foot; spill: Foot; signs: SignSpot[]; ranges: BuildingRange[] }>();
  const total = place.buildings.length;
  yield { done: 0, total };
  const around = lookAround(place);
  for (let index = 0; index < total; index++) {
    if (index % EACH_STEP === 0) yield { done: index, total };
    const b = place.buildings[index] as Building;
    const solids = solidsOf(b).flatMap(({ rings, base, height }) => {
      const sound = height > base ? soundRings(rings) : null;
      return sound ? [{ rings: sound, base, height }] : [];
    });
    if (solids.length === 0) continue;

    const middle = centroid(b.rings[0] ?? solids[0]?.rings[0] ?? []);
    const [cx, cz] = [Math.floor(middle.x / chunkSize), Math.floor(middle.z / chunkSize)];
    const chunk = open.get(`${cx},${cz}`) ?? { cx, cz, mesh: new MeshBuilder(), trim: new MeshBuilder(), trimOf: [], foot: { positions: [], dark: [], indexes: [] }, spill: { positions: [], dark: [], indexes: [] }, signs: [], ranges: [] };
    open.set(`${cx},${cz}`, chunk);
    const { mesh, trim, trimOf } = chunk;
    const firstIndex = mesh.indexCount;
    const range: BuildingRange = { building: index, firstIndex, indexCount: 0, minY: Infinity, maxY: 0, box: [Infinity, Infinity, -Infinity, -Infinity] };
    const over = dress(b, index, solids, { mesh, trim, signs: chunk.signs, spill: chunk.spill }, around, seed);
    while (trimOf.length < trim.corners) trimOf.push(index);
    for (const { rings, base, height } of solids) {
      if (base === 0) for (const [r, ring] of rings.entries()) shadeFoot(chunk.foot, ring, r === 0 ? -SHADE : SHADE);
      range.minY = Math.min(range.minY, base);
      range.maxY = Math.max(range.maxY, height + over);
      const outer = rings[0] as number[];
      for (let i = 0; i < outer.length; i += 2) {
        const [x, z] = [outer[i] as number, outer[i + 1] as number];
        range.box = [Math.min(range.box[0], x), Math.min(range.box[1], z), Math.max(range.box[2], x), Math.max(range.box[3], z)];
      }
    }
    range.indexCount = mesh.indexCount - firstIndex;
    chunk.ranges.push(range);
  }
  return { chunks: [...open.values()].map(({ cx, cz, mesh, trim, trimOf, foot, spill, signs, ranges }) => ({
    cx,
    cz,
    mesh: mesh.done(),
    trim: trim.done(),
    trimOf: Float32Array.from(trimOf),
    ranges,
    signs,
    shade: stripOf(foot),
    spill: stripOf(spill),
  })) };
}

interface Foot {
  positions: number[];
  dark: number[];
  indexes: number[];
}

const stripOf = ({ positions, dark, indexes }: Foot): Strip => ({ positions: Float32Array.from(positions), dark: Float32Array.from(dark), indexes: Uint32Array.from(indexes) });

/** How far the light of a shop falls, in metres, and how much wider it is there on each side. */
const SPILL = 4.5;
const SPILL_WIDER = 2.2;

function spillLight({ positions, dark, indexes }: Foot, e: Edge, [ox, oz]: readonly [number, number]): void {
  const long = Math.hypot(e.bx - e.ax, e.bz - e.az);
  const [dx, dz] = [((e.bx - e.ax) / long) * SPILL_WIDER, ((e.bz - e.az) / long) * SPILL_WIDER];
  const first = positions.length / 3;
  const put = (x: number, z: number, light: number): void => {
    positions.push(x, SHADE_HIGH, z);
    dark.push(light);
  };
  put(e.ax, e.az, 1);
  put(e.bx, e.bz, 1);
  put(e.bx + ox * SPILL, e.bz + oz * SPILL, 0);
  put(e.ax + ox * SPILL, e.az + oz * SPILL, 0);
  // It fades to both sides as well.
  put(e.ax - dx, e.az - dz, 0);
  put(e.bx + dx, e.bz + dz, 0);
  put(e.ax - dx * 0.7 + ox * SPILL * 0.7, e.az - dz * 0.7 + oz * SPILL * 0.7, 0);
  put(e.bx + dx * 0.7 + ox * SPILL * 0.7, e.bz + dz * 0.7 + oz * SPILL * 0.7, 0);
  for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [0, 3, 6], [0, 6, 4], [1, 5, 7], [1, 7, 2]] as const) indexes.push(first + a, first + b, first + c);
}

/** How wide the shade along a wall is, and how high over the ground it is drawn, in metres. */
const SHADE = 1.1;
const SHADE_HIGH = 0.03;

function shadeFoot({ positions, dark, indexes }: Foot, ring: readonly number[], by: number): void {
  const outer = inset(ring, by);
  const first = positions.length / 3;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    positions.push(ring[i * 2] as number, SHADE_HIGH, ring[i * 2 + 1] as number, outer[i * 2] as number, SHADE_HIGH, outer[i * 2 + 1] as number);
    dark.push(1, 0);
    const [a, b] = [first + i * 2, first + ((i + 1) % n) * 2];
    indexes.push(a, b, b + 1, a, b + 1, a + 1);
  }
}

/** The way of a ring's longest edge, along which its roof is laid. */
function lieOf(ring: readonly number[]): number {
  let [long, turn] = [0, 0];
  for (let i = 0; i < ring.length; i += 2) {
    const k = (i + 2) % ring.length;
    const [dx, dz] = [(ring[k] as number) - (ring[i] as number), (ring[k + 1] as number) - (ring[i + 1] as number)];
    const size = Math.hypot(dx, dz);
    if (size > long + 1e-6) [long, turn] = [size, Math.atan2(dz, dx)];
  }
  return turn;
}

/** Streets of small bars and shops one above the other: their signs stand out from the wall. */
const BLADED: ReadonlySet<StyleId> = new Set<StyleId>(['pencil-tiled', 'pencil-panel', 'pencil-brick', 'office-banded']);

function boardOn(e: Edge, out: readonly [number, number], first: number, building: number, name: string): SignSpot {
  const [x, z] = [(e.ax + e.bx) / 2 + out[0] * 0.14, (e.az + e.bz) / 2 + out[1] * 0.14];
  return { building, name, x, y: first >= 4 ? 3.08 : 2.84, z, nx: out[0], nz: out[1], wide: e.to - e.from };
}

const part = (style: StyleId, name: WallPart): number => tileIndex(`${style}-${name}`);

function dress(b: Building, index: number, solids: readonly { rings: number[][]; base: number; height: number }[], to: { mesh: MeshBuilder; trim: MeshBuilder; signs: SignSpot[]; spill: Foot }, around: Around, seed: number): number {
  const { mesh, trim } = to;
  const style = styleOf(b, seed);
  const front = frontOf(b, seed);
  const tint = tintOf(b, style, seed);
  const luck = createRng(seed).fork('dress', b.id);
  const own = hash32(seed, b.id) & 0xffff;
  const roofTile: SurfaceId = luck.pick(['roof-gravel', 'roof-slab', 'roof-sheet', 'roof-slab'] as const);
  const roofTint = shade([255, 255, 255], 0.82 + 0.18 * luck.next());
  const lowest = Math.min(...solids.map((s) => s.base));
  const clear = (x: number, z: number): boolean => around.roofAt(x, z, index) === 0;
  /** How far its roof goes on above the top of its walls. */
  let over = 0;
  let tallest: (typeof solids)[number] | null = null;
  /** The longest front with a shop in it. */
  let board: SignSpot | null = null;

  for (const solid of solids) {
    const { rings, base, height } = solid;
    const storeys = storeysOf(b.floors, base, height);
    const gables = b.kind === 'house' && solids.length === 1 && rings.length === 1 && height <= HOUSE_HIGHEST ? gablesOf(rings[0] as number[]) : [];
    const flat = gables.length === 0;
    over = Math.max(over, flat ? PARAPET : Math.max(...gables.map((g) => g.rise)));
    walls(rings, storeys, { base, top: height + (flat ? PARAPET : 0) });
    const triangles = fillRings(rings);
    const lie = lieOf(rings[0] as number[]);
    if (triangles) {
      if (flat) {
        mesh.brush = { ...plain(tileIndex(roofTile), roofTint, CUT.floor), walls: [0, own, 0, base] };
        mesh.flat(rings, triangles, height, 1, lie);
      } else {
        // The floor that shows when the house is cut down.
        mesh.brush = plain(tileIndex('floor'));
        mesh.flat(rings, triangles, FLOOR, 1, lie);
      }
      if (base > 0) {
        mesh.brush = { ...plain(tileIndex('render'), shade(tint, 0.6)), walls: [0, own, 0, base] };
        mesh.flat(rings, triangles, base, -1, lie);
      }
    }
    if (!flat) pitched(gables, height);
    trim.brush = plain(0);
    if (base === lowest || flat) parapet(trim, rings, height, tint, flat, base);
    if (tallest === null || height > tallest.height) tallest = solid;
  }
  if (tallest && b.kind !== 'house' && tallest.height > 5 && Math.abs(area(tallest.rings[0] as number[])) > 70) {
    stairHead(trim, tallest.rings, tallest.height, lieOf(tallest.rings[0] as number[]), style, tint, luck.fork('stairs'));
  }

  if (board) to.signs.push(board);
  return over;

  function pitched(gables: readonly Gable[], eaves: number): void {
    const tile = tileIndex(luck.next() < 0.45 ? 'roof-tile-a' : 'roof-tile-b');
    const tone = shade([255, 252, 248], 0.8 + 0.2 * luck.next());
    for (const g of gables) {
      gable(mesh, g, eaves, tile, tone, part(style, 'blank'), tint);
      gableTrim(trim, g, eaves, luck.fork('ridge', Math.round(g.x * 10), Math.round(g.z * 10)));
    }
  }

  function walls(rings: readonly number[][], storeys: Storeys, { base, top }: { base: number; top: number }): void {
    rings.forEach((ring, r) => {
      const forward = area(ring) > 0 !== r > 0;
      const edges = runsOf(ring);
      const looks = edges.map((e): Outlook & { out: [number, number] } => {
        const long = Math.hypot(e.bx - e.ax, e.bz - e.az) || 1;
        const way = forward ? 1 : -1;
        const out: [number, number] = [((e.bz - e.az) / long) * way, (-(e.bx - e.ax) / long) * way];
        return { ...outlookOf(around, index, e.ax, e.az, e.bx, e.bz, ...out), out };
      });
      // One that stands on no street shows its best side to wherever there is room.
      if (r === 0 && !looks.some((l) => l.front)) {
        let best = -1;
        edges.forEach((e, i) => {
          if ((looks[i]?.shut ?? 0) <= 2.5 && (best < 0 || e.long > (edges[best]?.long ?? 0) + 0.01)) best = i;
        });
        edges.forEach((e, i) => {
          const look = looks[i];
          if (look && best >= 0 && e.run === edges[best]?.run) look.front = look.shut <= 2.5;
        });
      }
      const doors = new Map<number, number>();
      edges.forEach((e, i) => {
        const look = looks[i] as (typeof looks)[number];
        const { bays, blank } = baysOf(e.long);
        if (!doors.has(e.run)) doors.set(e.run, bays > 0 ? luck.int(0, Math.min(bays, DOOR_EVERY) - 1) : NO_DOOR);
        const blankTile = part(style, 'blank');
        const shop = front && look.front && storeys.first > 0 ? front : null;
        // Low buildings and gaps have small windows at the back. Towers look out on every side.
        const side = part(style, look.narrow || b.height < 16 ? 'side' : 'upper');
        mesh.brush = {
          tint,
          door: look.front ? (doors.get(e.run) as number) : NO_DOOR,
          tiles: look.front ? [shop ? tileIndex(`${shop}-open`) : part(style, 'ground'), part(style, 'upper'), part(style, 'top'), blankTile] : look.shut >= top - PARAPET ? [blankTile, blankTile, blankTile, blankTile] : [side, side, part(style, 'top'), blankTile],
          more: [shop ? tileIndex(`${shop}-shut`) : part(style, 'door'), look.front || side === part(style, 'upper') ? part(style, 'odd') : blankTile, SURFACE.wall, CUT.follow],
          facts: [storeys.low, storeys.first, storeys.each, storeys.count],
          walls: [bays, own, look.shut, base],
        };
        const [from, to2] = [e.from - blank, e.to - blank];
        // Bays are counted from left to right as somebody outside sees them, or doors would be drawn as in a mirror.
        if (forward) mesh.wall(e.ax, e.az, e.bx, e.bz, base, top, [bays * BAY - from, bays * BAY - to2]);
        else mesh.wall(e.bx, e.bz, e.ax, e.az, base, top, [to2, from]);
        if (!look.front || r > 0) return;
        if (style === 'flats-slab' && base === 0) balconies(trim, e, look.out, storeys, tint, clear);
        if (shop && b.name && e.to - e.from > Math.max(2.4, board?.wide ?? 0)) board = boardOn(e, look.out, storeys.first, index, b.name);
        if (shop && BLADED.has(style) && e.long > 4 && luck.next() < 0.7) blades(trim, e, look.out, storeys, top - PARAPET, luck.fork('blades', i), clear);
        if (shop && e.to - e.from > 2.5) spillLight(to.spill, e, look.out);
        if (shop) awning(trim, e, look.out, storeys, shop as FrontId, luck.fork('awning', e.run), clear);
      });
    });
  }
}

export const buildBuildings = (place: PlaceFile, chunkSize: number, seed = 1): { chunks: Chunk[] } => runAll(buildingSteps(place, chunkSize, seed));

