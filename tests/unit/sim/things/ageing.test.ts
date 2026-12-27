import { describe, expect, test } from 'vitest';
import { IN_THE_COLD, OPENED } from '../../../../src/content/keeping.ts';
import { THING_IDS, THINGS } from '../../../../src/content/things.ts';
import { defaultLook } from '../../../../src/sim/person/look.ts';
import { type Ages, ageOf, freshnessOf, hoursLeft, keepsFor, moved, wornBy } from '../../../../src/sim/things/ageing.ts';
import { startingCarry } from '../../../../src/sim/things/carry.ts';
import type { Container } from '../../../../src/sim/things/contents.ts';
import { createMoves } from '../../../../src/sim/things/moves.ts';
import type { Stack } from '../../../../src/sim/things/stack.ts';
import { createStuff } from '../../../../src/sim/things/stuff.ts';

const DAY = 1440;
const at = (day: number, hour = 8, fails = 6 * DAY): Ages => ({ now: (day - 1) * DAY + hour * 60, fails });
const milk: Stack = { id: 'milk-carton', n: 1 };

describe('how old food is', () => {
  test('milk in a room is spoiled after two days, in a fridge after eight, and in a fridge that stopped soon after it stopped', () => {
    expect(freshnessOf(milk, null, at(1))).toBe('fresh');
    expect(freshnessOf(milk, null, at(2, 14))).toBe('going');
    expect(freshnessOf(milk, null, at(3, 9))).toBe('spoiled');
    expect(freshnessOf(milk, 'cold', at(5))).toBe('fresh');
    expect(freshnessOf(milk, 'cold', at(8, 12, 99 * DAY))).toBe('going');
    expect(freshnessOf(milk, 'cold', at(4, 20, 3 * DAY))).toBe('going');
    expect(freshnessOf(milk, 'cold', at(6, 8, 3 * DAY))).toBe('spoiled');
    expect(hoursLeft(milk, 'cold', at(1, 8, 99 * DAY))).toBeCloseTo(8 * 24, 1);
    expect(hoursLeft(milk, null, at(1))).toBeCloseTo(48, 1);
  });

  test('what was sold frozen stays so in a fridge while there is power, and is done a day or two after', () => {
    expect(freshnessOf({ id: 'frozen-meal', n: 1 }, 'cold', at(6))).toBe('fresh');
    expect(freshnessOf({ id: 'frozen-meal', n: 1 }, 'cold', at(9))).toBe('spoiled');
    expect(freshnessOf({ id: 'raw-meat-pack', n: 1 }, 'frozen', at(6))).toBe('fresh');
  });

  test('carrying it out and back again makes nothing younger, and leaves no trace when no time went by', () => {
    const when = at(3);
    const out = moved(milk, 'cold', null, when);
    expect(out.b).toBeDefined();
    expect(ageOf(out, null, when)).toBeCloseTo(ageOf(milk, 'cold', when), 0);
    expect(moved(out, null, 'cold', when)).toEqual(milk);
    const later = at(4);
    expect(wornBy(moved(out, null, 'cold', later), 'cold', later)).toBeGreaterThan(wornBy(milk, 'cold', later));
    expect(moved({ id: 'tin-beans', n: 2 }, 'cold', null, when)).toEqual({ id: 'tin-beans', n: 2 });
    expect(moved(milk, null, null, when)).toBe(milk);
  });

  test('tins outlast everything, and open ones do not', () => {
    expect(freshnessOf({ id: 'tin-beans', n: 1 }, null, at(200))).toBe('fresh');
    expect(keepsFor({ id: 'tin-beans', n: 1, q: 500 })).toBe(2);
    expect(freshnessOf({ id: 'jar-honey', n: 1 }, null, at(200))).toBeNull();
  });

  test('cold keeps nothing shorter, and every number is of a thing that spoils', () => {
    for (const [id, [cold, frozen]] of Object.entries(IN_THE_COLD) as [keyof typeof THINGS, readonly [number, number]][]) {
      expect(THINGS[id].keeps, id).not.toBeNull();
      expect(cold, id).toBeGreaterThanOrEqual(THINGS[id].keeps as number);
      expect(frozen, id).toBeGreaterThanOrEqual(cold);
    }
    for (const id of THING_IDS) if (THINGS[id].tags.includes('tin')) expect(OPENED[id], id).toBeDefined();
  });
});

test('hands carry food out of a fridge with its age, and a bucket in the open fills with rain', () => {
  const stuff = createStuff(1);
  const fridge: Container = { place: 'b:0', key: 'fridge@0,0', piece: 'fridge', goods: 'food', litres: 200, fill: null, whose: null, region: 'europe' };
  stuff.set(fridge, [{ id: 'milk-carton', n: 2 }]);
  let now = at(5);
  const moves = createMoves(stuff, { carry: startingCarry(defaultLook()), look: defaultLook() }, () => ({ place: 'street', x: 0, z: 0, open: true }), () => ({ ...now, rained: (since) => (now.now - since) / 60 / 2 }));
  moves.face([fridge]);
  expect(moves.freshness({ from: 'source', source: 0, at: 0 })?.is).toBe('fresh');
  expect(moves.take(0, 0, 1, 'hands')).toBe(1);
  expect(moves.carry.hands[0]).toMatchObject({ id: 'milk-carton', n: 1, b: expect.any(Number) });
  expect(stuff.kept().opened['b:0']?.['fridge@0,0']).toEqual({ d: { 'milk-carton': 1 } });
  expect(moves.give('hands', 0, 1, 0)).toBe(1);
  expect(stuff.open(fridge)).toEqual([{ id: 'milk-carton', n: 2 }]);
  moves.receive({ id: 'bucket', n: 1 });
  expect(moves.give('hands', 0, 1, 1)).toBe(1);
  now = at(5, 14);
  expect(moves.take(1, 0, 1, 'hands')).toBe(1);
  expect(moves.carry.hands[0]).toEqual({ id: 'bucket', n: 1, q: 300 });
});
