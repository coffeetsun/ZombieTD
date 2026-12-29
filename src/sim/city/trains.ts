import { CAR, CARS, liveriesOf, TRAINS } from '../../content/trains.ts';
import { regionOf } from '../../content/regions.ts';
import { hash32 } from '../../core/rng.ts';
import type { Region } from '../../content/regions.ts';
import { contains, distanceToStretch } from '../../core/poly.ts';
import { type Metro, onMetro } from '../building/metro.ts';
import type { PlaceFile } from '../place/shape.ts';
import type { Boarding } from './boarding.ts';
import { acrossAt, EDGE, KERB_UP, type Platform, PLATFORM_UP } from './platforms.ts';
import { type Run, runsOf, spotOn } from './runs.ts';
import { aroundOf } from './around.ts';
import { fill, type WalkMap } from './walk.ts';

/**
 * The trains of a place that stood at its platforms when it began. They are scenery that one walks through: where they
 * stand follows from the place alone, nothing of them is kept, and only their doors have names (`DoorStates`). Nothing
 * drives yet. A train knows its run and how far along it it stands, and `aheadOf` says what lies before it.
 */

/** One car: the middle of its floor, one metre along it, and which of its ends has a cab. */
export interface Car {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  /** How much higher it stands one metre further along: a track that climbs takes its cars along. */
  rise: number;
  /** The cab at its rear end and at its front end. Where there is none one goes on into the next car. */
  cabs: readonly [rear: boolean, front: boolean];
}

export interface Train {
  /** The same every time the place is opened. */
  id: string;
  cars: Car[];
  livery: number;
  /** Which side of it the platform is on: 1 for the left, where `dz, -dx` points. */
  side: 1 | -1;
  /** The run that it stands on, and from where to where. Null for one below ground, whose tunnel is no run. */
  run: number | null;
  from: number;
  to: number;
  /** The platform in the open, or the station whose lowest floor it stands on. */
  platform: number | null;
  building: number | null;
  /** Its floor is so high over the rails. One for the street has no wheels to be seen. */
  up: number;
}

/** A door of a train that one can go through: the one toward the platform. */
export interface TrainDoor {
  name: string;
  train: string;
  car: number;
  /** Its place in `CAR.doors`. */
  nth: number;
  x: number;
  z: number;
  /** Out of the train. */
  nx: number;
  nz: number;
  y: number;
  width: number;
}

/** Metres of a train that has so many cars. */
export const longOf = (cars: number): number => cars * CAR.pitch - (CAR.pitch - CAR.long);
/** Metres that stay free at the ends of a platform, how far the rails may go up or down from the line of a car over them, how far they may bend from it, and how much a platform's surface may differ from a train's floor. */
const [ENDS, HUMP, BEND, STEP_UP] = [1, 0.1, 0.26, 0.12];
/** Platforms with their middles this near to each other are one station. */
const STATION = 110;

/** A stretch of an edge where a train could stand: level, straight enough, and with the platform at its full height. */
interface Berth {
  platform: Platform;
  run: Run;
  side: 1 | -1;
  from: number;
  to: number;
  luck: number;
}

const known = new WeakMap<Boarding, readonly Train[]>();
/** The trains in the open of a place, as far as its platforms can be come to. */
export function trainsAt(place: PlaceFile, boarding: Boarding): readonly Train[] {
  const found = known.get(boarding) ?? berthTrains(place, boarding);
  known.set(boarding, found);
  return found;
}

