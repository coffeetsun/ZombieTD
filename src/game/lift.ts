import { createRng } from '../core/rng.ts';

/** Seconds that the doors take to close, and that a ride lasts: a little longer for many floors. */
const DOORS = 0.35;
const [RIDE, EACH, LONGEST] = [0.7, 0.09, 2.6];

/** A ride in a lift. Nobody walks meanwhile. */
export interface Ride {
  /** The floor that one rides to. */
  readonly to: number;
  /** Goes on by so many seconds. True once, when the car is at the other floor. */
  step(dt: number): boolean;
  /** Which floor the car is at just now, with a fraction between two. */
  at(): number;
  /** The power is gone: it stops at the floor that is nearest. */
  halt(): void;
  /** Whether the doors may open again. */
  done(): boolean;
}

export function createRide(from: number, meant: number): Ride {
  let to = meant;
  const long = DOORS + Math.min(LONGEST, RIDE + EACH * Math.abs(to - from));
  let time = 0;
  let there = false;
  return {
    get to() {
      return to;
    },
    halt() {
      if (there) return;
      to = Math.round(this.at());
      time = long;
    },
    step(dt) {
      time += dt;
      if (there || time < long) return false;
      there = true;
      return true;
    },
    at() {
      if (there) return to;
      // It sets off and stops gently.
      const t = Math.max(0, Math.min(1, (time - DOORS) / (long - DOORS)));
      return from + (to - from) * t * t * (3 - 2 * t);
    },
    done: () => there,
  };
}

/** Floors a second of a car that somebody has called, and seconds that they wait at most. */
const [SPEED, PATIENCE] = [3.2, 1.5];

/** Where the car of a lift is, and which way it goes: 1 is up, and 0 is that it stands. */
export interface Car {
  at: number;
  way: -1 | 0 | 1;
}
/** Somebody on a floor, and the lifts whose doors they are near. */
export interface Calls {
  building: number;
  floor: number;
  calls: readonly { core: number; from: number; to: number }[];
}
/** The cars of all lifts. Each stands somewhere until somebody comes to its door. */
export interface Cars {
  step(dt: number, near: Calls | null, riding: { building: number; core: number; at: number } | null): void;
  /** `from` and `to` are the lowest and the highest floor that it goes to. */
  at(building: number, core: number, from: number, to: number): Car;
}

export function createCars(seed: number): Cars {
  const known = new Map<string, Car & { speed: number }>();
  const carOf = (building: number, core: number, from: number, to: number) => {
    const name = `${building}/${core}`;
    const luck = createRng(seed).fork('lift', building, core);
    const car = known.get(name) ?? { at: luck.next() < 0.4 ? Math.max(0, from) : luck.int(from, to), way: 0 as const, speed: 0 };
    known.set(name, car);
    return car;
  };
  return {
    at(building, core, from, to) {
      const { at, way } = carOf(building, core, from, to);
      return { at, way };
    },
    step(dt, near, riding) {
      if (riding) {
        const car = carOf(riding.building, riding.core, riding.at, riding.at);
        car.way = Math.sign(riding.at - car.at) as Car['way'];
        car.at = riding.at;
        return;
      }
      for (const { core, from, to } of near?.calls ?? []) {
        if (!near) return;
        const car = carOf(near.building, core, from, to);
        const off = near.floor - car.at;
        if (off === 0) {
          car.way = 0;
          car.speed = 0;
          continue;
        }
        car.speed = Math.max(car.speed, SPEED, Math.abs(off) / PATIENCE);
        const by = car.speed * dt;
        car.way = Math.sign(off) as Car['way'];
        car.at = Math.abs(off) <= by ? near.floor : car.at + car.way * by;
        if (car.at === near.floor) car.way = 0;
      }
    },
  };
}
