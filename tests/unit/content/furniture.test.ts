import { HABIT_OF } from '../../../src/content/district.ts';
import { expect, test } from 'vitest';
import { FURNITURE, PIECES, pieceOf } from '../../../src/content/furniture.ts';
import { EXTRAS, KITCHENS_IN, NEEDS, PATTERNS, type Role, ZONES } from '../../../src/content/patterns.ts';
import { RANKS } from '../../../src/content/ranks.ts';
import { RAMPS } from '../../../src/content/palette.ts';

test('there are at least 70 kinds of things, each in its finishes from the palette', () => {
  expect(PIECES.length).toBeGreaterThanOrEqual(70);
  for (const id of PIECES) {
    const { finishes } = pieceOf(id);
    if (id !== 'extinguisher') expect(finishes.length, id).toBeGreaterThanOrEqual(2);
    for (const f of finishes) {
      const [ramp, at] = f.split(' ') as [keyof typeof RAMPS, string];
      expect(RAMPS[ramp]?.[Number(at)], `${id}: ${f}`).toBeDefined();
    }
  }
});

test('things are as large as they are', () => {
  const size = (id: keyof typeof FURNITURE): readonly number[] => FURNITURE[id].size;
  expect(size('bed-single').slice(0, 2)).toEqual([0.9, 2]);
  expect(size('bed-double').slice(0, 2)).toEqual([1.5, 2]);
  expect(size('sofa-three')[1]).toBe(0.9);
  expect(size('table-four')[2]).toBe(0.75);
  expect(size('worktop').slice(1)).toEqual([0.6, 0.9]);
  expect(size('wardrobe').slice(1)).toEqual([0.6, 2]);
  expect([...size('bath').slice(0, 2)].sort()).toEqual([0.7, 1.7]);
  expect(size('fridge')).toEqual([0.6, 0.65, 1.8]);
});

test('there are enough patterns for each kind of room', () => {
  const least: Partial<Record<Role, number>> = { living: 10, bedroom: 10, child: 4, kitchen: 8, bath: 6, entry: 4, balcony: 4, dining: 3, utility: 3, corridor: 3, lobby: 3 };
  for (const [role, n] of Object.entries(least)) expect(PATTERNS[role as Role]?.length, role).toBeGreaterThanOrEqual(n);
  for (const list of [...Object.values(PATTERNS), ...Object.values(ZONES), KITCHENS_IN]) expect(new Set(list.map((p) => p.name)).size).toBe(list.length);
});

test('every kind of thing is used by some pattern or list', async () => {
  const text = JSON.stringify([PATTERNS, ZONES, KITCHENS_IN, EXTRAS, NEEDS, RANKS, await import('../../../src/content/patterns.ts'), await import('../../../src/content/traces.ts'), await import('../../../src/content/aftermath.ts'), HABIT_OF]);
  // Curtains, mats, mirrors and the numbers of doors are put in by rule.
  // Gates, and all that belongs to the bays of a car park, are laid by rule as well.
  const byRule = ['figure-cage', 'gate-ticket', 'fence-glass', 'bay-lines', 'figure-floor', 'arrow-lane', 'column-deck', 'column-block', 'lamp-tube', 'booth-park', 'barrier-up', 'ramp-car', 'ramp-end', 'curtain', 'curtain-slim', 'mirror', 'cabinet-mirror', 'towel-rail', 'heater', 'doormat', 'rug-long', 'figure', 'bath-mat', 'first-aid', 'glass-inner'];
  expect(PIECES.filter((id) => !text.includes(`"${id}"`) && !byRule.includes(id))).toEqual([]);
});
