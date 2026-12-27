import type { Kind } from '../../content/kinds.ts';
import { area, contains } from '../../core/poly.ts';
import { createRng } from '../../core/rng.ts';
import { fillAll, partOf, runAll, type Steps } from '../../core/steps.ts';
import { type Around, aroundOf, aroundSteps } from '../city/around.ts';
import { BAY, baysAround } from '../city/facades.ts';
import { chartSteps } from '../city/chart.ts';
import { isRoad } from '../city/junctions.ts';
import { seenIn } from '../city/columns.ts';
import { type Regions, regionsOf } from '../city/regions.ts';
import { solidsOf } from '../city/solids.ts';
import { block, indexAt, isFree, openWay, shutGround, type WalkMap } from '../city/walk.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import { stationOf } from '../place/trade.ts';
import { groundWalls, HEADROOM, spotAlong, type Wall } from './edges.ts';
import { groundUse, isOpen, openSteps } from './ground.ts';
import { alongRamp, fitsRamp, RAMP } from './ramp.ts';
import { groundOf } from './room.ts';
import { basementsOf, shapesOnGround } from './storeys.ts';

/**
 * Where the doors of every building are. The insides are made from these, so a door that moved would open into a wall.
 * That is why the rule has versions, and a save says which one its city has. 1 is that of the first insides: it answers
 * the same for ever. 2 puts more doors after those of 1: a bay where fire engines and cars go in, and a door for each
 * piece of a building that has none. 3 gives malls, stations and supermarkets a few wide ways in, in place of a door
 * for every shop inside, and opens the ground floor of some blocks of flats between columns (`ground.ts`), where the walk
 * map is open as well. 4 adds, after all of those, a way down for cars where there is a parking deck below (`ramp.ts`).
 * A later change is a new version.
 */
export type DoorsRule = 1 | 2 | 3 | 4 | 5;
export const DOORS_RULE: DoorsRule = 5;

export interface Door {
  /** Index into the place's buildings. */
  building: number;
  /** The middle of the threshold, on the outline. */
  x: number;
  z: number;
  /** The way out, one metre long. */
  nx: number;
  nz: number;
  width: number;
  /** `open` is no door at all but a gap between two columns, and `ramp` one for cars, with a lane behind it that goes down. */
  kind: 'main' | 'shop' | 'back' | 'bay' | 'open' | 'ramp';
  /** Index into the place's points, for the door of a shop. */
  shop: number | null;
}

/** Somebody at a door stands this far out from it, in metres. */
const OUTSIDE = 0.6;
export const outsideOf = ({ x, z, nx, nz }: Pick<Door, 'x' | 'z' | 'nx' | 'nz'>): { x: number; z: number } => ({ x: x + nx * OUTSIDE, z: z + nz * OUTSIDE });

const PERSON = 0.3;
/** The middle of a street is this near to a wall that faces it. */
const FACES = 25;
const WIDE: ReadonlySet<Kind> = new Set<Kind>(['mall', 'supermarket', 'hospital', 'school', 'office', 'hotel', 'station', 'public']);
const LORRIES: ReadonlySet<Kind> = new Set<Kind>(['industrial', 'supermarket', 'mall']);
/** Square metres: up to this there is one narrow door, from this a back door, from this a bay for lorries. */
const [TINY, BACK, BAY_FROM] = [6, 150, 600];
/** The same for a bay that fire engines or cars go through. */
const ENGINE_FROM = 60;
/** No side of a door is nearer to a corner than this. The main one keeps further away where it can. */
const FROM_CORNER = 0.3;
const MAIN_FROM_CORNER = 1;
/** Nothing stands this near in front of a door. */
const AHEAD = 1;
/** Doors are looked for this far apart along a wall. */
const TRY = 0.25;

/** So many spots along walls are tried between two stops. */
const REST = 60;
/** Looking for the street in front of a wall takes as long as so many of them. */
const FACED = 5;

/** How many wide ways in a building of these kinds has: so many at least and at most, and one more for each so many square metres. */
const ENTRANCES: Readonly<Partial<Record<Kind, readonly [least: number, most: number, each: number]>>> = { mall: [2, 8, 2600], station: [1, 6, 1700], supermarket: [1, 2, 1200] };
/** A smaller one has the door of any shop. Square metres. */
const ENTRANCES_FROM = 250;
/** Metres: how wide a way in is, and how far from the next one. */
const [ENTRANCE, ENTRANCES_APART] = [3, 18] as const;
/** A supermarket has no more doors than this for others under its roof. */
const BESIDE_MARKET = 2;

/** Metres between the sides of a column under a block that stands open, and the narrowest gap that is left beside one. */
export const COLUMN = 0.6;
const GAP = 1;
/** Around a shop under it, and around a corner that has a room, its outline stays shut so far, in metres. */
const [SHOP_HALF, CORNER_ROOM] = [4.6, 7.2];
/** The share of void decks with a room of the residents in a corner, and how long a wall is that has one at its end. */
const [WITH_ROOM, ROOM_WALL] = [0.35, 20];
/** Fewer gaps than this are no open ground floor. */
const FEW_GAPS = 4;

