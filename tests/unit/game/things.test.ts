import { describe, expect, test } from 'vitest';
import { pieceOf } from '../../../src/content/furniture.ts';
import { createInsides } from '../../../src/game/insides.ts';
import { createThings, type Found, type Things } from '../../../src/game/things.ts';
import { createWalk, type Walk } from '../../../src/game/walker.ts';
import type { Placed } from '../../../src/sim/building/fit.ts';
import { freeIn } from '../../../src/sim/building/floorWalk.ts';
import type { FloorPlan } from '../../../src/sim/building/plan.ts';
import { FLOOR } from '../../../src/sim/city/mesh.ts';
import { propsAndMap } from '../../../src/sim/city/props.ts';
import type { WalkMap } from '../../../src/sim/city/walk.ts';
import type { Fallen } from '../../../src/sim/outbreak/dead.ts';
import { homeKey } from '../../../src/sim/things/keys.ts';
import { defaultLook, type Look } from '../../../src/sim/person/look.ts';
import { allOf, startingCarry } from '../../../src/sim/things/carry.ts';
import { searchable } from '../../../src/sim/things/contents.ts';
import type { Kept, Pile } from '../../../src/sim/things/stuff.ts';
import { placeOf } from '../../helpers/places.ts';
import { solid, square, street, town } from '../../helpers/places.ts';

const still = { dx: 0, dz: 0 };
interface World {
  things: Things;
  walk: Walk;
  opened: (Found | null)[];
  picked: [Pile, number][];
  looks: Look[];
  short: number;
  things_(floor: number): readonly Placed[];
  play(seconds: number, way?: { dx: number; dz: number }): void;
}
function world(kept?: Kept, dead: Fallen[] = []): World {
  const place = town({ radius: 120, buildings: [solid('a', [square(0, 0, 26, 18)], 9, { kind: 'flats' }), solid('far', [square(60, 60, 10)], 9)], streets: [street([-100, -8, 100, -8])] });
  const { map, doors, props } = propsAndMap(place, 1);
  const insides = createInsides(place, map, doors, 1);
  insides.settle({ x: 13, z: 9, level: 0, inside: { building: 0, floor: 1, stair: null } });
  const house = insides.house(0);
  const plan = house?.floor(1) as FloorPlan;
  const at = freeIn(plan, house?.mapOf({ building: 0, floor: 1, stair: null }) as WalkMap);
  const walk = createWalk(map, { ...at, level: 0, inside: { building: 0, floor: 1, stair: null } }, undefined, insides, () => things.burden());
  insides.settle(walk.at());
  const out = { opened: [] as (Found | null)[], picked: [] as [Pile, number][], looks: [] as Look[], short: 0 };
  const look = defaultLook();
  const things: Things = createThings({
    dead: () => dead, place, seed: 1, outside: map, props, insides, walk: () => walk, floorOf: (s) => s.inside?.floor ?? null, start: { carry: startingCarry(look), look, kept },
    on: { short: () => void out.short++, picked: (p, n) => void out.picked.push([p, n]), opened: (f) => void out.opened.push(f), looks: (l) => void out.looks.push(l) },
  });
  return Object.assign(out, {
    things, walk,
    things_: (floor: number) => house?.things(floor) ?? [],
    play(seconds: number, way = still) {
      for (let i = 0; i < seconds * 30; i++) {
        walk.step(1 / 30, way);
        walk.find();
        insides.settle(walk.at());
        things.step(1 / 30);
      }
    },
  });
}
/** From high above, a little to the side, onto the top of a thing on the first floor. */
const onto = (p: Placed, base: number) => ({ from: { x: p.x + 1, y: base + 12, z: p.z + 1 }, to: { x: p.x, y: base + p.y + pieceOf(p.piece).size[2], z: p.z } });
const BASE = 3 + FLOOR;
/** A piece that one can point at from above, for its container. */
const target = (w: World): Found => {
  for (const p of w.things_(1)) {
    if (!searchable(p.piece) || p.y > 0.1) continue;
    const found = w.things.pointed(onto(p, BASE), null, 1, null);
    if (found && 'containers' in found && Math.hypot(found.stand.x - w.walk.at().x, found.stand.z - w.walk.at().z) > 1.5) return found;
  }
  throw new Error('nothing to search');
};

describe('searching', () => {
  test('they walk to a piece, search it for its seconds, and it stands open; the second time at once', () => {
    const w = world();
    const found = target(w);
    w.things.go(found, false);
    let seconds = 0;
    while (!w.things.search() && seconds < 60) {
      w.play(0.1);
      seconds += 0.1;
    }
    expect(Math.hypot(w.walk.at().x - found.stand.x, w.walk.at().z - found.stand.z)).toBeLessThan(0.7);
    expect(w.opened).toEqual([]);
    w.play(1);
    expect(w.things.search()?.share).toBeGreaterThan(0.1);
    w.play(8);
    expect(w.opened).toHaveLength(1);
    expect(w.things.open()?.piece).toBe(found.piece);
    expect(w.things.stuff.isOpen(found.containers[0] as never)).toBe(true);
    w.things.stop();
    expect(w.opened.at(-1)).toBeNull();
    w.things.go(found, false);
    w.play(0.2);
    expect(w.things.open()).not.toBeNull();
  });

  test('whoever walks away stops searching, and what stood open is shut', () => {
    const w = world();
    const found = target(w);
    w.things.go(found, false);
    while (!w.things.search()) w.play(0.1);
    // Any way that is free.
    for (const way of [{ dx: 1.4, dz: 0 }, { dx: -1.4, dz: 0 }, { dx: 0, dz: 1.4 }, { dx: 0, dz: -1.4 }]) w.play(0.3, way);
    expect(w.things.search()).toBeNull();
    expect(w.opened).toEqual([]);
    w.things.go(found, false);
    w.play(25);
    expect(w.things.open()).not.toBeNull();
    for (const way of [{ dx: 1.4, dz: 0 }, { dx: -1.4, dz: 0 }, { dx: 0, dz: 1.4 }, { dx: 0, dz: -1.4 }]) w.play(0.8, way);
    expect(w.things.open()).toBeNull();
    expect(w.opened.at(-1)).toBeNull();
  });

  test('a key finds something near, and nothing in an empty street', () => {
    const w = world();
    w.walk.put(target(w).stand);
    const next = w.things.nearest();
    expect(next && 'containers' in next).toBe(true);
    w.walk.put({ x: -90, z: -4, level: 0 });
    const far = w.things.nearest();
    if (far && 'containers' in far) expect(far.piece).toBe('car');
  });
});

