import { expect, test } from 'vitest';
import { HOLDS } from '../../../../src/content/holds.ts';
import { CLIMBS } from '../../../../src/content/zombies.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { climb } from '../../../../src/sim/building/route.ts';
import { DoorStates, type HungDoor } from '../../../../src/sim/building/shutting.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import type { Placed } from '../../../../src/sim/building/furnish.ts';
import { coverInside } from '../../../../src/sim/zombie/cover.ts';
import { isSeen } from '../../../../src/sim/zombie/senses.ts';
import { freeIn } from '../../../../src/sim/building/floorWalk.ts';
import type { Happening, Stray } from '../../../../src/sim/zombie/crowd.ts';
import { flaws, sceneIn, strayAt, type Scene } from '../../../helpers/crowd.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

/** A block of flats of four floors by a street, 24 by 14 m. */
const PLACE = town({ buildings: [solid('block', [square(-12, -7, 24, 14)], 12, { kind: 'flats' })], streets: [street([-60, 14, 60, 14])], radius: 90 });
const inside = (x: number, z: number, floor: number): Spot => ({ x, z, level: 0, inside: { building: 0, floor, stair: null } });

/** The person in a home of a floor, and the plan of it. */
function home(floor: number, strays: (at: { plan: FloorPlan; front: HungDoor; scene: Scene }) => Stray[], states = new DoorStates()): { scene: Scene; plan: FloorPlan; front: HungDoor; room: Spot } {
  const first = sceneIn(PLACE, inside(0, 0, floor), { empty: true, states: new DoorStates() });
  const live = first.insides.floors().find((f) => f.floor === floor);
  if (!live) throw new Error('no such floor');
  const { plan } = live.mesh;
  const front = live.doors.filter((d) => d.kind === 'front')[0] as HungDoor;
  const way = plan.rooms[(plan.doors[front.door] as FloorPlan['doors'][number]).a]?.use === 'corridor' ? 1 : -1;
  const map = first.insides.house(0)?.mapOf({ building: 0, floor, stair: null });
  if (!map) throw new Error('no map');
  const spot = freeIn(plan, map, { x: front.x + front.nx * way * 1.6, z: front.z + front.nz * way * 1.6 });
  const room = inside(spot.x, spot.z, floor);
  const scene = sceneIn(PLACE, room, { empty: true, states, strays: strays({ plan, front, scene: first }) });
  return { scene, plan, front, room };
}
/** Before the front door, in the corridor. */
const before = (front: HungDoor, plan: FloorPlan, far: number, n = 0): Stray => {
  const way = plan.rooms[(plan.doors[front.door] as FloorPlan['doors'][number]).a]?.use === 'corridor' ? -1 : 1;
  return strayAt(n, inside(front.x + front.nx * way * far - front.nz * n * 0.7, front.z + front.nz * way * far + front.nx * n * 0.7, plan.floor), -front.nx * way, -front.nz * way);
};

test('a flat has a front door that holds, and doors between its rooms that hardly do', () => {
  const { scene } = home(1, () => []);
  const doors = scene.insides.floors().find((f) => f.floor === 1)?.doors ?? [];
  const kinds = Map.groupBy(doors, (d) => d.kind);
  expect(kinds.get('front')?.length).toBeGreaterThan(2);
  expect((kinds.get('inner')?.length ?? 0) + (kinds.get('inner-glass')?.length ?? 0)).toBeGreaterThan(3);
  expect(new Set(doors.map((d) => d.name)).size).toBe(doors.length);
  // Nothing has happened yet: every front door is shut.
  expect(kinds.get('front')?.every((d) => !scene.states.isOpen(d))).toBe(true);
  const street = scene.insides.floors().find((f) => f.floor === 0)?.doors.filter((d) => d.outer !== null) ?? [];
  expect(street.length).toBeGreaterThan(0);
  expect(street.every((d) => d.kind === 'street')).toBe(true);
});

test('through a door that is shut nobody comes, and nobody sees; through one that is open they come', () => {
  for (const open of [false, true]) {
    const states = new DoorStates();
    const { scene, front, room } = home(1, ({ plan, front: f }) => [before(f, plan, 0.8)], states);
    if (open) states.set(front, true);
    scene.play(1);
    const [b] = scene.crowd.bodies;
    if (!open) expect(b?.state).not.toBe('hunting');
    // They run about in there.
    scene.crowd.noise('run', room, true);
    scene.play(14);
    const got = Math.hypot((b?.at.x ?? 0) - room.x, (b?.at.z ?? 0) - room.z);
    if (open) {
      expect(b?.state).toBe('hunting');
      expect(got).toBeLessThan(1);
    } else {
      expect(b?.state).toBe('beating');
      expect(got).toBeGreaterThan(1.3);
      expect(states.wear(front)).toBeGreaterThan(0);
    }
  }
});

