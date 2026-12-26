import { regionOf } from '../../content/regions.ts';
import { type FrontId, HALL_GLASS, type StyleId, type SurfaceId, SURFACES, tileIndex, type WallPart } from '../../content/surfaces.ts';
import { shade } from '../../core/colour.ts';
import { area, centroid, contains } from '../../core/poly.ts';
import { createRng, hash32 } from '../../core/rng.ts';
import { partOf, runAll, type Steps } from '../../core/steps.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import { type Around, aroundOf, aroundSteps } from './around.ts';
import { ageOf } from '../building/age.ts';
import type { Door } from '../building/doors.ts';
import { BAY, baysAround, doorTileOf, type Edge, frontOf, runsOf, type Storeys, storeysOf, styleOf, tintOf } from './facades.ts';
import { BEAM, cityColumn, column, COLUMN_LONGEST, seenIn } from './columns.ts';
import { type Brush, CUT, fillRings, FLOOR, MeshBuilder, type MeshData, plain, SURFACE, soundRings } from './mesh.ts';
import { balconyWay, type Board, coolers, type Dressing, hangingSign, hangsSigns, homeBalconies, hood, porch } from './outworks.ts';
import { type Gable, gablesOf, inset } from './roofs.ts';
import { solidsOf } from './solids.ts';
import { drawTerrace, terraceOf } from './terrace.ts';
import { awning, balconies, blades, gable, doorStep, gableTrim, PARAPET, parapet, stairHead } from './trim.ts';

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

/** A street further than this from a wall, in metres, is not one the wall stands on. */
const FACES = 16;
/** Houses taller than this are blocks of flats in all but name. */
const HOUSE_HIGHEST = 13;
/** And what is no house has a pitched roof up to here. */
const PITCHED_HIGHEST = 24;
const NO_DOOR = 255;
/** The share of doors with a step. The others are level with the ground. */
const STEPPED = 0.4;
/** A solid that begins this high leaves room to walk under. */
const HEADROOM = 2.5;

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

/**
 * Every building as a true-size solid with its surfaces, in square chunks by where its middle is. Its walls have the
 * doors they are given, and no others.
 */