/** Square metres of the ground floor from which there may be cars below it, as `rules/below.ts` has it, and metres to the road that they come from. */
export const DECK_FROM: Readonly<Partial<Record<Kind, number>>> = { office: 900, hotel: 900, mall: 900, flats: 2500 };
export const RAMP_REACH = 17;
/** Metres from a corner to the middle of a ramp that leave a room there. */
const RAMP_CORNER = 9;
/** The map's spot for one is no further from it than this. */
const KNOWN_WAY = 25;

/** Whether a door is one of the wide ways in, whose glass slides. A bay for lorries is as wide. */
export const isEntrance = ({ kind, width }: Pick<Door, 'kind' | 'width'>): boolean => kind === 'main' && width > 2;

type Width = Door['width'];
interface Found {
  wall: number;
  along: number;
}

const footprint = (b: Building): number =>
  Math.max(...solidsOf(b).filter((s) => s.base < HEADROOM).map((s) => Math.abs(area(s.rings[0] ?? []))), b.parts.length > 0 ? 0 : Math.abs(area(b.rings[0] ?? [])), 0);

/** The doors of one building. The map is not changed: what is shut in gets a door all the same. */
export const doorsOf = (place: PlaceFile, building: number, seed: number, walk: WalkMap, rule: DoorsRule = DOORS_RULE): Door[] => runAll(findDoors(place, building, seed, walk, rule));

function* findDoors(place: PlaceFile, building: number, seed: number, walk: WalkMap, rule: DoorsRule): Steps<Door[]> {
  const b = place.buildings[building] as Building;
  const walls = groundWalls(b).filter((w) => w.long > 0);
  if (walls.length === 0) return [];
  return yield* new Doorman(place, b, building, walls, walk).all(seed, rule);
}

class Doorman {
  private readonly place: PlaceFile;
  private readonly b: Building;
  private readonly building: number;
  private readonly walls: Wall[];
  private readonly map: WalkMap;
  private readonly around: Around;
  private readonly regions: Regions;
  private readonly doors: Door[] = [];
  /** What of the building stands on the ground, with the box around it. */
  private readonly own: Own;
  /** Doors on each wall, by how far along it they are. The first one on a wall says where its bays are. */
  private readonly on: { along: number; width: Width }[][];

  constructor(place: PlaceFile, b: Building, building: number, walls: Wall[], map: WalkMap) {
    this.place = place;
    this.b = b;
    this.building = building;
    this.walls = walls;
    this.map = map;
    this.around = aroundOf(place);
    this.regions = regionsOf(map);
    this.on = walls.map(() => []);
    this.own = ownGround(b);
  }

  *all(seed: number, rule: DoorsRule): Steps<Door[]> {
    const { b, walls } = this;
    const size = footprint(b);
    const width: Width = size >= TINY && WIDE.has(b.kind) ? 1.8 : 0.9;
    const middles: (Found | null)[] = [];
    for (const [wall, w] of walls.entries()) middles.push(yield* this.best(wall, width, w.long / 2, true));
    const faces: boolean[] = [];
    for (const [wall, w] of walls.entries()) {
      yield* this.rest(FACED);
      const found = middles[wall];
      if (!found) {
        faces.push(false);
        continue;
      }
      const { x, z, nx, nz } = spotAlong(w, found.along);
      faces.push(this.around.facesStreet(x + nx * 0.05, z + nz * 0.05, nx, nz, FACES));
    }
    if (rule > 2 && isOpen(groundUse(this.place, this.building, seed))) {
      const open = yield* this.openings(seed, faces);
      if (open) return open;
    }
    const few = rule > 2 && size >= ENTRANCES_FROM ? ENTRANCES[b.kind] : undefined;
    if (few) {
      const open = yield* this.entrances(few, size, faces);
      if (open) return yield* this.behind(open, seed, faces, size, rule);
    }
    const front = this.longest((wall) => faces[wall] === true) ?? this.longest((wall) => middles[wall] !== null);
    const main = front === null ? ((yield* this.shutIn()) as Found) : (middles[front] as Found);
    this.put('main', main, front === null && (walls[main.wall] as Wall).long < 2.4 ? 0.9 : this.fitting(main, width));
    if (front === null && size >= TINY && rule > 4) yield* this.halves();
    if (size < TINY || front === null) return this.doors;

    for (const shop of b.shops) yield* this.shop(shop, faces);
    return yield* this.behind(main, seed, faces, size, rule);
  }

