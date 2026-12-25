import { describe, expect, test } from 'vitest';
import { createInsides, type Insides } from '../../../src/game/insides.ts';
import { createWalk, type Walk } from '../../../src/game/walker.ts';
import { runAll } from '../../../src/core/steps.ts';
import { at as spotIn } from '../../../src/sim/building/cores.ts';
import { footOf, headOf, heightIn, moveAbout } from '../../../src/sim/building/house.ts';
import type { FloorPlan } from '../../../src/sim/building/plan.ts';
import { findRoute } from '../../../src/sim/building/route.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { propsAndMap } from '../../../src/sim/city/props.ts';
import { contains } from '../../../src/core/poly.ts';
import { isFree, type WalkMap } from '../../../src/sim/city/walk.ts';
import type { Building } from '../../../src/sim/place/shape.ts';
import { solid, square, street, town } from '../../helpers/places.ts';

const still = { dx: 0, dz: 0 };
interface World {
  insides: Insides;
  walk: Walk;
  /** Seconds of play. Calls `each` after every frame. */
  play(seconds: number, way?: { dx: number; dz: number }, each?: () => void): void;
}
function world(b: Building, start: Spot = { x: -20, z: -6, level: 0 }): World {
  const place = town({ radius: 120, buildings: [b, solid('far', [square(60, 60, 10)], 9)], streets: [street([-100, -8, 100, -8])] });
  const { map, doors } = propsAndMap(place, 1);
  const insides = createInsides(place, map, doors, 1);
  insides.settle(start);
  const walk = createWalk(map, start, undefined, insides);
  return {
    insides,
    walk,
    play(seconds, way = still, each = () => undefined) {
      for (let i = 0; i < seconds * 30; i++) {
        walk.step(1 / 30, way);
        walk.find();
        insides.settle(walk.at());
        each();
      }
    },
  };
}
const block = (height: number): Building => solid('a', [square(0, 0, 26, 18)], height, { kind: 'flats' });
const mapOf = (insides: Insides, plan: FloorPlan): WalkMap => insides.house(0)?.mapOf({ building: 0, floor: plan.floor, stair: null }) as WalkMap;
/** Well inside the largest room of any home. */
const roomSpot = (plan: FloorPlan, map: WalkMap): { x: number; z: number; id: number } => {
  const room = plan.rooms.filter((r) => ['living', 'open', 'studio'].includes(r.use)).sort((a, b) => b.area - a.area)[0];
  if (!room) throw new Error('no room');
  for (let i = 0; i < 2000; i++) {
    const xs = room.ring.filter((_, k) => k % 2 === 0);
    const zs = room.ring.filter((_, k) => k % 2 === 1);
    const [x, z] = [Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * ((i * 0.618) % 1), Math.min(...zs) + (Math.max(...zs) - Math.min(...zs)) * ((i * 0.377) % 1)];
    const deep = [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8], [0.6, 0.6], [0.6, -0.6], [-0.6, 0.6], [-0.6, -0.6]].every(([dx, dz]) => contains([room.ring, ...room.holes], x + (dx as number), z + (dz as number)));
    // Not where something stands.
    if (deep && isFree(map, x, z, 0.4)) return { x, z, id: room.id };
  }
  throw new Error('no spot');
};

test('from the street to a room on floor 2: through a door, over the hall, up a stair', () => {
  const { insides } = world(block(12));
  const house = runAll(insides.houseSteps(0));
  const plan = house?.floor(2);
  if (!house || !plan) throw new Error('no house');
  const { x, z } = roomSpot(plan, mapOf(insides, plan));
  const from: Spot = { x: -20, z: -6, level: 0 };
  const path = runAll(findRoute(insides, from, { x, z, level: 0, inside: { building: 0, floor: 2, stair: null } }));
  if (!path) throw new Error('no way');
  expect(path.reached).toBe(true);
  expect(path.points[0]).toMatchObject({ x: -20, z: -6 });
  expect(path.points.at(-1)).toMatchObject({ x, z, inside: { floor: 2, stair: null } });
  const order = path.points.map((p) => (!p.inside ? 'street' : p.inside.stair ? `stair ${p.inside.floor}` : `floor ${p.inside.floor}`));
  expect(order.filter((o, i) => o !== order[i - 1])).toEqual(['street', 'floor 0', 'stair 0', 'floor 1', 'stair 1', 'floor 2']);
  // It never jumps, and goes only up.
  for (let i = 1; i < path.points.length; i++) {
    const [a, b] = [path.points[i - 1] as Spot, path.points[i] as Spot];
    expect(heightIn(insides, b)).toBeGreaterThanOrEqual(heightIn(insides, a) - 0.06);
  }
});

