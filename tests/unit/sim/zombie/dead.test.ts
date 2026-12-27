import { describe, expect, test } from 'vitest';
import { DEAD } from '../../../../src/content/zombies.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { Dead, type Fallen } from '../../../../src/sim/outbreak/dead.ts';
import { stretchName } from '../../../../src/sim/outbreak/gather.ts';
import { packOutbreak, unpackOutbreak } from '../../../../src/sim/outbreak/kept.ts';
import type { Body, Crowd } from '../../../../src/sim/zombie/crowd.ts';
import { type Scene, sceneIn } from '../../../helpers/crowd.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

/** Those who were put down stay where they fell, and are out of the count that they came from. */
const at = (x: number, z: number): Spot => ({ x, z, level: 0 });
const PLACE = town({ buildings: [solid('house', [square(-60, -40, 20, 10)], 6, { kind: 'house' })], streets: [street([-150, 0, 150, 0])], radius: 220 });
const HERE = at(0, 1);
/** So many of the turned on every stretch of the street. */
const full = (count: number) => (s: Scene['spread']): void => s.streets.stretches.forEach((_, i) => void (s.turned[PLACE.buildings.length + i] = count));
const kills = (crowd: Crowd, list: readonly Body[]): void => list.forEach((b) => void crowd.strike(b, { harm: 999, does: 'nothing' }, { x: b.at.x - 1, z: b.at.z }));
const nameOf = ({ origin }: Pick<Body, 'origin'>): string => `${origin.from}/${origin.nth}`;
const copy = <T>(of: T): T => JSON.parse(JSON.stringify(of));

test('forty that are put down in a street are forty fewer there after leaving and coming back, and lie where they fell after a save and a load', () => {
  const scene = sceneIn(PLACE, HERE, { empty: true, before: full(30) });
  const { crowd } = scene;
  const before = crowd.bodies.length;
  const own = [...crowd.bodies].sort((a, b) => Math.hypot(a.at.x, a.at.z) - Math.hypot(b.at.x, b.at.z)).slice(0, 40);
  const names = new Set(own.map(nameOf));
  const others = crowd.bodies.map(nameOf).filter((n) => !names.has(n)).sort();
  expect(own.length).toBe(40);
  kills(crowd, own);
  scene.play(1);
  expect(crowd.bodies.length).toBe(before - 40);
  const fell = crowd.dead.lying.map((d) => [nameOf(d), Math.round(d.at.x * 100), Math.round(d.at.z * 100)]);
  expect(fell.length).toBe(40);

  scene.stand(at(0, 200));
  expect(crowd.bodies.filter((b) => others.includes(nameOf(b))).length).toBeLessThan(others.length);
  scene.stand(HERE);
  // Nobody else is missing: the same as were there before, less those.
  expect(crowd.bodies.map(nameOf).sort()).toEqual(others);

  const kept = packOutbreak({ rule: 2, began: 0, strays: crowd.kept(), shifts: crowd.shifts, homes: {}, waiting: crowd.waiting(), dead: crowd.dead.kept() });
  const { strays, dead } = unpackOutbreak(copy(kept), {});
  const again = sceneIn(PLACE, HERE, { empty: true, before: full(30), kept: { strays, dead } });
  expect(again.crowd.dead.lying.map((d) => [nameOf(d), Math.round(d.at.x * 100), Math.round(d.at.z * 100)])).toEqual(fell);
  expect(again.crowd.bodies.length).toBe(before - 40);
  expect(again.crowd.bodies.some((b) => names.has(nameOf(b)))).toBe(false);
});

test('a shot far off calls only those who still stand', () => {
  const scene = sceneIn(PLACE, at(-140, 1), { empty: true, before: full(10) });
  const { crowd, spread } = scene;
  scene.stand(at(100, 1));
  const far = spread.streets.stretches.filter((s) => s.x > 60 && s.x < 140).map(stretchName);
  kills(crowd, crowd.bodies.filter((b) => far.includes(b.origin.from) && b.origin.nth > 1));
  const slain = new Map(far.map((name) => [name, crowd.dead.among(name, 10)]));
  expect([...slain.values()].reduce((a, b) => a + b, 0)).toBeGreaterThan(8);
  scene.stand(at(-140, 1));
  crowd.noise('shot', at(-140, 1), true);
  const all = (n: string): number => 10 + (crowd.shifts.get(n) ?? 0) - crowd.dead.among(n, 10 + (crowd.shifts.get(n) ?? 0));
  const stand = spread.streets.stretches.map(stretchName).reduce((sum, n) => sum + all(n), 0);
  const total = spread.streets.stretches.length * 10 - [...slain.values()].reduce((a, b) => a + b, 0);
  // Nobody was made or lost by the noise, but for the dead whose place in a count is taken by somebody who came.
  expect(stand).toBeLessThanOrEqual(total);
  expect(stand).toBeGreaterThan(total - 12);
});

describe('how many lie there', () => {
  const fallen = (n: number, x: number): Fallen => ({ who: { id: `w${n}`, wardrobe: 'street', old: false }, origin: { from: 's', nth: n }, part: null, at: at(x, 0), hx: 1, hz: 0, up: true, since: 0 });
  test('is limited: the oldest that nobody is near is only a stain, and still counts as dead', () => {
    const dead = new Dead();
    dead.add(fallen(0, 5), HERE);
    for (let n = 1; n <= DEAD.most; n++) dead.add(fallen(n, 100 + n), HERE);
    expect(dead.lying.length).toBe(DEAD.most);
    expect(dead.lying[0]?.who.id).toBe('w0');
    expect(dead.lying.some((d) => d.who.id === 'w1')).toBe(false);
    expect(dead.stains).toHaveLength(1);
    expect(dead.stains[0]?.x).toBeCloseTo(101.9);
    expect(dead.among('s', 1000)).toBe(DEAD.most + 1);
    expect(dead.isSlain({ from: 's', nth: 1 })).toBe(true);
    for (let n = 1000; n < 1000 + DEAD.stains + 20; n++) dead.add(fallen(n, 100), HERE);
    expect([dead.lying.length, dead.stains.length]).toEqual([DEAD.most, DEAD.stains]);
  });

  test('two hundred of them cost a save little', () => {
    const dead = new Dead();
    for (let n = 0; n < 200; n++) dead.add({ ...fallen(n, n * 0.37), who: { id: `s12,-7/${n}`, wardrobe: 'street', old: false }, origin: { from: 's12,-7', nth: n } }, HERE);
    const size = JSON.stringify(packOutbreak({ rule: 2, began: 0, strays: [], shifts: new Map(), homes: {}, waiting: {}, dead: dead.kept() })).length;
    console.log(`two hundred dead: ${(size / 1000).toFixed(1)} KB`);
    expect(size).toBeLessThan(16_000);
  });
});