  /**
   * Under a block that stands open: a gap in every bay of its walls, with a column between each two, and doors only for
   * shops of the map. The first gap is the one in the middle of the front. Null when too much stands around it.
   */
  private *openings(seed: number, faces: readonly boolean[]): Steps<Door[] | null> {
    const { b, walls } = this;
    const luck = createRng(seed).fork('open', b.id);
    for (const shop of b.shops) yield* this.shop(shop, faces);
    const shops = this.doors.length;
    // One corner may be shut, for a room.
    const ends = walls.flatMap((w) => (w.long < ROOM_WALL ? [] : [spotAlong(w, 0), spotAlong(w, w.long)]));
    const corner = groundUse(this.place, this.building, seed) === 'deck' && shops === 0 && ends.length > 0 && luck.next() < WITH_ROOM ? luck.pick(ends) : null;
    const gaps: { wall: number; along: number; width: number }[] = [];
    for (const [wall, w] of walls.entries()) {
      const { bays, blank } = baysAround(w.long, (this.on[wall] ?? []).map((d) => d.along));
      const middles = bays > 0 ? Array.from({ length: bays }, (_, k) => blank + (k + 0.5) * BAY) : [w.long / 2];
      for (const along of middles) {
        yield* this.rest(1);
        const half = Math.min((BAY - COLUMN) / 2, along - COLUMN / 2, w.long - COLUMN / 2 - along);
        if (half * 2 < GAP || !this.isClear(wall, along, half * 2)) continue;
        const { x, z } = spotAlong(w, along);
        if (corner && Math.hypot(corner.x - x, corner.z - z) < CORNER_ROOM + BAY / 2) continue;
        if (this.doors.slice(0, shops).some((d) => Math.hypot(d.x - x, d.z - z) < SHOP_HALF + BAY / 2)) continue;
        gaps.push({ wall, along, width: half * 2 });
      }
    }
    if (gaps.length < FEW_GAPS) {
      this.doors.length = 0;
      for (const on of this.on) on.length = 0;
      return null;
    }
    const has = (wall: number): boolean => gaps.some((o) => o.wall === wall);
    const front = this.longest((n) => faces[n] === true && has(n)) ?? this.longest(has);
    const off = (o: (typeof gaps)[number]): number => (o.wall === front ? Math.abs(o.along - (walls[o.wall] as Wall).long / 2) : Infinity);
    const first = gaps.reduce((a, o) => (off(o) < off(a) - 1e-6 ? o : a));
    for (const o of [first, ...gaps.filter((g) => g !== first)]) this.put('open', o, o.width);
    return this.doors;
  }

  /** What there is besides the ways in: at the back, for lorries, and what later versions added. */
  private *behind(main: Found, seed: number, faces: readonly boolean[], size: number, rule: DoorsRule): Steps<Door[]> {
    const { b, walls } = this;
    const luck = createRng(seed).fork('doors', b.id);
    if (size > BACK) {
      const free: Found[] = [];
      for (const [wall, w] of walls.entries()) {
        const found = wall === main.wall ? null : yield* this.best(wall, 0.9, w.long * (0.25 + 0.5 * luck.next()), false);
        if (found) free.push(found);
      }
      // One that looks at the street is the last choice.
      const hidden = free.filter((f) => !faces[f.wall]);
      const from = hidden.length > 0 ? hidden : free;
      if (from.length > 0) this.put('back', luck.pick(from), 0.9);
    }
    if (size > BAY_FROM && LORRIES.has(b.kind)) {
      yield* this.bay((n) => !faces[n]);
    }
    if (rule > 1) yield* this.second(seed, faces, size, rule);
    if (rule > 3) yield* this.ramp(main, seed, faces);
    return this.doors;
  }

  /**
   * What the fourth version adds: a way down for cars to a deck below the ground floor, where a road goes past the wall
   * and there is room for it inside. The map may know where it is. It comes last, and moves no door.
   */
  private *ramp(main: Found, seed: number, faces: readonly boolean[]): Steps<void> {
    const { b, walls, place, around } = this;
    if (basementsOf(b, seed) === 0) return;
    const shapes = yield* shapesOnGround(b);
    yield STOP;
    const size = Math.max(0, ...shapes.map((s) => groundOf(s).size));
    if (size < (DECK_FROM[b.kind] ?? Infinity)) return;
    const known = place.spots.filter((s) => s.cls === 'carsBelow');
    const front = spotAlong(walls[main.wall] as Wall, main.along);
    let best: { found: Found; worth: number } | null = null;
    for (const [wall, w] of walls.entries()) {
      if (w.long < RAMP.wide + 6.8 || !this.open(wall)) continue;
      const anchor = this.on[wall]?.[0];
      const start = anchor ? ((anchor.along % BAY) + BAY) % BAY : w.long / 2 - Math.floor(w.long / 2 / BAY) * BAY;
      for (let along = start; along < w.long; along += BAY) {
        yield* this.rest(1);
        if (along < RAMP.wide / 2 + 3.2 || along > w.long - RAMP.wide / 2 - 3.2 || !this.fits(wall, along, BAY, FROM_CORNER, true)) continue;
        const spot = spotAlong(w, along);
        const road = around.streetNear(spot.x + spot.nx, spot.z + spot.nz, RAMP_REACH, isRoad);
        if (!road || !fitsRamp(shapes, spot)) continue;
        const long = Math.hypot(road.x - spot.x, road.z - spot.z);
        const ahead = ((road.x - spot.x) * spot.nx + (road.z - spot.z) * spot.nz) / long;
        // Cars go straight in, over nothing but pavement.
        if (road.off > 0 && (ahead < 0.94 || !this.isPavement(spot, road.off))) continue;
        // Nobody else's door opens into the lane, or right beside it.
        const lane = { x: spot.x, z: spot.z, dx: -spot.nx, dz: -spot.nz };
        if (this.doors.some((d) => {
          const [u, v] = alongRamp(lane, d.x - d.nx * 1.2, d.z - d.nz * 1.2);
          return u > -2 && u < RAMP.run && Math.abs(v) < RAMP.wide / 2 + d.width / 2 + 0.6;
        })) continue;
        const mapped = Math.min(40, ...known.map((s) => Math.hypot(s.x - spot.x, s.z - spot.z)));
        // Where the map says, else away from where people come in and from the largest street, and not where a corner is left
        // over beside it that is too narrow for a room.
        const worth = (40 - mapped) * 2 + Math.min(30, Math.hypot(front.x - spot.x, front.z - spot.z)) * 0.6 - (faces[wall] ? 0 : 4) - (road.street.cls === 'main' ? 9 : 0) - road.off * 0.5 - (Math.min(along, w.long - along) < RAMP_CORNER ? 14 : 0);
        if (best === null || worth > best.worth) best = { found: { wall, along }, worth };
      }
    }
    if (!best) return;
    // Half of the malls have shops below, but for those of which the map knows the way down.
    const { x, z } = spotAlong(walls[best.found.wall] as Wall, best.found.along);
    if (b.kind === 'mall' && !known.some((s) => Math.hypot(s.x - x, s.z - z) < KNOWN_WAY) && createRng(seed).fork('deck', b.id).next() < 0.5) return;
    this.put('ramp', best.found, BAY);
  }