export function* buildingSteps(place: PlaceFile, chunkSize: number, seed = 1, doors: readonly Door[] = []): Steps<{ chunks: Chunk[] }> {
  const open = new Map<string, { cx: number; cz: number; mesh: MeshBuilder; trim: MeshBuilder; trimOf: number[]; foot: Foot; spill: Foot; signs: SignSpot[]; ranges: BuildingRange[] }>();
  const total = place.buildings.length;
  yield { done: 0, total };
  const around = yield* partOf(aroundSteps(place), { done: 0, total });
  const doorsBy = Map.groupBy(doors, (d) => d.building);
  for (let index = 0; index < total; index++) {
    yield { done: index, total };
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
    const over = dress(b, index, solids, doorsBy.get(index) ?? [], { mesh, trim, signs: chunk.signs, spill: chunk.spill }, around, seed, dressingOf(place, index, seed));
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
  const chunks: Chunk[] = [];
  for (const { cx, cz, mesh, trim, trimOf, foot, spill, signs, ranges } of open.values()) {
    chunks.push({
      cx,
      cz,
      mesh: mesh.done(),
      trim: trim.done(),
      trimOf: Float32Array.from(trimOf),
      ranges,
      signs,
      shade: stripOf(foot),
      spill: stripOf(spill),
    });
    yield { done: total, total };
  }
  return { chunks };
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

/** About how many metres a name takes on a board. */
const roomFor = (name: string): number => [...name].reduce((sum, c) => sum + (c > '\u2e80' ? 0.58 : 0.34), 0.7);

function boardOn(e: Edge, out: readonly [number, number], first: number, building: number, name: string): SignSpot {
  const [x, z] = [(e.ax + e.bx) / 2 + out[0] * 0.14, (e.az + e.bz) / 2 + out[1] * 0.14];
  return { building, name, x, y: first >= 4 ? 3.08 : 2.84, z, nx: out[0], nz: out[1], wide: e.to - e.from };
}

/** Halls with glass up to their roof. Of others one sees plain wall there. */
const GLAZED_HALL: ReadonlySet<Building['kind']> = new Set<Building['kind']>(['public', 'station', 'school', 'hotel', 'hospital', 'office']);
const part = (style: StyleId, name: WallPart): number => tileIndex(`${style}-${name}`);

function dress(b: Building, index: number, solids: readonly { rings: number[][]; base: number; height: number }[], doors: readonly Door[], to: { mesh: MeshBuilder; trim: MeshBuilder; signs: SignSpot[]; spill: Foot; balconies?: Balcony[] }, around: Around, seed: number, dressing: Dressing | null): number {
  const { mesh, trim } = to;
  const style = styleOf(b, seed);
  const things = dressing && createRng(seed).fork('outworks', b.id);
  const way = dressing && things ? balconyWay(b, style, dressing, things.fork('balconies')) : 'as ever';
  const front = frontOf(b, seed);
  const tint = tintOf(b, style, seed);
  const luck = createRng(seed).fork('dress', b.id);
  const own = hash32(seed, b.id) & 0xffff;
  const roofTile: SurfaceId = luck.pick(['roof-gravel', 'roof-slab', 'roof-sheet', 'roof-slab'] as const);
  const roofTint = shade([255, 255, 255], 0.82 + 0.18 * luck.next());
  const lowest = Math.min(...solids.map((s) => s.base));
  /** Its ground floor stands open between columns. */
  const open = doors.some((d) => d.kind === 'open');
  const clear = (x: number, z: number): boolean => around.roofAt(x, z, index) === 0;
  /** How far its roof goes on above the top of its walls. */
  let over = 0;
  let tallest: (typeof solids)[number] | null = null;
  /** The longest front with a shop in it. */
  let board: SignSpot | null = null;
  let longest = 0;
  const roofed = new Map<Door, Board | null>();
  let balconied = false;
  roofs();

  for (const solid of solids) {
    const { rings, base, height } = solid;
    const storeys = storeysOf(b.floors, base, height);
    const gables = pitchedOf(b, solids);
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
      if (base === 0 && open) {
        // A little under the floor that lies there once somebody is near.
        mesh.brush = { ...plain(tileIndex('yard-a'), [214, 214, 214]), walls: [0, own, 0, base] };
        mesh.flat(rings, triangles, FLOOR / 3, 1, lie);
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
  const terrace = dressing && tallest && terraceOf(b, tallest.rings, tallest.height, seed);
  if (terrace && tallest) drawTerrace(trim, terrace, tallest.height);
  if (tallest && b.kind !== 'house' && pitchedOf(b, solids).length === 0 && tallest.height > 5 && Math.abs(area(tallest.rings[0] as number[])) > 70) {
    stairHead(trim, tallest.rings, tallest.height, lieOf(tallest.rings[0] as number[]), style, tint, luck.fork('stairs'));
  }

  doors.forEach((d, n) => {
    // Shops are level with the street, and so are the ways in for lorries.
    if ((d.kind === 'main' || d.kind === 'back') && !(front && d.kind === 'main') && createRng(seed).fork('step', b.id, n).next() < STEPPED) doorStep(trim, d);
    if (d.kind === 'main') spillDoor(to.spill, d);
  });

  if (board) to.signs.push(board);
  return over;

  /** Balconies along a front: long ones as ever, or one for each home. */
  function hang(e: Edge, out: readonly [number, number], storeys: Storeys, grid: { bays: number; blank: number }): Board | null {
    if (way === 'as ever') {
      const has = style === 'flats-slab' ? balconies(trim, e, out, storeys, tint, clear, grid) : null;
      if (has) to.balconies?.push(has);
    } else if (way && dressing && things && (way.most > 1 || !balconied)) {
      const found = homeBalconies(trim, e, out, storeys, tint, clear, grid, way, dressing, things.fork('kept', Math.round(e.ax * 10), Math.round(e.az * 10)));
      if (found.length > 0) balconied = true;
      to.balconies?.push(...found);
      const middle = found[found.length >> 1];
      // A name that they would hang over goes onto the front of one.
      if (middle) return { x: (middle.ax + middle.bx) / 2 + out[0] * (way.deep + 0.08), z: (middle.az + middle.bz) / 2 + out[1] * (way.deep + 0.08), y: storeys.low + storeys.first + 0.08, wide: way.fins ? e.to - e.from : Math.hypot(middle.bx - middle.ax, middle.bz - middle.az) - 0.2 };
    }
    return null;
  }

  /** Roofs over the main doors, where there is room before them. */
  function roofs(): void {
    if (!dressing || !things) return;
    const first = b.floors[0] ?? 0;
    for (const [n, d] of doors.entries()) {
      if (d.kind !== 'main') continue;
      const room = (side: number, off: number): boolean => {
        const [x, z] = [d.x - d.nz * side + d.nx * off, d.z + d.nx * side + d.nz * off];
        return clear(x, z) && !around.streetNear(x, z, 0.4, (s) => s.cls !== 'footpath' && s.cls !== 'steps');
      };
      const luck = things.fork('hood', n);
      const own = Math.min(first, solids.find((s) => s.base === 0)?.height ?? first);
      const on = b.kind === 'house' ? null : hood(trim, b, d, own, b.floors.length, room, luck);
      if (on || (b.kind === 'house' && porch(trim, d, tint, own, room, dressing, luck))) roofed.set(d, on);
    }
  }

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
      const shop = (i: number): FrontId | null => (front && looks[i]?.front && storeys.first > 0 ? front : null);
      const onWall = doorsAlong(edges, looks, base === 0 ? doors : []);
      const under = base === 0 && open;
      edges.forEach((e, i) => {
        const look = looks[i] as (typeof looks)[number];
        const here = onWall.get(e.run) ?? [];
        const grid = baysAround(e.long, here.map((d) => d.along));
        const panes = MANY.has(b.kind) ? glazedOf(here) : NONE;
        const blankTile = part(style, 'blank');
        let shopFront = under ? null : shop(i);
        // Low buildings and gaps have small windows at the back. Towers look out on every side.
        const side = part(style, look.narrow || b.height < 16 ? 'side' : 'upper');
        // A hall of one room shows no rows of windows, as if it had floors: glass from the first band to the top, or plain wall.
        const hall = b.floors.length === 1 && storeys.first > 0 && storeys.count > 1;
        const above = hall ? (GLAZED_HALL.has(b.kind) && (look.front || !look.narrow) ? tileIndex(HALL_GLASS.id) : blankTile) : null;
        const wear = (from: number, to2: number, low: number, high: number, { bays, blank }: { bays: number; blank: number }, d?: (typeof here)[number]): void => {
          const t = (at: number): [number, number] => {
            const share = (at - e.from) / (e.to - e.from);
            return at === e.to ? [e.bx, e.bz] : [e.ax + (e.bx - e.ax) * share, e.az + (e.bz - e.az) * share];
          };
          const bay = d ? Math.round((d.along - blank) / BAY - 0.5) : 0;
          mesh.brush = {
            tint,
            door: d ? Math.min(NO_DOOR, forward ? bays - 1 - bay : bay) : NO_DOOR,
            tiles: look.front ? [shopFront ? tileIndex(`${shopFront}-open`) : part(style, 'ground'), above ?? part(style, 'upper'), part(style, 'top'), blankTile] : look.shut >= top - PARAPET ? [blankTile, blankTile, blankTile, blankTile] : [side, above ?? side, part(style, 'top'), blankTile],
            more: [d ? (panes.has(d.door) && look.front ? part(style, 'ground') : tileIndex(doorTileOf(style, shopFront, d.door, own % 3 === 0))) : blankTile, above ?? (look.front || side === part(style, 'upper') ? part(style, 'odd') : blankTile), SURFACE.wall, CUT.follow],
            facts: [storeys.low, storeys.first, storeys.each, storeys.count],
            walls: [bays, own, look.shut, base],
          };
          // Bays are counted from left to right as somebody outside sees them, or doors would be drawn as in a mirror.
          const [p, q] = [t(from), t(to2)];
          if (forward) mesh.wall(...p, ...q, low, high, [bays * BAY - (from - blank), bays * BAY - (to2 - blank)]);
          else mesh.wall(...q, ...p, low, high, [to2 - blank, from - blank]);
        };
        if (under) {
          const spot = (along: number): [number, number] => [e.ax + ((e.bx - e.ax) * (along - e.from)) / (e.to - e.from), e.az + ((e.bz - e.az) * (along - e.from)) / (e.to - e.from)];
          const within = (along: number): boolean => {
            const [x, z] = spot(along);
            return solids.some((s) => s.base < HEADROOM && contains(s.rings, x + look.out[0] * 0.1, z + look.out[1] * 0.1));
          };
          onEdge(e, here, within, (from, to2) => column(mesh, spot(from), spot(to2), look.out, 0, storeys.first, cityColumn(tint, [0, own, 0, base])), (from, to2, d) => {
            shopFront = d ? shop(i) : null;
            wear(from, to2, 0, storeys.first - BEAM, grid, d);
            shopFront = null;
          });
          // Above it everything is as ever, down to the edge of the floor that lies on the columns.
          wear(e.from, e.to, storeys.first - BEAM, storeys.first, { bays: 0, blank: 0 });
          wear(e.from, e.to, storeys.first, top, baysAround(e.long, []));
          if (look.front && r === 0) hang(e, look.out, storeys, baysAround(e.long, []));
          if (r === 0 && e.to - e.from > 2) spillLight(to.spill, e, look.out);
          return;
        }
        // One piece for each door, because a corner can name only one. They meet halfway between.
        const mine = here.filter((d) => d.along + BAY / 2 > e.from + 1e-6 && d.along - BAY / 2 < e.to - 1e-6);
        const split = grid.cut ? Math.min(storeys.first, top) : top;
        let from = e.from;
        mine.forEach((d, n) => {
          const next = mine[n + 1];
          const end = next ? Math.max(from, Math.min(e.to, (Math.round((d.along + BAY / 2) * 1e6) / 1e6))) : e.to;
          if (end > from) wear(from, end, base, split, grid, d);
          from = end;
        });
        if (mine.length === 0) wear(e.from, e.to, base, split, grid);
        // Over a door in a corner the windows stand as on any other wall.
        if (split < top) wear(e.from, e.to, split, top, baysAround(e.long, []));
        if (!look.front && r === 0 && base === 0 && dressing && things) coolers(trim, e, look.out, storeys, clear, grid.cut ? baysAround(e.long, []) : grid, style, SURFACES[side] as SurfaceId, forward, dressing, things.fork('coolers', i));
        if (!look.front || r > 0) return;
        const over = base === 0 ? hang(e, look.out, storeys, grid.cut ? baysAround(e.long, []) : grid) : null;
        if (shopFront && b.name && e.to - e.from > Math.max(2.4, longest)) {
          // On what stands out from the wall, or on the longest piece of wall beside it.
          const hoods = mine.filter(({ door }) => roofed.has(door));
          const on = [over, ...hoods.map(({ door }) => roofed.get(door))].find((o) => o && o.wide >= roomFor(b.name as string));
          const wall = (hoods.length > 0 ? between(e, hoods, HOOD_HALF) : []).sort((p, q) => q.to - q.from - (p.to - p.from))[0] ?? e;
          [longest, board] = [e.to - e.from, { ...boardOn(wall, look.out, storeys.first, index, b.name), ...(on ?? {}) }];
        }
        if (shopFront && BLADED.has(style) && e.long > 4 && luck.next() < 0.7) blades(trim, e, look.out, storeys, top - PARAPET, luck.fork('blades', i), clear);
        if (shopFront && e.to - e.from > 2.5) spillLight(to.spill, e, look.out);
        if (shopFront) for (const piece of dressing ? between(e, here.filter(({ door }) => door.kind === 'ramp' || roofed.has(door))) : [e]) awning(trim, piece, look.out, storeys, shopFront, luck.fork('awning', e.run), clear, grid);
        if (shopFront && dressing && things && hangsSigns(dressing.region) && !BLADED.has(style)) for (const [n, { door }] of mine.entries()) if (door.kind === 'main' || door.kind === 'shop') hangingSign(trim, door, clear, things.fork('sign', i, n));
      });
    });
  }
}

type OnWall = { along: number; door: Door };

/** Metres from a door to where the roof over it does not hide the wall any more. */
const HOOD_HALF = 3.2;
/** The pieces of an edge that are left between what stands over some of its doors. */
function between(e: Edge, doors: readonly OnWall[], half = BAY / 2): Edge[] {
  const size = e.to - e.from;
  const out: Edge[] = [];
  let from = e.from;
  const piece = (to: number): void => {
    if (to - from < 1.5) return;
    const spot = (at: number): [number, number] => [e.ax + ((e.bx - e.ax) * (at - e.from)) / size, e.az + ((e.bz - e.az) * (at - e.from)) / size];
    const [[ax, az], [bx, bz]] = [spot(from), spot(to)];
    out.push({ ...e, ax, az, bx, bz, from, to });
  };
  for (const { along } of [...doors].sort((a, b) => a.along - b.along)) {
    piece(Math.min(e.to, along - half));
    from = Math.max(from, along + half);
  }
  piece(e.to);
  return out;
}

/** What a place says of the walls of one of its buildings. Null for places from before step 10. */
const dressingOf = (place: PlaceFile, building: number, seed: number): Dressing | null => (place.formatVersion < 3 ? null : { region: regionOf(place.centre), old: ageOf(place, building, seed).era === 'old' });

/** The pitched roofs of a building, if it has any: those of houses, and of others where the map says so. */
export function pitchedOf(b: Building, solids: readonly { rings: readonly number[][]; height: number }[]): Gable[] {
  const [only] = solids;
  if (!only || solids.length > 1 || only.rings.length > 1 || b.roof === 'flat') return [];
  if (b.kind === 'house' ? only.height > HOUSE_HIGHEST : b.roof !== 'pitched' || only.height > PITCHED_HIGHEST) return [];
  return gablesOf(only.rings[0] as number[]);
}

/**
 * What stands at street level on one edge of a block that is open there: a column between each two gaps, and a `wall`
 * where a longer stretch has none, piece by piece with the door that is in it. What is `hidden` in the building itself has neither.
 */
function onEdge(e: Edge, here: readonly OnWall[], hidden: (along: number) => boolean, column: (from: number, to: number) => void, wall: (from: number, to: number, door?: OnWall) => void): void {
  const gaps = here.filter(({ door }) => door.kind === 'open').map(({ along, door }): [number, number] => [along - door.width / 2, along + door.width / 2]);
  let at = 0;
  for (const [start, end] of [...gaps, [e.long, e.long]] as [number, number][]) {
    for (const [from, to] of Math.min(start, e.to) - Math.max(at, e.from) > 0.01 ? seenIn(Math.max(at, e.from), Math.min(start, e.to), hidden) : []) {
      if (start - at <= COLUMN_LONGEST) column(from, to);
      else {
        const doors = here.filter(({ along, door }) => door.kind !== 'open' && along > from && along < to);
        let begin = from;
        doors.forEach((d, n) => {
          const next = doors[n + 1];
          const stop = next ? (d.along + next.along) / 2 : to;
          wall(begin, stop, d);
          begin = stop;
        });
        if (doors.length === 0) wall(from, to);
      }
    }
    at = Math.max(at, end);
  }
}

/** A piece of a building's outside wall: from a to b, which faces the left of that way, with what it wears. */
export interface FacadePiece {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  low: number;
  high: number;
  /** Metres from the first bay at a and at b. */
  along: readonly [number, number];
  brush: Brush;
}

/** A stretch of wall with balconies on every floor above the ground. */
export interface Balcony {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

/** Notes the walls that are put into it, and draws nothing. */
class Notes extends MeshBuilder {
  readonly pieces: FacadePiece[] = [];
  readonly balconies: Balcony[] = [];
  override wall(ax: number, az: number, bx: number, bz: number, low: number | readonly [number, number], high: number | readonly [number, number], along?: readonly [number, number]): void {
    if (this.brush.more[2] === SURFACE.wall && along && typeof low === 'number' && typeof high === 'number') this.pieces.push({ ax, az, bx, bz, low, high, along, brush: this.brush });
  }
}

/** The outside walls of one building, exactly as the city draws them. */
export function facadeOf(place: PlaceFile, building: number, seed: number, doors: readonly Door[]): { pieces: FacadePiece[]; balconies: Balcony[] } {
  const b = place.buildings[building] as Building;
  const around = aroundOf(place);
  const solids = solidsOf(b).flatMap(({ rings, base, height }) => {
    const sound = height > base ? soundRings(rings) : null;
    return sound ? [{ rings: sound, base, height }] : [];
  });
  const notes = new Notes();
  if (solids.length > 0) dress(b, building, solids, doors.filter((d) => d.building === building), { mesh: notes, trim: new MeshBuilder(), signs: [], spill: { positions: [], dark: [], indexes: [] }, balconies: notes.balconies }, around, seed, dressingOf(place, building, seed));
  return { pieces: notes.pieces, balconies: notes.balconies };
}

/** Saves from before the wide ways in have a door in these for every shop. */
const MANY: ReadonlySet<Building['kind']> = new Set<Building['kind']>(['mall', 'station']);
const NONE: ReadonlySet<Door> = new Set();
/** Of a row of shop doors one in four is seen as a door. The others are panes of the front, which slide when somebody comes. */
const glazedOf = (row: readonly { door: Door }[]): ReadonlySet<Door> => {
  const shops = row.filter(({ door }) => door.kind === 'shop');
  return new Set(shops.flatMap(({ door }, n) => (n % 4 === (shops.length > 1 ? 1 : 0) ? [] : [door])));
};

/** Which of the doors stand on each run of edges, and how far along it, in order. */
function doorsAlong(edges: readonly Edge[], looks: readonly { out: readonly [number, number] }[], doors: readonly Door[]): Map<number, { along: number; door: Door }[]> {
  const found = new Map<number, { along: number; door: Door }[]>();
  for (const door of doors) {
    const i = edges.findIndex((e, n) => {
      const long = e.to - e.from;
      const out = looks[n]?.out ?? [0, 0];
      if (long < 1e-6 || out[0] * door.nx + out[1] * door.nz < 0.999) return false;
      const along = ((door.x - e.ax) * (e.bx - e.ax) + (door.z - e.az) * (e.bz - e.az)) / long;
      return along > -0.01 && along < long + 0.01 && Math.abs((door.x - e.ax) * out[0] + (door.z - e.az) * out[1]) < 0.01;
    });
    const e = edges[i];
    if (!e) continue;
    const along = e.from + ((door.x - e.ax) * (e.bx - e.ax) + (door.z - e.az) * (e.bz - e.az)) / (e.to - e.from);
    found.set(e.run, [...(found.get(e.run) ?? []), { along, door }].sort((a, b) => a.along - b.along));
  }
  return found;
}

/** The light of the lamp over a door, on the ground in front of it: brightest at the door, gone a few steps out. */
function spillDoor({ positions, dark, indexes }: Foot, { x, z, nx, nz }: Door): void {
  const first = positions.length / 3;
  for (const [side, off] of [[0, 0], [-2.2, 0], [-1.6, 2.6], [1.6, 2.6], [2.2, 0]] as const) {
    positions.push(x - nz * side + nx * off, SHADE_HIGH, z + nx * side + nz * off);
    dark.push(off === 0 && side === 0 ? 1 : 0);
  }
  for (const k of [1, 2, 3]) indexes.push(first, first + k, first + k + 1);
}

export const buildBuildings = (place: PlaceFile, chunkSize: number, seed = 1, doors: readonly Door[] = []): { chunks: Chunk[] } => runAll(buildingSteps(place, chunkSize, seed, doors));