test('somebody who is sent there arrives, and comes out again by the nearest door', () => {
  const { insides, walk, play } = world(block(9));
  const plan = runAll(insides.houseSteps(0))?.floor(1);
  if (!plan) throw new Error('no plan');
  const { x, z } = roomSpot(plan, mapOf(insides, plan));
  walk.send({ x, z, level: 0, inside: { building: 0, floor: 1, stair: null } });
  let before = { ...walk.at(), y: 0 };
  play(90, still, () => {
    const now = { ...walk.at(), y: heightIn(insides, walk.at()) };
    expect(Math.hypot(now.x - before.x, now.z - before.z)).toBeLessThan(0.15);
    expect(Math.abs(now.y - before.y)).toBeLessThan(0.15);
    before = now;
  });
  expect(walk.at()).toMatchObject({ inside: { building: 0, floor: 1, stair: null } });
  expect(Math.hypot(walk.at().x - x, walk.at().z - z)).toBeLessThan(0.01);
  walk.send({ x: 40, z: -5, level: 0 });
  play(90);
  expect(walk.at().inside ?? null).toBeNull();
  expect(Math.hypot(walk.at().x - 40, walk.at().z + 5)).toBeLessThan(1.5);
});

test('from a room to another building on the area map leads to its door', () => {
  const { insides, walk, play } = world(block(9));
  const core = runAll(insides.houseSteps(0))?.frame.cores[0];
  if (!core) throw new Error('no core');
  const [x, z] = headOf(core);
  walk.put({ x, z, level: 0, inside: { building: 0, floor: 1, stair: null } });
  const other = insides.doors.find((d) => d.building === 1 && d.kind === 'main');
  if (!other) throw new Error('no door');
  let reached = false;
  walk.send({ x: 65, z: 65, level: 0 }, { doorAt: () => other, found: (p) => (reached = p.reached) });
  play(60);
  expect(reached).toBe(true);
  expect(walk.at().inside ?? null).toBeNull();
  expect(Math.hypot(walk.at().x - other.x, walk.at().z - other.z)).toBeLessThan(0.7);
});

test('at a door they go in when they are told to', () => {
  const { insides, walk, play } = world(block(9));
  const door = insides.doors.find((d) => d.building === 0 && d.kind === 'main');
  if (!door) throw new Error('no door');
  walk.send({ x: door.x, z: door.z, level: 0 }, { door });
  play(30);
  expect(walk.at().inside ?? null).toBeNull();
  walk.send({ x: door.x, z: door.z, level: 0 }, { door, enter: true });
  play(10);
  expect(walk.at().inside).toMatchObject({ building: 0, floor: 0 });
});

test('the thumb goes through a door, up a stair, down again and out, just as well', () => {
  const { insides, walk, play } = world(block(9));
  const door = insides.doors.find((d) => d.building === 0 && d.kind === 'main');
  const core = runAll(insides.houseSteps(0))?.frame.cores[0];
  if (!door || !core) throw new Error('no door');
  walk.send({ x: door.x, z: door.z, level: 0 }, { door });
  play(30);
  const push = (to: readonly [number, number], seconds = 8): void => {
    for (let i = 0; i < seconds * 30; i++) {
      const { x, z } = walk.at();
      const [dx, dz] = [to[0] - x, to[1] - z];
      const far = Math.hypot(dx, dz);
      if (far < 0.1) return;
      play(1 / 30, { dx: (dx / far) * 1.4, dz: (dz / far) * 1.4 });
    }
  };
  push([door.x - door.nx * 1.5, door.z - door.nz * 1.5]);
  expect(walk.at().inside).toMatchObject({ floor: 0, stair: null });
  walk.send({ x: footOf(core)[0], z: footOf(core)[1], level: 0, inside: { building: 0, floor: 0, stair: null } });
  play(30);
  const far = core.land * 1.5 + core.run;
  push(spotIn(core, far, -core.lane / 2));
  expect(walk.at().inside?.stair).toMatchObject({ core: core.id });
  expect(heightIn(insides, walk.at())).toBeCloseTo(1.55, 1);
  push(spotIn(core, far, core.lane / 2));
  push(headOf(core));
  // Aside, off the landing: now this is floor 1.
  push(spotIn(core, core.land * 0.42, 0));
  expect(walk.at().inside).toEqual({ building: 0, floor: 1, stair: null });
  push(headOf(core));
  push(spotIn(core, far, core.lane / 2));
  expect(walk.at().inside).toMatchObject({ floor: 0, stair: { core: core.id } });
  push(spotIn(core, far, -core.lane / 2));
  push(footOf(core));
  push(spotIn(core, core.land * 0.42, 0));
  expect(walk.at().inside).toEqual({ building: 0, floor: 0, stair: null });
  walk.send({ ...{ x: door.x - door.nx, z: door.z - door.nz }, level: 0, inside: { building: 0, floor: 0, stair: null } });
  play(30);
  push([door.x + door.nx * 3, door.z + door.nz * 3]);
  expect(walk.at().inside ?? null).toBeNull();
});

