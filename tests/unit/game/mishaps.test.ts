import { expect, test } from 'vitest';
import { createMishaps, type MishapsOf } from '../../../src/game/mishaps.ts';
import { createWalk, type Walk } from '../../../src/game/walker.ts';
import { freshBody } from '../../../src/sim/body/body.ts';
import type { GivenWound } from '../../../src/sim/body/wounds.ts';
import { DoorStates, type HungDoor } from '../../../src/sim/building/shutting.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { brokenPanes, isOnGlass, shardsAt } from '../../../src/sim/outbreak/aftermath.ts';
import { climb } from '../../../src/sim/building/route.ts';
import { sceneIn } from '../../helpers/crowd.ts';
import { solid, square, street, town } from '../../helpers/places.ts';

const PLACE = town({ buildings: [solid('block', [square(-12, -7, 24, 14)], 12, { kind: 'flats' })], streets: [street([-60, 14, 60, 14])], radius: 90 });
const scene = sceneIn(PLACE, { x: 0, z: 20, level: 0 }, { empty: true });

interface Trial {
  walk: Walk;
  mishaps: ReturnType<typeof createMishaps>;
  told: string[];
}
function trial(seed: number, at: Spot, more: Partial<MishapsOf> = {}): Trial {
  const walk = createWalk(scene.insides.outside, at, () => 0, scene.insides);
  walk.put(at);
  const told: string[] = [];
  const mishaps = createMishaps({
    seed, ways: scene.insides, walk: () => walk, body: freshBody, crouched: () => false, carried: () => false,
    outbreak: { isOnGlass: () => false, paneAt: () => null }, guard: () => 0,
    on: { wound: (one: GivenWound, by) => void told.push(`${by} ${one.kind}`), fell: () => void told.push('fell') },
    ...more,
  });
  return { walk, mishaps, told };
}

test('glass lies where a pane was beaten in, on both sides of it or inside, and nowhere else', () => {
  const door: HungDoor = { name: 'a door', door: 0, outer: 0, kind: 'shop', x: 5, z: 7, nx: 0, nz: 1, width: 1.8, found: false };
  const steel = { ...door, name: 'steel', kind: 'steel' as const };
  const states = new DoorStates();
  expect(brokenPanes([door, steel], states)).toEqual([]);
  while (!states.hit(door, 10));
  while (!states.hit(steel, 100));
  expect(brokenPanes([door, steel], states)).toEqual([door]);
  const inside = shardsAt(door, -1);
  expect(inside.length).toBe(2);
  expect(inside.every((p) => p.z < 7 && Math.abs(p.x - 5) < 0.9)).toBe(true);
  expect(shardsAt(door, -1)).toEqual(inside);
  expect([isOnGlass(inside, { x: 5.4, z: 6.5 }), isOnGlass(inside, { x: 5.4, z: 7.6 }), isOnGlass(inside, { x: 9, z: 6.5 })]).toEqual([true, false, false]);
});

test('whoever runs over glass is cut now and then; whoever is put somewhere, or carried, is not', () => {
  const count = (how: (t: Trial) => void, more: Partial<MishapsOf> = {}): number => {
    let n = 0;
    for (let seed = 0; seed < 60; seed++) {
      const t = trial(seed, { x: -20, z: 25, level: 0 }, { outbreak: { isOnGlass: ({ x }) => x > -18 && x < -15, paneAt: () => null }, ...more });
      how(t);
      n += t.told.filter((o) => o.startsWith('glass')).length;
    }
    return n;
  };
  const runs = (t: Trial): void => {
    for (let k = 0; k < 120; k++) {
      t.walk.step(1 / 60, { dx: 3.6, dz: 0 });
      t.mishaps.step(1 / 60);
    }
  };
  expect(count(runs)).toBeGreaterThan(12);
  expect(count(runs, { carried: () => true })).toBe(0);
  expect(count((t) => {
    t.walk.put({ x: -16, z: 25, level: 0 });
    t.mishaps.step(1 / 60);
  })).toBe(0);
});

test('somebody who runs up a stair out of breath may fall, lies there for a moment, and nobody falls who has breath', () => {
  const inside = { building: 0, floor: 1, stair: null };
  scene.insides.settle({ x: 0, z: 0, level: 0, inside });
  const house = scene.insides.house(0);
  const core = house?.frame.cores[0];
  if (!house || !core) throw new Error('no stair');
  const way = climb(house, core, 1, 2);
  const falls = (stamina: number): number => {
    let n = 0;
    for (let seed = 0; seed < 150; seed++) {
      const t = trial(seed, way[0] as Spot, { body: () => ({ ...freshBody(), stamina }) });
      for (const to of way.slice(1)) {
        for (let k = 0; k < 400 && Math.hypot(to.x - t.walk.at().x, to.z - t.walk.at().z) > 0.06 && t.told.length === 0; k++) {
          const [dx, dz] = [to.x - t.walk.at().x, to.z - t.walk.at().z];
          const long = Math.hypot(dx, dz);
          t.walk.step(1 / 60, { dx: (dx / long) * 3, dz: (dz / long) * 3 });
          t.mishaps.step(1 / 60);
        }
      }
      if (!t.told.includes('fell')) continue;
      n++;
      expect(t.told.length).toBeGreaterThan(1);
      expect(t.mishaps.isDown()).toBe(true);
      t.mishaps.step(3);
      expect(t.mishaps.isDown()).toBe(false);
    }
    return n;
  };
  expect(falls(1)).toBe(0);
  expect(falls(0.1)).toBeGreaterThan(5);
});
