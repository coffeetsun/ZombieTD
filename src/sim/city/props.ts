import { BOXES, CAR_BODIES, CAR_COLOURS, type PropKind, TREE_SHAPES } from '../../content/props.ts';
import { area, centroid, contains, distanceToRing, distanceToStretch } from '../../core/poly.ts';
import { BEGINS, carports, fullness } from '../../content/parking.ts';
import { regionOf } from '../../content/regions.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import { copyAll, partOf, runAll, type Steps } from '../../core/steps.ts';
import { type Door, DOORS_RULE, type DoorsRule, doorSteps, outsideOf } from '../building/doors.ts';
import type { Building, Ground, PlaceFile, Street } from '../place/shape.ts';
import { type Around, aroundOf, aroundSteps } from './around.ts';
import { deckLines } from './bridges.ts';
import { type CarPlan, carSteps } from './cars.ts';
import { crossingSteps, KERB, PAVEMENT_WIDTH } from './ground.ts';
import { isForSomething } from './groundUses.ts';
import { isPark, parkThings } from './parkThings.ts';
import { isRoad, junctionSteps } from './junctions.ts';
import { landSteps } from './landUse.ts';
import { type Chart, chartSteps, PASSES } from './chart.ts';
import { netSteps } from './path.ts';
import { railsOf, TRACK_HALF } from './rails.ts';
import { solidsOf } from './solids.ts';
import type { DropOff } from './dropOffs.ts';
import { boxOf as boxAround } from './structures.ts';
import { pitchedOf } from './buildings.ts';
import { isOnTerrace, onTerrace, type Terrace, terraceOf } from './terrace.ts';
import { stairSpot } from './trim.ts';
import { boardingOf } from './boarding.ts';
import { platformThings } from './stationThings.ts';
import { countryRoads, countrySteps } from './country.ts';
import { openSteps } from '../building/ground.ts';
import { type Beside, besideOf, type Block, block, isFree, type WalkMap, walkSteps } from './walk.ts';

export type { PropKind } from '../../content/props.ts';

/** One thing in a street or on a roof. */
export interface Prop {
  kind: PropKind;
  x: number;
  z: number;
  y: number;
  /** Radians from the x axis toward z. Cars point this way; lamps reach out this way. */
  turn: number;
  /** Which of its kind: shape, size and colour, as `render` reads it. */
  variant: number;
  /** Metres around it that nobody can stand in, or 0. A car blocks its whole box. */
  blocks: number;
  /** The index of the building it stands on, for things on roofs. */
  building?: number;
  /** The index of the building it stands over, for things on a platform above a hall: whoever is in the hall does not see them. */
  over?: number;
}

export const CAR = { long: 4.4, wide: 1.8 } as const;
/** A piece of railing is this long. */
export const RAILING = 2;

const LAMP_EVERY = { main: 30, street: 35 } as const;
const LAMP_OFF = 0.4;
const TREE_AREA = 60;
const TREES = 400;
/** Trees in all parks together. */
const PARK_TREES = 1500;
/** The same in a wood. */
const [WOOD_AREA, WOOD_TREES] = [30, 900];
const FROM_EDGE = 2;
const STREET_TREE_EVERY = 10;
/** Trees on lawns between houses: one try for a square of so many metres. */
const LAWN = 17;
const LAWN_TREES = 900;
const SLOT = 6;
/** Degrees from the equator within which palms grow. */
const WARM = 26;
/** Square metres of a roof that has more than a few coolers on it. */
const LARGE_ROOF = 500;
const PLANTED: ReadonlySet<Building['kind']> = new Set<Building['kind']>(['flats', 'office', 'hotel', 'mall', 'shop', 'hospital', 'industrial', 'supermarket', 'school', 'station', 'food']);
/** Halls of one storey, or malls, with daylight from their roof. */
const LIT_FROM_ABOVE: ReadonlySet<Building['kind']> = new Set<Building['kind']>(['industrial', 'supermarket', 'mall', 'station']);
/** Roofs that people go up to, with something to keep them there. */
const CLIMBED: ReadonlySet<Building['kind']> = new Set<Building['kind']>(['flats', 'office', 'hotel', 'hospital', 'school']);
type Solid = ReturnType<typeof solidsOf>[number];
/** A spot on a roof that has something on it, and how far round it that reaches. */
interface Taken {
  x: number;
  z: number;
  r: number;
}
const FILLED = { street: 0.45, lane: 0.25 } as const;
const FROM_JUNCTION = 8.5;
const FROM_CROSSING = 6;
const BUS_STOP_EVERY = 300;
const ROOMY = 1.2;
const RAILINGS = 900;
/** A piece of ground this large, in square metres, that a thing would shut off, is worth more than the thing. */
const SHUT_OFF = 20;

/** Corners and middle of the ground a thing stands on. */
export function footprintOf({ kind, x, z, turn, blocks }: Prop): [number, number][] {
  const [hl, hw] = halfOf(kind, blocks);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [[0, 0], [hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw], [hl, 0], [-hl, 0]].map(([u, v]) => [x + (u as number) * c - (v as number) * s, z + (u as number) * s + (v as number) * c]);
}

export const isCar = ({ kind }: { kind: PropKind }): boolean => kind === 'car' || kind === 'taxi';

const halfOf = (kind: PropKind, blocks: number): readonly [number, number] => {
  const own = BOXES[kind];
  if (own) return own;
  if (isCar({ kind })) return [CAR.long / 2, CAR.wide / 2];
  if (kind === 'railing') return [RAILING / 2, 0.04];
  if (kind === 'busStop') return [1.5, 0.6];
  if (kind === 'bench' || kind === 'bicycle') return [0.8, 0.25];
  if (kind === 'vending') return [0.5, 0.35];
  return [blocks * 0.7, blocks * 0.7];
};

export const blockOf = (p: Prop): Block => {
  const { x, z, turn } = p;
  if (isCar(p) || p.kind === 'railing' || p.kind === 'busStop' || p.kind === 'vending' || BOXES[p.kind]) {
    const [halfLong, halfWide] = halfOf(p.kind, p.blocks);
    return { x, z, turn, halfLong, halfWide, round: 0 };
  }
  return { x, z, turn, halfLong: 0, halfWide: 0, round: p.blocks };
};

/** Nothing stands this near in front of a door, in metres. */
const DOORWAY = 1.5;

/** The doors, everything that stands about, and the map of where a person can walk with all of it there. */
export interface Furnished {
  props: Prop[];
  map: WalkMap;
  doors: Door[];
  /** Where cars may stand, for whoever paints it. */
  cars: CarPlan;
  /** What the ground beside each parked car would be without any of them: a car may leave. */
  under: ReadonlyMap<Prop, Beside>;
}

/** `hour` is when the cars were left. */
export function* propSteps(place: PlaceFile, seed: number, rule: DoorsRule = DOORS_RULE, hour = BEGINS): Steps<Furnished> {
  const map = yield* walkSteps(place, yield* openSteps(place, seed, rule));
  const doors = yield* doorSteps(place, seed, map, rule);
  const total = place.streets.length + place.buildings.length;
  yield { done: 0, total };
  yield* partOf(aroundSteps(place), { done: 0, total });
  yield* partOf(countrySteps(place), { done: 0, total });
  const cars = yield* partOf(carSteps(place, doors), { done: 0, total });
  const maker = new Maker(place, seed, { done: total, total }, cars, hour);
  yield* maker.doorsAt(doors);
  for (const make of [maker.stops, maker.parks, maker.lamps, maker.cars, maker.treesOnMap, maker.streetTrees, maker.greens, maker.lawns, maker.pavements, maker.banks, maker.roofs]) {
    yield* make.call(maker);
    yield { done: total, total };
  }
  const under = new Map<Prop, Beside>();
  const props = [...(yield* keepOpen(map, maker.props, doors, total, under)), ...platformThings(place, boardingOf(place))];
  // Whoever looks for a way needs it, and it takes too long to be made in the middle of play.
  yield* partOf(netSteps(map), { done: total, total });
  return { props, map, doors, cars, under };
}

