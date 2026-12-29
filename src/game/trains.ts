import { CAR } from '../content/trains.ts';
import { useOf } from '../content/uses.ts';
import type { Story } from '../content/outbreak.ts';
import { centroid } from '../core/poly.ts';
import type { Placed } from '../sim/building/furnish.ts';
import type { HungDoor } from '../sim/building/shutting.ts';
import { hungOn } from '../sim/building/trainDoors.ts';
import { boardingOf } from '../sim/city/boarding.ts';
import type { Spot } from '../sim/city/levels.ts';
import { carAt, doorsOfTrain, type Train, type TrainDoor, trainsAt, trainsBelow } from '../sim/city/trains.ts';
import type { Railway } from '../sim/vehicle/railway.ts';
import { leftInTrain } from '../sim/outbreak/aftermath.ts';
import { storyOf } from '../sim/outbreak/story.ts';
import type { Spread } from '../sim/outbreak/spread.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import { isRailway } from '../sim/place/sort.ts';
import type { Insides } from './insides.ts';
import type { Found } from './things.ts';

/** One train as it is drawn and gone into. */
export interface Standing {
  train: Train;
  doors: readonly TrainDoor[];
}
interface Line {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
}
/** A door of a train that was pointed at, and a step from it on both of its sides. */
export interface Pointed {
  door: HungDoor;
  within: Spot;
  before: Spot;
  /** Where on the line it was hit, as a share of it. */
  share: number;
}

/** The trains of a place while somebody plays: which of them can be seen, how their doors hang, and which one is meant. */
export interface Trains {
  /** Those in the open, or below ground the one of the station that somebody is in. */
  seen(at: Spot, floor: number | null): readonly Standing[];
  /** All doors of one, however they hang. */
  doorsOf(id: string): readonly HungDoor[];
  /** The doors that somebody on a platform or in a train may come to. None of one that goes. */
  near(at: Spot): readonly HungDoor[];
  /** The doors of all trains in the open, the same list until something happened at one of them. */
  all(): readonly HungDoor[];
  /** Whether a spot on the upper level out of doors is in one of them. */
  holds(at: { x: number; z: number }): boolean;
  /** Whether a door stands open. */
  isOpen(door: Pick<TrainDoor, 'name'>): boolean;
  /** `most` is the share of the line after which something else is in the way. */
  pointed(line: Line, at: Spot, floor: number | null, most?: number): Pointed | null;
  /** A bench inside a train car within reach of `at` that can be sat on, or null. */
  seatNear(at: Spot, floor: number | null, within?: number): Found | null;
  /** What people left in the trains that are seen, but for one that goes. The same list until something changes there. */
  left(at: Spot, floor: number | null, seed: number): readonly Placed[];
  /** And in the one that goes, as far as it is near. Null while none does. */
  leftGoing(at: Spot, seed: number): readonly Placed[] | null;
}

/** Metres from a platform to the building of its station, at most, and how near a train is to somebody who may come to its doors. */
const [STATION, NEAR] = [120, 24];
/** Metres from which on nobody sees whether the doors of a train stand open. */
const UNSEEN = 160;
/** Metres to both sides of a door where somebody stands who goes through it. */
const STEP = 0.75;