  /** Whether nothing stands between a wall and a road so far before it. */
  private isPavement({ x, z, nx, nz }: { x: number; z: number; nx: number; nz: number }, off: number): boolean {
    for (let u = 0.6; u < off; u += 0.8) for (const v of [-1.6, 0, 1.6]) {
      const [px, pz] = [x + nx * u - nz * v, z + nz * u + nx * v];
      if (this.around.roofAt(px, pz, -1, HEADROOM) > 0 || (this.map.blocked[indexAt(this.map, px, pz)] ?? 1) !== 0) return false;
    }
    return true;
  }

  /**
   * A few wide ways in, each as far from the others as can be, toward the streets first. The first one is that of the
   * longest front. Null where no wall has room for one: then it has the doors of any building.
   */
  private *entrances([least, most, each]: readonly [number, number, number], size: number, faces: readonly boolean[]): Steps<Found | null> {
    const { walls, b } = this;
    const count = Math.min(most, least + Math.floor(size / each));
    const spots: { found: Found; x: number; z: number; long: number; street: boolean }[] = [];
    for (const [wall, w] of walls.entries()) {
      if (w.long < ENTRANCE + FROM_CORNER * 2) continue;
      const parts = Math.max(1, Math.round(w.long / (ENTRANCES_APART * 1.4)));
      for (let k = 0; k < parts; k++) {
        const found = yield* this.best(wall, ENTRANCE, (w.long * (k + 0.5)) / parts, false);
        if (!found || spots.some((s) => s.found.wall === wall && Math.abs(s.found.along - found.along) < 1)) continue;
        spots.push({ found, ...spotAlong(w, found.along), long: w.long, street: faces[wall] === true });
      }
    }
    if (spots.length === 0) return null;
    const streets = spots.filter((s) => s.street);
    const from = streets.length > 0 ? streets : spots;
    const longest = Math.max(...from.map((s) => s.long));
    // Of the longest front the middle one.
    const front = from.filter((s) => s.long > longest - 0.01);
    const first = front[front.length >> 1] as (typeof spots)[number];
    const chosen = [first];
    this.put('main', first.found, ENTRANCE);
    while (chosen.length < count) {
      const off = (s: (typeof spots)[number]): number => Math.min(...chosen.map((c) => Math.hypot(c.x - s.x, c.z - s.z))) * (s.street ? 1 : 0.45);
      const next = spots.filter((s) => !chosen.includes(s)).sort((p, q) => off(q) - off(p))[0];
      if (!next || Math.min(...chosen.map((c) => Math.hypot(c.x - next.x, c.z - next.z))) < ENTRANCES_APART) break;
      chosen.push(next);
      // The bays of its wall go by the first door there.
      const { long } = walls[next.found.wall] as Wall;
      const found = yield* this.best(next.found.wall, ENTRANCE, Math.min(long, next.found.along), false);
      if (found) this.put('main', found, ENTRANCE);
    }
    if (b.kind === 'supermarket') {
      let beside = 0;
      for (const shop of b.shops) {
        if (beside >= BESIDE_MARKET) break;
        const p = this.place.points[shop];
        if (p?.cls !== 'shop' || p.kind === 'supermarket') continue;
        const before = this.doors.length;
        yield* this.shop(shop, faces);
        beside += this.doors.length - before;
      }
    }
    return first.found;
  }

