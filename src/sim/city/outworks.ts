import type { Region } from '../../content/regions.ts';
import { type StyleId, type SurfaceId, tileIndex } from '../../content/surfaces.ts';
import type { Kind } from '../../content/kinds.ts';
import { WINDOWS } from '../../content/windows.ts';
import { type Colour, shade } from '../../core/colour.ts';
import type { Rng } from '../../core/rng.ts';
import type { Door } from '../building/doors.ts';
import type { Building } from '../place/shape.ts';
import { BAY, type Edge, type Storeys } from './facades.ts';
import { type Brush, CUT, type MeshBuilder, plain, type Point, TILE_METRES } from './mesh.ts';

/**
 * What stands out from walls in places made since step 10: balconies by the home, roofs over main doors, terraces of
 * malls, porches, cooler units and pipes, and signs that hang before a shop. By kind, age and region, from the seed.
 */

/** What a place says of all its walls. Null for places from before, which keep what they had. */
export interface Dressing {
  region: Region;
  old: boolean;
}

type Out = readonly [number, number];
const t = tileIndex;
const WARM: ReadonlySet<Region> = new Set<Region>(['singapore', 'malaysia', 'hongkong', 'taiwan', 'china', 'southeast-asia', 'south-asia', 'middle-east', 'africa']);
const ASIA: ReadonlySet<Region> = new Set<Region>(['singapore', 'malaysia', 'hongkong', 'taiwan', 'china', 'korea', 'japan', 'southeast-asia', 'south-asia']);
const WEST: ReadonlySet<Region> = new Set<Region>(['europe', 'north-america', 'latin-america', 'oceania']);
const CLOTHS: readonly Colour[] = [[216, 214, 206], [122, 150, 186], [198, 104, 96], [226, 190, 120], [120, 160, 128], [92, 96, 116]];
const GLASS: Colour = [170, 196, 206];
const STEEL: Colour = [128, 134, 140];
const DARK: Colour = [66, 68, 76];
const LEAF: Colour = [150, 190, 130];

const paint = (tint: Colour, tile: SurfaceId = 'render', cut: number = CUT.gone): Brush => plain(t(tile), tint, cut);

/** Pieces that stand out from a wall, told in metres along it, away from it and up. */
class Front {
  readonly mesh: MeshBuilder;
  private readonly ox: number;
  private readonly oz: number;
  private readonly dx: number;
  private readonly dz: number;
  private readonly out: Out;

  constructor(mesh: MeshBuilder, [ox, oz]: Out, [dx, dz]: Out, out: Out) {
    this.mesh = mesh;
    [this.ox, this.oz, this.dx, this.dz, this.out] = [ox, oz, dx, dz, out];
  }

  at(u: number, v: number, y: number): Point {
    return [this.ox + this.dx * u + this.out[0] * v, y, this.oz + this.dz * u + this.out[1] * v];
  }

  /** Four corners that look along the wall, away from it or up: `[u, v, y]` each. */
  face(corners: readonly (readonly [number, number, number])[], [tu, tv, ty]: readonly [number, number, number], brush: Brush): void {
    this.mesh.brush = brush;
    const flat = Math.abs(ty) > 0.7;
    this.mesh.face(corners.map(([u, v, y]) => this.at(u, v, y)), [this.dx * tu + this.out[0] * tv, ty, this.dz * tu + this.out[1] * tv], (_, i) => {
      const [u, v, y] = corners[i] as readonly [number, number, number];
      return flat ? [u / TILE_METRES, v / TILE_METRES] : [(Math.abs(tv) > Math.abs(tu) ? u : v) / TILE_METRES, -y / TILE_METRES];
    });
  }