function berthTrains(place: PlaceFile, { platforms, tops, planks }: Boarding): Train[] {
  const runs = runsOf(place);
  const around = aroundOf(place);
  const berths: Berth[] = [];
  for (const p of platforms) {
    for (const e of p.edges) {
      const run = runs[e.run] as Run;
      // Where the platform comes down to the ground no train's floor is level with it, and none stands in a road.
      const isLevel = (s: number): boolean => {
        const at = spotOn(run, s);
        const [x, z] = acrossAt(at, e.side, EDGE + 0.4);
        if (!contains([p.ring], x, z)) return false;
        const cut = nearestCut(p, x, z);
        // Its far side is an edge only where it is an island: elsewhere stairs stand against it.
        if (e.run !== p.run && !p.cuts[cut]?.island) return false;
        if (Math.abs((tops[p.id]?.[cut] ?? 0) - (at.y + p.up)) > STEP_UP) return false;
        // Nor over planks that people cross the rails on.
        if (at.y < 1 && planks.some((w) => distanceToStretch(at.x, at.z, w.ax, w.az, w.bx, w.bz) < w.wide / 2 + 1.5)) return false;
        return at.y > 3 || !around.streetNear(at.x, at.z, 1, (o) => o.cls !== 'rail' && o.cls !== 'footpath' && o.cls !== 'steps');
      };
      const long = longestOf(e.from + ENDS, e.to - ENDS, isLevel);
      if (!long || long[1] - long[0] < longOf(CARS.least)) continue;
      berths.push({ platform: p, run, side: e.side, from: long[0], to: long[1], luck: hash32('train', Math.round(p.x), Math.round(p.z), e.run, e.side) });
    }
  }
  const out: Train[] = [];
  const left = new Set(berths);
  for (const first of berths) {
    if (!left.has(first)) continue;
    const station = [...left].filter((b) => Math.hypot(b.platform.x - first.platform.x, b.platform.z - first.platform.z) < STATION);
    for (const b of station) left.delete(b);
    let wanted = Math.max(1, Math.round(station.length * TRAINS));
    station.sort((a, b) => a.luck - b.luck);
    const taken: Berth[] = [];
    // One edge of each platform first: hardly ever do two trains stand on both sides of one.
    for (const again of [false, true]) {
      for (const b of station) {
        if (wanted === 0 || taken.includes(b) || (!again && taken.some((o) => o.platform === b.platform)) || (again && station.length < 4)) continue;
        const train = berthed(place, b);
        // Two platforms may share a track, and one train is enough for it.
        if (!train || out.some((o) => o.run === train.run && o.from < train.to + CAR.pitch && o.to > train.from - CAR.pitch)) continue;
        out.push(train);
        taken.push(b);
        wanted--;
      }
    }
  }
  return out;
}

function nearestCut(p: Platform, x: number, z: number): number {
  let [best, least] = [0, Infinity];
  for (const [i, c] of p.cuts.entries()) {
    const off = Math.hypot(c.x - x, c.z - z);
    if (off < least) [best, least] = [i, off];
  }
  return best;
}

/** The longest stretch between two places all of whose spots will do. */
function longestOf(from: number, to: number, will: (s: number) => boolean): [number, number] | null {
  let best: [number, number] | null = null;
  let start: number | null = null;
  for (let s = from; s <= to + 1e-6; s += 1) {
    const ok = will(s);
    if (ok) start ??= s;
    if (start !== null && (!ok || s + 1 > to)) {
      const end = ok ? s : s - 1;
      if (!best || end - start > best[1] - best[0]) best = [start, end];
      if (!ok) start = null;
    }
  }
  return best;
}

/** A train of as many cars as stand well there, not always as many as there is room for. */
function berthed(place: PlaceFile, { platform: p, run, side, from, to, luck }: Berth): Train | null {
  const room = Math.min(CARS.most, Math.floor((to - from + CAR.pitch - CAR.long) / CAR.pitch));
  const fewer = luck % 5 === 0 && room > CARS.least + 1 ? 1 : 0;
  for (let n = p.up === KERB_UP ? Math.min(CARS.least, room) : room - fewer; n >= CARS.least; n--) {
    const long = longOf(n);
    const spare = to - from - long;
    // At one end, at the other or in the middle: the first where the track is straight and level enough.
    for (const share of [[0.5, 0.1, 0.9], [0.15, 0.85, 0.5], [0.85, 0.5, 0.15]][(luck >>> 4) % 3] as number[]) {
      const start = from + spare * share;
      const cars = carsOn(run, start, n, p.up);
      if (cars) return { id: `${run.id}:${side}:${Math.round(p.x)}:${Math.round(p.z)}`, cars, livery: hash32('livery', run.id) % liveriesOf(regionOf(place.centre)).length, side, run: run.id, from: start, to: start + long, platform: p.id, building: null, up: p.up };
    }
  }
  return null;
}

