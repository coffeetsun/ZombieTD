import { expect, test } from 'vitest';
import { PARTS, type Part } from '../../../../src/content/people.ts';
import { POCKETS } from '../../../../src/content/loot/pockets.ts';
import type { ThingId } from '../../../../src/content/things.ts';
import type { Region } from '../../../../src/content/regions.ts';
import { contentsOf } from '../../../../src/sim/things/contents.ts';
import { homeKey, buildingKey, lockOfKey } from '../../../../src/sim/things/keys.ts';
import { keysOf, pocketsOf } from '../../../../src/sim/things/pockets.ts';
import { print } from '../../../helpers/fingerprint.ts';

const buildings = [{ id: 'b1', kind: 'flats' }, { id: 'h1', kind: 'house' }, { id: 'o1', kind: 'office' }] as const;
const one = (id: string, part: Part | null) => ({ who: { id, wardrobe: 'street' as const, old: false }, part });
const share = (part: Part, id: ThingId, region: Region = 'europe'): number => {
  const all = Array.from({ length: 800 }, (_, n) => contentsOf(pocketsOf(one(`s1,1/${n}`, part), region, buildings), 3));
  return all.filter((l) => l.some((s) => s.id === id)).length / all.length;
};

test('whoever lived there has the key of their own home, and whoever worked there that of the building', () => {
  expect(keysOf(one('b1/3/2/0', 'resident'), buildings)).toBe(homeKey('b1', 3, 2));
  // A house is one home on all its floors.
  expect(keysOf(one('h1/1/0/1', 'resident'), buildings)).toBe(homeKey('h1', 0, 0));
  expect(keysOf(one('b1/3/on the way 2', 'resident'), buildings)).toBe('');
  expect(keysOf(one('o1/4/17', 'worker'), buildings)).toBe(buildingKey('o1'));
  expect(keysOf(one('o1/4/17', 'visitor'), buildings)).toBe('');
  expect(keysOf(one('s3,4/1', 'resident'), buildings)).toBe('');
});

test('a door key of somebody at work is for a home that nobody knows, and their card for where they worked', () => {
  const c = pocketsOf(one('o1/4/17', 'worker'), 'europe', buildings);
  expect(lockOfKey('house-key', c)).toBeUndefined();
  expect(lockOfKey('key-card', c)).toBe(buildingKey('o1'));
  expect(lockOfKey('house-key', pocketsOf(one('b1/3/2/0', 'resident'), 'europe', buildings))).toBe(homeKey('b1', 3, 2));
});

test('every part has its pockets, and what is in them is little', () => {
  expect(Object.keys(POCKETS).sort()).toEqual([...PARTS].sort());
  expect(share('resident', 'house-key')).toBeGreaterThan(0.25);
  expect(share('worker', 'phone')).toBeGreaterThan(0.2);
  for (const part of PARTS) for (let n = 0; n < 60; n++) expect(contentsOf(pocketsOf(one(`x/${n}`, part), 'japan', buildings), 1).length).toBeLessThan(9);
});

test('an officer has a gun where officers have guns', () => {
  expect(share('officer', 'pistol', 'north-america')).toBeGreaterThan(0.9);
  expect(share('officer', 'pistol', 'japan')).toBe(0);
  expect(share('passer', 'pistol', 'north-america')).toBe(0);
});

test('the same one has the same on them each time, and so it stays now that saves have it', () => {
  const of = (seed: number) => PARTS.flatMap((part) => Array.from({ length: 40 }, (_, n) => contentsOf(pocketsOf(one(`s2,${n}/${n % 7}`, part), n % 2 ? 'singapore' : 'north-america', buildings), seed)));
  expect(of(5)).toEqual(of(5));
  // Another content would change what is left on everybody who was searched: that is another rule, for new games.
  expect(print([of(1), of(2)])).toMatchInlineSnapshot(`"7d6034a30fab"`);
});
