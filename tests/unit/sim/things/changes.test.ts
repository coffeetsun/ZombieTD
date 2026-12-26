import { describe, expect, test } from 'vitest';
import { THING_IDS, THINGS } from '../../../../src/content/things.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { type Change, changeOf, changed } from '../../../../src/sim/things/changes.ts';
import { createStuff, type Pile } from '../../../../src/sim/things/stuff.ts';
import { type Container, contentsOf } from '../../../../src/sim/things/contents.ts';
import { keyOf, type Stack } from '../../../../src/sim/things/stack.ts';

const tally = (list: readonly Stack[]): Record<string, number> => Object.fromEntries(list.filter((s) => !s.in?.length).map((s) => [keyOf(s), s.n] as const).sort());
const beans: Stack[] = [{ id: 'tin-beans', n: 3 }, { id: 't-shirt', n: 1, v: 204 }, { id: 'pen', n: 5 }];

describe('what is kept of a container', () => {
  test('one that was only looked into, and one that was emptied, are a single figure', () => {
    expect(changeOf(beans, beans)).toBe(0);
    expect(changeOf(beans, [])).toBe(1);
    expect(changed(beans, 0)).toEqual(beans);
    expect(changed(beans, 1)).toEqual([]);
    expect(changeOf([], [])).toBe(0);
  });

  test('otherwise what was taken and what was put there', () => {
    const now: Stack[] = [{ id: 'tin-beans', n: 1 }, { id: 't-shirt', n: 1, v: 204 }, { id: 'pen', n: 5 }, { id: 'axe', n: 1 }];
    const c = changeOf(beans, now);
    expect(c).toEqual({ d: { 'tin-beans': -2, axe: 1 } });
    expect(changed(beans, c)).toEqual(now);
  });

  test('or all of it when that is less to write', () => {
    const many: Stack[] = THING_IDS.slice(0, 12).map((id) => ({ id, n: 4 }));
    const c = changeOf(many, [{ id: 'pen', n: 1 }]);
    expect(c).toEqual({ all: { pen: 1 } });
    expect(changed(many, c)).toEqual([{ id: 'pen', n: 1 }]);
  });

  test('a bag with things in it is kept whole', () => {
    const bag: Stack = { id: 'rucksack', n: 1, in: [{ id: 'pen', n: 2 }] };
    const c = changeOf(beans, [...beans, bag]);
    expect(changed(beans, c)).toEqual([...beans, bag]);
    expect(changed(beans, JSON.parse(JSON.stringify(c)) as Change)).toEqual([...beans, bag]);
  });

  test('whatever is done to it comes back', () => {
    const rng = createRng(9);
    const some = (most: number): Stack[] => [...new Set(Array.from({ length: rng.int(0, most) }, () => rng.pick(THING_IDS)))].map((id) => ({ id, n: rng.int(1, 9), ...(THINGS[id].garment ? { v: rng.int(0, 3) } : {}) }));
    for (let i = 0; i < 400; i++) {
      const rule = some(8);
      const now = [...rule.flatMap((s) => (rng.next() < 0.5 ? [{ ...s, n: rng.int(1, s.n) }] : [])), ...some(3).filter((s) => !rule.some((r) => keyOf(r) === keyOf(s)))];
      expect(tally(changed(rule, JSON.parse(JSON.stringify(changeOf(rule, now))) as Change))).toEqual(tally(now));
    }
  });
});

const fridge = (key: string): Container => ({ place: 'b:0', key, piece: 'fridge', goods: 'food', litres: 300, fill: { draws: [{ pool: 'fridge', from: 4, to: 6 }] }, whose: null, region: 'europe' });

describe('the things of a game', () => {
  test('a container is as its rule says until it is opened, and as it was left after that', () => {
    const stuff = createStuff(1);
    const c = fridge('a');
    expect(stuff.isOpen(c)).toBe(false);
    const first = stuff.open(c);
    expect(first).toEqual(contentsOf(c, 1));
    expect(stuff.isOpen(c)).toBe(true);
    stuff.set(c, [...first.slice(1), { id: 'pen', n: 1 }]);
    const kept = JSON.parse(JSON.stringify(stuff.kept())) as ReturnType<typeof stuff.kept>;
    // Another device with the same seed reads the same.
    const again = createStuff(1, kept);
    expect(tally(again.open(c))).toEqual(tally(stuff.open(c)));
    expect(again.isOpen(c)).toBe(true);
    expect(again.isOpen(fridge('b'))).toBe(false);
  });

  test('what is put down lies there, on a pile of its kind or beside others, and is taken again', () => {
    const stuff = createStuff(1);
    const at = { x: 2, z: 3 };
    stuff.lay('b:0', at, { id: 'tin-beans', n: 30 });
    stuff.lay('b:0', at, { id: 'pen', n: 1 });
    const piles = stuff.lying('b:0');
    expect(piles.reduce((s, p) => s + (p.id === 'tin-beans' ? p.n : 0), 0)).toBe(30);
    for (const p of piles) expect(p.n).toBeLessThanOrEqual(THINGS[p.id].pile);
    for (const [i, p] of piles.entries()) for (const q of piles.slice(0, i)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.2);
    for (const p of piles) expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeLessThan(1);
    const first = piles[0] as Pile;
    expect(stuff.lift('b:0', first, 2)).toEqual({ id: 'tin-beans', n: 2 });
    expect(stuff.lying('b:0').find((p) => p.x === first.x && p.z === first.z)?.n).toBe(first.n - 2);
    expect(stuff.lift('b:0', { ...first, x: 99 }, 1)).toBeNull();
    // More of it goes back on the pile that has room.
    const before = stuff.lying('b:0').length;
    stuff.lay('b:0', at, { id: 'tin-beans', n: 2 });
    expect(stuff.lying('b:0').length).toBe(before);
    const again = createStuff(1, JSON.parse(JSON.stringify(stuff.kept())));
    expect(again.lying('b:0')).toEqual(stuff.lying('b:0'));
    expect(again.lying('street')).toEqual([]);
  });

  test('nothing is laid where nobody can stand, as long as there is another spot', () => {
    const stuff = createStuff(1);
    for (let i = 0; i < 40; i++) stuff.lay('street', { x: 0, z: 0 }, { id: 'pillow', n: 2 }, (x) => x >= -0.05);
    for (const p of stuff.lying('street')) expect(p.x).toBeGreaterThanOrEqual(-0.05);
    expect(stuff.lying('street').length).toBe(40);
  });

  test('nothing the game has is lost or doubled by a floor that is empty again', () => {
    const stuff = createStuff(1);
    stuff.lay('street', { x: 0, z: 0 }, { id: 'pen', n: 1 });
    stuff.lift('street', stuff.lying('street')[0] as Pile, 1);
    expect(stuff.kept()).toEqual({ opened: {}, lying: {} });
  });
});