  /** What the second version adds. Nothing here may touch a door that is there already. */
  private *second(seed: number, faces: readonly boolean[], size: number, rule: DoorsRule): Steps<void> {
    const { b, walls } = this;
    if (size > ENGINE_FROM && (b.kind === 'parking' || (b.kind === 'police_fire' && stationOf(this.place, this.building, seed) === 'fire'))) {
      // They come out into the street.
      yield* this.bay((n) => faces[n] === true);
    }
    const shapes = yield* shapesOnGround(b);
    yield STOP;
    if (shapes.length < 2) return;
    for (const shape of shapes) {
      const g = groundOf(shape);
      const behind = ({ x, z, nx, nz }: Pick<Door, 'x' | 'z' | 'nx' | 'nz'>): boolean => g.has(x - nx * 0.4, z - nz * 0.4);
      if (g.size < TINY || this.doors.some(behind)) continue;
      const spots: (Found | null)[] = [];
      for (const [wall, w] of walls.entries()) {
        const found = w.edges.some((e) => behind(spotAlong(w, (e.from + e.to) / 2))) ? yield* this.best(wall, 0.9, w.long / 2, true) : null;
        spots.push(found && behind(spotAlong(w, found.along)) ? found : null);
      }
      const wall = this.longest((n) => faces[n] === true && spots[n] !== null) ?? this.longest((n) => spots[n] !== null);
      if (wall === null) continue;
      const spot = spots[wall] as Found;
      const wide = rule > 2 && ENTRANCES[b.kind] && g.size >= ENTRANCES_FROM;
      this.put('main', spot, wide ? (([3, 1.8] as const).find((width) => this.fits(spot.wall, spot.along, width, FROM_CORNER, true)) ?? 0.9) : 0.9);
    }
  }

  /**
   * What the fifth version adds: where nobody could reach a building at all, one way in was made for it, and a piece of
   * it that hangs together with no other had none. It gets a door of its own, to which a way is opened like to the first.
   */
  private *halves(): Steps<void> {
    const shapes = yield* shapesOnGround(this.b);
    yield STOP;
    if (shapes.length < 2) return;
    for (const shape of shapes) {
      const g = groundOf(shape);
      const behind = ({ x, z, nx, nz }: Pick<Door, 'x' | 'z' | 'nx' | 'nz'>): boolean => g.has(x - nx * 0.4, z - nz * 0.4);
      if (g.size < TINY || this.doors.some(behind)) continue;
      const spot = yield* this.shutIn(behind);
      if (spot) this.put('main', spot, 0.9);
    }
  }

  /** A bay in the longest wall that has room for one, of those that are `wanted` if any has. */
  private *bay(wanted: (wall: number) => boolean): Steps<void> {
    const spots: (Found | null)[] = [];
    for (const [wall, w] of this.walls.entries()) spots.push(yield* this.best(wall, 3, w.long / 2, false));
    const wall = this.longest((n) => wanted(n) && spots[n] !== null) ?? this.longest((n) => spots[n] !== null);
    if (wall !== null) this.put('bay', spots[wall] as Found, 3);
  }

  /** How much was asked of the map since the last stop. */
  private asked = 0;

  /** Stops now and then: a large building has hundreds of metres of wall. */
  private *rest(more: number): Steps<void> {
    this.asked += more;
    if (this.asked < REST) return;
    this.asked = 0;
    yield STOP;
  }

  private longest(fits: (wall: number) => boolean): number | null {
    let best: number | null = null;
    this.walls.forEach((w, n) => {
      if (fits(n) && (best === null || w.long > (this.walls[best] as Wall).long + 0.01)) best = n;
    });
    return best;
  }

  private put(kind: Door['kind'], { wall, along }: Found, width: Width, shop: number | null = null): void {
    this.doors.push({ building: this.building, ...spotAlong(this.walls[wall] as Wall, along), width, kind, shop });
    this.on[wall]?.push({ along, width });
  }

  /** On the wall toward the street that is nearest to the shop. Where there is no room it shares a door. */
  private *shop(shop: number, faces: readonly boolean[]): Steps<void> {
    const p = this.place.points[shop];
    if (!p) return;
    let best: { wall: number; along: number; off: number } | null = null;
    this.walls.forEach(({ edges }, wall) => {
      if (!faces[wall]) return;
      for (const e of edges) {
        const long = e.to - e.from;
        const t = Math.max(0, Math.min(long, ((p.x - e.ax) * (e.bx - e.ax) + (p.z - e.az) * (e.bz - e.az)) / long));
        const off = Math.hypot(e.ax + ((e.bx - e.ax) * t) / long - p.x, e.az + ((e.bz - e.az) * t) / long - p.z);
        if (best === null || off < best.off - 0.01) best = { wall, along: e.from + t, off };
      }
    });
    if (best === null) return;
    const { wall, along } = best as Found;
    const found = yield* this.best(wall, 0.9, along, false);
    if (found) this.put('shop', found, 0.9, shop);
  }

  /** A wide door only where there is room for one. */
  private fitting(found: Found, width: Width): Width {
    return width > 0.9 && !this.fits(found.wall, found.along, width, FROM_CORNER, true) && !this.fits(found.wall, found.along, width, FROM_CORNER, false) ? 0.9 : width;
  }

