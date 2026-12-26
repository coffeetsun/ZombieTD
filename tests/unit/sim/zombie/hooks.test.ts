import { expect, test } from 'vitest';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import type { Stray } from '../../../../src/sim/zombie/crowd.ts';
import { sceneIn, strayAt } from '../../../helpers/crowd.ts';
import { solid, square, town } from '../../../helpers/places.ts';

/** What the steps beside this one ask of the crowd: light, a search, time that is hurried, and a sleeper. */
const at = (x: number, z: number): Spot => ({ x, z, level: 0 });
const yard = (strays: readonly Stray[], person = at(0, 60)) => sceneIn(town({ buildings: [solid('house', [square(-30, -6, 60, 6)], 6, { kind: 'house' })], radius: 120 }), person, { strays, empty: true });

test('a lamp in the dark draws whoever sees it, and none by day or behind a house', () => {
  const lamp = { x: 0, z: 2 };
  const [seesIt, behind, faroff] = [strayAt(0, at(6, 16)), strayAt(1, at(0, -12)), strayAt(2, at(0, 45))];
  for (const night of [0, 1]) {
    const scene = yard([seesIt, behind, faroff]);
    scene.air.night = night;
    scene.play(0.1);
    scene.crowd.light(lamp);
    const states = new Map(scene.crowd.bodies.map((b) => [b.who.id, b.state]));
    expect([0, 1, 2].map((n) => states.get(`somebody ${n}`) === 'drawn')).toEqual([night === 1, false, false]);
  }
});

test('who looks through cupboards is heard in the next room of the open, and not down the street', () => {
  const scene = yard([strayAt(0, at(3, 60), -1), strayAt(1, at(9, 60), 1)]);
  scene.play(0.1);
  // They have their backs to them, or it would be no question.
  for (const b of scene.crowd.bodies) [b.hx, b.hz] = [1, 0];
  scene.crowd.noise('search', at(0, 60), true);
  expect(scene.crowd.bodies.map((b) => b.state).sort()).toEqual(['drawn', 'still']);
});

test('time is not hurried while somebody is after them, and a sleeper wakes when one is close', () => {
  const scene = yard([strayAt(0, at(0, 48), 0, 1)]);
  scene.play(0.1);
  expect([scene.crowd.isHunted(), scene.crowd.wakes()]).toEqual([false, false]);
  // It looks their way, twelve metres off: they are seen, and that is near enough not to hurry.
  scene.person.speed = 1.4;
  scene.play(1.5);
  expect([scene.crowd.isHunted(), scene.crowd.wakes()]).toEqual([true, false]);
  scene.person.speed = 0;
  scene.play(6);
  expect(scene.crowd.wakes()).toBe(true);
});