export const propsAndMap = (place: PlaceFile, seed: number, rule: DoorsRule = DOORS_RULE, hour = BEGINS): Furnished => runAll(propSteps(place, seed, rule, hour));

export const placeProps = (place: PlaceFile, seed: number): Prop[] => propsAndMap(place, seed).props;

/** Calls `each` at even distances along a line, beginning after `first` metres. */
function along(pts: readonly number[], first: number, every: number, each: (x: number, z: number, dx: number, dz: number, left: number, gone: number) => void): void {
  let next = first;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]] as [number, number, number, number];
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-6) continue;
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    for (; next <= long; next += every) each(ax + dx * next, az + dz * next, dx, dz, long - next, next);
    next -= long;
  }
}

const lengthOf = (pts: readonly number[]): number => {
  let sum = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) sum += Math.hypot((pts[i + 2] as number) - (pts[i] as number), (pts[i + 3] as number) - (pts[i + 1] as number));
  return sum;
};

class Maker {
  readonly props: Prop[] = [];
  private readonly place: PlaceFile;
  private readonly seed: number;
  private readonly around: Around;
  private readonly rng: Rng;
  private readonly roads: { s: Street; i: number }[];
  private readonly water: { rings: number[][]; box: readonly [number, number, number, number]; pond: boolean }[];
  /** Things already there, by squares of 4 m. */
  private readonly taken = new Map<string, Prop[]>();

  /** Grounds of a park that are for something. */
  private readonly laidOut: { rings: number[][]; box: readonly [number, number, number, number] }[];

  /** Doors by squares of 4 m, each in all the squares its doorway may touch. */
  private readonly doorways = new Map<string, Door[]>();

  /** How far all of it is, as every stop says. */
  private readonly now: { done: number; total: number };
  private count = 0;

  private readonly plan: CarPlan;
  private readonly hour: number;

  constructor(place: PlaceFile, seed: number, now: { done: number; total: number }, plan: CarPlan, hour: number) {
    [this.plan, this.hour] = [plan, hour];
    this.now = now;
    this.place = place;
    this.seed = seed;
    this.around = aroundOf(place);
    this.rng = createRng(seed).fork('props');
    // Along a road through open country nothing stands and nobody parks.
    const country = countryRoads(place);
    this.roads = place.streets.flatMap((s, i) => (isRoad(s) && !country.has(s) ? [{ s, i }] : []));
    if (place.formatVersion >= 3) this.layOver();
    this.laidOut = place.ground.filter((g) => isForSomething(g) || g.use === 'plaza' || g.use === 'graves' || g.use === 'pond').map(({ rings }) => ({ rings, box: boxAround(rings[0] ?? []) }));
    this.overhead = place.structures.map((s) => ({ rings: s.rings, box: boxAround(s.rings[0] ?? []) }));
    this.water = place.ground.filter((g) => g.cls === 'water').map((g) => ({ rings: g.rings, box: boxOf(g.rings[0] ?? []), pond: g.use === 'pond' }));
  }

