import { CAR } from '../content/trains.ts';
import type { SoundId } from '../content/sounds.ts';
import { V } from '../content/strings/vehicles.ts';
import { TRAIN } from '../content/vehicles.ts';
import type { NoiseKind } from '../content/zombies.ts';
import type { HungDoor } from '../sim/building/shutting.ts';
import type { Spot } from '../sim/city/levels.ts';
import { carAt, inCar, ofCar, type Train } from '../sim/city/trains.ts';
import { heightIn } from '../sim/building/house.ts';
import { type Comes, goesAlong, type GoesAlong, type Railway } from '../sim/vehicle/railway.ts';
import type { Crowd } from '../sim/zombie/crowd.ts';
import type { Insides } from './insides.ts';
import type { Living } from './living.ts';
import { DECK, type Things } from './things.ts';
import type { Trains } from './trains.ts';
import type { Walk } from './walker.ts';

/** Somebody at the controls of a train: what they can do there, and what goes along with it. */
export interface Rails {
  readonly railway: Railway;
  /** What can be done in a cab, and what one sees. Null outside of one. */
  menu(): { title: string; lines: string[]; ways: { key: string; label: string; primary?: boolean; does(): void }[] } | null;
  /** One frame. True while it goes: then `went` says how far the person was taken. */
  step(dt: number): { dx: number; dy: number; dz: number } | null;
  /** The one that they are in goes, from 0 to 1 of its pace, or null. */
  pace(): number | null;
  /** Where they sit while they drive one: the foot of the chair, and which way it looks. Null for whoever stands, walks about, or is in no cab. */
  seated(): { train: string; way: 1 | -1; at: { x: number; y: number; z: number }; heading: { x: number; z: number } } | null;
  /** What `Living` asks while it goes. */
  rides(): { doing: 'stand' | 'walk'; moves: boolean; cabin: null } | null;
  /** Starts the one they are in at once, for looking around by hand and for stills. */
  start(): boolean;
}

/** Whoever stands in the doorway of a cab reaches its controls: so many metres before its wall. */
const DOORWAY = 0.5;
/** Metres before its nose in which it runs into whoever stands on the rails. */
const NOSE = 0.6;

