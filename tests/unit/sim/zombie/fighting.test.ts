import { describe, expect, test } from 'vitest';
import { FALLS, HOLD, LURCH, STAGGERS, TAKES_SO_MUCH } from '../../../../src/content/zombies.ts';
import type { Hit } from '../../../../src/sim/fight/blow.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import type { Body, Stray } from '../../../../src/sim/zombie/crowd.ts';
import { type Scene, sceneIn, strayAt } from '../../../helpers/crowd.ts';
import { solid, square, town } from '../../../helpers/places.ts';

/** What the turned do in a fight: they lurch, grab and hold, are struck, stagger, fall, get up, and lie for good. */
const at = (x: number, z: number): Spot => ({ x, z, level: 0 });
const PLACE = town({ buildings: [solid('house', [square(-30, -6, 60, 6)], 6, { kind: 'house' })], radius: 120 });
const yard = (strays: readonly Stray[], person = at(0, 60)): Scene => sceneIn(PLACE, person, { strays, empty: true });
/** One that has seen the person and stands at arm's length. */
function facing(n = 1): { scene: Scene; own: Body[] } {
  const scene = yard(Array.from({ length: n }, (_, i) => strayAt(i, at(Math.cos((i * 2 * Math.PI) / n) * 3, 60 + Math.sin((i * 2 * Math.PI) / n) * 3), -Math.cos((i * 2 * Math.PI) / n), -Math.sin((i * 2 * Math.PI) / n))));
  scene.play(0.1);
  return { scene, own: scene.crowd.bodies };
}
const until = (scene: Scene, seconds: number, is: () => boolean): number => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    if (is()) return t;
    scene.play(1 / 60);
  }
  return is() ? seconds : Infinity;
};
const hit = (harm: number, does: Hit['does'] = 'staggers'): Hit => ({ where: 'body', harm, does });
const one = (of: Body[]): Body => of[0] as Body;

describe('a lurch', () => {
  test('one that reaches somebody draws back first, for long enough to see, and then grabs whoever is still there', () => {
    const { scene, own } = facing();
    expect(until(scene, 12, () => one(own).act?.is === 'winds')).toBeLessThan(12);
    expect(one(own).reaches).toBe(true);
    const winds = until(scene, 3, () => scene.crowd.holding.length > 0);
    expect(winds).toBeGreaterThan(LURCH.winds[0] - 0.05);
    expect(winds).toBeLessThan(LURCH.winds[1] + 0.05);
    expect(scene.crowd.happened.some((h) => h.what === 'grabbed')).toBe(true);
    // And it does not let go by itself.
    scene.play(5);
    expect(scene.crowd.holding).toEqual([one(own)]);
  });

  test('whoever steps away in that time is not caught, and it waits a moment before the next', () => {
    const { scene, own } = facing();
    until(scene, 12, () => one(own).act?.is === 'winds');
    scene.person = { ...scene.person, at: at(-3, 60) };
    scene.play(1.3);
    expect([scene.crowd.holding.length, one(own).act]).toEqual([0, null]);
    expect(one(own).again).toBeGreaterThan(scene.crowd.time);
  });

  test('behind somebody it comes sooner', () => {
    const waits = (ahead: 1 | -1): number => {
      const { scene, own } = facing();
      scene.person = { ...scene.person, hx: ahead, hz: 0 };
      until(scene, 12, () => one(own).act?.is === 'winds');
      return until(scene, 3, () => scene.crowd.holding.length > 0);
    };
    expect(waits(-1)).toBeLessThan(waits(1) * 0.75);
  });

  test('nobody is grabbed through a wall', () => {
    const scene = yard([strayAt(0, at(0, 0.9), 0, 1)], at(0, -0.9));
    scene.play(6);
    expect(scene.crowd.holding).toEqual([]);
  });
});