  /** Nothing is put in front of these. */
  *doorsAt(doors: readonly Door[]): Steps<void> {
    for (const [n, d] of doors.entries()) {
      if (n % 500 === 0) yield this.now;
      const [cx, cz] = [Math.floor(d.x / 4), Math.floor(d.z / 4)];
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const list = this.doorways.get(`${cx + i},${cz + j}`);
        if (list) list.push(d);
        else this.doorways.set(`${cx + i},${cz + j}`, [d]);
      }
    }
  }

  /** Stops after so many calls. */
  private *pause(every: number): Steps<void> {
    if (++this.count % every === 0) yield this.now;
  }

  /** The roofs and decks that people walk under: nothing tall grows through one. */
  private readonly overhead: { rings: number[][]; box: readonly [number, number, number, number] }[];

  private isCovered(x: number, z: number, room: number): boolean {
    return this.overhead.some(({ rings, box }) => x > box[0] - room && x < box[2] + room && z > box[1] - room && z < box[3] + room && (contains(rings, x, z) || (rings[0] !== undefined && distanceToRing(rings[0], x, z) < room)));
  }

  /** Stretches of viaducts and bridges, by squares of 16 m. */
  private readonly over = new Map<string, { ax: number; az: number; bx: number; bz: number; half: number }[]>();

  private layOver(): void {
    const lines = [...railsOf(this.place).map(({ line }) => ({ line, half: TRACK_HALF })), ...deckLines(this.place).map(({ line, street }) => ({ line, half: street.width / 2 }))];
    for (const { line, half } of lines) {
      line.slice(1).forEach(([bx, by, bz], i) => {
        const [ax, ay, az] = line[i] as (typeof line)[number];
        if (Math.max(ay, by) < 0.3) return;
        for (let cx = Math.floor((Math.min(ax, bx) - half - 3) / 16); cx <= Math.floor((Math.max(ax, bx) + half + 3) / 16); cx++) for (let cz = Math.floor((Math.min(az, bz) - half - 3) / 16); cz <= Math.floor((Math.max(az, bz) + half + 3) / 16); cz++) {
          const list = this.over.get(`${cx},${cz}`);
          if (list) list.push({ ax, az, bx, bz, half });
          else this.over.set(`${cx},${cz}`, [{ ax, az, bx, bz, half }]);
        }
      });
    }
  }

  /** Whether a platform is there, or somebody goes up to one or over the rails to it. */
  private isBoarded(x: number, z: number): boolean {
    const { platforms, stairs, planks } = boardingOf(this.place);
    return stairs.some((s) => distanceToStretch(x, z, s.x - s.dx * 2.5, s.z - s.dz * 2.5, s.x + s.dx * s.long, s.z + s.dz * s.long) < s.wide / 2 + 0.7)
      || planks.some((w) => distanceToStretch(x, z, w.ax, w.az, w.bx, w.bz) < w.wide / 2 + 1)
      || platforms.some((p) => Math.hypot(p.x - x, p.z - z) < p.long / 2 + 16 && contains([p.ring], x, z));
  }

  private isUnderWay(x: number, z: number, room: number): boolean {
    return (this.over.get(`${Math.floor(x / 16)},${Math.floor(z / 16)}`) ?? []).some(({ ax, az, bx, bz, half }) => distanceToStretch(x, z, ax, az, bx, bz) < half + room);
  }

  private wet(x: number, z: number): boolean {
    return this.water.some(({ rings, box }) => x > box[0] && x < box[2] && z > box[1] && z < box[3] && contains(rings, x, z));
  }

  private inDoorway(x: number, z: number): boolean {
    return (this.doorways.get(`${Math.floor(x / 4)},${Math.floor(z / 4)}`) ?? []).some((d) => {
      const [dx, dz] = [x - d.x, z - d.z];
      const ahead = dx * d.nx + dz * d.nz;
      return ahead > -0.1 && ahead < DOORWAY && Math.abs(dx * d.nz - dz * d.nx) < d.width / 2 + 0.25;
    });
  }

  /** Whether a thing may stand there. `own` is the road a car is parked on. Of bays it is known that no two lie in each other. */
  private fits(p: Prop, own?: Street, inBay = false): boolean {
    if (Math.hypot(p.x, p.z) > this.place.radius - 1) return false;
    if (!inBay && this.isDriven(p.x, p.z)) return false;
    if (this.isBoarded(p.x, p.z)) return false;
    if (p.kind === 'tree' || p.kind === 'lamp') {
      const room = p.kind === 'tree' ? 2.2 : 0.6;
      if (this.overhead.length > 0 && this.isCovered(p.x, p.z, room)) return false;
      if (this.isUnderWay(p.x, p.z, room)) return false;
    }
    for (const [x, z] of footprintOf(p)) {
      if (this.inDoorway(x, z)) return false;
      if (this.around.roofAt(x, z, -1, 3) > 0) return false;
      if (p.kind !== 'railing' && this.water.length > 0 && this.wet(x, z)) return false;
      const road = this.around.streetNear(x, z, 1, own ? (s) => isRoad(s) && s !== own : isRoad);
      if (road && road.off < (own ? 0.8 : 0.02)) return false;
      const rail = this.around.streetNear(x, z, 0.5, (s) => s.cls === 'rail');
      if (rail) return false;
      if (p.blocks > 0 && this.around.streetNear(x, z, -0.1, (s) => s.use === 'path')) return false;
    }
    const reach = isCar(p) ? 2.6 : p.kind === 'busStop' ? 1.9 : Math.max(p.blocks, 0.35) + 0.35;
    const [cx, cz] = [Math.floor(p.x / 4), Math.floor(p.z / 4)];
    for (let i = -2; i <= 2; i++) {
      for (let j = -2; j <= 2; j++) {
        for (const o of this.taken.get(`${cx + i},${cz + j}`) ?? []) {
          if ((p.kind === 'railing' && o.kind === 'railing') || (inBay && isCar(o))) continue;
          const room = o.kind === 'car' && p.kind === 'car' ? 4.9 : isCar(o) ? 2.6 : o.kind === 'busStop' ? 1.9 : Math.max(o.blocks, 0.35);
          if (Math.hypot(o.x - p.x, o.z - p.z) < reach + (p.kind === 'car' && o.kind === 'car' ? 0 : room) && !(p.kind === 'car' && o.kind === 'car' && sideBySide(p, o))) return false;
        }
      }
    }
    return true;
  }

  private put(p: Prop, own?: Street): boolean {
    if (!this.fits(p, own)) return false;
    this.keep(p);
    return true;
  }

  private keep(p: Prop): void {
    this.props.push(p);
    const key = `${Math.floor(p.x / 4)},${Math.floor(p.z / 4)}`;
    const list = this.taken.get(key);
    if (list) list.push(p);
    else this.taken.set(key, [p]);
  }

  /** Whether a person can pass between a thing on the pavement and the wall behind it. */
  private roomBehind(x: number, z: number, nx: number, nz: number): boolean {
    for (const off of [0.5, 0.85, ROOMY]) if (this.around.roofAt(x + nx * off, z + nz * off, -1, 3) > 0) return false;
    return true;
  }

  *lamps(): Steps<void> {
    for (const { s, i } of this.roads) {
      yield* this.pause(1);
      if (s.cls === 'lane') continue;
      const every = LAMP_EVERY[s.cls as 'main' | 'street'];
      const long = lengthOf(s.pts);
      if (long < 8) continue;
      const one = this.rng.fork('lamp', i).next() < 0.5 ? 1 : -1;
      const first = Math.min(every / 2, long / 2);
      for (const side of s.cls === 'main' ? [1, -1] : [one]) {
        along(s.pts, first, every, (x, z, dx, dz) => {
          const off = (s.width / 2 + LAMP_OFF) * side;
          this.put({ kind: 'lamp', x: x - dz * off, z: z + dx * off, y: 0, turn: Math.atan2(-dx * side, dz * side), variant: 0, blocks: 0.15 });
        });
      }
    }
  }

  *parks(): Steps<void> {
    const { place, around, now } = this;
    yield* parkThings({ place, around, now, rng: this.rng.fork('parks'), put: (p) => this.put(p), keep: (p) => this.keep(p) });
  }

  *stops(): Steps<void> {
    if (yield* this.mappedStops()) return;
    let left = BUS_STOP_EVERY / 3;
    for (const { s } of this.roads) {
      yield* this.pause(1);
      if (s.cls !== 'main') continue;
      const long = lengthOf(s.pts);
      along(s.pts, left, BUS_STOP_EVERY, (x, z, dx, dz) => {
        for (const side of [-1, 1]) {
          const off = (s.width / 2 + 1.15) * side;
          if (this.put({ kind: 'busStop', x: x - dz * off, z: z + dx * off, y: 0, turn: Math.atan2(dz * side, dx * side), variant: 0, blocks: 0.6 })) break;
        }
      });
      left = left > long ? left - long : BUS_STOP_EVERY - ((long - left) % BUS_STOP_EVERY);
    }
  }

  /** Where the map has bus stops they are the only ones: at the kerb of the road beside them. */
  private *mappedStops(): Steps<boolean> {
    const spots = this.place.spots.filter((s) => s.cls === 'busStop');
    for (const { x, z } of spots) {
      yield* this.pause(4);
      const road = this.around.streetNear(x, z, 12, isRoad);
      if (!road) continue;
      const { street, dx, dz } = road;
      const side = (x - road.x) * -dz + (z - road.z) * dx > 0 ? 1 : -1;
      const off = (street.width / 2 + 1.15) * side;
      // A few steps along, if something is in the way.
      for (const go of [0, 2, -2, 4, -4]) if (this.put({ kind: 'busStop', x: road.x - dz * off + dx * go, z: road.z + dx * off + dz * go, y: 0, turn: Math.atan2(dz * side, dx * side), variant: 0, blocks: 0.6 })) break;
    }
    return spots.length > 0;
  }

  *cars(): Steps<void> {
    if (this.place.formatVersion > 2) return yield* this.parked();
    const busy = new Spots((yield* partOf(junctionSteps(this.place), this.now)).filter((j) => j.arms.length > 2), FROM_JUNCTION);
    const crossings = new Spots(yield* partOf(crossingSteps(this.place), this.now), FROM_CROSSING);
    yield this.now;
    for (const { s, i } of this.roads) {
      yield* this.pause(1);
      if (s.cls === 'main' || s.width < CAR.wide + 0.4) continue;
      const luck = this.rng.fork('cars', i);
      const chance = FILLED[s.cls as 'street' | 'lane'];
      for (const side of s.cls === 'street' ? [1, -1] : [luck.next() < 0.5 ? 1 : -1]) {
        along(s.pts, SLOT / 2, SLOT, (x, z, dx, dz, left, gone) => {
          const [draw, variant, lean, tilt] = [luck.next(), luck.int(0, CAR_BODIES.length * CAR_COLOURS.length - 1), luck.next(), luck.next()];
          // The whole car lies along one straight piece.
          if (draw >= chance || left < CAR.long / 2 + 0.2 || gone < CAR.long / 2 + 0.2) return;
          const off = (s.width / 2 - CAR.wide / 2 - 0.12 - lean * 0.12) * side;
          const [px, pz] = [x - dz * off, z + dx * off];
          if (busy.near(px, pz) || crossings.near(x, z)) return;
          // Where a road comes back on itself its edge may be its own middle.
          const kerb = this.around.streetNear(px - dz * side * 0.8, pz + dx * side * 0.8, 1, (o) => o === s);
          if (kerb && kerb.off < -0.6) return;
          this.put({ kind: 'car', x: px, z: pz, y: 0, turn: Math.atan2(dz * side, dx * side) + (tilt - 0.5) * 0.03, variant, blocks: CAR.wide / 2 }, s);
        });
      }
    }
  }

  /** Whether cars go over that spot: drives, and the bays before large doors. */
  private isDriven(x: number, z: number): boolean {
    return this.plan.drives.some(({ pts, width }) => Math.abs((pts[0] as number) - x) < 40 && Math.abs((pts[1] as number) - z) < 40 && distanceToStretch(x, z, pts[0] as number, pts[1] as number, pts[2] as number, pts[3] as number) < width / 2 + 0.2)
      || this.plan.dropOffs.some((d) => {
        const [u, v] = [(x - d.x) * d.dx + (z - d.z) * d.dz, (x - d.x) * d.nx + (z - d.z) * d.nz];
        return Math.abs(u) < d.long / 2 && v > -0.5 && v < d.deep + 0.15;
      });
  }

  /** Whether that is a lawn, and no path, bed, court or square. Before step 10 nobody asked. */
  private isLawn(x: number, z: number): boolean {
    if (this.place.formatVersion < 3) return true;
    return !this.around.streetNear(x, z, 0.55, (s) => !isRoad(s) && s.cls !== 'rail') && !this.laidOut.some(({ rings, box }) => x > box[0] - 1 && x < box[2] + 1 && z > box[1] - 1 && z < box[3] + 1 && (contains(rings, x, z) || distanceToRing(rings[0] as number[], x, z) < 0.6));
  }

  /** Cars in their bays, before large doors and on the drives of houses, as many as the hour and the place ask for. */
  private *parked(): Steps<void> {
    const { dropOffs, islands, bays, drives } = this.plan;
    for (const d of dropOffs) {
      yield this.now;
      this.dropOff(d);
    }
    const roofed = carports(regionOf(this.place.centre));
    for (const { pts, width, kind, wall } of drives) {
      if (kind === 'ramp') this.atRamp(pts, width);
      // Beside some houses the drive has a roof, on posts between it and the wall.
      if (wall === undefined || this.rng.fork('carport', Math.round((pts[0] as number) * 10), Math.round((pts[1] as number) * 10)).next() > roofed) continue;
      const [x, z, tx, tz] = [pts[2], pts[3], pts[0], pts[1]] as [number, number, number, number];
      const long = Math.hypot(tx - x, tz - z) || 1;
      const [ox, oz] = [(tx - x) / long, (tz - z) / long];
      const off = width / 2 + 0.08;
      const [px, pz] = [x + ox * 3.9 - oz * off * wall, z + oz * 3.9 + ox * off * wall];
      const p: Prop = { kind: 'carport', x: px, z: pz, y: 0, turn: Math.atan2(oz, ox) + (wall > 0 ? Math.PI : 0), variant: 0, blocks: 0.06 };
      if (this.fits(p, undefined, true)) this.keep(p);
    }
    for (const { x, z, turn, lamp } of islands) {
      yield* this.pause(10);
      if (lamp) this.put({ kind: 'lamp', x, z, y: 0, turn, variant: 0, blocks: 0.15 });
      else this.put({ kind: 'tree', x, z, y: 0, turn, variant: this.shapeOf(0, this.rng.fork('island').next()) + TREE_SHAPES.length, blocks: 0.3 });
    }
    for (const { x, z, turn, kind, who, near, street } of bays) {
      yield* this.pause(20);
      const luck = this.rng.fork('bay', Math.round(x * 10), Math.round(z * 10));
      const [draw, variant, lean, tilt, back] = [luck.next(), luck.int(0, CAR_BODIES.length * CAR_COLOURS.length - 1), luck.next(), luck.next(), luck.next()];
      // The best places go first, and at the kerb a few stand always.
      const share = fullness(who, this.hour) * (kind === 'lot' ? 0.45 + 0.75 * near : kind === 'kerb' ? 0.9 : kind === 'load' ? 1.3 : 1);
      if (draw >= share) continue;
      // One in many was left in a hurry.
      const crooked = tilt > 0.985 ? (lean < 0.5 ? 0.14 : -0.14) : (tilt - 0.5) * 0.04;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const [u, v] = kind === 'lot' ? [(lean - 0.5) * 0.4, (back - 0.5) * 0.2] : [(lean - 0.5) * 0.7, (back - 0.5) * 0.08 - Math.max(0, Math.abs(crooked) - 0.03) * 3];
      const p: Prop = { kind: 'car', x: x + u * c - v * s, z: z + u * s + v * c, y: 0, turn: turn + crooked + (kind !== 'kerb' && kind !== 'load' && luck.next() < 0.25 ? Math.PI : 0), variant, blocks: CAR.wide / 2 };
      if (this.fits(p, street === null ? undefined : this.place.streets[street], true)) this.keep(p);
    }
  }

  /** Before the way down to a deck: a barrier with its arm up, and a booth across from it where there is room. */
  private atRamp(pts: readonly number[], width: number): void {
    const [x, z] = [pts[2] as number, pts[3] as number];
    const long = Math.hypot((pts[0] as number) - x, (pts[1] as number) - z) || 1;
    const [nx, nz] = [((pts[0] as number) - x) / long, ((pts[1] as number) - z) / long];
    const at = (u: number, v: number): { x: number; z: number; y: number } => ({ x: x + nx * u - nz * v, z: z + nz * u + nx * v, y: 0 });
    const luck = this.rng.fork('ramp', Math.round(x), Math.round(z));
    const one = luck.next() < 0.5 ? 1 : -1;
    for (const side of [one, -one]) {
      if (![1.1, 1.7, 0.7].some((u) => this.put({ kind: 'barrier', ...at(u, side * (width / 2 + 0.4)), turn: Math.atan2(nz, nx), variant: 0, blocks: 0.2 }))) continue;
      for (const u of [1.6, 2.4, 1.1]) if (this.put({ kind: 'booth', ...at(u, -side * (width / 2 + 1)), turn: Math.atan2(nz, nx), variant: 0, blocks: 0.75 })) return;
      return;
    }
  }

  /** What stands before a large door: a sign for taxis, whoever waits, posts that keep cars off the pavement, and rails for a queue. */
  private dropOff({ x, z, dx, dz, nx, nz, long, deep, door, taxi, queue, far, kind }: DropOff): void {
    const at = (u: number, v: number): { x: number; z: number; y: number } => ({ x: x + dx * u + nx * v, z: z + dz * u + nz * v, y: 0 });
    const turn = Math.atan2(dz, dx);
    const flat = long / 2 - deep * 1.3;
    const u0 = (door.x - x) * dx + (door.z - z) * dz;
    const edge = Math.max(deep, 0) + 0.4;
    for (let u = -flat + 0.8; u <= flat - 0.8; u += 1.7) if (Math.abs(u - u0) > door.width / 2 + 0.8) this.put({ kind: 'bollard', ...at(u, edge), turn, variant: 0, blocks: 0.1 });
    if (taxi) this.put({ kind: 'taxiSign', ...at(-flat - 0.2, edge), turn, variant: 0, blocks: 0.12 });
    if (queue && far > deep + 2.4) for (const row of [0.95, 1.95]) for (const k of [0, 1]) this.put({ kind: 'railing', ...at(-flat + 1.4 + k * 2, edge + row), turn, variant: 0, blocks: 0.05 });
    const luck = this.rng.fork('drop-off', Math.round(x), Math.round(z));
    const waiting = Math.round(luck.next() * 2.4 * fullness(kind, this.hour));
    for (let k = 0; k < waiting && deep > 0; k++) {
      const p: Prop = { kind: taxi && luck.next() < 0.7 ? 'taxi' : 'car', ...at(-flat + 2.6 + k * 5.6, deep - 1.25), turn, variant: luck.int(0, CAR_BODIES.length * CAR_COLOURS.length - 1), blocks: CAR.wide / 2 };
      // The bay is known to be free, and the posts beside it are out of its way.
      if (k * 5.6 + 4.8 < flat * 2) this.keep(p);
    }
  }

  private tree(x: number, z: number, luck: Rng, small = false): boolean {
    if (!this.isLawn(x, z)) return false;
    const turn = luck.next() * Math.PI * 2;
    const shape = this.shapeOf(luck.int(0, 2), this.rng.fork('shape', Math.round(x * 10), Math.round(z * 10)).next());
    return this.put({ kind: 'tree', x, z, y: 0, turn, variant: shape + (small || luck.next() < 0.4 ? TREE_SHAPES.length : 0), blocks: 0.3 });
  }

  /** What grows there: one of the first three shapes, or something that suits how warm it is. */
  private shapeOf(first: number, luck: number): number {
    const named = (name: (typeof TREE_SHAPES)[number]): number => TREE_SHAPES.indexOf(name);
    if (Math.abs(this.place.centre.lat) < WARM) return luck < 0.35 && first !== named('needle') ? first : luck < 0.65 ? named('spreading') : luck < 0.86 ? named('palm') : named('twin');
    return luck < 0.55 ? first : luck < 0.7 ? named('column') : luck < 0.86 ? named('twin') : named('spreading');
  }

  *treesOnMap(): Steps<void> {
    for (const [i, p] of this.place.points.entries()) {
      if (p.cls !== 'tree') continue;
      yield* this.pause(50);
      this.tree(p.x, p.z, this.rng.fork('tree', i));
    }
  }

  /** Along main roads, in the pavement, where there is room to walk behind them. */
  *streetTrees(): Steps<void> {
    for (const { s, i } of this.roads) {
      yield* this.pause(1);
      if (s.cls === 'lane') continue;
      const luck = this.rng.fork('street trees', i);
      // Some streets have them and some do not.
      if (luck.next() > (s.cls === 'main' ? 0.85 : 0.35)) continue;
      // One kind for all of a street.
      const kind = this.shapeOf(luck.int(0, 2), this.rng.fork('shape of street', i).next());
      for (const side of [1, -1]) {
        yield this.now;
        along(s.pts, STREET_TREE_EVERY / 2, STREET_TREE_EVERY, (x, z, dx, dz) => {
          const off = (s.width / 2 + 0.6) * side;
          const [px, pz] = [x - dz * off, z + dx * off];
          const [turn, gone] = [luck.next() * 6.28, luck.next()];
          if (gone < 0.15 || !this.roomBehind(px, pz, -dz * side, dx * side) || this.around.roofAt(px - dz * side * 2.2, pz + dx * side * 2.2) > 0) return;
          this.put({ kind: 'tree', x: px, z: pz, y: 0, turn, variant: kind + TREE_SHAPES.length, blocks: 0.3 });
        });
      }
    }
  }

  *greens(): Steps<void> {
    let left = TREES;
    let woods = WOOD_TREES;
    for (const [i, g] of this.place.ground.entries()) {
      const outer = g.rings[0];
      const isWood = g.cls === 'wood';
      if ((g.cls !== 'green' && !isWood) || !outer || (isWood ? woods : left) <= 0) continue;
      if (isForSomething(g) || g.use === 'graves') continue;
      if (this.place.formatVersion > 2 && isPark(g)) {
        yield* this.groves(g, i);
        continue;
      }
      const luck = this.rng.fork('green', i);
      const box = boxOf(outer);
      const wanted = Math.min(isWood ? woods : left, Math.floor(Math.abs(area(outer)) / (isWood ? WOOD_AREA : TREE_AREA)));
      const tries = wanted * 3;
      let got = 0;
      for (let n = 0; n < tries && got < wanted; n++) {
        yield* this.pause(40);
        const [x, z] = [box[0] + (box[2] - box[0]) * luck.next(), box[1] + (box[3] - box[1]) * luck.next()];
        // They stand in groves, with open grass between.
        const grove = Math.sin(x * 0.07 + i) + Math.sin(z * 0.09 + i * 2) + Math.sin((x + z) * 0.05);
        if (!isWood && grove < -0.3 && luck.next() < 0.8) continue;
        if (!contains(g.rings, x, z) || g.rings.some((ring) => distanceToRing(ring, x, z) < FROM_EDGE)) continue;
        if (luck.next() < 0.2) this.put({ kind: 'bush', x, z, y: 0, turn: luck.next() * 6, variant: luck.int(0, 2), blocks: 0.45 });
        else if (this.tree(x, z, luck)) got++;
      }
      if (isWood) woods -= got;
      else left -= got;
    }
  }

  private planted = 0;

  /** The trees of a park: in groves of one or two kinds with shrubs under them, open lawns between, and rows of shrubs along its edge. */
  private *groves(g: Ground, n: number): Steps<void> {
    const outer = g.rings[0] as number[];
    const luck = this.rng.fork('groves', n);
    const size = Math.abs(area(outer));
    const box = boxOf(outer);
    // How far it is from grove to grove, by the size of the park.
    const wave = Math.max(7, Math.min(26, Math.sqrt(size) * 0.16));
    const [a, b, c] = [luck.next() * 6.28, luck.next() * 6.28, luck.next() * 6.28];
    const wanted = Math.min(PARK_TREES - this.planted, Math.floor(size / (size > 60_000 ? 190 : size > 6000 ? 75 : 42)));
    let got = 0;
    for (let k = 0; k < wanted * 4 && got < wanted; k++) {
      yield* this.pause(40);
      const [x, z] = [box[0] + (box[2] - box[0]) * luck.next(), box[1] + (box[3] - box[1]) * luck.next()];
      const [draw, small, kind] = [luck.next(), luck.next(), luck.next()];
      const thick = Math.sin(x / wave + a) + Math.sin(z / wave + b) + 0.7 * Math.sin((x + z) / (wave * 1.7) + c);
      if (thick < 0.1 && draw < 0.9) continue;
      if (!contains(g.rings, x, z) || g.rings.some((ring) => distanceToRing(ring, x, z) < 1.3) || !this.isLawn(x, z)) continue;
      if (kind < 0.26) {
        for (let m = 0; m < 3; m++) this.put({ kind: 'bush', x: x + m * 0.95, z: z + ((m * 7) % 3) * 0.5, y: 0, turn: draw * 6 + m, variant: m, blocks: 0.45 });
        continue;
      }
      // Trees that stand together are alike.
      const grove = this.rng.fork('grove', n, Math.floor(x / (wave * 2.4)), Math.floor(z / (wave * 2.4)));
      const [first, second] = [this.shapeOf(grove.int(0, 2), grove.next()), this.shapeOf(grove.int(0, 2), grove.next())];
      if (this.put({ kind: 'tree', x, z, y: 0, turn: draw * 6.28, variant: (kind < 0.8 ? first : second) + (small < 0.45 ? TREE_SHAPES.length : 0), blocks: 0.3 })) got++;
    }
    this.planted += got;
    // Along the edge, in rows with gaps.
    for (let i = 0, on = 0; i < outer.length; i += 2) {
      const k = (i + 2) % outer.length;
      const [ax, az, bx, bz] = [outer[i], outer[i + 1], outer[k], outer[k + 1]] as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      const way = area(outer) > 0 ? -1 : 1;
      const [nx, nz] = [((bz - az) / (long || 1)) * way, (-(bx - ax) / (long || 1)) * way];
      for (let t = 0.6; t < long; t += 1.15) {
        yield* this.pause(40);
        if (on-- <= 0) on = luck.next() < 0.5 ? luck.int(6, 16) : -luck.int(5, 14);
        if (on < 0) {
          t += -on * 1.15;
          on = 0;
          continue;
        }
        const [x, z] = [ax + ((bx - ax) * t) / long + nx * 0.9, az + ((bz - az) * t) / long + nz * 0.9];
        if (contains(g.rings, x, z) && this.isLawn(x, z) && !this.around.streetNear(x, z, 1.2, (s) => !isRoad(s))) this.put({ kind: 'bush', x, z, y: 0, turn: luck.next() * 6, variant: luck.int(0, 2), blocks: 0.45 });
      }
    }
  }

  /** Trees and bushes on the lawns between houses. */
  *lawns(): Steps<void> {
    const { radius } = this.place;
    const land = yield* partOf(landSteps(this.place, radius), this.now);
    yield this.now;
    let left = LAWN_TREES;
    const n = Math.floor((radius * 2) / LAWN);
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        yield* this.pause(100);
        const luck = this.rng.fork('lawn', row, col);
        const [x, z] = [-radius + (col + luck.next()) * LAWN, -radius + (row + luck.next()) * LAWN];
        const green = land.green[Math.min(land.size - 1, Math.floor((z - land.origin) / land.cell)) * land.size + Math.min(land.size - 1, Math.floor((x - land.origin) / land.cell))] ?? 0;
        if (green < 150 || left <= 0 || luck.next() > 0.6) continue;
        if (this.place.ground.some((g) => (g.cls === 'paved' || g.cls === 'green' || g.cls === 'field' || g.cls === 'wood') && contains(g.rings, x, z))) continue;
        // A crown needs more room than a trunk.
        if ([0, 1, 2, 3].some((k) => this.around.roofAt(x + Math.cos(k * 1.57) * 2.4, z + Math.sin(k * 1.57) * 2.4) > 0)) continue;
        if (this.tree(x, z, luck, luck.next() < 0.5)) left--;
      }
    }
    // Bushes along the walls of houses.
    for (const [i, b] of this.place.buildings.entries()) {
      const ring = b.rings[0];
      if (b.kind !== 'house' || !ring) continue;
      yield* this.pause(20);
      const luck = this.rng.fork('bushes', b.id);
      const way = area(ring) > 0 ? 1 : -1;
      for (let k = 0; k < ring.length; k += 2) {
        const j = (k + 2) % ring.length;
        const [ax, az, bx, bz] = [ring[k], ring[k + 1], ring[j], ring[j + 1]] as [number, number, number, number];
        const long = Math.hypot(bx - ax, bz - az);
        if (long < 4 || luck.next() < 0.45) continue;
        const [nx, nz] = [((bz - az) / long) * way, (-(bx - ax) / long) * way];
        const from = luck.next() < 0.5 ? 0.12 : 0.62;
        for (let t = from; t < from + 0.3; t += 1.25 / long) {
          const [x, z] = [ax + (bx - ax) * t + nx * 0.75, az + (bz - az) * t + nz * 0.75];
          if (this.around.roofAt(x + nx, z + nz, i) === 0) this.put({ kind: 'bush', x, z, y: 0, turn: luck.next() * 6, variant: luck.int(0, 2), blocks: 0.45 });
        }
      }
    }
  }

  /** Small things on the pavements of roads, and machines against the walls of shops. */
  *pavements(): Steps<void> {
    for (const { s, i } of this.roads) {
      yield* this.pause(1);
      if (s.cls === 'lane') continue;
      const luck = this.rng.fork('pavement', i);
      for (const side of [1, -1]) {
        yield this.now;
        along(s.pts, 3, 4.5, (x, z, dx, dz) => {
          const draw = luck.next();
          const more = luck.next();
          const [nx, nz] = [-dz * side, dx * side];
          const at = (off: number): { x: number; z: number; y: number } => ({ x: x + nx * (s.width / 2 + off), z: z + nz * (s.width / 2 + off), y: 0 });
          const turn = Math.atan2(dz, dx);
          const town = this.around.roofAt(x + nx * (s.width / 2 + PAVEMENT_WIDTH + 1.5), z + nz * (s.width / 2 + PAVEMENT_WIDTH + 1.5)) > 0;
          const spot = at(KERB + 0.35);
          if (!this.roomBehind(spot.x, spot.z, nx, nz)) return;
          if (draw < 0.05) this.put({ kind: 'bin', ...spot, turn, variant: more < 0.5 ? 0 : 1, blocks: 0.28 });
          else if (draw < 0.075) this.put({ kind: 'hydrant', ...spot, turn, variant: 0, blocks: 0.16 });
          else if (draw < 0.115) this.put({ kind: 'bench', ...at(0.6), turn: turn + (side > 0 ? Math.PI : 0), variant: 0, blocks: 0.4 });
          else if (draw < (town ? 0.24 : 0.13)) for (let n = 0; n < 1 + Math.floor(more * 4); n++) this.put({ kind: 'bicycle', x: spot.x + dx * n * 0.75, z: spot.z + dz * n * 0.75, y: 0, turn: turn + Math.PI / 2 + (more - 0.5) * 0.3, variant: Math.floor(more * 97 + n * 3) % 5, blocks: 0 });
          else if (town && draw < 0.32) for (let n = 0; n < 3; n++) this.put({ kind: 'bollard', x: spot.x + dx * n * 1.4, z: spot.z + dz * n * 1.4, y: 0, turn, variant: 0, blocks: 0.1 });
        });
      }
    }
    // Drinks from a machine, with its back to a shop.
    for (const [i, b] of this.place.buildings.entries()) {
      const ring = b.rings[0];
      if (!ring || !(b.kind === 'shop' || b.kind === 'food' || b.kind === 'flats' || b.kind === 'station')) continue;
      yield* this.pause(25);
      const luck = this.rng.fork('vending', b.id);
      if (luck.next() > 0.3) continue;
      const way = area(ring) > 0 ? 1 : -1;
      for (let k = 0; k < ring.length; k += 2) {
        const j = (k + 2) % ring.length;
        const [ax, az, bx, bz] = [ring[k], ring[k + 1], ring[j], ring[j + 1]] as [number, number, number, number];
        const long = Math.hypot(bx - ax, bz - az);
        if (long < 3) continue;
        const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
        const [nx, nz] = [uz * way, -ux * way];
        const [x, z] = [ax + ux * 0.8 + nx * 0.42, az + uz * 0.8 + nz * 0.42];
        const road = this.around.streetNear(x, z, 7, isRoad);
        if (!road || road.off < 1.6 || this.around.roofAt(x + nx * 1.6, z + nz * 1.6, i) > 0) continue;
        // Its face looks along `turn`, a quarter on.
        const turn = Math.atan2(-nx, nz);
        const two = luck.next() < 0.5;
        this.put({ kind: 'vending', x, z, y: 0, turn, variant: luck.int(0, 2), blocks: 0.35 });
        if (two) this.put({ kind: 'vending', x: x + ux * 1.75, z: z + uz * 1.75, y: 0, turn, variant: luck.int(0, 2), blocks: 0.35 });
        break;
      }
    }
  }

  /** Railings where a street or a path runs along the water. */
  *banks(): Steps<void> {
    let left = RAILINGS;
    for (const { rings } of this.water.filter((w) => !w.pond)) {
      for (const [r, ring] of rings.entries()) {
        const way = (area(ring) > 0 ? 1 : -1) * (r === 0 ? 1 : -1);
        for (let k = 0; k < ring.length && left > 0; k += 2) {
          const j = (k + 2) % ring.length;
          const [ax, az, bx, bz] = [ring[k], ring[k + 1], ring[j], ring[j + 1]] as [number, number, number, number];
          const long = Math.hypot(bx - ax, bz - az);
          if (long < RAILING) continue;
          const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
          const [nx, nz] = [dz * way, -dx * way];
          const count = Math.floor(long / RAILING);
          for (let n = 0; n < count && left > 0; n++) {
            yield* this.pause(100);
            const t = (n + 0.5) * (long / count);
            const [x, z] = [ax + dx * t + nx * 0.3, az + dz * t + nz * 0.3];
            if (Math.hypot(x, z) > this.place.radius - 2) continue;
            const path = this.around.streetNear(x, z, 8, (s) => s.cls !== 'rail');
            // It stops where the way itself goes over the water.
            if (!path || path.off < 0.3) continue;
            if (this.put({ kind: 'railing', x, z, y: 0, turn: Math.atan2(dz, dx), variant: 0, blocks: 0.05 })) left--;
          }
        }
      }
    }
  }

  *roofs(): Steps<void> {
    for (const [building, b] of this.place.buildings.entries()) {
      if (!(b.kind === 'flats' || b.kind === 'office' || b.kind === 'hotel' || b.kind === 'mall' || b.kind === 'shop' || b.kind === 'hospital')) continue;
      yield* this.pause(10);
      const solids = solidsOf(b);
      const top = solids.reduce((a, c) => (c.height > a.height ? c : a));
      if (pitchedOf(b, solids).length > 0) continue;
      const ring = top.rings[0] ?? [];
      const size = Math.abs(area(ring));
      if (size < 100 || top.height < 5) continue;
      const luck = this.rng.fork('roof', b.id);
      const stairs = stairSpot(top.rings, createRng(this.seed).fork('dress', b.id).fork('stairs'));
      const box = boxOf(ring);
      const here: { x: number; z: number; r: number }[] = stairs ? [{ x: stairs.x, z: stairs.z, r: 2.6 }] : [];
      const wanted = Math.min(14, 2 + Math.floor(size / 90));
      const terrace = this.place.formatVersion < 3 ? null : terraceOf(b, top.rings, top.height, this.seed);
      if (terrace) this.furnishRoof(terrace, top.height, building, luck.fork('terrace'));
      const middle = centroid(ring);
      const turn = lie(ring);
      for (let n = 0, tries = 0; n < wanted && tries < wanted * 6; tries++) {
        const kind: PropKind = n === 0 && (b.kind === 'flats' || luck.next() < 0.4) ? 'tank' : luck.next() < 0.7 ? 'acUnit' : 'vent';
        const r = kind === 'tank' ? 1.4 : kind === 'acUnit' ? 0.8 : 0.35;
        const pull = kind === 'tank' ? 0.5 : 0;
        const x = (box[0] + (box[2] - box[0]) * luck.next()) * (1 - pull) + middle.x * pull;
        const z = (box[1] + (box[3] - box[1]) * luck.next()) * (1 - pull) + middle.z * pull;
        if (terrace && isOnTerrace(terrace, x, z, r + 0.3)) continue;
        if (!contains(top.rings, x, z) || top.rings.some((e) => distanceToRing(e, x, z) < r + 0.5) || here.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + r + 0.3)) continue;
        here.push({ x, z, r });
        this.props.push({ kind, x, z, y: top.height, turn: turn + (luck.next() < 0.5 ? Math.PI / 2 : 0), variant: luck.int(0, 2), blocks: 0, building });
        n++;
      }
    }
    const before = new Map<number, Taken[]>();
    for (const p of this.props) {
      if (p.building === undefined) continue;
      const own = before.get(p.building);
      const spot = { x: p.x, z: p.z, r: p.kind === 'tank' ? 1.5 : 0.9 };
      if (own) own.push(spot);
      else before.set(p.building, [spot]);
    }
    for (const [building, b] of this.place.buildings.entries()) {
      if (!PLANTED.has(b.kind)) continue;
      yield* this.pause(6);
      const solids = solidsOf(b);
      for (const [n, solid] of solids.entries()) this.plant(b, building, solid, n, solids.filter((o) => o.height > solid.height), before.get(building) ?? []);
    }
  }

  /** Parasols, long chairs and bushes on the boards, around the pool where there is one. */
  private furnishRoof(o: Terrace, y: number, building: number, luck: Rng): void {
    const put = (kind: PropKind, u: number, v: number, turn: number, variant = 0): void => {
      const [x, z] = onTerrace(o, u, v);
      this.props.push({ kind, x, z, y: y + 0.16, turn: o.turn + turn, variant, blocks: 0, building });
    };
    const [h, w] = [o.long / 2, o.wide / 2];
    const cloth = luck.int(0, 2);
    // Where the pool leaves room, or all over the boards.
    const spots: [number, number][] = [];
    if (o.pool) {
      for (let u = -h + 1.6; u < h - 5; u += 2.6) spots.push([u, w - 1.7]);
      for (let v = -w + 1.6; v < w - 2.6; v += 2.7) spots.push([h - 2.1, v]);
    } else for (let u = -h + 1.6; u < h - 0.9; u += 2.8) for (let v = -w + 1.6; v < w - 0.9; v += 2.8) spots.push([u, v]);
    for (const [u, v] of spots) {
      const draw = luck.next();
      if (draw < 0.42) put('parasol', u, v, 0, cloth);
      else if (draw < 0.82) for (const side of [-0.45, 0.45]) put('lounger', u + side, v, -Math.PI / 2);
      else if (draw < 0.92) put('bush', u, v, draw * 40);
    }
  }

  /** What a large flat roof has besides: plant in rows with ducts between them, hatches, skylights over halls, and a railing where people go up. */
  private plant(b: Building, building: number, roof: Solid, n: number, over: readonly Solid[], taken: readonly Taken[]): void {
    const ring = roof.rings[0] ?? [];
    const size = Math.abs(area(ring));
    if (size < LARGE_ROOF || roof.height < 4) return;
    const luck = this.rng.fork('large roof', b.id, n);
    const stairs = stairSpot(roof.rings, createRng(this.seed).fork('dress', b.id).fork('stairs'));
    const here: Taken[] = [...(stairs ? [{ ...stairs, r: 2.6 }] : []), ...taken];
    const turn = lie(ring);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const box = boxOf(ring);
    const terrace = this.place.formatVersion < 3 || over.length > 0 ? null : terraceOf(b, roof.rings, roof.height, this.seed);
    const covered = (x: number, z: number, r: number): boolean => over.some((o) => contains(o.rings, x, z) || o.rings.some((e) => distanceToRing(e, x, z) < r));
    const put = (kind: PropKind, x: number, z: number, r: number, way = turn): boolean => {
      if (here.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + r)) return false;
      if (terrace && isOnTerrace(terrace, x, z, r + 0.3)) return false;
      if (!contains(roof.rings, x, z) || roof.rings.some((e) => distanceToRing(e, x, z) < r + 0.7) || covered(x, z, r + 0.4)) return false;
      here.push({ x, z, r });
      this.props.push({ kind, x, z, y: roof.height, turn: way, variant: 0, blocks: 0, building });
      return true;
    };
    const somewhere = (): [number, number] => [box[0] + (box[2] - box[0]) * luck.next(), box[1] + (box[3] - box[1]) * luck.next()];
    // Skylights first: they lie in straight rows, over the hall under them.
    if (LIT_FROM_ABOVE.has(b.kind)) {
      const middle = centroid(ring);
      const each = Math.max(5.5, Math.sqrt(size / 26));
      for (let i = -5; i <= 5; i++) for (let k = -5; k <= 5; k++) put('skylight', middle.x + i * each * c - k * each * s, middle.z + i * each * s + k * each * c, 1.7);
    }
    const rows = Math.min(5, 1 + Math.floor(size / 1100));
    for (let row = 0; row < rows; row++) {
      for (let tries = 0; tries < 12; tries++) {
        const [x, z] = somewhere();
        if (!put('plant', x, z, 1.7)) continue;
        const more = luck.int(1, 3);
        for (let k = 1; k <= more; k++) put('plant', x - s * 3.5 * k, z + c * 3.5 * k, 1.7);
        // Air goes from them to where it is wanted.
        for (let k = 0; k < 3; k++) if (!put('duct', x + c * (3.4 + k * 3), z + s * (3.4 + k * 3), 1.49)) break;
        break;
      }
    }
    for (let k = 0, tries = 0; k < Math.min(3, 1 + size / 2500) && tries < 12; tries++) if (put('hatch', ...somewhere(), 0.8)) k++;
    // And small things all over what is left.
    for (let k = 0, tries = 0; k < Math.min(26, size / 140) && tries < 60; tries++) {
      const cooler = luck.next() < 0.45;
      if (put(cooler ? 'acUnit' : 'vent', ...somewhere(), cooler ? 0.9 : 0.5, turn + (luck.next() < 0.5 ? Math.PI / 2 : 0))) k++;
    }
    if (!CLIMBED.has(b.kind) || luck.next() > 0.6) return;
    for (let i = 0; i < ring.length / 2; i++) {
      const [ax, az] = [ring[i * 2] as number, ring[i * 2 + 1] as number];
      const [bx, bz] = [ring[(i * 2 + 2) % ring.length] as number, ring[(i * 2 + 3) % ring.length] as number];
      const long = Math.hypot(bx - ax, bz - az);
      const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
      const pieces = Math.floor((long - 0.9) / RAILING);
      for (let k = 0; k < pieces; k++) {
        const along = long / 2 + (k - (pieces - 1) / 2) * RAILING;
        for (const side of [1, -1]) {
          const [x, z] = [ax + dx * along - dz * 0.4 * side, az + dz * along + dx * 0.4 * side];
          if (!contains(roof.rings, x, z) || covered(x, z, 0.3)) continue;
          this.props.push({ kind: 'railing', x, z, y: roof.height, turn: Math.atan2(dz, dx), variant: 0, blocks: 0, building });
          break;
        }
      }
    }
  }
}