  /** A box against the wall: its front, its two sides and its top, and its underside where it can be seen. */
  box([u0, v0, y0]: readonly [number, number, number], [u1, v1, y1]: readonly [number, number, number], brush: Brush, { top = brush, under = null }: { top?: Brush | null; under?: Brush | null } = {}): void {
    this.face([[u0, v1, y1], [u1, v1, y1], [u1, v1, y0], [u0, v1, y0]], [0, 1, 0], brush);
    this.face([[u0, v0, y1], [u0, v1, y1], [u0, v1, y0], [u0, v0, y0]], [-1, 0, 0], brush);
    this.face([[u1, v0, y1], [u1, v1, y1], [u1, v1, y0], [u1, v0, y0]], [1, 0, 0], brush);
    if (top) this.face([[u0, v0, y1], [u1, v0, y1], [u1, v1, y1], [u0, v1, y1]], [0, 0, 1], top);
    if (under) this.face([[u0, v0, y0], [u1, v0, y0], [u1, v1, y0], [u0, v1, y0]], [0, 0, -1], under);
  }
}

const along = (mesh: MeshBuilder, e: Edge, out: Out): Front => {
  const size = e.to - e.from || 1;
  const way: Out = [(e.bx - e.ax) / size, (e.bz - e.az) / size];
  return new Front(mesh, [e.ax - way[0] * e.from, e.az - way[1] * e.from], way, out);
};
const before = (mesh: MeshBuilder, { x, z, nx, nz }: Door): Front => new Front(mesh, [x, z], [-nz, nx], [nx, nz]);

/** How the balconies of a building are: which bays have one, and what one leans on. */
export interface BalconyWay {
  /** Bays that one takes, and bays from there to where the next begins. */
  bays: number;
  every: number;
  deep: number;
  rail: 'wall' | 'glass' | 'low';
  /** Walls between them from the lowest to the highest, so that they look cut into the house. */
  fins: boolean;
  /** Only so many floors up. */
  most: number;
}

/** Null where it has none, and 'as ever' for the long ones that blocks had before. */
export function balconyWay(b: Building, style: StyleId, { region, old }: Dressing, luck: Rng): BalconyWay | 'as ever' | null {
  const draw = luck.next();
  const rail = luck.pick(old ? (['wall', 'low', 'wall'] as const) : (['glass', 'low', 'glass', 'wall'] as const));
  const way = (more: Partial<BalconyWay>): BalconyWay => ({ bays: 2, every: 3, deep: 1.1, rail, fins: false, most: Infinity, ...more });
  if (b.kind === 'flats') {
    if (style === 'flats-slab') return draw < 0.4 ? 'as ever' : draw < 0.75 ? way({ every: 2, fins: true, deep: 1.25 }) : way({});
    if (style === 'flats-shophouse') return draw < 0.35 ? way({ bays: 1, every: 2, deep: 0.8, rail: 'low' }) : null;
    if (draw < (ASIA.has(region) ? 0.2 : 0.32)) return null;
    return draw < 0.55 ? way({ every: 2, fins: true, deep: 1.25 }) : draw < 0.8 ? way({}) : way({ bays: 1, every: 2, deep: 0.95 });
  }
  if (b.kind === 'hotel') return b.height < 90 && draw < (WARM.has(region) ? 0.55 : 0.25) ? way({ bays: 1, every: 1, fins: true, rail: 'glass' }) : null;
  // One over the front door, or beside it.
  if (b.kind === 'house') return b.floors.length > 1 && draw < (region === 'north-america' ? 0.12 : 0.34) ? way({ bays: 1, every: Infinity, deep: 1, most: 1, rail: rail === 'glass' ? 'low' : rail }) : null;
  return null;
}

