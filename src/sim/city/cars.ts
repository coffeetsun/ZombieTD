import type { Kind } from '../../content/kinds.ts';
import { driveShare, kerbShare } from '../../content/parking.ts';
import { regionOf } from '../../content/regions.ts';
import { area, centroid, contains } from '../../core/poly.ts';
import { BoxGrid } from '../../core/grid.ts';
import { hash32 } from '../../core/rng.ts';
import { partOf, type Steps } from '../../core/steps.ts';
import { type Door, RAMP_REACH } from '../building/doors.ts';
import { RAMP } from '../building/ramp.ts';
import type { Ground, PlaceFile, Street } from '../place/shape.ts';
import { Lawn } from '../place/lawn.ts';
import { type Around, aroundSteps } from './around.ts';
import { countrySteps } from './country.ts';
import { lieOf, spotIn } from './courts.ts';
import { type DropOff, dropOffSteps } from './dropOffs.ts';
import { crossingSteps } from './ground.ts';
import { wayAt } from './lanes.ts';
import { isRoad, junctionSteps } from './junctions.ts';
import { boxOf } from './structures.ts';
import type { Block } from './walk.ts';

/**
 * Where cars may stand, in places made since step 10, and nowhere else: marked bays in car parks on the ground, bays at
 * the kerb of streets that have them, and the drives of houses. What is painted and what is parked both come from here.
 */

/** One place for a car. Its `turn` is the way of its long side. */
export interface Bay {
  x: number;
  z: number;
  turn: number;
  kind: 'lot' | 'kerb' | 'drive' | 'load';
  /** Whose cars stand here: the kind of the building nearest to it. */
  who: Kind;
  /** From 0 to 1, how near that building is: the best places go first. */
  near: number;
  /** The street that it is at the kerb of, or on. */
  street: number | null;
}
/** A paved way for cars that the map has not: into a car park, to the side of a house, or to the ramp of a deck below ground. */
export interface Drive {
  pts: number[];
  width: number;
  kind: 'lot' | 'house' | 'ramp';
  /** Beside a house, on which side of its way in from the road its wall is: 1 for the right of somebody who drives out. */
  wall?: 1 | -1;
}
export interface CarPlan {
  bays: Bay[];
  drives: Drive[];
  /** Kerbed greens in place of a bay, with a tree or a lamp. */
  islands: { x: number; z: number; turn: number; lamp: boolean }[];
  /** The lanes between bays that the map does not know: nothing stands on them. */
  lanes: Drive[];
  dropOffs: DropOff[];
}
export const NO_CARS: CarPlan = { bays: [], drives: [], islands: [], lanes: [], dropOffs: [] };

/** Metres: a bay in a car park, one at a kerb, and the lane between two rows. */
export const BAY = { long: 5, wide: 2.5 } as const;
export const KERB_BAY = { long: 5.8, wide: 2 } as const;
const LANE = 6;
/** How far bays stay from a junction, a crossing and a bus stop. */
const [FROM_JUNCTION, FROM_CROSSING, FROM_STOP] = [9.5, 6.5, 13];
/** The narrowest streets with bays on one side, and on both. What is left has to do for the cars that go. */
const ROOM = { one: [7, 9.6], both: [5.4, 7.8] } as const;
/** Metres of kerb from one bay for unloading to the next, and to the first, before whoever gets goods. */
const [LOAD_EVERY, LOAD_FIRST] = [62, 45];
const SOLD_IN: ReadonlySet<Kind> = new Set<Kind>(['shop', 'food', 'supermarket', 'mall', 'hotel', 'office', 'station']);
/** How far in from its edges a bay is looked at, so that the one beside it, square against it, is not in its way. */
const IN = 0.3;
/** Every so many bays of a row in a large car park is an island. */
const ISLAND_EVERY = 11;
const LARGE = 1100;
const STOP = { done: 0, total: 1 };