test('an inner door gives after a while, and stays broken; a front door holds for hours against three', () => {
  const states = new DoorStates();
  const { scene, front, plan, room } = home(1, ({ plan: p, front: f }) => [before(f, p, 0.8, 0), before(f, p, 0.9, 1), before(f, p, 1.4, -1)], states);
  void plan;
  const seen: Happening['what'][] = [];
  // Ten minutes of the clock on the wall are six hours of the game.
  for (let minute = 0; minute < 10; minute++) {
    for (let n = 0; n < 12; n++) {
      if (n % 6 === 0) scene.crowd.noise('run', room, true);
      scene.play(5, () => seen.push(...scene.crowd.happened.map((h) => h.what)));
    }
  }
  expect(seen.filter((w) => w === 'beat').length).toBeGreaterThan(300);
  expect(seen).not.toContain('gave');
  expect(states.isOpen(front)).toBe(false);
  expect(states.wear(front)).toBeGreaterThan(0.2);
  // The same three against a door of a room.
  const weak = { ...front, kind: 'inner' as const, name: 'weak' };
  let blows = 0;
  while (!states.hit(weak)) blows++;
  expect(blows + 1).toBe(HOLDS.inner.blows);
  expect(states.isBroken(weak)).toBe(true);
  expect(states.isOpen(weak)).toBe(true);
  expect(states.set(weak, false)).toBe(false);
  // And so it is when the game is opened again.
  const again = new DoorStates(JSON.parse(JSON.stringify(states.kept())));
  expect(again.isBroken(weak)).toBe(true);
  expect(again.wear(front)).toBeCloseTo(states.wear(front), 2);
}, 60_000);

test('three of them beat a weak door down, and come in through it', () => {
  const states = new DoorStates();
  const { scene, front, room } = home(1, ({ plan: p, front: f }) => [before(f, p, 0.8, 0), before(f, p, 0.9, 1), before(f, p, 1.4, -1)], states);
  // The door of the flat is as thin as one between two rooms.
  const door = scene.insides.floors().find((f) => f.floor === 1)?.doors.find((d) => d.name === front.name) as HungDoor;
  door.kind = 'inner';
  const gave: number[] = [];
  for (let second = 0; second < 300 && gave.length === 0; second++) {
    if (second % 20 === 0) scene.crowd.noise('run', room, true);
    scene.play(1, () => gave.push(...scene.crowd.happened.filter((h) => h.what === 'gave').map(() => second)));
  }
  // It holds for a while: long enough to go somewhere else.
  expect(gave[0]).toBeGreaterThan(12);
  expect(states.isBroken(front)).toBe(true);
  scene.play(6);
  expect(scene.crowd.bodies.some((b) => Math.hypot(b.at.x - room.x, b.at.z - room.z) < 1.1)).toBe(true);
}, 30_000);

test('up the stairs they come very slowly, one after the other, and down again', () => {
  const { scene, room } = home(1, () => []);
  // From the street, through the door that somebody left open.
  const out = Array.from({ length: 3 }, (_, n) => strayAt(n, { x: -6 + n * 1.2, z: 13, level: 0 }, 0, -1));
  const states = new DoorStates();
  const up = sceneIn(PLACE, room, { empty: true, strays: out, states });
  for (const f of up.insides.floors()) for (const d of f.doors) if (d.kind === 'street' || d.kind === 'front') states.set(d, true);
  void scene;
  const floors = new Set<number>();
  let [climbed, first] = [0, 0];
  for (let second = 0; second < 170 && up.crowd.bodies.filter((b) => b.reaches).length < 1; second++) {
    if (second % 4 === 0) up.crowd.noise('run', room, true);
    if (second % 4 === 0) for (const b of up.crowd.bodies) if (b.state === 'wandering' || b.state === 'still') b.sure = up.crowd.time;
    // Loud enough for the street as well, through a wall and a floor.
    if (second % 8 === 0) up.crowd.noise('car', room, true);
    up.play(1);
    for (const b of up.crowd.bodies) if (b.at.inside) floors.add(b.at.inside.floor);
    if (up.crowd.bodies.some((b) => b.climb)) {
      climbed++;
      first ||= second;
    }
    expect(flaws(up.crowd, up.insides).walled).toBe(0);
  }
  expect([...floors].sort()).toEqual([0, 1]);
  // At least as long as one of them needs for a floor.
  expect(climbed).toBeGreaterThan(CLIMBS * 0.8);
  expect(up.crowd.bodies.some((b) => b.at.inside?.floor === 1 && !b.climb)).toBe(true);
}, 60_000);