/** Cars one behind the other on a run, or null where the track bends or rises too much for one of them. */
export const carsOn = (run: Run, from: number, n: number, up: number): Car[] | null => carsAlong(run, from, n, up, true);
/** The same wherever the track bends, for one that goes along it. */
export const carsGoing = (run: Run, from: number, n: number, up: number): Car[] => carsAlong(run, from, n, up, false) as Car[];
function carsAlong(run: Run, from: number, n: number, up: number, stands: boolean): Car[] | null {
  const out: Car[] = [];
  for (let k = 0; k < n; k++) {
    const middle = from + CAR.long / 2 + k * CAR.pitch;
    // It stands on its bogies, and its body goes straight from one to the other.
    const [a, b, m] = [spotOn(run, middle - BOGIE), spotOn(run, middle + BOGIE), spotOn(run, middle)];
    const long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
    if (stands && (Math.abs(m.y - (a.y + b.y) / 2) > HUMP || Math.abs((m.x - a.x) * dz - (m.z - a.z) * dx) > BEND)) return null;
    out.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + up, z: (a.z + b.z) / 2, dx, dz, rise: (b.y - a.y) / long, cabs: [k === 0, k === n - 1] });
  }
  return out;
}
/** Metres from the middle of a car to its bogies. */
const BOGIE = 6.9;

const belows = new WeakMap<Metro, Train[]>();
/** The train on one side of the platform of a station below ground. */
export function trainsBelow({ metro: m, id, building, region }: { metro: Metro | null; id: string; building: number; region: Region }): readonly Train[] {
  if (!m) return [];
  const found = belows.get(m) ?? [];
  if (found.length > 0) return found;
  const luck = hash32('train below', Math.round(m.x), Math.round(m.z));
  const v: 1 | -1 = luck % 2 === 0 ? 1 : -1;
  const n = Math.min(CARS.most, Math.floor((m.long - 2 * ENDS) / CAR.pitch));
  const long = longOf(n);
  const y = m.rails + PLATFORM_UP;
  const cars = Array.from({ length: n }, (_, k): Car => {
    const [x, z] = onMetro(m, -long / 2 + CAR.long / 2 + k * CAR.pitch, v * (m.half + EDGE));
    return { x, y, z, dx: m.dx, dz: m.dz, rise: 0, cabs: [k === 0, k === n - 1] };
  });
  // What lies across a platform by more than nothing is to the right of its way, so the platform is left of a train there.
  found.push({ id: `below:${id}`, cars, livery: luck % liveriesOf(region).length, side: v, run: null, from: 0, to: long, platform: null, building, up: PLATFORM_UP });
  belows.set(m, found);
  return found;
}
/** A spot of a car: so far along it from its middle, and so far to its left. */
export const inCar = (c: Pick<Car, 'x' | 'z' | 'dx' | 'dz'>, u: number, v: number): [x: number, z: number] => [c.x + c.dx * u + c.dz * v, c.z + c.dz * u - c.dx * v];
/** And back: where a spot is in it. */
export const ofCar = (c: Pick<Car, 'x' | 'z' | 'dx' | 'dz'>, x: number, z: number): [u: number, v: number] => [(x - c.x) * c.dx + (z - c.z) * c.dz, (x - c.x) * c.dz - (z - c.z) * c.dx];