export function createTrains({ place, insides, spread, isOpen, railway }: { place: PlaceFile; insides: Insides; spread(): Spread | null; isOpen(door: Pick<HungDoor, 'name' | 'found'>): boolean; /** Where they are by now. Left out where none was ever driven. */ railway?: Railway }): Trains {
  const boarding = boardingOf(place);
  let open: readonly Standing[] = (railway?.trains ?? trainsAt(place, boarding)).map((train) => ({ train, doors: doorsOfTrain(train) }));
  const stations = place.buildings.flatMap((b, i) => (isRailway(place, i) ? [{ i, ...centroid(b.rings[0] ?? []) }] : []));
  /** The building that a train in the open belongs to: what happened there happened to it. */
  const stationOf = trainsAt(place, boarding).map((train) => {
    const p = boarding.platforms[train.platform ?? -1];
    const [best] = p ? stations.map((s) => ({ s, far: Math.min(...p.cuts.map((c) => Math.hypot(c.x - s.x, c.z - s.z))) })).sort((a, b) => a.far - b.far) : [];
    return best && best.far < STATION ? best.s.i : null;
  });
  const hung = new Map<string, { of: Train; story: Story; doors: readonly HungDoor[] }>();
  /** The doors of a train with what they were like when it was left, the same ones as long as that is the same. */
  const doorsOn = (t: Train, story: Story): readonly HungDoor[] => {
    const had = hung.get(t.id);
    if (had?.story === story && had.of === t) return had.doors;
    const doors = hungOn(t, story);
    hung.set(t.id, { of: t, story, doors });
    return doors;
  };
  /** Where the person was seen last, and which trains have the story that they were found with. */
  let last: Spot | null = null;
  const told = new Set<number>();
  /** What happened at a train is settled when somebody comes near it: its doors do not all slide apart before their eyes. */
  const outside = (n: number): readonly HungDoor[] => {
    const { train } = open[n] as Standing;
    const [now, b, had] = [spread(), stationOf[n], hung.get(train.id)];
    const { x = Infinity, z = Infinity } = last ?? {};
    if (had && told.has(n) && train.cars.some((c) => Math.hypot(c.x - x, c.z - z) < UNSEEN)) return doorsOn(train, had.story);
    if (now) told.add(n);
    return doorsOn(train, now && b != null ? storyOf(now, b) : 'none');
  };
  /** Goes with them: asked before anything is said of them. */
  let version = railway?.version ?? 0;
  const goes = (): void => {
    if (!railway || railway.version === version) return;
    version = railway.version;
    open = open.map((s, n) => {
      const train = railway.trains[n] as Train;
      return s.train === train ? s : { train, doors: doorsOfTrain(train) };
    });
  };
  const goesNow = (n: number): boolean => railway?.moving()?.id === (open[n] as Standing).train.id;
  const NONE: readonly HungDoor[] = [];
  /** Those that can be gone through: of one that goes none can. */
  const usable = (n: number): readonly HungDoor[] => (goesNow(n) ? NONE : outside(n));
  const byFrame = new WeakMap<object, readonly Standing[]>();
  const below = (at: Spot): readonly Standing[] => {
    const house = at.inside && insides.house(at.inside.building);
    if (!house) return [];
    const found = byFrame.get(house.frame) ?? trainsBelow(house.frame).map((train) => ({ train, doors: doorsOfTrain(train) }));
    byFrame.set(house.frame, found);
    return found;
  };
  /** The hung doors of all that are seen, by name. */
  const doorNamed = (at: Spot, floor: number | null): readonly { hung: HungDoor; y: number }[] => {
    if (at.inside && floor !== null && floor < 0) {
      const live = insides.floors().find((f) => f.building === at.inside?.building && f.floor === floor);
      const ys = new Map(below(at).flatMap((s) => s.doors.map((d) => [d.name, d.y])));
      return (live?.doors ?? []).flatMap((d) => (ys.has(d.name) ? [{ hung: d, y: ys.get(d.name) as number }] : []));
    }
    return open.flatMap(({ doors }, n) => usable(n).map((d, i) => ({ hung: d, y: (doors[i] as TrainDoor).y })));
  };
  let every: { of: readonly (readonly HungDoor[])[]; doors: readonly HungDoor[] } = { of: [], doors: [] };
  const names = new Map<string, () => HungDoor | undefined>(open.flatMap(({ doors }, n) => doors.map((d, i) => [d.name, () => outside(n)[i]] as const)));
  /** The story that a train was found with: that of its doors, so that what lies in it and how they stand tell the same. */
  const storyIn = (list: readonly Standing[], n: number, at: Spot): Story => {
    const id = (list[n] as Standing).train.id;
    if (!at.inside) return outside(open.findIndex((s) => s.train.id === id)), hung.get(id)?.story ?? 'none';
    const now = spread();
    if (!now) return 'none';
    const had = found.get(id);
    if (had) return had;
    const story = storyOf(now, at.inside.building);
    if (story !== 'none') found.set(id, story);
    return story;
  };
  const found = new Map<string, Story>();
  let strewn: { in: readonly Standing[]; stories: Story[]; list: readonly Placed[] } = { in: [], stories: [], list: [] };
  /** Those in the open that stand, the same list for as long as they are the same. */
  let still: { of: readonly Standing[]; going: string | null; list: readonly Standing[] } = { of: [], going: null, list: [] };
  const standing = (): readonly Standing[] => {
    const going = railway?.moving()?.id ?? null;
    if (still.of !== open || still.going !== going) {
      const list = going === null ? open : open.filter((s) => s.train.id !== going);
      still = { of: open, going, list: list.length === still.list.length && list.every((s, n) => s === still.list[n]) ? still.list : list };
    }
    return still.list;
  };
  const NOTHING: readonly Placed[] = [];
  /** The middles of the benches between the doors of a car. */
  const BENCHES = CAR.doors.slice(1).map((d, n) => (d + (CAR.doors[n] as number)) / 2);
  const SEAT_USE = useOf('bench-station');
  return {
    seen(at, floor) {
      last = at;
      goes();
      return at.inside && floor !== null && floor < 0 ? below(at) : open;
    },
    doorsOf(id) {
      goes();
      const n = open.findIndex((s) => s.train.id === id);
      return n < 0 ? NONE : outside(n);
    },
    near: ({ x, z, inside, level }) => (goes(), inside || level !== 1 ? [] : open.flatMap(({ train }, n) => (train.cars.some((c) => Math.hypot(c.x - x, c.z - z) < NEAR) ? usable(n) : []))),
    holds: ({ x, z }) => (goes(), open).some(({ train }) => carAt(train, x, z) !== null),
    all() {
      goes();
      const of = open.map((_, n) => usable(n));
      if (of.length !== every.of.length || of.some((doors, n) => doors !== every.of[n])) every = { of, doors: of.flat() };
      return every.doors;
    },
    isOpen({ name }) {
      const own = names.get(name)?.() ?? insides.floors().flatMap((f) => f.doors).find((d) => d.name === name);
      return own !== undefined && isOpen(own);
    },
    pointed({ from, to }, at, floor, most = Infinity) {
      // Trains over a hall are not to be seen from it.
      if (at.inside && (floor === null || floor >= 0)) return null;
      let best: { t: number; hung: HungDoor } | null = null;
      for (const { hung: d, y } of doorNamed(at, floor)) {
        const [a, b] = [(from.x - d.x) * d.nx + (from.z - d.z) * d.nz, (to.x - d.x) * d.nx + (to.z - d.z) * d.nz];
        // From behind it is the other side of the train that one sees.
        if (a <= 0 || a - b < 1e-9) continue;
        const t = a / (a - b);
        const [x, h, z] = [from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - y, from.z + (to.z - from.z) * t];
        if (Math.abs((z - d.z) * d.nx - (x - d.x) * d.nz) > CAR.door / 2 || h < 0 || h > CAR.doorHigh || t > most || (best && t >= best.t)) continue;
        best = { t, hung: d };
      }
      if (!best) return null;
      const { hung: d } = best;
      const spot = (way: 1 | -1): Spot => ({ x: d.x + d.nx * STEP * way, z: d.z + d.nz * STEP * way, level: at.inside ? 0 : 1, ...(at.inside && floor !== null ? { inside: { building: at.inside.building, floor, stair: null } } : {}) });
      return { door: d, within: spot(-1), before: spot(1), share: best.t };
    },
    seatNear(at, floor, within = 1.6) {
      if (!SEAT_USE) return null;
      if (at.inside && (floor === null || floor >= 0)) return null;
      if (!at.inside && at.level !== 1) return null;
      // Nobody sits down in one that goes.
      const list = at.inside ? below(at) : (goes(), open).filter((_, n) => !goesNow(n));
      let best: { far: number; found: Found } | null = null;
      for (const { train } of list) {
        for (const [ci, car] of train.cars.entries()) {
          const along = (at.x - car.x) * car.dx + (at.z - car.z) * car.dz;
          const across = (at.x - car.x) * -car.dz + (at.z - car.z) * car.dx;
          if (Math.abs(along) > CAR.cab || Math.abs(across) > CAR.within) continue;
          for (const s of BENCHES) {
            for (const k of [-1, 1] as const) {
              const bAcross = k * (CAR.within - CAR.seat / 2);
              const far = Math.hypot(along - s, across - bAcross);
              if (far > within || (best && far >= best.far)) continue;
              const bx = car.x + car.dx * s - car.dz * bAcross;
              const bz = car.z + car.dz * s + car.dx * bAcross;
              const by = car.y + s * car.rise;
              const fx = k * car.dz;
              const fz = -k * car.dx;
              const turn = Math.atan2(fz, fx);
              const placed: Placed = { piece: 'bench-station', x: bx, z: bz, y: 0, turn, room: 0, finish: 0 };
              best = {
                far,
                found: {
                  piece: 'bench-station',
                  containers: [],
                  use: { use: SEAT_USE, placed, place: `train:${train.id}`, key: `${train.id}:${ci}:${s}:${k}`, base: by },
                  stand: at,
                  face: { x: -fx, z: -fz },
                  top: { x: bx, y: by + 0.5, z: bz },
                },
              };
            }
          }
        }
      }
      return best?.found ?? null;
    },
    left(at, floor, seed) {
      goes();
      const list = at.inside ? (floor !== null && floor < 0 ? below(at) : null) : standing();
      if (!list) return NOTHING;
      // Asked in every frame: a new list only when a story became another.
      let same = strewn.in === list && strewn.stories.length === list.length;
      for (let n = 0; same && n < list.length; n++) same = storyIn(list, n, at) === strewn.stories[n];
      if (!same) {
        const stories = list.map((_, n) => storyIn(list, n, at));
        strewn = { in: list, stories, list: list.flatMap(({ train }, n) => leftInTrain(train, seed, stories[n] as Story)) };
      }
      return strewn.list;
    },
    leftGoing(at, seed) {
      goes();
      const n = open.findIndex((_, i) => goesNow(i));
      if (n < 0 || at.inside) return null;
      const { train } = open[n] as Standing;
      return leftInTrain(train, seed, storyIn(open, n, at)).filter((p) => Math.hypot(p.x - at.x, p.z - at.z) < 24);
    },
  };
}