const known = new WeakMap<PlaceFile, { doors: readonly Door[]; plan: CarPlan }>();
export function* carSteps(place: PlaceFile, doors: readonly Door[]): Steps<CarPlan> {
  if (place.formatVersion < 3) return NO_CARS;
  const found = known.get(place);
  if (found && found.doors === doors) return found.plan;
  const plan = yield* new Planner(place, doors, yield* aroundSteps(place)).all();
  known.set(place, { doors, plan });
  return plan;
}

export const lengthOf = (pts: readonly number[]): number => {
  let long = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) long += Math.hypot((pts[i + 2] as number) - (pts[i] as number), (pts[i + 3] as number) - (pts[i + 1] as number));
  return long;
};

/** Whether a line can be drawn between two boxes, give or take a hand's width. */
function apart(a: Block, b: Block): boolean {
  const reach = (o: Block, x: number, z: number): number => Math.abs(Math.cos(o.turn) * x + Math.sin(o.turn) * z) * o.halfLong + Math.abs(Math.cos(o.turn) * z - Math.sin(o.turn) * x) * o.halfWide;
  return [a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2].some((t) => {
    const [x, z] = [Math.cos(t), Math.sin(t)];
    return Math.abs((b.x - a.x) * x + (b.z - a.z) * z) > reach(a, x, z) + reach(b, x, z) - 0.3;
  });
}

class Planner {
  /** The bays there are by squares of 8 m. */
  private readonly laid = new Map<string, Block[]>();
  private readonly place: PlaceFile;
  private readonly doors: readonly Door[];
  private readonly around: Around;
  private readonly plan: CarPlan = { bays: [], drives: [], islands: [], lanes: [], dropOffs: [] };
  private readonly near: BoxGrid;
  private readonly boxes: (readonly [number, number, number, number])[];

  constructor(place: PlaceFile, doors: readonly Door[], around: Around) {
    [this.place, this.doors, this.around] = [place, doors, around];
    this.boxes = place.buildings.map((b) => boxOf(b.rings[0] ?? []));
    this.near = new BoxGrid(this.boxes);
  }

  *all(): Steps<CarPlan> {
    this.ramps();
    this.plan.dropOffs.push(...(yield* dropOffSteps(this.place, this.doors, this.around)));
    yield* this.lots();
    yield* this.onDrives();
    yield* this.houses();
    yield* this.kerbs();
    return this.plan;
  }

  /** From the road to the gap in the wall where a ramp goes down. */
  private ramps(): void {
    for (const { kind, x, z, nx, nz } of this.doors) {
      if (kind !== 'ramp') continue;
      const road = this.around.streetNear(x + nx, z + nz, RAMP_REACH, isRoad);
      if (!road) continue;
      // Straight out of the building until it is on the road.
      const long = Math.max(1, ((road.x - x) * nx + (road.z - z) * nz) - road.street.width / 2 + 0.4);
      this.plan.drives.push({ pts: [x + nx * long, z + nz * long, x, z], width: RAMP.wide, kind: 'ramp' });
    }
  }