/** Spots by squares of 16 m, for asking many times whether one of them is nearer than so many metres. */
class Spots {
  private static readonly CELL = 16;
  private readonly cells = new Map<string, { x: number; z: number }[]>();
  private readonly within: number;

  constructor(spots: readonly { x: number; z: number }[], within: number) {
    this.within = within;
    const at = (v: number): number => Math.floor(v / Spots.CELL);
    for (const { x, z } of spots) {
      for (let cx = at(x - within); cx <= at(x + within); cx++) {
        for (let cz = at(z - within); cz <= at(z + within); cz++) {
          const list = this.cells.get(`${cx},${cz}`);
          if (list) list.push({ x, z });
          else this.cells.set(`${cx},${cz}`, [{ x, z }]);
        }
      }
    }
  }

  near(x: number, z: number): boolean {
    return this.cells.get(`${Math.floor(x / Spots.CELL)},${Math.floor(z / Spots.CELL)}`)?.some((s) => Math.hypot(s.x - x, s.z - z) < this.within) ?? false;
  }
}

/** Two cars on the two sides of one street are as close as the street is narrow. */
function sideBySide(p: Prop, o: Prop): boolean {
  const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
  const [u, v] = [Math.abs((o.x - p.x) * c + (o.z - p.z) * s), Math.abs((o.z - p.z) * c - (o.x - p.x) * s)];
  return Math.abs(Math.sin(o.turn - p.turn)) < 0.2 && (v > CAR.wide + 1 || u > CAR.long + 0.4);
}