/** Balconies by the home along one edge of a wall, with what people keep on them. Gives back where each stack of them is. */
export function homeBalconies(mesh: MeshBuilder, e: Edge, out: Out, s: Storeys, tint: Colour, clear: (x: number, z: number) => boolean, { bays, blank }: { bays: number; blank: number }, way: BalconyWay, { region }: Dressing, luck: Rng): { ax: number; az: number; bx: number; bz: number }[] {
  const [from, to] = [Math.max(e.from, blank), Math.min(e.to, blank + bays * BAY)];
  const floors = Math.min(way.most, s.count - 1);
  const whole = Math.floor((to - from + 0.01) / BAY);
  if (whole < way.bays || floors < 1) return [];
  const front = along(mesh, e, out);
  const each = Number.isFinite(way.every) ? way.every : whole + 1;
  const count = Math.floor((whole - way.bays) / each) + 1;
  // As many bays are left over at one end as at the other.
  const spare = Math.floor((whole - (count - 1) * (count > 1 ? each : 0) - way.bays) / 2);
  const start = Math.ceil((from - blank) / BAY - 1e-6) * BAY + blank + spare * BAY;
  const inset = way.fins ? 0.06 : 0.2;
  const found: { ax: number; az: number; bx: number; bz: number }[] = [];
  const [wall, slab] = [paint(tint), paint(shade(tint, 0.9))];
  const under = paint(shade(tint, 0.62));
  const floor = paint(shade(tint, 0.8), 'deck');
  for (let n = 0; n < count; n++) {
    const [u0, u1] = [start + (count > 1 ? n * each * BAY : 0) + inset, start + (count > 1 ? n * each * BAY : 0) + way.bays * BAY - inset];
    if (u1 > to + 0.01) break;
    if ([u0, (u0 + u1) / 2, u1].some((u) => { const [x, , z] = front.at(u, way.deep + 0.4, 0); return !clear(x, z); })) continue;
    const [a, b] = [front.at(u0, 0, 0), front.at(u1, 0, 0)];
    found.push({ ax: a[0], az: a[2], bx: b[0], bz: b[2] });
    const lowest = s.low + s.first;
    if (way.fins) for (const u of [u0 - 0.06, u1 - 0.06]) front.box([u, 0, lowest - 0.18], [u + 0.12, way.deep + 0.05, lowest + floors * s.each - (floors === s.count - 1 ? 0.2 : 0)], wall);
    for (let k = 0; k < floors; k++) {
      const y = lowest + k * s.each;
      front.box([u0, 0, y - 0.16], [u1, way.deep, y], slab, { top: floor, under });
      railing(front, u0, u1, way.deep, y, way.rail, tint, way.fins);
      if (k < 12) kept(front, u0, u1, way.deep, y, region, luck);
    }
  }
  return found;
}

/** What keeps people from falling: a low wall, glass under a rail, or a low wall with a rail over it. */
function railing(front: Front, u0: number, u1: number, v: number, y: number, rail: BalconyWay['rail'], tint: Colour, open: boolean): void {
  const high = y + 1.05;
  const panel = rail === 'glass' ? paint(GLASS) : paint(shade(tint, 1.04));
  const upTo = rail === 'low' ? y + 0.72 : high;
  const sides = open ? [] : [u0, u1];
  front.face([[u0, v - 0.04, upTo], [u1, v - 0.04, upTo], [u1, v - 0.04, y], [u0, v - 0.04, y]], [0, 1, 0], panel);
  for (const u of sides) front.face([[u, 0, upTo], [u, v - 0.04, upTo], [u, v - 0.04, y], [u, 0, y]], [u === u0 ? -1 : 1, 0, 0], panel);
  // The rail itself, seen from the front and from above, and what holds it over a low wall.
  const bar = paint(rail === 'wall' ? shade(tint, 1.1) : DARK);
  if (rail === 'low') for (const u of [u0 + 0.05, (u0 + u1) / 2, u1 - 0.05]) front.face([[u - 0.03, v - 0.05, high], [u + 0.03, v - 0.05, high], [u + 0.03, v - 0.05, upTo], [u - 0.03, v - 0.05, upTo]], [0, 1, 0], bar);
  front.face([[u0, v, high], [u1, v, high], [u1, v, high - 0.07], [u0, v, high - 0.07]], [0, 1, 0], bar);
  front.face([[u0, v - 0.1, high], [u1, v - 0.1, high], [u1, v, high], [u0, v, high]], [0, 0, 1], bar);
  for (const u of sides) front.face([[u - 0.04, 0, high], [u + 0.04, 0, high], [u + 0.04, v, high], [u - 0.04, v, high]], [0, 0, 1], bar);
}

