import { STRETCH } from '../../src/content/time.ts';
import type { Story } from '../../src/content/outbreak.ts';
import { runAll } from '../../src/core/steps.ts';
import { createLiving, type Living, type News } from '../../src/game/living.ts';
import { createMotoring, type Motoring } from '../../src/game/motoring.ts';
import { createRails, type Rails } from '../../src/game/rails.ts';
import { createThings, type Things } from '../../src/game/things.ts';
import { createTrains } from '../../src/game/trains.ts';
import { createWalk, type Walk } from '../../src/game/walker.ts';
import type { Clock } from '../../src/sim/world/clock.ts';
import type { GivenWound } from '../../src/sim/body/wounds.ts';
import { defaultLook } from '../../src/sim/person/look.ts';
import { freshLiving, type Living as KeptLiving } from '../../src/sim/save/living.ts';
import { startingCarry } from '../../src/sim/things/carry.ts';
import type { NoiseKind } from '../../src/content/zombies.ts';
import type { Hands } from '../../src/sim/vehicle/drive.ts';
import { Fleet, type KeptVehicles, type Vehicle } from '../../src/sim/vehicle/fleet.ts';
import { Railway } from '../../src/sim/vehicle/railway.ts';
import { wheelSteps } from '../../src/sim/vehicle/wheels.ts';
import type { PlaceFile } from '../../src/sim/place/shape.ts';
import { cityOf } from './city.ts';
import { type Scene, sceneIn, type Told } from './crowd.ts';
import type { Landmark } from './landmarks.ts';
import { placeOf } from './places.ts';

/** Somebody in a landmark with its vehicles, its crowd and their own body, put together as `play.ts` does it, with no screen. */
export interface Drive {
  place: PlaceFile;
  fleet: Fleet;
  motoring: Motoring;
  /** Its trains, and the cab of the one that they are in. */
  rails: Rails;
  walk: Walk;
  things: Things;
  living: Living;
  scene: Scene;
  told: string[];
  noises: NoiseKind[];
  wounds: GivenWound[];
  /** Health that crashes took at once, and how often they were thrown off. */
  health: number;
  thrown: number;
  clock: Clock;
  /** Ladders and ropes that stand in the open. */
  feet: { x: number; z: number }[];
  /** So many seconds, in frames of a thirtieth. */
  play(seconds: number, hands?: Hands | (() => Hands), each?: () => void): void;
  /** Puts one of a kind there, whole, open and with its key in it, with them in it. */
  sit(kind: string, at: { x: number; z: number; turn: number }, runs?: boolean): Vehicle;
}

const STILL: Hands = { wheel: 0, pedal: 0 };

