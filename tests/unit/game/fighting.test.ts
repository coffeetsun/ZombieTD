import { describe, expect, test } from 'vitest';
import { GOES, SHOVE } from '../../../src/content/weapons.ts';
import { createFighting, type Fighting } from '../../../src/game/fighting.ts';
import { createWalk, RUN, type Walk, WALK } from '../../../src/game/walker.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { freshSkills } from '../../../src/sim/fight/blow.ts';
import type { Told } from '../../../src/sim/fight/fight.ts';
import type { Body, Stray } from '../../../src/sim/zombie/crowd.ts';
import { type Scene, sceneIn, strayAt } from '../../helpers/crowd.ts';
import { solid, square, town } from '../../helpers/places.ts';

/** Where the person goes in a fight, on their feet as in the game and with no screen. */

const PLACE = town({ buildings: [solid('house', [square(-30, -6, 60, 6)], 6, { kind: 'house' })], radius: 120 });
const HERE: Spot = { x: 0, z: 40, level: 0 };
/** Metres from which bare hands begin at most: one that has seen them comes a little nearer until it lands. */
const NEAR = SHOVE.reach + 0.45;
const [FRAME, NOBODY] = [1 / 60, { x: 0, z: 0 }];

interface Ring {
  scene: Scene;
  walk: Walk;
  fighting: Fighting;
  told: Told[];
  stopped: string[];
  /** So many seconds, or until it is so. */
  play(seconds: number, until?: () => boolean, steer?: { x: number; z: number }): number;
  far(b: Body): number;
}
function ringWith(strays: Stray[], { shut = () => false, held = null }: { shut?: () => boolean; held?: 'baseball-bat' | null } = {}): Ring {
  const scene = sceneIn(PLACE, HERE, { empty: true, strays });
  const walk = createWalk(scene.insides.outside, HERE, () => 0, scene.insides);
  const [told, stopped]: [Told[], string[]] = [[], []];
  const fighting = createFighting({
    crowd: () => scene.crowd, seed: 1, walk: () => walk, guard: () => 0, free: () => true, isShutAhead: shut,
    striker: () => ({ held: held && { id: held, n: 1 }, blows: 1, stamina: 1, winded: false, skills: freshSkills(), handFull: false }),
    on: { told: (one) => told.push(one), stopped: (why) => stopped.push(why) },
  });
  const ring: Ring = {
    scene, walk, fighting, told, stopped,
    play(seconds, until = () => false, steer = NOBODY) {
      let n = 0;
      for (; n < seconds * 60 && !until(); n++) {
        walk.step(FRAME, { dx: steer.x * WALK, dz: steer.z * WALK });
        scene.person = { at: walk.at(), speed: walk.speed(), crouched: false };
        scene.crowd.step(FRAME, scene.person);
        fighting.step(FRAME, steer !== NOBODY);
      }
      return n * FRAME;
    },
    far: (b) => Math.hypot(b.at.x - walk.at().x, b.at.z - walk.at().z),
  };
  return ring;
}
/** One that looks away and stands for good, as those do who have noticed nobody. */
const away = (n: number, x: number, z: number): Stray => strayAt(n, { x, z, level: 0 }, Math.sign(x) || 1, 0);
const bodyAt = (r: Ring, x: number): Body => r.scene.crowd.bodies.reduce((a, b) => (Math.abs(b.at.x - x) < Math.abs(a.at.x - x) ? b : a));

describe('sent at one of them', () => {
  test('they go there, stop where they reach it, look at it and strike', () => {
    const r = ringWith([away(1, 7, 40)]);
    const foe = bodyAt(r, 7);
    r.fighting.send(foe);
    r.play(20, () => r.told.some((t) => t.what === 'swings'));
    expect(r.told.some((t) => t.what === 'swings')).toBe(true);
    expect(r.far(foe)).toBeLessThan(NEAR);
    // Not in each other either.
    expect(r.far(foe)).toBeGreaterThan(0.5);
    expect(r.walk.speed()).toBe(0);
    expect(r.walk.heading().x).toBeGreaterThan(0.9);
  });

  test('a long weapon strikes from further off', () => {
    const farOf = (held: 'baseball-bat' | null): number => {
      const r = ringWith([away(1, 6, 40)], { held });
      const foe = bodyAt(r, 6);
      r.fighting.send(foe);
      r.play(20, () => r.told.some((t) => t.what === 'swings'));
      return r.far(foe);
    };
    expect(farOf('baseball-bat')).toBeGreaterThan(farOf(null) + 0.1);
  });

  test('they fight by themselves until it lies for good, and then stand where they are', () => {
    const r = ringWith([away(1, 5, 40)], { held: 'baseball-bat' });
    r.fighting.send(bodyAt(r, 5));
    r.play(60, () => r.fighting.target() === null);
    const at = r.walk.at();
    r.play(2);
    expect(r.walk.at()).toMatchObject({ x: at.x, z: at.z });
    expect(r.scene.crowd.bodies).toHaveLength(0);
    expect(r.scene.crowd.dead.lying).toHaveLength(1);
  });

  test('sent in a hurry they run', () => {
    const secondsWith = (run: boolean): number => {
      const r = ringWith([away(1, 16, 40)]);
      const foe = bodyAt(r, 16);
      r.fighting.send(foe, run);
      return r.play(30, () => r.far(foe) < 3);
    };
    expect(secondsWith(true)).toBeLessThan(secondsWith(false) * ((WALK / RUN) * 1.4));
  });
});