test('nobody is seen through the walls of a flat', () => {
  const { scene } = home(1, () => []);
  const live = scene.insides.floors().find((f) => f.floor === 1);
  if (!live) throw new Error('no floor');
  // Every wall of the plan hides whoever is behind it.
  const { plan } = live.mesh;
  let [hidden, all] = [0, 0];
  for (const w of plan.walls) {
    if (w.outer || Math.hypot(w.bx - w.ax, w.bz - w.az) < 1.5) continue;
    const [mx, mz] = [(w.ax + w.bx) / 2, (w.az + w.bz) / 2];
    const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
    const [nx, nz] = [(w.bz - w.az) / long, -(w.bx - w.ax) / long];
    if (plan.doors.some((d) => Math.hypot(d.x - mx, d.z - mz) < d.width / 2 + 0.6)) continue;
    const b = sceneIn(PLACE, inside(mx + nx * 0.5, mz + nz * 0.5, 1), { empty: true, strays: [strayAt(0, inside(mx - nx * 0.5, mz - nz * 0.5, 1), nx, nz)] });
    b.play(0.8);
    all++;
    if (b.crowd.bodies[0]?.state !== 'hunting') hidden++;
    if (all >= 6) break;
  }
  expect(all).toBeGreaterThan(3);
  expect(hidden).toBe(all);
}, 30_000);

test('behind a bed hides who crouches, and behind a wardrobe everybody', () => {
  const { scene, room } = home(1, () => []);
  const live = scene.insides.floors().find((f) => f.floor === 1);
  const map = scene.insides.house(0)?.mapOf({ building: 0, floor: 1, stair: null });
  if (!live || !map) throw new Error('no floor');
  // One thing in the way between two spots of one room, 2 m apart.
  const [a, b] = [{ x: room.x - 1, z: room.z }, { x: room.x + 1, z: room.z }];
  const seen = (piece: string, crouched: boolean): boolean => {
    const thing = { ...(live.things[0] as Placed), piece: piece as Placed['piece'], x: room.x, z: room.z, y: 0, turn: 0 };
    // Without the walls of this flat: they are asked above.
    const cover = coverInside({ ...live.mesh.plan, walls: [] }, live.frame, map, [thing], [], new DoorStates());
    return isSeen(cover, a, b, crouched);
  };
  expect([seen('bed-double', false), seen('bed-double', true)]).toEqual([true, true]);
  expect([seen('till-counter', false), seen('till-counter', true)]).toEqual([true, false]);
  expect([seen('wardrobe', false), seen('wardrobe', true)]).toEqual([false, false]);
  expect([seen('rug', false), seen('rug', true)]).toEqual([true, true]);
});

test.each(['front', 'inner-glass', 'shop'] as const)('through a door that is shut, %s, nobody is grabbed or struck; whoever sees them through it beats on it, and once it is open they are grabbed', (kind) => {
  const states = new DoorStates();
  const { scene, front, room } = home(1, ({ plan: p, front: f }) => [before(f, p, 0.45)], states);
  const door = scene.insides.floors().find((f) => f.floor === 1)?.doors.find((d) => d.name === front.name) as HungDoor;
  door.kind = kind;
  // Whoever is behind it has shut it, and stands as near as one can.
  states.set(door, true);
  states.set(door, false);
  const way = Math.sign((room.x - front.x) * front.nx + (room.z - front.z) * front.nz);
  const near = { ...room, x: front.x + front.nx * way * 0.45, z: front.z + front.nz * way * 0.45 };
  scene.stand(near);
  const [b] = scene.crowd.bodies;
  if (!b) throw new Error('nobody there');
  let blows = 0;
  scene.play(6, (n) => {
    // It knows that somebody is there.
    if (n % 60 === 0) scene.crowd.noise('run', near, true);
    blows += scene.crowd.happened.filter((h) => h.what === 'beat').length;
    expect(scene.crowd.holding).toEqual([]);
    expect(scene.crowd.isAtHand(b, 2)).toBe(false);
  });
  // Through wood it only knows that there was something.
  if (kind !== 'front') expect(blows).toBeGreaterThan(2);
  states.set(door, true);
  let held = 0;
  scene.play(8, () => (held = Math.max(held, scene.crowd.holding.length)));
  expect(held).toBe(1);
}, 30_000);

test('on a stair nobody is grabbed by one on the flight below, and by one beside them they are', () => {
  const { scene } = home(1, () => []);
  const house = scene.insides.house(0);
  const core = house?.frame.cores.find((c) => c.from <= 0 && c.to >= 3);
  if (!house || !core) throw new Error('no stair');
  const along = (from: number, share: number) => {
    const way = climb(house, core, from, from + 1);
    const at = way[Math.round((way.length - 1) * share)] as Spot;
    return { way, at };
  };
  const heldBy = (from: number): number => {
    const me = along(2, 0.5).at;
    const { way, at } = along(from, 0.5);
    const own = sceneIn(PLACE, me, { empty: true, strays: [strayAt(0, inside(at.x, at.z, from))] });
    own.stand(me);
    const b = own.crowd.bodies[0];
    if (!b) throw new Error('nobody there');
    const long = way.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.x - (way[i] as Spot).x, q.z - (way[i] as Spot).z), 0);
    Object.assign(b, { at, climb: { core, way, gone: long / 2, long, to: from + 1 }, state: 'hunting', goal: 0, act: null });
    let held = 0;
    own.play(4, () => (held = Math.max(held, own.crowd.holding.length)));
    return held;
  };
  expect(heldBy(1)).toBe(0);
  expect(heldBy(2)).toBe(1);
}, 30_000);