/** The doors of a train toward its platform. */
export const doorsOfTrain = (t: Train): TrainDoor[] =>
  t.cars.flatMap((c, car) => CAR.doors.map((u, nth): TrainDoor => {
    const [x, z] = inCar(c, u, t.side * CAR.half);
    return { name: `train:${t.id}:${car}:${nth}`, train: t.id, car, nth, x, z, nx: c.dz * t.side, nz: -c.dx * t.side, y: c.y + u * c.rise, width: CAR.door };
  }));

/** The car that a spot is in, or null beside the train. */
export function carAt(t: Train, x: number, z: number): number | null {
  const at = t.cars.findIndex((c) => {
    const [u, v] = ofCar(c, x, z);
    return Math.abs(u) <= CAR.pitch / 2 && Math.abs(v) <= CAR.half;
  });
  return at < 0 ? null : at;
}

/** What is free in a car, as boxes that lie over each other: along it from and to, and across it. */
type Free = readonly [u0: number, u1: number, v0: number, v1: number];
function freeIn({ cabs }: Car, side: 1 | -1, shut = false): Free[] {
  const { within: w, seat, half, door, doors, cab, cabDoor, gangway, pitch, long } = CAR;
  const out: Free[] = [];
  const [from, to] = [cabs[0] ? -cab : -long / 2 + 0.1, cabs[1] ? cab : long / 2 - 0.1];
  // The way along it between the benches, and the whole width before each door.
  out.push([from, to, -w + seat, w - seat]);
  for (const u of doors) {
    out.push([Math.max(from, u - door / 2 - CAR.beside), Math.min(to, u + door / 2 + CAR.beside), -w, w]);
    if (shut) continue;
    // Through the door, and a step out onto the platform.
    const [a, b] = [0.2 * side, (half + 0.95) * side];
    out.push([u - door / 2 - SPARE, u + door / 2 + SPARE, Math.min(a, b), Math.max(a, b)]);
  }
  for (const [i, way] of [[0, -1], [1, 1]] as const) {
    if (cabs[i]) {
      const [near, far] = [cab - 0.9, long / 2 - 0.55];
      out.push([Math.min(way * near, way * far), Math.max(way * near, way * far), -cabDoor - TIGHT, cabDoor + TIGHT]);
      const [c, d] = [cab + 0.1, long / 2 - 0.55];
      out.push([Math.min(way * c, way * d), Math.max(way * c, way * d), -w, w]);
    } else {
      const [near, far] = [long / 2 - 0.8, pitch / 2 + 0.5];
      out.push([Math.min(way * near, way * far), Math.max(way * near, way * far), -gangway - TIGHT, gangway + TIGHT]);
    }
  }
  return out;
}
/** Squares are half a metre: a way so narrow is reckoned this much wider at its sides, so that none is lost on the slant. The second is for those between two cars and into a cab. */
const [SPARE, TIGHT] = [0.06, 0.2];