export function driveIn(name: Landmark, at: { x: number; z: number }, { kept, story = 'none', living: body = freshLiving(), ...told }: Told & { kept?: never; story?: Story; living?: KeptLiving } = {}, vehicles?: KeptVehicles): Drive {
  void kept;
  const place = placeOf(name);
  const city = cityOf(name);
  const clock: Clock = { day: 1, minute: 720 };
  const fleet = new Fleet({ place, seed: 1, map: city.map, props: city.props, under: city.under, wheels: runAll(wheelSteps(place, 1, city.map, city.doors)), story: () => story, days: () => 0, kept: vehicles });
  const railway = new Railway(place, fleet.ground, vehicles?.trains, () => fleet.all.filter((v) => v.at !== v.home).map((v) => v.at));
  const scene = sceneIn(place, { ...at, level: 0 }, { empty: true, ...told }, { ...city, map: fleet.ground.map });
  const { insides, crowd } = scene;
  const trains = createTrains({ place, insides, spread: () => null, isOpen: (d) => scene.states.isOpen(d), railway });
  Object.assign(scene.world, { trainDoors: () => trains.all(), inTrain: trains.holds, trainNow: (id: string) => railway.train(id) });
  const walk = createWalk(fleet.ground.map, { ...at, level: 0 }, undefined, insides);
  const look = defaultLook();
  const out = { told: [] as string[], noises: [] as NoiseKind[], wounds: [] as GivenWound[], health: 0, thrown: 0, feet: [] as { x: number; z: number }[] };
  const things = createThings({
    place, seed: 1, outside: fleet.ground.map, props: city.props, parked: () => fleet.all.filter((v) => v.facts.is === 'car' && v !== motoring.aboard()).map((v) => ({ id: v.id, ...v.at, variant: v.variant, home: v.home, seats: v.facts.seats })),
    insides, walk: () => walk, floorOf: (s) => s.inside?.floor ?? null, beside: () => motoring.door(), start: { carry: startingCarry(look), look }, on: { short: () => undefined, picked: () => undefined, opened: () => undefined, looks: () => undefined },
  });
  const living: Living = createLiving({
    seed: 1, start: body, clock: () => clock, walk: () => walk, things: () => things, insides, floorOf: (s) => s.inside?.floor ?? null, night: () => 0, lit: () => 0, isHunted: () => crowd.isHunted(), wakes: () => crowd.wakes(), isOpen: () => false,
    rides: () => motoring.rides() ?? rails.rides(), heldBy: () => crowd.holding.length,
    on: { news: (n: News) => void (n.say === 'woke' && out.told.push(`woke ${n.why} ${n.safe}`)), safe: () => undefined, died: () => out.told.push('died') },
  });
  const motoring: Motoring = createMotoring({
    seed: 1, place, fleet, insides, walk: () => walk, things: () => things, living: () => living, crowd: () => crowd, guard: () => 0, feet: () => out.feet, aboard: vehicles?.aboard ?? null,
    noise(kind, spot) {
      out.noises.push(kind);
      crowd.noise(kind, spot, true);
    },
    on: {
      tell: (text) => void out.told.push(text),
      hurt(wounds, health) {
        out.wounds.push(...wounds);
        out.health += health;
        living.hurts(health);
        for (const w of wounds) living.wound(w);
      },
      thrown: () => void out.thrown++,
      sounds: () => undefined, shards: () => undefined, mounts: () => undefined,
    },
  });
  const rails: Rails = createRails({
    railway, trains, insides, walk: () => walk, things: () => things, living: () => living, floorOf: (s) => s.inside?.floor ?? null, crowd: () => crowd,
    doors: { shut: (d) => void scene.states.set(d, false) },
    noise(kind, spot) {
      out.noises.push(kind);
      crowd.noise(kind, spot, true);
    },
    wheels: motoring,
    on: { tell: (text) => void out.told.push(text), sounds: () => undefined },
  });
  const drive: Drive = Object.assign(out, {
    place, fleet, motoring, rails, walk, things, living, scene, clock,
    play(seconds: number, hands: Hands | (() => Hands) = STILL, each?: () => void) {
      for (let i = 0; i < Math.round(seconds * 30); i++) {
        const dt = 1 / 30;
        const rate = living.speed();
        const goes = (by: number): void => {
          clock.minute += by * 0.6;
          if (clock.minute >= 1440) [clock.day, clock.minute] = [clock.day + 1, clock.minute - 1440];
        };
        let hurried = 0;
        if (rate > 1) for (let left = dt * rate; left > 1e-6 && living.speed() > 1; left -= STRETCH) {
          const by = Math.min(left, STRETCH);
          goes(by);
          crowd.step(by, scene.person);
          living.pass(by);
          hurried += by;
        } else goes(dt);
        if (!motoring.aboard()) {
          walk.step(dt, { dx: 0, dz: 0 });
          walk.find();
        }
        motoring.step(dt, typeof hands === 'function' ? hands() : hands, hurried);
        rails.step(dt);
        living.step(dt, false);
        things.step(dt);
        insides.settle(walk.at());
        scene.person = { at: walk.at(), speed: walk.speed(), crouched: false, hx: walk.heading().x, hz: walk.heading().z, cabin: motoring.cabin() };
        if (rate <= 1) {
          crowd.step(dt, scene.person);
          living.pass(dt);
        }
        each?.();
      }
    },
    sit(kind: string, there: { x: number; z: number; turn: number }, runs = true) {
      const v = fleet.all.find((o) => o.kind === kind) as Vehicle;
      fleet.take(v);
      fleet.change(v, { locked: false, key: 'in', battery: true, flat: 0, engine: 1, glass: 0, fuel: v.facts.tank * 0.5 });
      fleet.moves(v, { ...there, level: 0 });
      motoring.board(v, { runs });
      return v;
    },
  });
  return drive;
}
