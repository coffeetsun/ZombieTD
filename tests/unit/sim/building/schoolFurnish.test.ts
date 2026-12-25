import { describe, expect, test } from 'vitest';
import { type Piece, pieceOf } from '../../../../src/content/furniture.ts';
import { PATTERNS } from '../../../../src/content/patterns.ts';
import { SCHOOL_PIECES } from '../../../../src/content/pieces/school.ts';
import type { Frame } from '../../../../src/sim/building/frame.ts';
import type { Placed } from '../../../../src/sim/building/furnish.ts';
import { litOf } from '../../../../src/sim/building/lamps.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { wingOn } from '../../../../src/sim/building/wing.ts';
import { furnitureFlaws, lackingShops } from '../../../helpers/furniture.ts';
import { square } from '../../../helpers/places.ts';
import { all, built, type Full, fullOn, goodsIn, planOn, thingsIn } from '../../../helpers/work.ts';

const school = (ring: number[], floors: number, seed: number): Frame => built('school', ring, floors, seed, { basements: 1 }, [], true);
const SCHOOL = square(0, 0, 50, 24);
const HOUSES = { 'a nursery': [square(0, 0, 18, 14), 1], 'a tuition block': [square(0, 0, 13, 10), 4], 'a school': [SCHOOL, 3], 'a college': [square(0, 0, 80, 46), 3] } as const;

describe.each(Object.entries(HOUSES))('%s', (_, [ring, floors]) => {
  test.each([1, 2])('is furnished so that one can learn in it, seed %i', (seed) => {
    const f = school([...ring], floors, seed);
    let [rooms, lack] = [0, [] as string[]];
    for (const { floor } of f.storeys) {
      const a = fullOn(f, floor, seed);
      expect(furnitureFlaws(a.plan, f, a.placed, a.map), `floor ${floor}`).toEqual([]);
      const l = lackingShops(a.plan, f, a.placed);
      [rooms, lack] = [rooms + l.rooms, [...lack, ...l.lack]];
      if (floor >= 0) expect(a.placed.filter((p) => p.piece === 'first-aid').length, `first aid on ${floor}`).toBe(1);
    }
    expect(rooms).toBeGreaterThan(3);
    expect(lack.length, lack.join('\n')).toBeLessThanOrEqual(rooms * 0.04);
  }, 60_000);
});

const floorsOf = (seeds: readonly number[]): Full[] => seeds.flatMap((seed) => {
  const f = school(SCHOOL, 3, seed);
  return f.storeys.filter((s) => s.floor >= 0).map((s) => fullOn(f, s.floor, seed));
});
const seats = (list: readonly Placed[]): number => list.filter((p) => pieceOf(p.piece).is === 'seat').length;

test('a classroom has a board, and places for a class that look at it', () => {
  const [names, full, taught] = [new Set<string>(), [] as number[], [] as boolean[]];
  for (const a of floorsOf([1, 2, 3])) for (const r of all(a.plan, 'classroom')) {
    const own = thingsIn(a, r);
    const board = own.find((p) => p.piece.startsWith('blackboard') || p.piece === 'whiteboard');
    names.add(a.patterns.get(r.id) ?? '');
    taught.push(board !== undefined);
    if (r.area > 44) full.push(seats(own));
    if (!board || !['one behind the other', 'two by two'].includes(a.patterns.get(r.id) ?? '')) continue;
    // Whoever sits there has the board before them.
    const pupils = own.filter((p) => p.piece === 'chair-pupil');
    const ahead = pupils.filter((p) => Math.cos(p.turn) * Math.cos(board.turn) + Math.sin(p.turn) * Math.sin(board.turn) < -0.9);
    expect(ahead.length / Math.max(1, pupils.length), `room ${r.id}`).toBeGreaterThan(0.9);
  }
  expect(taught.filter((v) => v).length / taught.length).toBeGreaterThan(0.9);
  expect(names.size).toBeGreaterThanOrEqual(5);
  full.sort((p, q) => p - q);
  expect(full[full.length >> 1], full.join()).toBeGreaterThanOrEqual(14);
}, 60_000);

test('each special room has its things', () => {
  const must: Record<string, readonly string[]> = { science: ['bench-science'], art: ['table-art', 'easel'], music: ['piano'], library: ['shelf-library', 'bookcase'], computers: ['desk-screens'], canteen: ['counter-trays'], 'sick-room': ['medicine-cupboard'], caretaker: ['tool-chest', 'tool-wall', 'tool-bench'], 'sports-hall': ['bars-wall', 'hoop'], assembly: ['stage-block'], 'school-hall': ['shoes-cubby', 'coats-school', 'trophies'] };
  const seen = new Map<string, [had: number, of: number]>();
  for (const a of floorsOf([1, 2, 3, 4])) for (const [use, any] of Object.entries(must)) for (const r of all(a.plan, use)) {
    const own = thingsIn(a, r);
    const was = seen.get(use) ?? [0, 0];
    seen.set(use, [was[0] + (any.some((id) => own.some((p) => p.piece === id)) ? 1 : 0), was[1] + 1]);
    if (use === 'sick-room') expect(goodsIn(own)).toContain('medicine');
  }
  expect(seen.size).toBeGreaterThanOrEqual(9);
  for (const [use, [had, of]] of seen) expect(had / of, use).toBeGreaterThan(0.85);
}, 60_000);

test('there are as many patterns as the plan asks for', () => {
  expect(PATTERNS.classroom?.length).toBeGreaterThanOrEqual(6);
  for (const use of ['science', 'art', 'music', 'library', 'computers', 'lecture', 'seminar', 'playroom', 'nap', 'canteen', 'sports-hall', 'assembly'] as const) expect(PATTERNS[use]?.length, use).toBeGreaterThanOrEqual(3);
  for (const [id, p] of Object.entries<Piece>(SCHOOL_PIECES)) if (p.holds) expect(p.goods, id).not.toBe('none');
});

test('a school is dark at night but for its hall', () => {
  const f = school(SCHOOL, 3, 1);
  const p = planOn(f, 0);
  const lit = litOf(p, f, 1);
  const dark = p.rooms.filter((r) => ['corridor', 'classroom', 'canteen', 'sports-hall'].includes(r.use)).map((r) => lit[r.id] as number);
  expect(Math.max(...dark)).toBeGreaterThan(0.2);
  expect(dark.filter((v) => v < 0.01).length).toBe(0);
});

test('a bare floor from an old save is furnished as a school', () => {
  const f = school(SCHOOL, 3, 1);
  const plan = planOn(f, 1);
  const old: FloorPlan = { ...plan, rule: 'bare', rooms: plan.rooms.map((r) => ({ ...r, use: ['corridor', 'core', 'lift'].includes(r.use) ? r.use : 'room' })) };
  const roles = [...(wingOn(old, f, 1)?.rooms.values() ?? [])];
  expect(roles.filter((r) => r === 'classroom').length).toBeGreaterThanOrEqual(4);
});