test('nobody walks through walls, wherever they push', () => {
  const { insides } = world(block(9));
  const house = runAll(insides.houseSteps(0));
  const plan = house?.floor(1);
  if (!house || !plan) throw new Error('no plan');
  const { x, z, id } = roomSpot(plan, mapOf(insides, plan));
  const room = plan.rooms[id];
  const doors = plan.doors.filter((d) => d.a === id || d.b === id);
  for (let k = 0; k < 24; k++) {
    const turn = (k * Math.PI) / 12;
    let at: Spot = { x, z, level: 0, inside: { building: 0, floor: 1, stair: null } };
    for (let i = 0; i < 100; i++) at = moveAbout(insides, at, Math.cos(turn) * 0.1, Math.sin(turn) * 0.1, 0.3);
    const outside = room && !contains([room.ring, ...room.holes], at.x, at.z);
    if (outside) expect(doors.some((d) => Math.hypot(d.x - at.x, d.z - at.z) < 12)).toBe(true);
    expect(at.inside?.floor).toBe(1);
  }
});

test('three floors are there at most, and none after leaving', () => {
  const { insides, walk, play } = world(block(30));
  const house = runAll(insides.houseSteps(0));
  const plan = house?.floor(9);
  if (!plan) throw new Error('no plan');
  const { x, z } = roomSpot(plan, mapOf(insides, plan));
  const seen = new Set<number>();
  walk.send({ x, z, level: 0, inside: { building: 0, floor: 9, stair: null } }, { run: true });
  play(75, still, () => {
    const live = insides.floors();
    for (const f of live) seen.add(f.floor);
    if (!walk.at().inside) return;
    expect(live.length).toBeLessThanOrEqual(3);
    const h = insides.house(0);
    expect(h?.floors().length ?? 0).toBeLessThanOrEqual(6);
    expect(live.some((f) => f.floor === h?.looksAt(walk.at()))).toBe(true);
  });
  expect(walk.at().inside?.floor).toBe(9);
  expect(seen.size).toBe(10);
  walk.put({ x: -90, z: 40, level: 0 });
  play(0.1);
  expect(insides.floors()).toEqual([]);
  expect(insides.house(0)).toBeUndefined();
}, 60_000);

test('the floor behind the door that somebody stands at comes first, and gets more of each frame', () => {
  // Two blocks side by side. One walks past the first and then stands at the door of the second.
  const [a, b] = [solid('a', [square(0, 0, 26, 18)], 9, { kind: 'flats' }), solid('b', [square(30, 0, 26, 18)], 9, { kind: 'flats' })];
  const place = town({ radius: 120, buildings: [a, b], streets: [street([-100, -8, 100, -8])] });
  const { map, doors } = propsAndMap(place, 1);
  const [first, second] = [0, 1].map((building) => doors.find((d) => d.building === building && d.kind === 'main')) as [(typeof doors)[number], (typeof doors)[number]];
  /** A clock on which every step of the work takes a millisecond. */
  let ms = 0;
  const insides = createInsides(place, map, doors, 1, undefined, () => ms++);
  const frame = (x: number, z: number): number => {
    const from = ms;
    insides.update({ x, z, level: 0 });
    return ms - from;
  };
  const before = (d: (typeof doors)[number], off: number): [number, number] => [d.x + d.nx * off, d.z + d.nz * off];
  const ground = (building: number): boolean => insides.floors().some((f) => f.building === building && f.floor === 0);
  // Long enough to have begun with the first one.
  for (let i = 0; i < 6; i++) frame(...before(first, 5));
  expect(ground(0)).toBe(false);
  const [near, far] = [frame(...before(first, 5)), frame(...before(second, 0.6))];
  expect(far).toBeGreaterThan(near + 3);
  let frames = 0;
  for (; !ground(1) && frames < 5000; frames++) frame(...before(second, 0.6));
  expect(ground(1)).toBe(true);
  expect(ground(0)).toBe(false);
  // Nobody waits any more: the others come at the usual pace, from where they were left.
  expect(frame(...before(second, 0.6))).toBeLessThan(far);
  for (let i = 0; !ground(0) && i < 5000; i++) frame(first.x + 4, first.z - 4);
  expect(ground(0)).toBe(true);
});

