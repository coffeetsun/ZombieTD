import { runAll } from '../../src/core/steps.ts';
import { createInsides, type Insides, type LiveFloor } from '../../src/game/insides.ts';
import { heldFloor } from '../../src/game/outbreak.ts';
import { createTrains } from '../../src/game/trains.ts';
import { DoorStates } from '../../src/sim/building/shutting.ts';
import type { Spot } from '../../src/sim/city/levels.ts';
import { propsAndMap } from '../../src/sim/city/props.ts';
import { KnownHomes } from '../../src/sim/outbreak/homes.ts';
import { beginSteps, type Spread } from '../../src/sim/outbreak/spread.ts';
import { storiesOf } from '../../src/sim/outbreak/story.ts';
import { defaultLook } from '../../src/sim/person/look.ts';
import type { PlaceFile } from '../../src/sim/place/shape.ts';
import type { Body, Who } from '../../src/sim/zombie/body.ts';
import { coverOutside } from '../../src/sim/zombie/cover.ts';
import { Crowd, type CrowdKept, type HeldFloor, type Someone, type Stray, type Surroundings } from '../../src/sim/zombie/crowd.ts';
import type { Air } from '../../src/sim/zombie/senses.ts';
import { cityOf } from './city.ts';
import type { Landmark } from './landmarks.ts';
import { placeOf } from './places.ts';

/** A place with its outbreak and its crowd, with no screen: what `game` puts together. */
export interface Scene {
  crowd: Crowd;
  /** What it was made of, for another crowd on the same ground. */
  world: Surroundings;
  spread: Spread;
  insides: Insides;
  states: DoorStates;
  air: Air;
  person: Someone;
  /** So many seconds go by, in frames of a sixtieth. `each` is asked after every one. */
  play(seconds: number, each?: (n: number) => void): void;
  /** The person is somewhere else at once. */
  stand(at: Spot): void;
}

export interface Told {
  strays?: readonly Stray[];
  /** Nobody but those who are put there. */
  empty?: true;
  states?: DoorStates;
  homes?: KnownHomes;
  /** What a save remembers of the crowd. */
  kept?: CrowdKept;
  /** Before anybody is looked for: the counts are changed, or the hours go by. */
  before?(spread: Spread): void;
}

const heldOf = new WeakMap<LiveFloor, HeldFloor>();
const held = (f: LiveFloor): HeldFloor => {
  const had = heldOf.get(f) ?? heldFloor(f);
  heldOf.set(f, had);
  return had;
};

export function sceneIn(place: PlaceFile, at: Spot, { strays, empty, states = new DoorStates(), homes = new KnownHomes(), kept, before }: Told = {}, city = propsAndMap(place, 1)): Scene {
  const spread = runAll(beginSteps(place, 1));
  if (empty) for (const list of [spread.turned, spread.bitten]) list.fill(0);
  before?.(spread);
  const insides = createInsides(place, city.map, city.doors, 1, undefined, undefined, { stories: (plan, frame) => storiesOf(spread, plan, frame, homes), power: () => true, left: () => [] });
  const air: Air = { night: 0, rain: 0 };
  const trains = createTrains({ place, insides, spread: () => null, isOpen: (d) => states.isOpen(d) });
  const world: Surroundings = { trainDoors: () => trains.all(), inTrain: trains.holds, ways: insides, spread, doors: states, homes, outside: coverOutside(city.map, city.props), floors: () => insides.floors().map(held), air: () => air, player: defaultLook };
  const crowd = new Crowd(world, 1, kept ?? { strays });
  const scene: Scene = {
    crowd, world, spread, insides, states, air, person: { at, speed: 0, crouched: false },
    play(seconds, each) {
      for (let n = 0; n < Math.round(seconds * 60); n++) {
        crowd.step(1 / 60, scene.person);
        each?.(n);
      }
    },
    stand(to) {
      scene.person = { ...scene.person, at: to };
      insides.settle(to);
      crowd.settle(scene.person);
    },
  };
  scene.stand(at);
  return scene;
}
export const sceneAt = (name: Landmark, at: Spot, told?: Told): Scene => sceneIn(placeOf(name), at, told, cityOf(name));

const WHO: Who = { id: 'somebody', wardrobe: 'street', old: false };
/** One of them at a spot, looking along `hx`, `hz`. */
export const strayAt = (n: number, at: Spot, hx = 1, hz = 0): Stray => ({ who: { ...WHO, id: `somebody ${n}` }, origin: { from: 'put there', nth: n }, part: null, at, hx, hz, state: 'still', after: null, knew: null });

/** Pairs that stand in each other, and those that stand in a wall. */
export function flaws(crowd: Crowd, insides: Insides, near = 0.4): { together: number; walled: number } {
  let [together, walled] = [0, 0];
  const same = (a: Body, b: Body): boolean => a.at.inside?.building === b.at.inside?.building && a.at.inside?.floor === b.at.inside?.floor && a.at.level === b.at.level;
  crowd.bodies.forEach((a, i) => {
    for (const b of crowd.bodies.slice(i + 1)) if (!a.climb && !b.climb && same(a, b) && Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z) < near) together++;
    const map = a.at.inside ? insides.house(a.at.inside.building)?.mapOf(a.at.inside) : insides.outside;
    const i2 = map ? Math.floor((a.at.z - map.originZ) / map.cell) * map.width + Math.floor((a.at.x - map.originX) / map.cell) : -1;
    if (!a.climb && map && a.at.level === 0 && (map.clear[i2] ?? -100) < 0) walled++;
  });
  return { together, walled };
}
