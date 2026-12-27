import { describe, expect, test } from 'vitest';
import type { ThingId } from '../../../../src/content/things.ts';
import { HOLD } from '../../../../src/content/zombies.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { freshSkills } from '../../../../src/sim/fight/blow.ts';
import { Fight, type Me, type Told } from '../../../../src/sim/fight/fight.ts';
import type { Stray } from '../../../../src/sim/zombie/crowd.ts';
import { type Scene, sceneIn, strayAt } from '../../../helpers/crowd.ts';
import { solid, square, town } from '../../../helpers/places.ts';

/** The person's side: striking whom they were sent to, shoving one off, being held, and what it costs. They step after it over open ground, as `game` lets them. */
const at = (x: number, z: number): Spot => ({ x, z, level: 0 });
const PLACE = town({ buildings: [solid('house', [square(-30, -6, 60, 6)], 6, { kind: 'house' })], radius: 120 });

interface Ring {
  scene: Scene;
  fight: Fight;
  me: Me;
  told: Told[];
  /** Seconds go by; what is told changes breath and what is in the hand, as in the game. */
  play(seconds: number, until?: () => boolean): number;
}
function ring(strays: readonly Stray[], held: ThingId | null = null, more: Partial<Me['striker']> = {}, seed = 1): Ring {
  const scene = sceneIn(PLACE, at(0, 60), { strays, empty: true });
  const me: Me = { at: at(0, 60), heading: { x: 1, z: 0 }, striker: { held: held && { id: held, n: 1 }, blows: 1, stamina: 1, winded: false, skills: freshSkills(), handFull: false, ...more }, guard: () => 0, free: true };
  const fight = new Fight(scene.crowd, seed);
  const told: Told[] = [];
  const play: Ring['play'] = (seconds, until) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      if (until?.()) return t;
      const { target } = fight;
      if (target) {
        const [dx, dz] = [target.at.x - me.at.x, target.at.z - me.at.z];
        me.heading = { x: dx, z: dz };
        const step = scene.crowd.holding.length > 0 ? 0 : Math.min(1.4 / 60, Math.max(0, fight.gap(me.at, me.striker.held) + 0.06));
        me.at = at(me.at.x + (dx / Math.hypot(dx, dz)) * step, me.at.z + (dz / Math.hypot(dx, dz)) * step);
      }
      const long = Math.hypot(me.heading.x, me.heading.z) || 1;
      me.heading = { x: me.heading.x / long, z: me.heading.z / long };
      scene.person = { ...scene.person, at: me.at, hx: me.heading.x, hz: me.heading.z };
      scene.crowd.step(1 / 60, scene.person);
      for (const one of fight.step(1 / 60, me)) {
        told.push(one);
        const s = me.striker;
        if (one.what === 'breath') me.striker = { ...s, stamina: Math.max(0, s.stamina - one.by), winded: s.stamina - one.by <= 0 };
        if (one.what === 'worn') me.striker = { ...me.striker, held: one.held };
      }
    }
    return Infinity;
  };
  return { scene, fight, me, told, play };
}
const alone = (): Stray[] => [strayAt(0, at(2.5, 60), -1, 0)];
const kinds = (told: readonly Told[]): Set<string> => new Set(told.map((o) => o.what));