test('a floor that was left while it was being made is whole when somebody comes back to it', () => {
  const place = town({ radius: 120, buildings: [block(36)], streets: [street([-100, -8, 100, -8])] });
  const { map, doors } = propsAndMap(place, 1);
  // One step of the work in each frame.
  let ms = 0;
  const insides = createInsides(place, map, doors, 1, undefined, () => (ms += 100));
  const core = runAll(insides.houseSteps(0))?.frame.cores[0];
  if (!core) throw new Error('no stairs');
  const [x, z] = headOf(core);
  const on = (floor: number): Spot => ({ x, z, level: 0, inside: { building: 0, floor, stair: null } });
  const isThere = (floor: number): boolean => insides.floors().some((f) => f.floor === floor);
  let left = 0;
  // Its plan is made and its walls are not: just then they ride away.
  while (insides.house(0)?.known(5) === undefined && left++ < 20_000) insides.update(on(4));
  expect(isThere(5)).toBe(false);
  for (let i = 0; i < 40; i++) insides.update(on(10));
  for (let i = 0; !isThere(5) && i < 20_000; i++) insides.update(on(4));
  const live = insides.floors().find((f) => f.floor === 5);
  expect(live?.things.length).toBeGreaterThan(50);
  expect(insides.house(0)?.known(5)).toBeDefined();
  expect(insides.house(0)?.mapOf({ building: 0, floor: 5, stair: null })).not.toBeNull();
}, 30_000);

describe('a hall of 5,000 m²', () => {
  const market = (): { insides: Insides; map: WalkMap; door: Insides['doors'][number] } => {
    const place = town({ radius: 200, buildings: [solid('m', [square(0, 0, 100, 52)], 5, { kind: 'supermarket', floors: [5] })], streets: [street([-100, -8, 160, -8])] });
    const { map, doors } = propsAndMap(place, 1);
    const insides = createInsides(place, map, doors, 1);
    return { insides, map, door: doors.find((d) => d.building === 0 && d.kind === 'main') as Insides['doors'][number] };
  };
  const reachOf = (insides: Insides, at: Spot, within: number): number => insides.floors().flatMap((f) => f.things).filter((p) => Math.hypot(p.x - at.x, p.z - at.z) < within).length;

  test('is there with the things around the person long before all of it is furnished', () => {
    const { insides, door } = market();
    const at: Spot = { x: door.x + door.nx, z: door.z + door.nz, level: 0 };
    let frames = 0;
    while (!insides.floors().some((f) => f.floor === 0) && frames++ < 5000) insides.update(at);
    const first = insides.floors()[0]?.things.length ?? 0;
    expect(reachOf(insides, at, 12)).toBeGreaterThan(5);
    const inside: Spot = { x: door.x - door.nx * 3, z: door.z - door.nz * 3, level: 0, inside: { building: 0, floor: 0, stair: null } };
    insides.settle(inside);
    expect(insides.floors()[0]?.things.length ?? 0).toBeGreaterThan(first * 2);
  });

  test('fills up around somebody who walks through it, and never shuts them in', () => {
    const { insides, map, door } = market();
    const out: Spot = { x: door.x + door.nx, z: door.z + door.nz, level: 0 };
    while (!insides.floors().some((f) => f.floor === 0)) insides.update(out);
    const start: Spot = { x: door.x - door.nx * 2, z: door.z - door.nz * 2, level: 0, inside: { building: 0, floor: 0, stair: null } };
    const walk = createWalk(map, start, undefined, insides);
    const goal: Spot = { ...start, x: 92, z: 30 };
    walk.send(goal, { run: true });
    let stuck = 0;
    for (let i = 0; i < 60 * 40 && (walk.busy() || i < 10); i++) {
      walk.step(1 / 60, still);
      insides.update(walk.at());
      const at = walk.at();
      const own = at.inside && insides.house(0)?.mapOf(at.inside);
      if (own && !isFree(own, at.x, at.z, 0.15)) stuck++;
    }
    expect(stuck).toBe(0);
    expect(Math.hypot(walk.at().x - goal.x, walk.at().z - goal.z)).toBeLessThan(3);
    insides.settle(walk.at());
    const before = insides.floors()[0];
    insides.update(walk.at());
    expect(insides.floors()[0]).toBe(before);
  });
});