test('the one that comes at them is waited for, not run into', () => {
  const r = ringWith([strayAt(1, { x: GOES.waits + 2, z: 40, level: 0 }, -1, 0)], { held: 'baseball-bat' });
  r.scene.crowd.noise('glass', HERE, true);
  r.play(12, () => r.scene.crowd.bodies[0]?.state === 'hunting' && r.far(r.scene.crowd.bodies[0]) < GOES.waits);
  const [foe, at] = [r.scene.crowd.bodies[0] as Body, r.walk.at()];
  expect(foe.state).toBe('hunting');
  r.fighting.send(foe);
  r.play(3, () => r.told.some((t) => t.what === 'swings'));
  expect(r.told.some((t) => t.what === 'swings')).toBe(true);
  expect(Math.hypot(r.walk.at().x - at.x, r.walk.at().z - at.z)).toBeLessThan(0.3);
});

test('the stick breaks it off, and so does being sent at nobody', () => {
  for (const how of ['stick', 'nobody'] as const) {
    const r = ringWith([away(1, 8, 40)]);
    r.fighting.send(bodyAt(r, 8));
    r.play(1);
    expect(r.walk.busy()).toBe(true);
    if (how === 'stick') r.play(0.5, undefined, { x: -1, z: 0 });
    else r.fighting.send(null);
    expect(r.fighting.target()).toBeNull();
    const n = r.told.length;
    r.play(3);
    expect(r.told.slice(n).filter((t) => t.what === 'swings')).toEqual([]);
  }
});

test('sent at another one, they leave the first', () => {
  const r = ringWith([away(1, 5, 40), away(2, -5, 40)]);
  const [first, second] = [bodyAt(r, 5), bodyAt(r, -5)];
  r.fighting.send(first);
  r.play(1.5);
  expect(r.far(first)).toBeLessThan(4);
  r.fighting.send(second);
  expect(r.fighting.target()).toBe(second);
  r.play(20, () => r.told.some((t) => t.what === 'swings'));
  expect(r.far(second)).toBeLessThan(NEAR);
  expect(first.taken).toBe(0);
});

test('a door that is shut between them ends it before the door, and it is said once', () => {
  let shut = false;
  const r = ringWith([away(1, 12, 40)], { shut: () => shut });
  r.fighting.send(bodyAt(r, 12));
  r.play(2);
  expect(r.stopped).toEqual([]);
  shut = true;
  const at = r.walk.at();
  r.play(3);
  expect(r.stopped).toEqual(['door']);
  expect(r.fighting.target()).toBeNull();
  expect(Math.hypot(r.walk.at().x - at.x, r.walk.at().z - at.z)).toBeLessThan(0.1);
});

test('near by with no way there, they say so soon and stop trying', () => {
  // On the roof of a car, as it were: seen, and out of reach.
  const r = ringWith([away(1, 3, 40)]);
  const foe = bodyAt(r, 3);
  r.fighting.send(foe);
  const send = r.walk.send.bind(r.walk);
  r.walk.send = (_, more) => {
    send({ x: r.walk.at().x, z: r.walk.at().z, level: 0 });
    more?.found?.({ reached: false } as never);
  };
  r.play(4);
  expect(r.stopped).toEqual(['way']);
  expect(r.fighting.target()).toBeNull();
});

test('nobody is there any more: they stop, and nothing breaks', () => {
  const r = ringWith([away(1, 12, 40)]);
  r.fighting.send(bodyAt(r, 12));
  r.play(1);
  r.scene.crowd.bodies.length = 0;
  r.play(1);
  expect(r.fighting.target()).toBeNull();
  expect(r.walk.busy()).toBe(false);
  expect(r.fighting.doing()).toBeNull();
});