describe('sent at one of them', () => {
  test('they strike blow after blow by themselves until it lies for good, and then stand still', () => {
    const { scene, fight, told, play } = ring(alone(), 'baseball-bat');
    play(0.2);
    fight.send(scene.crowd.bodies[0] ?? null);
    expect(play(60, () => told.some((o) => o.what === 'done'))).toBeLessThan(40);
    expect(scene.crowd.dead.lying.length).toBe(1);
    expect(fight.target).toBeNull();
    const blows = told.filter((o) => o.what === 'swings').length;
    expect(blows).toBeGreaterThan(1);
    expect(kinds(told).has('worn')).toBe(true);
    expect(told.filter((o) => o.what === 'learns').length).toBe(told.filter((o) => o.what === 'lands').length);
    play(3);
    expect(told.filter((o) => o.what === 'swings').length).toBe(blows);
  });

  test('nothing is struck that is out of reach, and how far they still have to go is known', () => {
    const { scene, fight, told, play } = ring([strayAt(0, at(6, 60), 1, 0)], 'crowbar');
    play(0.1);
    fight.send(scene.crowd.bodies[0] ?? null);
    const gap = fight.gap(at(0, 60));
    expect(gap).toBeGreaterThan(4);
    play(0.5);
    expect(kinds(told).has('swings')).toBe(false);
  });

  test('with bare hands they shove one that stands and kick one that lies', () => {
    const { scene, fight, told, play } = ring(alone());
    play(0.2);
    fight.send(scene.crowd.bodies[0] ?? null);
    play(45, () => told.some((o) => o.what === 'swings' && o.how === 'kick'));
    const hows = told.flatMap((o) => (o.what === 'swings' ? [o.how] : []));
    expect(hows[0]).toBe('shove');
    expect(hows).toContain('kick');
    expect(hows).not.toContain('blow');
  });

  test('called off, or not free to fight, they strike no more', () => {
    const { scene, fight, me, told, play } = ring(alone(), 'crowbar');
    play(0.2);
    fight.send(scene.crowd.bodies[0] ?? null);
    play(20, () => told.some((o) => o.what === 'swings'));
    fight.send(null);
    const before = told.filter((o) => o.what === 'swings' && o.how === 'blow').length;
    me.free = false;
    play(2);
    expect(told.filter((o) => o.what === 'swings' && o.how === 'blow').length).toBe(before);
  });

  test('the same moves on the same seed are the same fight', () => {
    const story = (seed: number): string => {
      const { scene, fight, told, play } = ring(alone(), 'kitchen-knife', {}, seed);
      play(0.2);
      fight.send(scene.crowd.bodies[0] ?? null);
      play(25);
      return JSON.stringify(told.map((o) => [o.what, 'takes' in o ? o.takes : 0, 'hit' in o ? o.hit : 0]));
    };
    expect(story(3)).toBe(story(3));
    expect(story(3)).not.toBe(story(4));
  });
});

describe('with nobody chosen', () => {
  test('the first one that reaches is shoved off once, by themselves, and no more', () => {
    const { scene, told, play } = ring(alone());
    play(30, () => scene.crowd.holding.length > 0);
    expect(told.filter((o) => o.what === 'swings').map((o) => (o.what === 'swings' ? o.how : ''))).toEqual(['shove']);
    expect(scene.crowd.holding.length).toBe(1);
  });

  test('that shove lands although they steer, which says in every frame that nobody is chosen', () => {
    const { fight, told, play } = ring(alone());
    const ends = (o: Told): boolean => o.what === 'lands' || o.what === 'misses' || o.what === 'held';
    play(30, () => {
      fight.send(null);
      return told.some(ends);
    });
    expect(told.filter((o) => o.what === 'swings' || ends(o)).map((o) => o.what)).toEqual(['swings', 'lands']);
  });
});

test('a bottle that breaks and a blade that slips from a tired hand cut the one who holds them, now and then', () => {
  const hurt = (held: ThingId, striker: Partial<Me['striker']>): { by: string[]; places: Set<string> } => {
    const by: string[] = [];
    const places = new Set<string>();
    for (let seed = 0; seed < 160; seed++) {
      const { scene, fight, told, play } = ring(alone(), held, striker, seed);
      play(0.2);
      fight.send(scene.crowd.bodies[0] ?? null);
      play(6, () => told.some((o) => o.what === 'lands' || o.what === 'held'));
      for (const o of told) if (o.what === 'wound' && typeof o.by === 'string') [by.push(o.by), places.add(o.wound.place)];
    }
    return { by, places };
  };
  const bottle = hurt('beer-bottle', {});
  expect(new Set(bottle.by)).toEqual(new Set(['broke']));
  expect(bottle.by.length).toBeGreaterThan(10);
  expect(bottle.by.length).toBeLessThan(55);
  expect([...bottle.places].every((p) => p.startsWith('hand'))).toBe(true);
  expect(hurt('kitchen-knife', {}).by).toEqual([]);
  expect(new Set(hurt('kitchen-knife', { stamina: 0, winded: true }).by)).toEqual(new Set(['slip']));
}, 60_000);

