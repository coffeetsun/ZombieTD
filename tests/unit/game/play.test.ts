import { expect, test } from 'vitest';
import { createWalk } from '../../../src/game/play.ts';
import { buildWalkMap, isFree } from '../../../src/sim/city/walk.ts';
import { parseSave } from '../../../src/sim/save/migrate.ts';
import v2Fixture from '../sim/save/fixtures/v2.json' with { type: 'json' };
import { town } from '../../helpers/places.ts';

const still = { dx: 0, dz: 0 };
const open = buildWalkMap(town({ radius: 100 }));

test('a save from before there was a person starts them on free ground, though the pin is in a hall', () => {
  const save = parseSave(v2Fixture);
  if (!save.ok || !save.value.place) throw new Error('no place');
  const map = buildWalkMap(save.value.place);
  expect(isFree(map, 0, 0, 0.3)).toBe(false);
  const walk = createWalk(map, { ...save.value.player, level: 0 });
  const { x, z } = walk.at();
  expect(isFree(map, x, z, 0.3)).toBe(true);
  expect(Math.hypot(x, z)).toBeLessThan(25);
});

test('a long frame counts as a tenth of a second', () => {
  const walk = createWalk(open, { x: 0, z: 0, level: 0 });
  walk.step(5, { dx: 0, dz: -3.6 });
  expect(walk.at().z).toBeCloseTo(-0.36, 5);
  walk.step(0.016, { dx: 1.4, dz: 0 });
  expect(walk.at().x).toBeCloseTo(0.0224, 5);
});

test('they look where they last walked, and know how fast they really go', () => {
  const walk = createWalk(open, { x: 0, z: 0, level: 0 });
  walk.step(0.1, { dx: 1.4, dz: 0 });
  expect(walk.heading()).toEqual({ x: 1, z: 0 });
  expect(walk.speed()).toBeCloseTo(1.4);
  walk.step(0.1, still);
  expect(walk.heading()).toEqual({ x: 1, z: 0 });
  expect(walk.speed()).toBe(0);
});

test('sent to a spot, they go straight there and stop, unless they are steered', () => {
  const walk = createWalk(open, { x: 0, z: 0, level: 0 });
  walk.goTo(6, -8);
  for (let i = 0; i < 100; i++) walk.step(0.05, still);
  expect(walk.at().x).toBeCloseTo(6, 1);
  expect(walk.at().z).toBeCloseTo(-8, 1);
  expect(walk.speed()).toBe(0);
  walk.goTo(0, 0);
  walk.step(0.05, { dx: 1.4, dz: 0 });
  walk.step(0.05, still);
  expect(walk.speed()).toBe(0);
});