  /** The spot for a door nearest to `wish` on this wall, or null. Each try asks for less room, but never for less than there must be. */
  private *best(wall: number, width: Width, wish: number, main: boolean): Steps<Found | null> {
    const { long } = this.walls[wall] as Wall;
    yield* this.rest(1);
    if (!this.open(wall)) return null;
    const anchor = this.on[wall]?.[0];
    const step = anchor ? BAY : TRY;
    const start = anchor ? anchor.along + Math.round((wish - anchor.along) / BAY) * BAY : wish;
    const tries: [corner: number, straight: boolean, width: Width][] = [
      ...(main ? ([[Math.max(FROM_CORNER, MAIN_FROM_CORNER - width / 2), true, width]] as [number, boolean, Width][]) : []),
      [FROM_CORNER, true, width],
      [FROM_CORNER, false, width],
      ...(main && width > 0.9 ? ([[FROM_CORNER, true, 0.9], [FROM_CORNER, false, 0.9]] as [number, boolean, Width][]) : []),
      // A wall hardly wider than a door has it in the middle.
      ...(main ? ([[(long - 0.9) / 2 - 0.01, false, 0.9]] as [number, boolean, Width][]) : []),
    ];
    for (const [corner, straight, wide] of tries) {
      if (long < wide + corner * 2) continue;
      for (let k = 0; k * step <= long; k++) {
        yield* this.rest(1);
        for (const along of k === 0 ? [start] : [start + k * step, start - k * step]) if (this.fits(wall, along, wide, corner, straight)) return { wall, along };
      }
    }
    return null;
  }

  private readonly opens = new Map<number, boolean>();

  /** Whether there is anywhere along a wall to stand at all. Most walls between houses have nowhere. */
  private open(wall: number): boolean {
    const known = this.opens.get(wall);
    if (known !== undefined) return known;
    const w = this.walls[wall] as Wall;
    let open = false;
    for (let along = TRY; along < w.long && !open; along += TRY) {
      const { x, z } = outsideOf(spotAlong(w, along));
      open = isFree(this.map, x, z, PERSON - 0.1);
    }
    this.opens.set(wall, open);
    return open;
  }

  private fits(wall: number, along: number, width: number, corner: number, straight: boolean): boolean {
    const w = this.walls[wall] as Wall;
    const half = width / 2;
    if (along - half < corner - 1e-6 || along + half > w.long - corner + 1e-6) return false;
    if (straight && w.bends.some((at) => at > along - half && at < along + half)) return false;
    if (this.on[wall]?.some((d) => Math.abs(d.along - along) < Math.max(2.5, (d.width + width) / 2))) return false;
    const { x, z } = spotAlong(w, along);
    if (this.doors.some((d) => Math.hypot(d.x - x, d.z - z) < (d.width + width) / 2 + 0.3)) return false;
    return this.isClear(wall, along, width);
  }

  /** Whether somebody can stand before it, and nothing is over them there. */
  private isClear(wall: number, along: number, width: number): boolean {
    const half = width / 2;
    const { x, z, nx, nz } = spotAlong(this.walls[wall] as Wall, along);
    for (const side of width > 0.9 ? [0, -half + PERSON, half - PERSON] : [0]) {
      const out = { x: x + nx * OUTSIDE - nz * side, z: z + nz * OUTSIDE + nx * side };
      if (!isFree(this.map, out.x, out.z, PERSON) || !this.regions.inLargest(out.x, out.z)) return false;
      const [ax, az] = [x + nx * AHEAD - nz * side, z + nz * AHEAD + nx * side];
      if (this.around.roofAt(ax, az, -1, HEADROOM) > 0 || this.map.blocked[indexAt(this.map, ax, az)] === WATER) return false;
    }
    return true;
  }

  /**
   * For a building nobody can reach: the middle of the longest wall that looks at the most open ground, as long as the
   * way out from there does not lead back through the building. With `only`, null when no wall of that piece will do.
   */
  private *shutIn(only?: (spot: ReturnType<typeof spotAlong>) => boolean): Steps<Found | null> {
    const ways = yield* wayOut(this.map);
    const { radius } = this.place;
    let first: Found | null = null;
    for (const share of [0.5, 0.25, 0.75]) {
      const spots = this.walls.flatMap((w, wall) => {
        const along = w.long * share;
        if (only && !only(spotAlong(w, along))) return [];
        const out = outsideOf(spotAlong(w, along));
        const inside = this.inside(out.x, out.z);
        const open = inside ? -1 : isFree(this.map, out.x, out.z, 0) ? this.regions.sizeAt(out.x, out.z) : 0;
        return [{ wall, along, out, open, long: w.long, bad: (inside ? 4 : 0) + (Math.hypot(out.x, out.z) > radius - 1 ? 2 : 0) + (w.long < 1.5 ? 1 : 0) }];
      });
      spots.sort((a, b) => a.bad - b.bad || b.open - a.open || b.long - a.long || a.wall - b.wall);
      for (const s of spots) if (s.bad < 2 && (share === 0.5 || s.long > 3) && !(yield* ways.from(s.out)).some(({ x, z }) => this.inside(x, z))) return s;
      first ??= spots[0] ?? null;
    }
    return only ? null : (first as Found);
  }

  private inside(x: number, z: number): boolean {
    return this.own(x, z);
  }
}

