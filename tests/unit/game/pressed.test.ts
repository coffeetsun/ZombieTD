import { expect, test } from 'vitest';
import { PRESS } from '../../../src/content/zombies.ts';
import { createFighting } from '../../../src/game/fighting.ts';
import { createWalk, WALK } from '../../../src/game/walker.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { freshSkills } from '../../../src/sim/fight/blow.ts';
import { type Scene, sceneIn, strayAt } from '../../helpers/crowd.ts';
import { solid, square, town } from '../../helpers/places.ts';

/** The person among those who reach for them, on their feet as in the game: by the stick and by a tap. They have breath without end, so whoever grabs them is thrown off again. */

const PLACE = town({ buildings: [solid('house', [square(-30, -6, 60, 6)], 6, { kind: 'house' })], radius: 120 });
const HERE: Spot = { x: 0, z: 40, level: 0 };
const ring = (count: number, from = 0, to = Math.PI * 2) => Array.from({ length: count }, (_, n) => {
  const a = from + ((to - from) * n) / Math.max(1, to === from + Math.PI * 2 ? count : count - 1);
  const [x, z] = [Math.cos(a), Math.sin(a)];
  return strayAt(n, { x: x * 1.3, z: HERE.z + z * 1.3, level: 0 }, -x, -z);
});

/** Goes on for so many seconds, steered or by a tap, and says how far they got from where they were. */
function escape(scene: Scene, seconds: number, how: { steer?: { x: number; z: number }; tap?: Spot }): number {
  let toward = { x: 0, z: 1 };
  const walk = createWalk(scene.insides.outside, HERE, () => 0, scene.insides, () => ({ share: scene.crowd.slows(toward.x, toward.z), runs: false }));
  const fighting = createFighting({ crowd: () => scene.crowd, seed: 1, walk: () => walk, guard: () => 0, free: () => true, striker: () => ({ held: null, blows: 1, stamina: 1, winded: false, skills: freshSkills(), handFull: false }), on: { told: () => undefined } });
  const step = (way: { x: number; z: number } | null): void => {
    const [dx, dz] = way ? [way.x * WALK, way.z * WALK] : [0, 0];
    // As `play.ts` says it: the way they steer, or the way they face.
    toward = way ?? walk.heading();
    walk.step(1 / 60, { dx, dz });
    scene.person = { at: walk.at(), speed: walk.speed(), crouched: false };
    scene.crowd.step(1 / 60, scene.person);
    fighting.step(1 / 60, way !== null);
  };
  // They stand until those around them have come to arm's length.
  for (let n = 0; n < 150; n++) step(null);
  if (how.tap) {
    walk.send(how.tap);
    walk.find();
  }
  for (let n = 0; n < seconds * 60; n++) step(how.steer ?? null);
  const at = walk.at();
  return Math.hypot(at.x - HERE.x, at.z - HERE.z);
}

test('whoever is surrounded parts them bit by bit, and gets out in the end', () => {
  for (const count of [5, 8, 12]) {
    const scene = sceneIn(PLACE, HERE, { empty: true, strays: ring(count) });
    // Slowly: they are not through at once.
    expect(escape(scene, 3, { steer: { x: 1, z: 0 } })).toBeLessThan(1);
    expect(scene.crowd.pressing).toBeGreaterThan(3);
    const again = sceneIn(PLACE, HERE, { empty: true, strays: ring(count) });
    expect(escape(again, 40, { steer: { x: 1, z: 0 } })).toBeGreaterThan(5);
  }
}, 30_000);

test('a tap takes somebody away from those before them, as the stick does', () => {
  // Five to the east, where they look, and nobody to the west.
  const east = () => sceneIn(PLACE, HERE, { empty: true, strays: ring(5, -0.9, 0.9) });
  const [steered, tapped] = [escape(east(), 8, { steer: { x: -1, z: 0 } }), escape(east(), 8, { tap: { x: -20, z: HERE.z, level: 0 } })];
  expect(steered).toBeGreaterThan(3);
  expect(tapped).toBeGreaterThan(steered * 0.8);
}, 30_000);

test('the more there are around somebody, the slower they get on, and slowest where most of them stand', () => {
  const shares = [0, 1, 2, 3, 6].map((count) => {
    const scene = sceneIn(PLACE, HERE, { empty: true, strays: ring(count, -0.5, 0.5) });
    // Before any of them lurches.
    scene.play(2.5, () => scene.crowd.bodies.forEach((b) => (b.again = Infinity)));
    return { ahead: scene.crowd.slows(1, 0), away: scene.crowd.slows(-1, 0) };
  });
  expect(shares[0]).toEqual({ ahead: 1, away: 1 });
  for (let n = 1; n < shares.length; n++) expect(shares[n]?.away).toBeLessThan(shares[n - 1]?.away as number);
  for (const { ahead, away } of shares.slice(1)) expect(ahead).toBeLessThan(away);
  expect(shares.at(-1)?.ahead).toBe(PRESS.parts);
});