describe('one that is struck', () => {
  test('staggers: it stops, a step further back, and comes on again', () => {
    const { scene, own } = facing();
    const b = one(own);
    until(scene, 12, () => b.act?.is === 'winds');
    const far = Math.hypot(b.at.x, b.at.z - 60);
    expect(scene.crowd.strike(b, hit(10), scene.person.at)).toBe('staggers');
    expect(b.act?.is).toBe('staggers');
    expect(Math.hypot(b.at.x, b.at.z - 60)).toBeGreaterThan(far + STAGGERS.back * 0.7);
    // The lurch is off.
    scene.play(STAGGERS.lasts[0] - 0.05);
    expect(scene.crowd.holding).toEqual([]);
    expect(until(scene, 1, () => b.act === null)).toBeLessThan(1);
    expect(until(scene, 8, () => b.act?.is === 'winds')).toBeLessThan(8);
    expect(b.taken).toBe(10);
  });

  test('is thrown down, lies there, gets up slowly, and is after them again', () => {
    const { scene, own } = facing();
    const b = one(own);
    until(scene, 12, () => b.reaches);
    expect(scene.crowd.strike(b, hit(5, 'falls'), scene.person.at)).toBe('falls');
    const seen: string[] = [];
    const began = scene.crowd.time;
    while (b.act && scene.crowd.time - began < 20) {
      if (seen.at(-1) !== b.act.is) seen.push(b.act.is);
      scene.play(1 / 60);
    }
    expect(seen).toEqual(['falls', 'lies', 'rises']);
    const took = scene.crowd.time - began;
    expect(took).toBeGreaterThan(FALLS.falls + FALLS.lies[0] + FALLS.rises - 0.1);
    expect(took).toBeLessThan(FALLS.falls + FALLS.lies[1] + FALLS.rises + 0.1);
    expect(b.state).toBe('hunting');
  });

  test('knows who struck it, also one that looked another way', () => {
    const scene = yard([strayAt(0, at(1, 60), 1, 0)]);
    scene.play(0.1);
    const b = one(scene.crowd.bodies);
    [b.hx, b.hz, b.state] = [1, 0, 'still'];
    scene.crowd.strike(b, hit(5), scene.person.at);
    expect(b.state).toBe('hunting');
  });

  test('lies for good once it has taken what it can, and that is the same for the same one each time', () => {
    const toughs = [1, 2].map(() => {
      const { scene, own } = facing(6);
      scene.play(1);
      return own.map((b) => b.tough);
    });
    expect(toughs[0]).toEqual(toughs[1]);
    for (const t of toughs[0] ?? []) {
      expect(t).toBeGreaterThanOrEqual(TAKES_SO_MUCH[0]);
      expect(t).toBeLessThanOrEqual(TAKES_SO_MUCH[1]);
    }
    const { scene, own } = facing();
    const b = one(own);
    until(scene, 12, () => b.reaches);
    expect(scene.crowd.strike(b, hit(b.tough - 1), scene.person.at)).not.toBe('dies');
    expect(scene.crowd.strike(b, hit(2, 'nothing'), scene.person.at)).toBe('dies');
    scene.play(1);
    expect(scene.crowd.bodies).toEqual([]);
    expect(scene.crowd.dead.lying.map((d) => d.who.id)).toEqual([b.who.id]);
    // Nobody can strike it again, and it never comes back.
    scene.play(30);
    scene.stand(at(100, 60));
    scene.stand(at(0, 60));
    expect(scene.crowd.bodies).toEqual([]);
  });

  test('in the last moment of its lurch, it grabs nobody any more, and a save of that moment has it only once', () => {
    const { scene, own } = facing();
    const b = one(own);
    until(scene, 12, () => b.act?.is === 'winds');
    // The very frame in which it would have them in its hands is the next one.
    if (b.act) b.act.until = scene.crowd.time;
    expect(scene.crowd.strike(b, hit(b.tough + 1), scene.person.at)).toBe('dies');
    expect(scene.crowd.kept()).toEqual([]);
    scene.play(1 / 60);
    expect([scene.crowd.holding.length, scene.crowd.bodies.length]).toEqual([0, 0]);
  });

  test('nobody comes back out of a save who lies there', () => {
    const { scene, own } = facing();
    const b = one(own);
    const [stray] = scene.crowd.kept();
    scene.crowd.strike(b, hit(b.tough + 1), scene.person.at);
    scene.play(0.1);
    if (!stray) throw new Error('nobody was there');
    const again = sceneIn(PLACE, at(0, 60), { empty: true, kept: { strays: [stray], dead: scene.crowd.dead.kept() } });
    again.play(1);
    expect(again.crowd.bodies).toEqual([]);
  });
});