type Own = (x: number, z: number) => boolean;

/** Whether a spot is inside what a building covers of the ground. */
export function ownGround(b: Building): Own {
  const low = solidsOf(b).filter((s) => s.base < HEADROOM);
  const box = [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number];
  for (const { rings } of low) {
    const ring = rings[0] ?? [];
    for (let i = 0; i < ring.length; i += 2) {
      const [x, z] = [ring[i] as number, ring[i + 1] as number];
      [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)];
    }
  }
  return (x, z) => x > box[0] && z > box[1] && x < box[2] && z < box[3] && low.some((s) => contains(s.rings, x, z));
}

const WATER = 2;
const STOP = { done: 0, total: 1 };

/** Every building's doors. Where nobody could reach one, a way to it is opened on the map. */
export function* doorSteps(place: PlaceFile, seed: number, walk: WalkMap, rule: DoorsRule = DOORS_RULE): Steps<Door[]> {
  const total = place.buildings.length;
  const doors: Door[] = [];
  // What every building asks about is worked out first, with stops.
  yield* partOf(aroundSteps(place), { done: 0, total });
  yield* partOf(chartSteps(walk), { done: 0, total });
  for (let i = 0; i < total; i++) {
    yield { done: i, total };
    doors.push(...(yield* partOf(findDoors(place, i, seed, walk, rule), { done: i, total })));
  }
  yield { done: total, total };
  yield* partOf(columns(place, seed, walk, rule, doors), { done: total, total });
  yield* partOf(chartSteps(walk), { done: total, total });
  const regions = regionsOf(walk);
  const opened = new Set<number>();
  const lines: { outside: Own; line: { x: number; z: number }[] }[] = [];
  for (const [n, d] of doors.entries()) {
    if (n % 50 === 49) yield { done: total, total };
    const out = outsideOf(d);
    if (isFree(walk, out.x, out.z, PERSON) && regions.inLargest(out.x, out.z)) continue;
    const own = ownGround(place.buildings[d.building] as Building);
    const outside = (x: number, z: number): boolean => !own(x, z);
    const line = function* (): Steps<{ x: number; z: number }[]> {
      const ways = yield* wayOut(walk);
      return (yield* ways.from(out)).every((s) => outside(s.x, s.z)) ? yield* ways.from(out, opened) : yield* wayAround(walk, out, outside);
    };
    lines.push({ outside, line: yield* partOf(line(), { done: total, total }) });
  }
  for (const [n, { outside, line }] of lines.entries()) {
    if (n % 5 === 4) yield { done: total, total };
    openWay(walk, line, outside);
  }
  waysOf.delete(walk);
  return doors;
}

/** Puts what stands between the gaps of open blocks into the way, and shuts the ground under those that got none after all. */
function* columns(place: PlaceFile, seed: number, walk: WalkMap, rule: DoorsRule, doors: readonly Door[]): Steps<void> {
  const by = Map.groupBy(doors.filter((d) => d.kind === 'open'), (d) => d.building);
  for (const building of yield* openSteps(place, seed, rule)) {
    yield STOP;
    const b = place.buildings[building] as Building;
    const own = by.get(building);
    if (!own) {
      for (const s of solidsOf(b)) if (s.base < HEADROOM) shutGround(walk, s.rings);
      continue;
    }
    const covers = ownGround(b);
    for (const w of groundWalls(b)) for (const [start, end] of betweenGaps(w, own)) for (const [from, to] of seenIn(start, end, (along) => {
      const { x, z, nx, nz } = spotAlong(w, along);
      return covers(x + nx * 0.1, z + nz * 0.1);
    })) for (const e of w.edges) {
      const [a, z] = [Math.max(from, e.from), Math.min(to, e.to)];
      if (z - a < 0.02) continue;
      const { x, z: at, nx, nz } = spotAlong(w, (a + z) / 2);
      // As thick as a column, inward from the outline.
      block(walk, { x: x - (nx * COLUMN) / 2, z: at - (nz * COLUMN) / 2, turn: Math.atan2(nx, -nz), halfLong: (z - a) / 2, halfWide: COLUMN / 2, round: 0 });
    }
  }
}

/** The stretches of a wall that are not open, in metres along it. */
export function betweenGaps(w: Wall, doors: readonly Pick<Door, 'x' | 'z' | 'nx' | 'nz' | 'width' | 'kind'>[]): [from: number, to: number][] {
  const gaps = doors.flatMap((d): [number, number][] => {
    if (d.kind !== 'open') return [];
    for (const e of w.edges) {
      const long = e.to - e.from;
      const t = ((d.x - e.ax) * (e.bx - e.ax) + (d.z - e.az) * (e.bz - e.az)) / long;
      const off = Math.abs((d.x - e.ax) * (e.bz - e.az) - (d.z - e.az) * (e.bx - e.ax)) / long;
      if (off > 0.02 || t < -0.01 || t > long + 0.01 || ((e.bz - e.az) * d.nx - (e.bx - e.ax) * d.nz) * w.way < 0) continue;
      return [[e.from + t - d.width / 2, e.from + t + d.width / 2]];
    }
    return [];
  }).sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let at = 0;
  for (const [from, to] of gaps) {
    if (from > at + 0.01) out.push([at, from]);
    at = Math.max(at, to);
  }
  if (w.long > at + 0.01) out.push([at, w.long]);
  return out;
}

