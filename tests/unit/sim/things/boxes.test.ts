import { expect, test } from 'vitest';
import { FURNITURE, pieceOf } from '../../../../src/content/furniture.ts';
import { BOX_BREAKS, BOX_LOCKS } from '../../../../src/content/locks.ts';
import { boxLock } from '../../../../src/sim/things/boxes.ts';

const share = (piece: string): number => Array.from({ length: 600 }, (_, n) => boxLock({ place: `b${n}:1`, key: `${piece}@${n},3`, piece }, 7)).filter((k) => k !== null).length / 600;

test('safes and gun racks are always locked, a filing cabinet now and then, a fridge never', () => {
  expect([share('safe'), share('rack-guns'), share('cupboard-rounds'), share('fridge'), share('wardrobe')]).toEqual([1, 1, 1, 0, 0]);
  expect(share('filing-cabinet')).toBeGreaterThan(0.2);
  expect(share('filing-cabinet')).toBeLessThan(0.4);
});

test('the same one is locked each time, whoever comes first', () => {
  for (const n of [1, 2, 3, 4]) expect(boxLock({ place: 'b:0', key: `locker@${n},1`, piece: 'locker' }, 5)).toBe(boxLock({ place: 'b:0', key: `locker@${n},1`, piece: 'locker' }, 5));
});

test('every line of the table is about something that there is and that holds things, and can be broken open', () => {
  const names = Object.keys(FURNITURE).filter((n) => pieceOf(n as Parameters<typeof pieceOf>[0]).holds);
  for (const [is, kind] of BOX_LOCKS) {
    expect(names.some((n) => is.test(n)), String(is)).toBe(true);
    expect(BOX_BREAKS[kind]).toBeDefined();
  }
});