/** What people keep on a balcony: washing on a pole, plants, the outer half of a cooler, a box. */
function kept(front: Front, u0: number, u1: number, deep: number, y: number, region: Region, luck: Rng): void {
  const [draw, where, more] = [luck.next(), luck.next(), luck.next()];
  const asia = ASIA.has(region);
  const [washes, plants, cools] = asia ? [0.26, 0.46, 0.62] : [0.05, 0.3, 0.32];
  const u = u0 + 0.35 + where * Math.max(0, u1 - u0 - 1.5);
  if (draw < washes) {
    const v = deep - 0.32;
    front.face([[u0 + 0.1, v, y + 2.02], [u1 - 0.1, v, y + 2.02], [u1 - 0.1, v, y + 1.97], [u0 + 0.1, v, y + 1.97]], [0, 1, 0], paint([206, 200, 184]));
    const count = 2 + Math.floor(more * 3);
    for (let n = 0; n < count; n++) {
      const at = u0 + 0.3 + ((u1 - u0 - 0.9) * (n + 0.3 * luck.next())) / count;
      const long = 0.5 + 0.45 * luck.next();
      front.face([[at, v + 0.02, y + 1.98], [at + 0.48, v + 0.02, y + 1.98], [at + 0.48, v + 0.02, y + 1.98 - long], [at, v + 0.02, y + 1.98 - long]], [0, 1, 0], paint(luck.pick(CLOTHS)));
    }
  } else if (draw < plants) {
    front.box([u, deep - 0.38, y], [u + 0.8, deep - 0.1, y + 0.3], paint([172, 104, 78]), { top: null });
    front.box([u + 0.04, deep - 0.42, y + 0.3], [u + 0.76, deep - 0.06, y + 0.75 + more * 0.6], paint(LEAF, 'grass-a'));
  } else if (draw < cools) unit(front, u, 0.12, y + 0.06);
  else if (draw < cools + 0.09) front.box([u, 0.05, y], [u + 0.7, 0.5, y + 0.45 + more * 0.4], paint([176, 142, 100]));
}

/** The outer half of a cooler: a pale box with its fan. */
function unit(front: Front, u: number, v: number, y: number): void {
  front.box([u, v, y], [u + 0.78, v + 0.3, y + 0.54], paint([206, 206, 200]));
  front.face([[u + 0.08, v + 0.305, y + 0.48], [u + 0.5, v + 0.305, y + 0.48], [u + 0.5, v + 0.305, y + 0.06], [u + 0.08, v + 0.305, y + 0.06]], [0, 1, 0], paint([92, 94, 100]));
}

const COOLED: ReadonlySet<StyleId> = new Set<StyleId>(['flats-render', 'flats-shophouse', 'flats-slab', 'pencil-brick', 'pencil-panel', 'pencil-tiled', 'office-banded']);
const PIPED: ReadonlySet<StyleId> = new Set<StyleId>(['flats-render', 'flats-shophouse', 'flats-tiled', 'pencil-panel', 'pencil-tiled', 'house-render', 'industrial-block']);
/** How many units a wall has at most, and up to which floor: higher ones are too small to be missed. */
const [UNITS, UNITS_UP] = [26, 12];