function lie(ring: readonly number[]): number {
  let [long, turn] = [0, 0];
  for (let i = 0; i < ring.length; i += 2) {
    const k = (i + 2) % ring.length;
    const [dx, dz] = [(ring[k] as number) - (ring[i] as number), (ring[k + 1] as number) - (ring[i + 1] as number)];
    if (Math.hypot(dx, dz) > long) [long, turn] = [Math.hypot(dx, dz), Math.atan2(dz, dx)];
  }
  return turn;
}

function boxOf(ring: readonly number[]): [number, number, number, number] {
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < ring.length; i += 2) {
    const [x, z] = [ring[i] as number, ring[i + 1] as number];
    [box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)];
  }
  return box;
}

/** Puts the things on the map, and takes away those that shut off a piece of ground that was open before. */
function* keepOpen(map: WalkMap, all: readonly Prop[], doors: readonly Door[], total: number, under: Map<Prop, Beside>): Steps<Prop[]> {
  const now = { done: total, total };
  const size = map.clear.length;
  const bare = {
    clear: yield* copyAll(map.clear, new Int8Array(size), now),
    blocked: yield* copyAll(map.blocked, new Uint8Array(size), now),
    decks: map.decks ? yield* copyAll(map.decks.clear, new Int8Array(size), now) : null,
  };
  const before = yield* partOf(chartSteps(map), now);
  /** Whether most of the place could be reached from here before there was anything in the way. */
  const open = (i: number, level: 0 | 1 = 0): boolean => before.regionAt(i, level) === before.largest;
  let props = [...all];
  const putAll = function* (): Steps<void> {
    // Cars come last, and what was there before them is written down. The map is the same in any order.
    const stands = props.filter((p) => p.blocks > 0 && p.y === 0);
    const cars = stands.filter(isCar);
    for (const [n, p] of stands.filter((o) => !isCar(o)).entries()) {
      if (n % 200 === 199) yield now;
      block(map, blockOf(p));
    }
    yield now;
    under.clear();
    for (const [n, p] of cars.entries()) {
      if (n % 100 === 99) yield now;
      under.set(p, besideOf(map, blockOf(p)));
    }
    yield now;
    for (const [n, p] of cars.entries()) {
      if (n % 200 === 199) yield now;
      block(map, blockOf(p));
    }
    yield now;
  };
  for (let round = 0; round < 4; round++) {
    yield* putAll();
    const after: Chart = yield* partOf(chartSteps(map), now);
    const cells = SHUT_OFF / (map.cell * map.cell);
    const shut = new Set<number>();
    after.size.forEach((size, region) => {
      const first = after.first[region] as number;
      if (region !== after.largest && size > cells && open(after.heart[first] as number, after.levelOf(first))) shut.add(region);
    });
    // Nor may one stand between a door and the rest of the place, however small the piece of ground.
    const barred: { x: number; z: number }[] = [];
    for (const [n, d] of doors.entries()) {
      if (n % 500 === 499) yield now;
      const out = outsideOf(d);
      const i = Math.floor((out.z - map.originZ) / map.cell) * map.width + Math.floor((out.x - map.originX) / map.cell);
      const near = [i, i - 1, i + 1, i - map.width, i + map.width];
      if (!near.some((k) => open(k))) continue;
      const free = near.map((k) => after.regionAt(k, 0)).find((region) => region >= 0);
      if (!isFree(map, out.x, out.z, PASSES / 100) || free === undefined) barred.push(out);
      else if (free !== after.largest) shut.add(free);
    }
    if (shut.size === 0 && barred.length === 0) return props;
    const guilty = (p: Prop): boolean => {
      if (p.blocks === 0 || p.y !== 0) return false;
      const reach = isCar(p) ? 3.4 : 1.6 + p.blocks;
      if (barred.some((d) => Math.hypot(d.x - p.x, d.z - p.z) < reach)) return true;
      const [c0, c1] = [p.x - reach, p.x + reach].map((x) => Math.floor((x - map.originX) / map.cell)) as [number, number];
      const [r0, r1] = [p.z - reach, p.z + reach].map((z) => Math.floor((z - map.originZ) / map.cell)) as [number, number];
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (shut.has(after.regionAt(r * map.width + c, 0))) return true;
      return false;
    };
    yield now;
    const kept: Prop[] = [];
    for (const [n, p] of props.entries()) {
      if (n % 400 === 399) yield now;
      if (!guilty(p)) kept.push(p);
    }
    props = kept;
    yield now;
    yield* copyAll(bare.clear, map.clear, now);
    yield* copyAll(bare.blocked, map.blocked, now);
    if (bare.decks && map.decks) yield* copyAll(bare.decks, map.decks.clear, now);
    map.version++;
    yield now;
  }
  yield* putAll();
  return props;
}