export function createRails({ railway, trains, insides, walk, crowd, things, living, floorOf, doors, noise, wheels, on }: {
  railway: Railway;
  trains: Trains;
  insides: Insides;
  walk(): Walk;
  crowd(): Crowd | null;
  things(): Things;
  living(): Living;
  floorOf(at: Spot): number | null;
  /** Shuts one, or leaves it as it is when it is broken. */
  doors: { shut(door: HungDoor): void };
  noise(kind: NoiseKind, at: Spot): void;
  /** What is ridden and stands in it goes along as well. */
  wheels?: { carry(by: GoesAlong): void };
  on: { tell(text: string): void; sounds(id: SoundId, pitch?: number, gain?: number): void };
}): Rails {
  /** The train that somebody is in, and in which of its cabs, by the way that one looks out of it. */
  const inside = (): { train: Train; cab: 1 | -1 | null } | null => {
    const at = walk().at();
    if (!at.inside && at.level !== 1) return null;
    for (const { train } of trains.seen(at, floorOf(at))) {
      const n = carAt(train, at.x, at.z);
      const car = n === null ? undefined : train.cars[n];
      if (!car) continue;
      const [u] = ofCar(car, at.x, at.z);
      return { train, cab: car.cabs[1] && u > CAR.cab - DOORWAY ? 1 : car.cabs[0] && u < DOORWAY - CAR.cab ? -1 : null };
    }
    return null;
  };
  let heard = 0;
  let dead = false;
  /** What it went over and under on this journey. */
  let past = new Set<string>();
  const goes = (): boolean => {
    const m = railway.moving();
    return m !== null && inside()?.train.id === m.id;
  };
  const powered = (t: Train): boolean => living().power() || railway.hasEngine(t);
  const start = (): boolean => {
    const own = inside();
    if (!own?.cab || own.train.run === null || railway.moving()) return false;
    const crawls = !powered(own.train);
    if (crawls && !railway.crawls(own.train, own.cab)) return false;
    const before = trains.doorsOf(own.train.id);
    if (!railway.start(own.train.id, own.cab, crawls)) return false;
    for (const d of before) doors.shut(d);
    [heard, dead, past] = [0, crawls, new Set()];
    on.sounds('train-bell');
    on.tell(V.sayTrainGoes);
    return true;
  };
  const arrives = (ends: Comes['what'] | 'halt'): void => {
    on.sounds('train-bell', 0.9, 0.7);
    on.tell(ends === 'platform' ? V.sayTrainArrives : ends === 'edge' ? V.sayTrainEdge : ends === 'halt' ? (dead ? V.sayTrainDead : V.sayTrainHalts) : ends === 'train' || ends === 'blocked' ? V.sayTrainBlocked : V.sayTrainEnds);
  };
  /** Whoever stands on the rails before it. */
  const runsDown = (t: Train, way: 1 | -1): void => {
    const now = crowd();
    const car = way > 0 ? t.cars.at(-1) : t.cars[0];
    if (!now || !car) return;
    for (const b of [...now.bodies]) {
      if (b.climb || b.at.inside || Math.abs(b.at.x - car.x) > CAR.pitch || Math.abs(b.at.z - car.z) > CAR.pitch) continue;
      const [u, v] = ofCar(car, b.at.x, b.at.z);
      if (u * way < CAR.long / 2 - 3 || u * way > CAR.long / 2 + NOSE || Math.abs(v) > CAR.half + 0.15) continue;
      // Not those in it, and not those in the street under a viaduct.
      if (Math.abs(heightIn(insides, b.at) - (car.y - t.up)) > 0.7) continue;
      const [x, z] = inCar(car, (CAR.long / 2 - 4) * way, 0);
      now.strike(b, { harm: TRAIN.harm, does: 'falls' }, { x, z });
      on.sounds('hit-blunt', 0.7, 1.2);
    }
  };
  return {
    railway,
    start,
    menu() {
      const own = inside();
      if (!own?.cab) return null;
      const m = railway.moving();
      if (m) return m.id !== own.train.id || m.way !== own.cab ? null : { title: V.cab, lines: [], ways: [{ key: 'train-stop', label: V.trainStop, primary: true, does: () => railway.halt() }] };
      if (own.train.run === null) return { title: V.cab, lines: [V.trainBelow], ways: [] };
      const comes = railway.ahead(own.train, own.cab);
      if (!comes) return { title: V.cab, lines: [V.trainNoWay], ways: [] };
      const crawls = !powered(own.train);
      if (crawls && !railway.crawls(own.train, own.cab)) return { title: V.cab, lines: [V.trainNoPower], ways: [] };
      return {
        title: V.cab,
        lines: [crawls ? V.trainBattery : '', (comes.what === 'platform' ? V.trainToPlatform : V.trainStands).replace('{m}', String(Math.max(10, Math.round(comes.metres / 10) * 10)))].filter((l) => l !== ''),
        ways: [{ key: 'train-start', label: V.trainStart, primary: true, does: () => living().work('start', TRAIN.starts * living().hindered(), () => void start()) }],
      };
    },
    step(dt) {
      const m = railway.moving();
      const t = m && railway.train(m.id);
      if (!m || !t || dt <= 0) return null;
      if (!dead && !powered(t)) {
        // The line is dead: it rolls out.
        dead = true;
        railway.halt();
      }
      const at = walk().at();
      const high = heightIn(insides, at);
      const went = railway.step(dt);
      if (!went) return null;
      const by = goesAlong(went.was, went.now, past);
      walk().carry(by, went.ends === null);
      crowd()?.carry(went.now, by);
      things().stuff.carry(DECK, (p) => by(p, `pile ${p.x},${p.z}`));
      wheels?.carry(by);
      runsDown(went.now, m.way);
      heard -= dt;
      if (heard <= 0) {
        heard = TRAIN.heard;
        const nose = m.way > 0 ? went.now.cars.at(-1) : went.now.cars[0];
        if (nose) noise('train', { x: nose.x, z: nose.z, level: 1 });
      }
      if (went.ends) arrives(went.ends);
      const to = walk().at();
      return { dx: to.x - at.x, dy: heightIn(insides, to) - high, dz: to.z - at.z };
    },
    pace: () => (goes() ? (railway.moving()?.speed ?? 0) / TRAIN.top : null),
    seated() {
      const own = inside();
      if (!own?.cab || walk().speed() > 0.1 || !(goes() ? railway.moving()?.way === own.cab : living().doing()?.what === 'start')) return null;
      const { cab: way, train } = own;
      const car = way > 0 ? train.cars.at(-1) : train.cars[0];
      if (!car) return null;
      const [x, z] = inCar(car, way * CAR.chair, 0);
      return { train: train.id, way, at: { x, y: car.y + way * CAR.chair * car.rise, z }, heading: { x: car.dx * way, z: car.dz * way } };
    },
    rides: () => (goes() ? { doing: walk().speed() > 0.1 ? 'walk' : 'stand', moves: true, cabin: null } : null),
  };
}