/** Cooler units under the windows of a wall that looks at no street, and a pipe or two down it. `side` is the tile of its upper floors. */
export function coolers(mesh: MeshBuilder, e: Edge, out: Out, s: Storeys, clear: (x: number, z: number) => boolean, { bays, blank }: { bays: number; blank: number }, style: StyleId, side: SurfaceId, mirrored: boolean, { region, old }: Dressing, luck: Rng): void {
  if (e.to - e.from < 2.5) return;
  const front = along(mesh, e, out);
  const middle = front.at((e.from + e.to) / 2, 0.8, 0);
  if (!clear(middle[0], middle[2])) return;
  if (PIPED.has(style) && luck.next() < (old ? 0.75 : 0.35)) {
    const u = e.from + 0.3 + (luck.next() < 0.5 ? 0 : e.to - e.from - 0.72);
    front.box([u, 0, s.low], [u + 0.12, 0.13, s.low + s.first + (s.count - 1) * s.each - 0.1], paint([150, 150, 146]), { top: null });
  }
  const pane = WINDOWS[side]?.[0];
  if (!COOLED.has(style) || !pane) return;
  const share = (WARM.has(region) ? 0.42 : ASIA.has(region) ? 0.32 : region === 'europe' || region === 'latin-america' ? 0.08 : 0.12) * (old ? 1.2 : 1);
  const [x, , w, h] = [pane[0] / 32, pane[1] / 32, pane[2] / 32, pane[3] / 32];
  const sill = TILE_METRES - pane[1] / 32 - h;
  let left = UNITS;
  for (let k = 1; k < Math.min(s.count, UNITS_UP) && left > 0; k++) for (let bay = 0; bay < bays && left > 0; bay++) {
    if (luck.next() > share) continue;
    const u = blank + bay * BAY + (mirrored ? BAY - x - w / 2 : x + w / 2) - 0.39;
    if (u < e.from || u + 0.78 > e.to) continue;
    left--;
    unit(front, u, 0.02, s.low + s.first + (k - 1) * s.each + Math.max(0.06, sill - 0.64));
  }
}

/** The roof over a main door: how wide it is more than the door, how far it comes out, how it looks. */
interface Hood {
  more: number;
  deep: number;
  thick: number;
  tint: Colour;
  lip: Colour;
  /** Steel that holds it from above. */
  held: boolean;
  /** A rail around its top, and things to sit at: the first floor of a mall goes out onto it. */
  terrace: boolean;
}
const HOODS: Partial<Record<Kind, readonly Hood[]>> = {
  hotel: [{ more: 4.6, deep: 4.2, thick: 0.36, tint: [104, 82, 62], lip: [206, 168, 92], held: true, terrace: false }, { more: 3.6, deep: 3.4, thick: 0.24, tint: [70, 74, 84], lip: [212, 208, 196], held: true, terrace: false }],
  hospital: [{ more: 5, deep: 4, thick: 0.34, tint: [224, 226, 222], lip: [104, 166, 142], held: false, terrace: false }],
  mall: [{ more: 9, deep: 3.6, thick: 0.42, tint: [214, 210, 200], lip: [186, 92, 76], held: false, terrace: true }, { more: 7, deep: 3.4, thick: 0.4, tint: [92, 98, 110], lip: [222, 178, 92], held: false, terrace: true }],
  station: [{ more: 6, deep: 3.6, thick: 0.3, tint: [196, 200, 202], lip: [84, 112, 150], held: true, terrace: false }],
  office: [{ more: 3, deep: 2.6, thick: 0.2, tint: GLASS, lip: STEEL, held: true, terrace: false }, { more: 2.4, deep: 2.2, thick: 0.26, tint: [92, 96, 104], lip: [58, 62, 70], held: false, terrace: false }],
  school: [{ more: 3, deep: 2.4, thick: 0.24, tint: [206, 200, 184], lip: [96, 134, 160], held: false, terrace: false }],
  public: [{ more: 2.6, deep: 2, thick: 0.28, tint: [196, 190, 176], lip: [150, 144, 132], held: false, terrace: false }],
  flats: [{ more: 1.8, deep: 1.7, thick: 0.18, tint: [188, 186, 178], lip: [124, 124, 122], held: false, terrace: false }, { more: 1.6, deep: 1.5, thick: 0.12, tint: GLASS, lip: STEEL, held: true, terrace: false }],
};