  /** The nearest building that anybody would drive to, and how far it is. */
  private whose(x: number, z: number, reach: number): { who: Kind; off: number } | null {
    let best: { who: Kind; off: number } | null = null;
    for (const i of this.near.within([x - reach, z - reach, x + reach, z + reach])) {
      const [x0, z0, x1, z1] = this.boxes[i] as (typeof this.boxes)[number];
      const { kind } = this.place.buildings[i] as PlaceFile['buildings'][number];
      const off = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) + (kind === 'misc' ? 25 : 0);
      if (off < reach && (best === null || off < best.off)) best = { who: kind, off };
    }
    return best;
  }

  private bay(x: number, z: number, turn: number, kind: Bay['kind'], street: number | null): void {
    const key = (dx: number, dz: number): string => `${Math.floor(x / 8) + dx},${Math.floor(z / 8) + dz}`;
    const [halfLong, halfWide] = kind === 'lot' ? [BAY.long / 2, BAY.wide / 2] : [KERB_BAY.long / 2, KERB_BAY.wide / 2];
    const box: Block = { x, z, turn, halfLong, halfWide, round: 0 };
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) if (this.laid.get(key(i, k))?.some((o) => !apart(box, o))) return;
    const list = this.laid.get(key(0, 0));
    if (list) list.push(box);
    else this.laid.set(key(0, 0), [box]);
    const own = this.whose(x, z, kind === 'lot' ? 90 : 30);
    this.plan.bays.push({ x, z, turn, kind, who: own?.who ?? 'misc', near: Math.max(0, 1 - (own?.off ?? 90) / 90), street });
  }

  /** Bays along the lanes that the map has, and where it has none, rows of the game's own. */
  private *lots(): Steps<void> {
    for (const [n, g] of this.place.ground.entries()) {
      if (g.use !== 'parking') continue;
      yield STOP;
      yield* this.lot(g, n);
    }
  }

  private *lot(g: Ground, n: number): Steps<void> {
    const { place, plan } = this;
    const ring = g.rings[0] ?? [];
    const size = Math.abs(area(ring));
    if (size < 60) return;
    const box = boxOf(ring);
    const lawn = new Lawn(box, size > 9000 ? 0.75 : 0.5);
    lawn.fill(g.rings, (i) => (lawn.free[i] = 1));
    const shut = (i: number): void => void (lawn.free[i] = 0);
    yield STOP;
    for (const i of this.near.within(box)) {
      const ringOf = place.buildings[i]?.rings[0] ?? [];
      lawn.fill([ringOf], shut);
      lawn.strip([...ringOf, ...ringOf.slice(0, 2)], 0.8, shut);
    }
    yield STOP;
    const near = (s: { pts: readonly number[] }): boolean => {
      const [x0, z0, x1, z1] = boxOf(s.pts);
      return x0 < box[2] + 8 && x1 > box[0] - 8 && z0 < box[3] + 8 && z1 > box[1] - 8;
    };
    const roads: { s: Street; i: number }[] = [];
    let touched = false;
    for (const [i, s] of place.streets.entries()) {
      if (s.level !== 'ground' || !near(s)) continue;
      lawn.strip(s.pts, s.width / 2 + (isRoad(s) ? 0.1 : 0.3), shut);
      if (!isRoad(s)) continue;
      touched ||= s.pts.some((x, k) => k % 2 === 0 && contains(g.rings, x, s.pts[k + 1] as number));
      if (s.cls === 'lane') roads.push({ s, i });
    }
    for (const o of place.ground) if (o !== g && o.use !== 'parking' && (o.cls === 'water' || o.use === 'park' || o.use === 'bed') && near({ pts: o.rings[0] ?? [] })) lawn.fill(o.rings, shut);
    for (const s of place.structures) if (s.cls !== 'canopy' && s.cls !== 'deck' && near({ pts: s.rings[0] ?? [] })) lawn.fill(s.rings, shut);
    for (const d of plan.dropOffs) lawn.strip([d.x - (d.dx * d.long) / 2, d.z - (d.dz * d.long) / 2, d.x + (d.dx * d.long) / 2, d.z + (d.dz * d.long) / 2], d.deep + 2, shut);
    for (const d of this.doors) if (d.x > box[0] - 4 && d.x < box[2] + 4 && d.z > box[1] - 4 && d.z < box[3] + 4) lawn.strip([d.x, d.z, d.x + d.nx * (d.kind === 'bay' || d.kind === 'ramp' ? 9 : 3), d.z + d.nz * (d.kind === 'bay' || d.kind === 'ramp' ? 9 : 3)], d.width / 2 + 0.6, shut);
    yield STOP;
    if (!touched) this.entrance(g, lawn, shut);
    const before = plan.bays.length;
    const islands = size > LARGE;
    for (const { s } of roads) {
      yield STOP;
      if (s.use === 'driveway' || s.use === 'alley') continue;
      this.rows(lawn, s.pts, s.width / 2, islands, n);
    }
    if ((plan.bays.length - before) * 30 < size * 0.3) yield* this.ownRows(g, lawn, islands, n);
  }

  /** Whether all of a bay is free, and if so nothing else may lie there. */
  private taken(lawn: Lawn, x: number, z: number, turn: number): boolean {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (let u = -2; u <= 2; u++) for (let v = -1; v <= 1; v++) {
      const [a, b] = [(u / 2) * (BAY.long / 2 - IN), v * (BAY.wide / 2 - IN)];
      const i = lawn.index(x + a * c - b * s, z + a * s + b * c);
      if (i < 0 || lawn.free[i] === 0) return true;
    }
    lawn.fill([[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([u, v]) => [x + ((u as number) * (BAY.long - IN) * c - (v as number) * (BAY.wide - IN) * s) / 2, z + ((u as number) * (BAY.long - IN) * s + (v as number) * (BAY.wide - IN) * c) / 2])], (i) => (lawn.free[i] = 0));
    return false;
  }

  /** Bays at both sides of a lane, across it. */
  private rows(lawn: Lawn, pts: readonly number[], half: number, islands: boolean, n: number): void {
    for (const side of [1, -1]) {
      let count = hash32('row', n, Math.round(pts[0] as number), side) % ISLAND_EVERY;
      for (let i = 0; i + 3 < pts.length; i += 2) {
        const [ax, az, bx, bz] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]] as [number, number, number, number];
        const long = Math.hypot(bx - ax, bz - az);
        const fit = Math.floor((long + 0.01) / BAY.wide);
        const [dx, dz] = [(bx - ax) / (long || 1), (bz - az) / (long || 1)];
        const off = (half + 0.15 + BAY.long / 2) * side;
        const turn = Math.atan2(dx * side, -dz * side);
        for (let k = 0; k < fit; k++) {
          const at = (long - fit * BAY.wide) / 2 + (k + 0.5) * BAY.wide;
          const [x, z] = [ax + dx * at - dz * off, az + dz * at + dx * off];
          if (this.taken(lawn, x, z, turn)) continue;
          if (islands && ++count % ISLAND_EVERY === 0) this.plan.islands.push({ x, z, turn, lamp: (count / ISLAND_EVERY) % 3 === 0 });
          else this.bay(x, z, turn, 'lot', null);
        }
      }
    }
  }

  /** Rows with lanes between them along the longer side, as many as there is room for. */
  private *ownRows(g: Ground, lawn: Lawn, islands: boolean, n: number): Steps<void> {
    const lie = lieOf(g.rings[0] as number[]);
    const module = BAY.long * 2 + LANE + 0.3;
    // Where only one row fits, its lane is behind it.
    const many = Math.max(lie.wide >= BAY.long + LANE ? 1 : 0, Math.floor((lie.wide + 0.6) / module));
    if (many === 0) return;
    const ends = many > 1 || lie.long > 60 ? LANE : 1;
    for (let k = 0; k < many; k++) {
      yield STOP;
      const v = many === 1 && lie.wide < module ? lie.wide / 2 - BAY.long - LANE / 2 : ((k + 0.5) / many - 0.5) * lie.wide;
      // The parts of the lane that are on free ground.
      const step = 1;
      let from: number | null = null;
      for (let u = -lie.long / 2 + ends; u <= lie.long / 2 - ends + step; u += step) {
        const free = u <= lie.long / 2 - ends && [-0.45, 0, 0.45].every((w) => lawn.free[lawn.index(...spotIn(lie, u, v + w * LANE))] === 1);
        if (free && from === null) from = u;
        if (free || from === null) continue;
        const [a, b] = [from, u - step];
        from = null;
        if (b - a < BAY.wide * 2) continue;
        const pts = [...spotIn(lie, a, v), ...spotIn(lie, b, v)];
        lawn.strip(pts, LANE / 2, (s) => (lawn.free[s] = 0));
        this.plan.lanes.push({ pts, width: LANE, kind: 'lot' });
        this.rows(lawn, pts, LANE / 2, islands, n * 7 + k);
      }
    }
  }

  /** A way into a car park that no street of the map leads into: from the road nearest to its edge. */
  private entrance(g: Ground, lawn: Lawn, shut: (i: number) => void): void {
    const ring = g.rings[0] as number[];
    let best: { off: number; x: number; z: number; tx: number; tz: number } | null = null;
    for (let i = 0; i < ring.length; i += 2) {
      const k = (i + 2) % ring.length;
      const [ax, az, bx, bz] = [ring[i], ring[i + 1], ring[k], ring[k + 1]] as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      if (long < 6) continue;
      for (const t of [0.5, 3.4 / long, 1 - 3.4 / long]) {
        const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
        const road = this.around.streetNear(x, z, 16, isRoad);
        if (!road || road.off > 14 || (best && road.off >= best.off)) continue;
        const long2 = Math.hypot(road.x - x, road.z - z) || 1;
        const share = Math.max(0, long2 - road.street.width / 2 + 0.2) / long2;
        best = { off: road.off, x, z, tx: x + (road.x - x) * share, tz: z + (road.z - z) * share };
      }
    }
    if (!best) return;
    const { x, z, tx, tz } = best;
    if (this.around.roofAt((x + tx) / 2, (z + tz) / 2) > 0) return;
    const long = Math.hypot(tx - x, tz - z);
    const [dx, dz] = long < 0.3 ? [0, 0] : [(x - tx) / long, (z - tz) / long];
    const { x: mx, z: mz } = centroid(ring);
    const deep = Math.hypot(mx - x, mz - z) || 1;
    const [ix, iz] = long < 0.3 ? [(mx - x) / deep, (mz - z) / deep] : [dx, dz];
    this.plan.drives.push({ pts: [tx, tz, x + ix * 1.5, z + iz * 1.5], width: 5.4, kind: 'lot' });
    lawn.strip([x, z, x + ix * 6, z + iz * 6], 2.8, shut);
  }

  /** Drives of the map: whoever lives at their end stands on them. */
  private *onDrives(): Steps<void> {
    for (const [i, s] of this.place.streets.entries()) {
      if (s.use !== 'driveway' || s.level !== 'ground' || lengthOf(s.pts) < 7) continue;
      yield STOP;
      for (const back of [false, true]) {
        const pts = back ? s.pts.flatMap((_, k) => (k % 2 === 0 ? [s.pts[s.pts.length - 2 - k] as number, s.pts[s.pts.length - 1 - k] as number] : [])) : s.pts;
        const [ex, ez, px, pz] = [pts.at(-2), pts.at(-1), pts.at(-4), pts.at(-3)] as [number, number, number, number];
        const own = this.whose(ex, ez, 12);
        if (!own || (own.who !== 'house' && own.who !== 'flats') || this.around.streetNear(ex, ez, 1, (o) => o !== s && isRoad(o))) continue;
        const long = Math.hypot(ex - px, ez - pz);
        if (long < 5) continue;
        const [dx, dz] = [(ex - px) / long, (ez - pz) / long];
        for (let at = 2.7, n = 0; at < Math.min(long - 2.3, 9) && n < 2; at += 5.4, n++) this.bay(ex - dx * at, ez - dz * at, Math.atan2(dz, dx), 'drive', i);
        break;
      }
    }
  }

  /** Houses with room beside them or in front get a drive from the road, where the map says nothing of one. */
  private *houses(): Steps<void> {
    const { place, around } = this;
    const share = driveShare(regionOf(place.centre));
    const mains = new Map(this.doors.filter((d) => d.kind === 'main').map((d) => [d.building, d]));
    const mapped = place.streets.filter((s) => s.use === 'driveway');
    const laid: { x: number; z: number }[] = [];
    for (const [i, b] of place.buildings.entries()) {
      if (b.kind !== 'house') continue;
      if (i % 12 === 0) yield STOP;
      const door = mains.get(i);
      if (!door || hash32('drive', b.id) % 1000 > share * 1000) continue;
      const road = around.streetNear(door.x, door.z, 26, (s) => isRoad(s) && s.cls !== 'main' && s.use !== 'aisle' && s.use !== 'driveway');
      if (!road || road.off < 4.6) continue;
      const long = Math.hypot(road.x - door.x, road.z - door.z);
      // From the house to the road, and along the front.
      const [ox, oz] = [(road.x - door.x) / long, (road.z - door.z) / long];
      if (ox * door.nx + oz * door.nz < 0.6) continue;
      const [ux, uz] = [-oz, ox];
      const ring = b.rings[0] as number[];
      const across = ring.flatMap((x, k) => (k % 2 === 0 ? [(x - door.x) * ux + ((ring[k + 1] as number) - door.z) * uz] : []));
      const [low, high] = [Math.min(...across), Math.max(...across)];
      const first = hash32('side', b.id) % 2 === 0;
      // Beside the house, else before its front, clear of its door.
      const tries = [[high + 1.75, 4], [low - 1.75, 4], ...(road.off > 7 ? [[high - 1.6, 0], [low + 1.6, 0]] : [])] as [number, number][];
      if (first) tries.reverse();
      for (const [v, deep] of tries) {
        if (Math.abs(v) < 2.4) continue;
        const [hx, hz] = [door.x + ux * v, door.z + uz * v];
        const [sx, sz] = [hx - ox * deep, hz - oz * deep];
        const end = long - road.street.width / 2 + 0.25;
        const free = [0, 0.25, 0.5, 0.75, 1].every((t) => [-1.35, 0, 1.35].every((w) => {
          const [x, z] = [sx + (ox * (end + deep) * t + ux * w), sz + (oz * (end + deep) * t + uz * w)];
          return around.roofAt(x, z, -1, 3) === 0 && (t === 1 || !around.streetNear(x, z, 0.1, (s) => s.cls !== 'footpath'));
        }));
        const mid = { x: hx + ox * 2, z: hz + oz * 2 };
        if (!free || laid.some((o) => Math.hypot(o.x - mid.x, o.z - mid.z) < 3.4) || mapped.some((s) => s.pts.some((x, k) => k % 2 === 0 && Math.hypot(x - mid.x, (s.pts[k + 1] as number) - mid.z) < 9)) || !this.isLand(mid.x, mid.z)) continue;
        laid.push(mid);
        this.plan.drives.push({ pts: [hx + ox * end, hz + oz * end, sx + ox * 0.4, sz + oz * 0.4], width: 2.7, kind: 'house', ...(deep > 0 ? { wall: v > 0 ? -1 : 1 } : {}) });
        const at = deep > 0 ? 0.6 : 2.9;
        this.bay(hx + ox * at, hz + oz * at, Math.atan2(oz, ox), 'drive', null);
        break;
      }
    }
  }

  private isLand(x: number, z: number): boolean {
    return !this.place.ground.some((g) => (g.cls === 'water' || g.use === 'parking' || g.use === 'park' || g.cls === 'rail') && contains(g.rings, x, z));
  }

  /** Bays at the kerb, clear of whatever they could be in the way of. */
  private *kerbs(): Steps<void> {
    const { place, around, plan } = this;
    const country = yield* partOf(countrySteps(place), STOP);
    const share = kerbShare(regionOf(place.centre));
    const shut: { x: number; z: number; r: number }[] = [];
    for (const j of yield* partOf(junctionSteps(place), STOP)) if (j.arms.length > 2) shut.push({ x: j.x, z: j.z, r: FROM_JUNCTION });
    for (const c of yield* partOf(crossingSteps(place), STOP)) shut.push({ x: c.x, z: c.z, r: FROM_CROSSING });
    for (const s of place.spots) if (s.cls === 'busStop') shut.push({ x: s.x, z: s.z, r: FROM_STOP });
    for (const d of this.doors) if (d.kind === 'bay') shut.push({ x: d.x + d.nx * 5, z: d.z + d.nz * 5, r: d.width / 2 + 5 });
    for (const d of plan.dropOffs) for (const t of [-1, -0.5, 0, 0.5, 1]) shut.push({ x: d.x + (d.dx * d.long * t) / 2, z: d.z + (d.dz * d.long * t) / 2, r: d.long / 4 + 5 });
    for (const { pts, kind } of plan.drives) shut.push({ x: pts[0] as number, z: pts[1] as number, r: kind === 'ramp' ? 6.5 : 5 });
    const grid = new BoxGrid(shut.map(({ x, z, r }) => [x - r, z - r, x + r, z + r] as const), 32);
    const isShut = (x: number, z: number): boolean => grid.within([x, z, x, z]).some((i) => {
      const o = shut[i] as (typeof shut)[number];
      return Math.hypot(o.x - x, o.z - z) < o.r;
    });
    for (const [i, s] of place.streets.entries()) {
      if (s.cls !== 'street' || s.level !== 'ground' || s.use !== null || country.has(s)) continue;
      yield STOP;
      const luck = hash32('kerb', Math.round(s.pts[0] as number), Math.round(s.pts[1] as number));
      const [one, both] = ROOM[s.oneWay === 0 ? 'one' : 'both'];
      if (s.width < one) continue;
      // Where nobody may leave a car there is a bay for unloading now and then.
      const loads = luck % 1000 >= share * 1000;
      const sides: readonly (1 | -1)[] = s.width >= both ? [1, -1] : [luck % 2 === 0 ? 1 : -1];
      let since: number = LOAD_FIRST;
      for (const side of sides) {
        for (let k = 0; k + 3 < s.pts.length; k += 2) {
          const [ax, az, bx, bz] = [s.pts[k], s.pts[k + 1], s.pts[k + 2], s.pts[k + 3]] as [number, number, number, number];
          const long = Math.hypot(bx - ax, bz - az);
          const fit = Math.floor(long / KERB_BAY.long);
          const [dx, dz] = [(bx - ax) / (long || 1), (bz - az) / (long || 1)];
          for (let m = 0; m < fit; m++) {
            const at = (long - fit * KERB_BAY.long) / 2 + (m + 0.5) * KERB_BAY.long;
            const off = (s.width / 2 - KERB_BAY.wide / 2 - 0.05) * side;
            const [x, z] = [ax + dx * at - dz * off, az + dz * at + dx * off];
            if ([-1, 0, 1].some((e) => isShut(x + dx * e * 2.6, z + dz * e * 2.6))) continue;
            // Another road beside it, or one that comes back on itself, leaves no kerb here.
            if (around.streetNear(x, z, 0.8, (o) => o !== s && isRoad(o)) || [-2.5, 0, 2.5].some((e) => around.roofAt(x + dx * e, z + dz * e, -1, 3) > 0)) continue;
            const kerb = around.streetNear(x - dz * side * 0.9, z + dx * side * 0.9, 1, (o) => o === s);
            if (kerb && kerb.off < -0.7) continue;
            since += KERB_BAY.long;
            if (loads && (since < LOAD_EVERY || !SOLD_IN.has(this.whose(x, z, 14)?.who ?? 'misc'))) continue;
            since = 0;
            // They look the way that cars go on that side.
            const way = wayAt(place, s, side);
            this.bay(x, z, Math.atan2(dz * way, dx * way), loads ? 'load' : 'kerb', i);
          }
        }
      }
    }
  }
}