/** Puts a train on a walk map: its floor can be walked on between its walls and seats, and through its doors onto the platform. `clear` is that of the level it stands on. With `shut` nobody steps out of it: while it goes. */
export function stampTrain(map: WalkMap, t: Train, clear: Int8Array, shut = false): void {
  const spot = (i: number): [number, number] => [map.originX + ((i % map.width) + 0.5) * map.cell, map.originZ + (Math.floor(i / map.width) + 0.5) * map.cell];
  for (const c of t.cars) {
    // First all of it is shut, then what is free is opened.
    const end = CAR.pitch / 2;
    fill(map, [[...inCar(c, -end, -CAR.half), ...inCar(c, end, -CAR.half), ...inCar(c, end, CAR.half), ...inCar(c, -end, CAR.half)]], (i) => {
      clear[i] = -SEES;
      if (map.decks && clear === map.decks.clear) [map.decks.high[i], map.decks.cost[i]] = [Math.round((c.y + ofCar(c, ...spot(i))[0] * c.rise) * 100), COST];
    });
  }
  for (const c of t.cars) {
    const free = freeIn(c, t.side, shut);
    const reach = CAR.pitch / 2 + 0.6;
    const wide = CAR.half + 1;
    fill(map, [[...inCar(c, -reach, -wide), ...inCar(c, reach, -wide), ...inCar(c, reach, wide), ...inCar(c, -reach, wide)]], (i) => {
      const [u, v] = ofCar(c, ...spot(i));
      let most = -Infinity;
      for (const [u0, u1, v0, v1] of free) most = Math.max(most, Math.min(u - u0, u1 - u, v - v0, v1 - v));
      const cm = Math.min(SEES, Math.floor(most * 100));
      if (cm <= 0 || cm <= (clear[i] as number)) return;
      clear[i] = cm;
      if (map.decks && clear === map.decks.clear) {
        if ((map.decks.high[i] as number) < 0) map.decks.high[i] = Math.round((c.y + u * c.rise) * 100);
      } else map.blocked[i] = 0;
    });
  }
}
/** The squares of the decks that a train changed by standing there, in order, and what each was before and after: for whoever drives it away. */
export interface Stamped {
  at: Int32Array;
  high: readonly [was: Int16Array, is: Int16Array];
  clear: readonly [was: Int8Array, is: Int8Array];
  cost: Uint8Array;
}
/** Puts a train on the decks of a map, and says what that changed. */
export function stampOnDecks(map: WalkMap, t: Train, shut = false): Stamped | null {
  const { decks } = map;
  if (!decks) return null;
  const near = new Set<number>();
  for (const c of t.cars) {
    const [u, v] = [CAR.pitch / 2 + 0.6, CAR.half + 1];
    fill(map, [[...inCar(c, -u, -v), ...inCar(c, u, -v), ...inCar(c, u, v), ...inCar(c, -u, v)]], (i) => near.add(i));
  }
  const at = Int32Array.from(near);
  const high = Int16Array.from(at, (i) => decks.high[i] as number);
  const clear = Int8Array.from(at, (i) => decks.clear[i] as number);
  const cost = Uint8Array.from(at, (i) => decks.cost[i] as number);
  stampTrain(map, t, decks.clear, shut);
  return { at, high: [high, Int16Array.from(at, (i) => decks.high[i] as number)], clear: [clear, Int8Array.from(at, (i) => decks.clear[i] as number)], cost };
}
/** Takes it off again. What somebody else has put there since stays. */
export function liftOffDecks(map: WalkMap, { at, high, clear, cost }: Stamped): void {
  const { decks } = map;
  if (!decks) return;
  for (let n = 0; n < at.length; n++) {
    const i = at[n] as number;
    if (decks.high[i] === high[1][n]) decks.high[i] = high[0][n] as number;
    decks.clear[i] = decks.clear[i] === clear[1][n] ? (clear[0][n] as number) : Math.min(decks.clear[i] as number, clear[0][n] as number);
    decks.cost[i] = cost[n] as number;
  }
}

/** What `clear` goes to, and what a square on a train costs to cross: people keep to the platform when both lead there. */
const [SEES, COST] = [100, 16];

/** What lies before a train on its run, for whoever drives it later: metres until its rails end, how they end, and the runs that come in on the way. */
export interface Ahead {
  metres: number;
  ends: Run['ends'][number];
  joints: { metres: number; run: number }[];
}
export function aheadOf(runs: readonly Run[], t: Pick<Train, 'run' | 'from' | 'to'>, way: 1 | -1): Ahead | null {
  const run = t.run === null ? undefined : runs[t.run];
  if (!run) return null;
  const nose = way > 0 ? t.to : t.from;
  return {
    metres: way > 0 ? run.long - nose : nose,
    ends: run.ends[way > 0 ? 1 : 0],
    joints: run.joints.map((j) => ({ metres: (j.at - nose) * way, run: j.run })).filter((j) => j.metres > 0).sort((a, b) => a.metres - b.metres),
  };
}