describe('what lies about', () => {
  test('put down it lies on that floor, a finger finds it, and they walk there and pick it up', () => {
    const w = world();
    const { place, x, z, free } = w.things.ground();
    expect(place).toBe('a:1');
    w.things.stuff.lay(place, { x, z }, { id: 'tin-beans', n: 3 }, free);
    const pile = w.things.stuff.lying(place)[0] as Pile;
    const found = w.things.pointed({ from: { x: 0, y: 30, z: 0 }, to: { x: 0, y: 29, z: 0.001 } }, null, 1, { meant: { kind: 'floor', x: pile.x + 0.1, z: pile.z }, t: 1 });
    expect(found).toEqual(pile);
    w.walk.put(target(w).stand);
    w.things.go(pile, false);
    w.play(20);
    expect(w.picked).toEqual([[pile, 3]]);
    expect(allOf(w.things.moves.carry)).toEqual([{ id: 'tin-beans', n: 3 }]);
    expect(w.things.stuff.lying(place)).toEqual([]);
  });

  test('a heavy load slows them, and what they wear is told to whoever draws them', () => {
    const w = world();
    expect(w.things.burden()).toEqual({ share: 1, runs: true });
    w.things.moves.receive({ id: 'hiking-rucksack', n: 1 });
    expect(w.looks.at(-1)?.carried).toEqual([2]);
    w.things.moves.receive({ id: 'rice-bag', n: 8 });
    expect(w.things.burden().runs).toBe(false);
    expect(w.things.burden().share).toBeLessThan(0.9);
    const { opened, lying, carry } = w.things.kept();
    expect(carry.back?.in).toEqual([{ id: 'rice-bag', n: 8 }]);
    expect([opened, lying]).toEqual([{}, {}]);
  });
});

test('a parked car is pointed at, stood beside, and has a boot and a glovebox', () => {
  const place = placeOf('levittown');
  const { map, doors, props } = propsAndMap(place, 1);
  const insides = createInsides(place, map, doors, 1);
  const cars = props.filter((p) => p.kind === 'car').slice(0, 60);
  let stood = 0;
  const walk = createWalk(map, { x: 0, z: 0, level: 0 });
  const look = defaultLook();
  const things = createThings({ place, seed: 1, outside: map, props, insides, walk: () => walk, floorOf: () => null, start: { carry: startingCarry(look), look }, on: { short() {}, picked() {}, opened() {}, looks() {} } });
  for (const car of cars) {
    const line = { from: { x: car.x + 6, y: 9, z: car.z }, to: { x: car.x, y: 0.8, z: car.z } };
    const found = things.carAt(line, 2);
    if (!found) continue;
    stood++;
    expect(found.containers.map((c) => c.piece)).toEqual(['boot', 'glove']);
    expect(Math.hypot(found.stand.x - car.x, found.stand.z - car.z)).toBeLessThan(3.6);
    // Whatever stands before it is met first.
    expect(things.carAt(line, 0.01)).toBeNull();
  }
  expect(stood).toBeGreaterThan(cars.length * 0.9);
});

test('one who was put down is gone to and searched, and the key on them says which home it is for', () => {
  const dead: Fallen[] = [];
  const w = world(undefined, dead);
  const at = w.walk.at();
  const id = (n: number): Fallen => ({ who: { id: `a/1/2/${n}`, wardrobe: 'home', old: false }, origin: { from: 'x', nth: n }, part: 'resident', at: { ...at }, hx: 1, hz: 0, up: true, since: 0 });
  // Not everybody has one on them.
  const nth = Array.from({ length: 60 }, (_, n) => n).find((n) => {
    w.things.moves.face(w.things.onDead(id(n))?.containers ?? []);
    return w.things.moves.inSource(0).some((s) => s.id === 'house-key');
  }) as number;
  w.things.moves.face([]);
  dead.push(id(nth));
  const next = w.things.nearest();
  expect(next && 'containers' in next && next.piece).toBe('pockets');
  w.things.go(next as Found, false);
  w.play(6);
  expect(w.things.open()?.piece).toBe('pockets');
  const key = w.things.moves.inSource(0).findIndex((s) => s.id === 'house-key');
  expect(w.things.moves.keyAt({ from: 'source', source: 0, at: key })).toBe(homeKey('a', 1, 2));
  expect(w.things.moves.take(0, key, 1)).toBe(1);
  expect(allOf(w.things.moves.carry).find((s) => s.id === 'house-key')?.k).toBe(homeKey('a', 1, 2));
  // It is gone from there, also when somebody looks again.
  w.things.stop();
  w.things.moves.face(w.things.onDead(dead[0] as Fallen)?.containers ?? []);
  expect(w.things.moves.inSource(0).some((s) => s.id === 'house-key')).toBe(false);
});