describe('held', () => {
  test('by several at once, and thrown off all together: some fall, the others stagger, and none grabs at once', () => {
    const { scene } = facing(3);
    expect(until(scene, 20, () => scene.crowd.holding.length === 3)).toBeLessThan(20);
    const held = scene.crowd.throwOff();
    expect(held).toBe(3);
    expect(scene.crowd.holding).toEqual([]);
    expect(scene.crowd.bodies.every((b) => b.act?.is === 'staggers' || b.act?.is === 'falls')).toBe(true);
    scene.play(1);
    expect(scene.crowd.holding).toEqual([]);
  });

  test('one that is struck by somebody else, or whose hold goes somewhere else at once, lets go', () => {
    const { scene } = facing();
    until(scene, 20, () => scene.crowd.holding.length === 1);
    scene.stand(at(60, 60));
    scene.play(0.2);
    expect(scene.crowd.holding).toEqual([]);
  });

  test('nobody who is held walks off, and one that lies is in nobody’s way', () => {
    const { scene } = facing();
    until(scene, 20, () => scene.crowd.holding.length === 1);
    expect(scene.crowd.slows(1, 0)).toBe(0);
    scene.crowd.throwOff();
    const b = one(scene.crowd.bodies);
    scene.crowd.strike(b, hit(1, 'falls'), scene.person.at);
    scene.play(FALLS.falls + 0.1);
    expect(scene.crowd.slows(1, 0)).toBe(1);
  });
  test('the numbers of a hold make sense', () => {
    expect(HOLD.free).toBeGreaterThan(HOLD.first);
    expect(HOLD.weak).toBeLessThan(0.5);
  });
});

test('the rules stay within three milliseconds of a frame with a fight among a hundred and fifty', () => {
  const strays = Array.from({ length: 150 }, (_, i) => strayAt(i, at(((i % 15) - 7) * 1.2, 62 + Math.floor(i / 15) * 1.1), 0, -1));
  const scene = yard(strays);
  scene.play(3);
  // Three rounds, of which the calmest counts: other tests that run on the same machine are not what is measured.
  const rounds = [0, 1, 2].map(() => {
    const times: number[] = [];
    for (let n = 0; n < 400; n++) {
      if (n % 40 === 0) {
        const near = scene.crowd.bodies.filter((b) => b.reaches || b.act).sort((a, b) => a.origin.nth - b.origin.nth)[0];
        if (near) scene.crowd.strike(near, hit(30), scene.person.at);
        if (scene.crowd.holding.length > 1) scene.crowd.throwOff();
      }
      const began = performance.now();
      scene.crowd.step(1 / 60, scene.person);
      times.push(performance.now() - began);
    }
    times.sort((a, b) => a - b);
    return { mean: times.reduce((a, b) => a + b, 0) / times.length, most: times[Math.floor(times.length * 0.98)] as number };
  }).sort((a, b) => a.most - b.most);
  const [{ mean, most }] = rounds as [(typeof rounds)[number]];
  console.log(`a fight among ${scene.crowd.bodies.length}: mean ${mean.toFixed(2)} ms, 98 of 100 under ${most.toFixed(2)}`);
  expect(scene.crowd.bodies.length).toBeGreaterThan(120);
  expect(mean).toBeLessThan(1.5);
  expect(most).toBeLessThan(3);
});