export const allDoors = (place: PlaceFile, seed: number, walk: WalkMap, rule: DoorsRule = DOORS_RULE): Door[] => runAll(doorSteps(place, seed, walk, rule));

/** What it costs to open a square, against 1 for one that is open: walls are gone around where that is possible. */
const COST = [1, 14, 6, 40, 4, 4] as const;
const SHUT = 4;

interface Ways {
  /** The way from here to the nearest ground from which everything else can be reached, through as little as possible. It ends early on squares that are `opened` already, and adds its own. */
  from(at: { x: number; z: number }, opened?: Set<number>): Steps<{ x: number; z: number }[]>;
}

const costOf = (map: WalkMap, i: number): number => {
  const kind = map.blocked[i] as number;
  return kind === 0 && (map.clear[i] as number) < 30 ? SHUT : (COST[kind] as number);
};

const middleOf = (map: WalkMap, i: number): { x: number; z: number } => ({ x: map.originX + ((i % map.width) + 0.5) * map.cell, z: map.originZ + (Math.floor(i / map.width) + 0.5) * map.cell });

/** The same for one spot, and only through squares that `through` agrees to: for a building that stands in its own way. */
function* wayAround(map: WalkMap, from: { x: number; z: number }, through: (x: number, z: number) => boolean): Steps<{ x: number; z: number }[]> {
  const regions = regionsOf(map);
  const start = indexAt(map, from.x, from.z);
  const best = new Map<number, { cost: number; before: number }>([[start, { cost: 0, before: -1 }]]);
  // Costs are whole numbers, so a list of squares for each cost will do for a queue.
  const lists: number[][] = [[start]];
  let looked = 0;
  for (let cost = 0; cost < lists.length; cost++) {
    for (const i of lists[cost] ?? []) {
      if (looked++ % 1500 === 1499) yield STOP;
      if (best.get(i)?.cost !== cost) continue;
      if (regions.isLargest(i)) {
        const line: { x: number; z: number }[] = [];
        for (let at = i; at !== -1; at = best.get(at)?.before ?? -1) line.push(middleOf(map, at));
        return [from, ...line.reverse()];
      }
      for (const next of [i - 1, i + 1, i - map.width, i + map.width]) {
        const { x, z } = middleOf(map, next);
        if (map.blocked[next] === undefined || !through(x, z)) continue;
        const then = cost + costOf(map, next);
        if (then >= (best.get(next)?.cost ?? Infinity)) continue;
        best.set(next, { cost: then, before: i });
        (lists[then] ??= []).push(next);
      }
    }
  }
  return [from];
}

const waysOf = new WeakMap<WalkMap, { version: number; ways: Ways }>();

/** Grows from the open ground into what is shut, only as far as it is asked about. */
function* wayOut(map: WalkMap): Steps<Ways> {
  const found = waysOf.get(map);
  if (found?.version === map.version) return found.ways;
  const { width, clear, blocked } = map;
  const chart = yield* chartSteps(map);
  const label = chart.label[0];
  const cost = yield* fillAll(new Uint16Array(clear.length), 0xffff, STOP);
  /** One more than the way back to the open ground: 0 is where it begins. */
  const back = new Uint8Array(clear.length);
  const sides = [-1, 1, -width, width];
  const lists: number[][] = [[]];
  const rim = lists[0] as number[];
  yield STOP;
  yield* chart.squaresOf(chart.largest, (i) => {
    cost[i] = 0;
    // What is beside open ground and open itself is of the same piece.
    if (!label[i - 1] || !label[i + 1] || !label[i - width] || !label[i + width]) rim.push(i);
  });
  let now = 0;
  let at = 0;
  const reach = function* (cell: number): Steps<void> {
    let looked = 0;
    for (; now < lists.length && (cost[cell] as number) >= now; now++, at = 0) {
      const list = lists[now] ?? [];
      for (; at < list.length; at++) {
        // Whoever comes in between goes on from here.
        if (looked++ % 1500 === 1499) yield STOP;
        const i = list[at] as number;
        if (cost[i] !== now) continue;
        for (let k = 0; k < 4; k++) {
          const next = i + (sides[k] as number);
          if (blocked[next] === undefined) continue;
          const then = now + costOf(map, next);
          if (then >= (cost[next] as number)) continue;
          cost[next] = then;
          back[next] = (k ^ 1) + 1;
          (lists[then] ??= []).push(next);
        }
      }
      lists[now] = [];
    }
  };
  const ways: Ways = {
    *from(spot, opened) {
      let i = indexAt(map, spot.x, spot.z);
      const line = [spot];
      if (i < 0) return line;
      yield* reach(i);
      for (;;) {
        line.push(middleOf(map, i));
        if (back[i] === 0 || opened?.has(i)) return line;
        opened?.add(i);
        i += sides[(back[i] as number) - 1] as number;
      }
    },
  };
  waysOf.set(map, { version: map.version, ways });
  return ways;
}