/** Where a board with a name may go: the middle of its lower edge, and how wide it is at most. */
export interface Board {
  x: number;
  y: number;
  z: number;
  wide: number;
}

/** How high the underside of one is: clear of the door below it, and of who walks there. */
const hoodAt = (first: number, thick: number): number => Math.max(2.72, Math.min(3.35, first - thick - 0.05));

/**
 * A roof over a main door. `room` says how far one may come out there before it is over a road or meets somebody
 * else's wall. Gives back where a name goes on it, or null where there is none.
 */
export function hood(mesh: MeshBuilder, b: Building, door: Door, first: number, storeys: number, room: (side: number, off: number) => boolean, luck: Rng): Board | null {
  const looks = HOODS[b.kind];
  if (!looks || first < 2.9) return null;
  const look = luck.pick(looks);
  // The smaller doors of a large building have smaller ones, and so have small buildings.
  const size = door.width > 2.5 ? 1 : b.kind === 'flats' ? 1 : 0.72;
  const half = (door.width + look.more * size) / 2;
  let deep = look.deep * size;
  while (deep > 1 && ![-half, -half / 2, 0, half / 2, half].every((u) => room(u, deep + 0.3) && room(u, deep / 2))) deep -= 0.5;
  if (deep < 1.1) return null;
  const front = before(mesh, door);
  const low = hoodAt(first, look.thick);
  const high = low + look.thick;
  const over = (tint: Colour, tile: SurfaceId = 'render'): Brush => paint(tint, tile, CUT.over);
  front.box([-half, 0, low], [half, deep, high], over(look.lip), { top: over(shade(look.tint, 0.92)), under: over(shade(look.tint, 0.66)) });
  // Its edge is a band of another colour under a line of its own.
  front.face([[-half, deep + 0.02, high], [half, deep + 0.02, high], [half, deep + 0.02, high - look.thick * 0.35], [-half, deep + 0.02, high - look.thick * 0.35]], [0, 1, 0], over(look.tint));
  const terrace = look.terrace && storeys > 1 && first - high < 0.7 && deep > 2;
  if (look.held && !terrace) for (const u of [-half * 0.72, half * 0.72]) front.face([[u - 0.03, 0.02, high + 1.05], [u + 0.03, 0.02, high + 1.05], [u + 0.03, deep * 0.8, high + 0.02], [u - 0.03, deep * 0.8, high + 0.02]], [0, 0.5, 0.8], over(STEEL));
  if (terrace) {
    const [y, v] = [high + 0.01, deep - 0.1];
    front.face([[-half + 0.1, 0, y], [half - 0.1, 0, y], [half - 0.1, v, y], [-half + 0.1, v, y]], [0, 0, 1], over([222, 200, 170], 'floor'));
    front.face([[-half + 0.1, v, y + 1.05], [half - 0.1, v, y + 1.05], [half - 0.1, v, y], [-half + 0.1, v, y]], [0, 1, 0], over(GLASS));
    front.face([[-half + 0.1, v - 0.08, y + 1.05], [half - 0.1, v - 0.08, y + 1.05], [half - 0.1, v, y + 1.05], [-half + 0.1, v, y + 1.05]], [0, 0, 1], over(DARK));
    for (const way of [-1, 1]) front.face([[(half - 0.1) * way, 0, y + 1.05], [(half - 0.1) * way, v, y + 1.05], [(half - 0.1) * way, v, y], [(half - 0.1) * way, 0, y]], [way, 0, 0], over(GLASS));
    for (const u of [-half * 0.62, half * 0.62]) {
      front.box([u - 0.7, v - 0.55, y], [u + 0.7, v - 0.15, y + 0.4], over([150, 146, 138]), { top: null });
      front.box([u - 0.65, v - 0.55, y + 0.4], [u + 0.65, v - 0.15, y + 0.95], over(LEAF, 'grass-a'));
    }
    for (const u of [-half * 0.3, half * 0.3]) front.box([u - 0.35, deep * 0.35, y], [u + 0.35, deep * 0.35 + 0.7, y + 0.74], over([188, 150, 104]));
  }
  const [x, , z] = front.at(0, deep + 0.04, 0);
  return { x, z, y: high - 0.12, wide: half * 2 + 3 };
}