describe('held', () => {
  test('they get free by themselves at a cost of breath, later when there are more of them, and later still without breath', () => {
    const frees = (count: number, striker: Partial<Me['striker']> = {}): number => {
      const all = Array.from({ length: count }, (_, i) => strayAt(i, at(Math.cos(i * 1.2) * 1.4, 60 + Math.sin(i * 1.2) * 1.4), -Math.cos(i * 1.2), -Math.sin(i * 1.2)));
      const { scene, me, told, play } = ring(all, null, striker);
      // Nobody has a hand free to shove with until they are all on them.
      me.free = false;
      play(30, () => scene.crowd.holding.length === count);
      const began = told.length;
      const took = play(60, () => told.slice(began).some((o) => o.what === 'freed'));
      expect(told.some((o) => o.what === 'breath')).toBe(true);
      return took;
    };
    const [one, three, spent] = [frees(1), frees(3), frees(1, { stamina: 0, winded: true })];
    expect(one).toBeLessThan(HOLD.free * 1.3);
    expect(three).toBeGreaterThan(one * 1.4);
    expect(spent).toBeGreaterThan(one * 2.5);
  });

  test('meanwhile each of them may bite or scratch; what they wear turns some of it into a bruise', () => {
    const wounds = (guard: number): string[] => Array.from({ length: 40 }, (_, seed) => {
      const { me, told, play } = ring([0, 1, 2].map((i) => strayAt(i, at(Math.cos(i * 2) * 1.4, 60 + Math.sin(i * 2) * 1.4), -Math.cos(i * 2), -Math.sin(i * 2))), null, { stamina: 0.1 }, seed);
      me.guard = () => guard;
      play(12);
      return told.flatMap((o) => (o.what === 'wound' ? [o.wound.kind] : []));
    }).flat();
    const [bare, thick] = [wounds(0), wounds(0.8)];
    expect(bare.filter((k) => k === 'bite').length).toBeGreaterThan(20);
    expect(bare.filter((k) => k === 'scratch').length).toBeGreaterThan(20);
    expect(thick.filter((k) => k === 'bite').length).toBeLessThan(bare.filter((k) => k === 'bite').length * 0.45);
    expect(thick.filter((k) => k === 'bruise').length).toBeGreaterThan(bare.filter((k) => k === 'bruise').length);
  }, 30_000);

  test('nails tear more often into somebody who is held by several than by one, and now and then deep', () => {
    const kinds_ = (count: number, times: number): string[] => Array.from({ length: times }, (_, seed) => {
      const { me, told, play } = ring(Array.from({ length: count }, (_o, i) => strayAt(i, at(Math.cos(i * 2) * 1.4, 60 + Math.sin(i * 2) * 1.4), -Math.cos(i * 2), -Math.sin(i * 2))), null, { stamina: count === 1 ? 1 : 0.1 }, seed);
      me.guard = () => 0;
      play(12);
      return told.flatMap((o) => (o.what === 'wound' ? [o.wound.kind] : []));
    }).flat();
    const [one, three] = [kinds_(1, 260), kinds_(3, 60)];
    const torn = (all: string[]): number => all.filter((k) => k === 'cut' || k === 'deep').length / Math.max(1, all.filter((k) => k !== 'bite').length);
    expect(torn(three)).toBeGreaterThan(0.09);
    expect(torn(three)).toBeLessThan(0.28);
    expect(torn(one)).toBeLessThan(torn(three) * 0.6);
    expect(three).toContain('deep');
    expect(one).not.toContain('deep');
  }, 30_000);

  test('by three with no breath left somebody goes down under them', () => {
    const { told, play } = ring([0, 1, 2].map((i) => strayAt(i, at(Math.cos(i * 2) * 1.4, 60 + Math.sin(i * 2) * 1.4), -Math.cos(i * 2), -Math.sin(i * 2))), null, { stamina: 0, winded: true });
    play(20);
    expect(told.filter((o) => o.what === 'hurt').reduce((s, o) => s + (o.what === 'hurt' ? o.by : 0), 0)).toBeGreaterThan(0.1);
  });
});
