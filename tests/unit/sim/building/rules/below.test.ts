import { expect, test } from 'vitest';
import type { Kind } from '../../../../../src/content/kinds.ts';
import type { Sort } from '../../../../../src/content/sorts.ts';
import type { Frame } from '../../../../../src/sim/building/frame.ts';
import { litOf } from '../../../../../src/sim/building/lamps.ts';
import { homesOf } from '../../../../../src/sim/building/home.ts';
import type { Building } from '../../../../../src/sim/place/shape.ts';
import { planFlaws, shutOff } from '../../../../helpers/floors.ts';
import { furnitureFlaws, lackingShops } from '../../../../helpers/furniture.ts';
import { square } from '../../../../helpers/places.ts';
import { all, beside, built, type Full, fullOn, planOn } from '../../../../helpers/work.ts';

const deep = (kind: Kind, ring: number[], floors: number, seed = 1, more: Partial<Building> = {}): Frame => built(kind, ring, floors, seed, { basements: 1, ...more });
const sound = (full: Full, frame: Frame, at: string): void => {
  expect(planFlaws(full.plan, frame), at).toEqual([]);
  expect(shutOff(full.plan, frame), at).toEqual([]);
  expect(furnitureFlaws(full.plan, frame, full.placed, full.map), at).toEqual([]);
  expect(lackingShops(full.plan, frame, full.placed).lack, at).toEqual([]);
  expect(full.plan.fellBack, at).toBe(false);
};
const [SMALL, WIDE, LARGE] = [square(0, 0, 13, 9), square(0, 0, 34, 20), square(0, 0, 56, 36)];

/** What each kind has below it: how large, how many floors above, and rooms of which each must be there. */
const CASES: readonly (readonly [Kind, number[], number, readonly string[], Sort?])[] = [
  ['flats', WIDE, 6, ['cages-hall', 'washing', 'cycles', 'refuse']], ['flats', square(0, 0, 80, 44), 9, ['deck', 'deck-lobby']], ['house', SMALL, 2, ['cellar-hall', 'larder']],
  ['shop', square(0, 0, 18, 12), 2, ['stock-hall', 'cold', 'staffroom']], ['food', square(0, 0, 18, 12), 2, ['stock-hall', 'cold']], ['supermarket', WIDE, 1, ['stock-hall', 'cold']],
  ['office', WIDE, 6, ['stock']], ['office', LARGE, 8, ['deck', 'deck-lobby']], ['hotel', WIDE, 6, ['linen']], ['hotel', LARGE, 8, ['deck']],
  ['hospital', LARGE, 4, ['mortuary']], ['school', LARGE, 3, ['stock']], ['police_fire', WIDE, 3, ['stock']], ['parking', LARGE, 3, ['deck', 'deck-lobby']],
  ['public', WIDE, 2, ['closed-stack'], 'library'], ['public', WIDE, 1, ['stock-hall', 'archive', 'collection'], 'museum'], ['industrial', WIDE, 1, ['stock-hall'], 'factory'], ['station', WIDE, 1, ['stock-hall'], 'rail'], ['misc', square(0, 0, 9, 6), 1, ['bunker'], 'bunker'],
];

test('under every kind of house lies what it keeps there, and a room with a boiler', () => {
  for (const [kind, ring, floors, must, sort] of CASES) for (const seed of [1, 2]) {
    const frame = deep(kind, ring, floors, seed, sort ? { sort } : {});
    const full = fullOn(frame, -1, seed);
    const at = `${kind}, seed ${seed}`;
    sound(full, frame, at);
    for (const u of must) expect(all(full.plan, u).length, `${at}: ${u}`).toBeGreaterThan(0);
    const plant = all(full.plan, 'boiler-room', 'plant');
    expect(plant.length, at).toBeGreaterThan(0);
    const own = full.placed.filter((p) => plant.some((r) => r.id === p.room)).map((p) => p.piece as string);
    expect(own.some((p) => /^(boiler|switch-board|pump|water-tank|generator)/.test(p)), at).toBe(true);
  }
});

test('under a mall are shops or cars, and never nothing', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 6; seed++) {
    const frame = deep('mall', LARGE, 4, seed);
    const full = fullOn(frame, -1, seed);
    sound(full, frame, `mall, seed ${seed}`);
    expect(all(full.plan, 'boiler-room', 'plant').length, `seed ${seed}`).toBeGreaterThan(0);
    seen.add(all(full.plan, 'deck').length > 0 ? 'cars' : 'shops');
  }
  expect(seen.size).toBe(2);
});

test('cages under flats have the numbers of flats of that house, each once', () => {
  const frame = deep('flats', WIDE, 6);
  const full = fullOn(frame, -1);
  const cages = full.placed.filter((p) => p.piece === 'cage' && full.plan.rooms[p.room]?.use === 'cages-hall');
  expect(cages.length).toBeGreaterThan(20);
  const read = cages.flatMap((c) => {
    const own = full.placed.filter((p) => p.piece === 'figure-cage' && Math.hypot(p.x - c.x, p.z - c.z) < 0.62 && Math.cos(p.turn - c.turn) > 0.99);
    // From the left to the right of who looks at it.
    const along = (p: (typeof own)[number]): number => -(p.x - c.x) * Math.sin(c.turn) + (p.z - c.z) * Math.cos(c.turn);
    return own.length > 0 ? [own.sort((a, b) => along(b) - along(a)).map((p) => p.finish).join('')] : [];
  });
  const flats = new Set([0, 1, 2, 3, 4, 5].flatMap((f) => homesOf(planOn(frame, f), frame).map((h) => h.number)));
  expect(read.length).toBeGreaterThan(flats.size * 0.35);
  for (const number of read) expect(flats.has(number), number).toBe(true);
  expect(new Set(read).size).toBe(read.length);
});

test('every stair of a deck below ground comes out in a lobby, and goes up', () => {
  const frame = deep('office', LARGE, 8);
  const { plan } = fullOn(frame, -1);
  for (const core of all(plan, 'core')) expect(beside(plan, core.id).some((r) => ['deck-lobby', 'deck'].includes(r.use))).toBe(true);
  expect(plan.stairs.length).toBeGreaterThan(0);
  for (const s of plan.stairs) expect(s.up).toBe(true);
});

test('the cellar of a house is dark while nobody is in it, and the garage under a block is not', () => {
  const lit = (frame: Frame): boolean[] => litOf(planOn(frame, -1), frame, 1).map((l) => l < 0.01);
  expect(lit(deep('house', SMALL, 2)).some(Boolean)).toBe(false);
  expect(lit(deep('office', LARGE, 8)).some(Boolean)).toBe(true);
});