/** Share of houses with a small roof over their front door. */
const PORCHES: Partial<Record<Region, number>> = { 'north-america': 0.75, japan: 0.7, europe: 0.5, oceania: 0.7 };
/** A small roof over the front door of a house: with two slopes, or flat. */
export function porch(mesh: MeshBuilder, door: Door, tint: Colour, first: number, room: (side: number, off: number) => boolean, { region }: Dressing, luck: Rng): boolean {
  const [draw, look] = [luck.next(), luck.next()];
  const [half, deep] = [0.95, 1.25];
  if (draw > (PORCHES[region] ?? 0.4) || first < 2.5 || ![-half, 0, half].every((u) => room(u, deep + 0.2))) return false;
  const front = before(mesh, door);
  const low = Math.min(2.35, first - 0.1);
  const over = (colour: Colour, tile: SurfaceId = 'render'): Brush => paint(colour, tile, CUT.over);
  if (look < (region === 'japan' ? 0.15 : 0.7)) {
    const ridge = low + 0.55;
    const tile = look * 10 % 1 < 0.5 ? 'roof-tile-a' : 'roof-tile-b';
    for (const way of [-1, 1]) front.face([[0, 0, ridge], [0, deep, ridge], [(half + 0.12) * way, deep, low], [(half + 0.12) * way, 0, low]], [0.5 * way, 0, 0.85], over([236, 232, 226], tile));
    front.mesh.brush = over(shade(tint, 1.05));
    front.mesh.face([front.at(-half, deep - 0.04, low), front.at(half, deep - 0.04, low), front.at(0, deep - 0.04, ridge - 0.03)], [door.nx, 0, door.nz], () => [0.5, 0.5]);
  } else front.box([-half, 0, low], [half, deep, low + 0.14], over([214, 210, 202]), { under: over([150, 148, 144]) });
  // What holds it: a slanting piece of wood at each side, against the wall.
  for (const u of [-half + 0.08, half - 0.08]) front.face([[u, 0.02, low - 0.75], [u, 0.14, low - 0.75], [u, deep - 0.25, low], [u, deep - 0.4, low]], [u < 0 ? -1 : 1, 0, 0], over([232, 228, 220]));
  return true;
}

/** A small sign that hangs before a shop, square, with a mark on it. */
export function hangingSign(mesh: MeshBuilder, door: Door, clear: (x: number, z: number) => boolean, luck: Rng): void {
  const front = before(mesh, door);
  const side = (door.width / 2 + 0.55) * (luck.next() < 0.5 ? 1 : -1);
  const look = luck.int(0, 2);
  const end = front.at(side, 1.2, 0);
  if (!clear(end[0], end[2])) return;
  const [low, high, near, far] = [2.85, 3.5, 0.18, 0.83];
  front.face([[side, 0, high + 0.1], [side, far, high + 0.1], [side, far, high + 0.05], [side, 0, high + 0.05]], [1, 0, 0], paint(DARK));
  for (const way of [1, -1]) {
    mesh.brush = plain(t('blades'), [255, 255, 255], CUT.gone);
    const [a, b] = way > 0 ? [near, far] : [far, near];
    mesh.face([front.at(side + 0.03 * way, a, high), front.at(side + 0.03 * way, b, high), front.at(side + 0.03 * way, b, low), front.at(side + 0.03 * way, a, low)], [-door.nz * way, 0, door.nx * way], (_, i) => [(look * 32 + (i === 1 || i === 2 ? 26 : 0)) / 96, (i < 2 ? 0 : 21) / 96]);
  }
}
export const hangsSigns = (region: Region): boolean => WEST.has(region);
