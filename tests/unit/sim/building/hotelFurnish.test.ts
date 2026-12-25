import { describe, expect, test } from 'vitest';
import { type Piece, pieceOf } from '../../../../src/content/furniture.ts';
import { PATTERNS } from '../../../../src/content/patterns.ts';
import { HOTEL_PIECES } from '../../../../src/content/pieces/hotel.ts';
import type { Frame } from '../../../../src/sim/building/frame.ts';
import { looksOf } from '../../../../src/sim/building/household.ts';
import { litOf } from '../../../../src/sim/building/lamps.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { roomsOf } from '../../../../src/sim/building/rooms.ts';
import { windowsOf } from '../../../../src/sim/building/windows.ts';
import { wingOn } from '../../../../src/sim/building/wing.ts';
import { furnitureFlaws, lackingShops } from '../../../helpers/furniture.ts';
import { square } from '../../../helpers/places.ts';
import { all, built, fullOn, goodsIn, planOn, thingsIn } from '../../../helpers/work.ts';

const hotel = (ring: number[], floors: number, seed: number): Frame => built('hotel', ring, floors, seed, { basements: 1 }, [], true);
const HOUSES = { 'a guesthouse': [square(0, 0, 16, 13), 3], 'a slab': [square(0, 0, 60, 16), 9], 'a tower': [square(0, 0, 27, 25), 14] } as const;

describe.each(Object.entries(HOUSES))('%s', (_, [ring, floors]) => {
  test.each([1, 2])('is furnished so that one can stay in it, seed %i', (seed) => {
    const f = hotel([...ring], floors, seed);
    let [rooms, lack] = [0, [] as string[]];
    for (const { floor } of f.storeys.filter((s) => s.floor < 4 || s.floor >= floors - 2)) {
      const a = fullOn(f, floor, seed);
      expect(furnitureFlaws(a.plan, f, a.placed, a.map), `floor ${floor}`).toEqual([]);
      const l = lackingShops(a.plan, f, a.placed);
      [rooms, lack] = [rooms + l.rooms, [...lack, ...l.lack]];
      if (floor >= 0) expect(a.placed.filter((p) => p.piece === 'first-aid').length, `first aid on ${floor}`).toBe(1);
      // Everybody has a bed, somewhere to wash and their number beside the door.
      for (const { room, bath, number, door } of roomsOf(a.plan)) {
        expect(thingsIn(a, a.plan.rooms[room] as never).some((p) => pieceOf(p.piece).is === 'bed'), `a bed in ${number}`).toBe(true);
        const wet = thingsIn(a, a.plan.rooms[bath] as never).map((p) => pieceOf(p.piece).is);
        expect(wet, `a toilet in ${number}`).toContain('toilet');
        const figures = a.placed.filter((p) => p.piece === 'figure' && Math.hypot(p.x - door.x, p.z - door.z) < 1.2).length;
        if (figures > 0) expect(figures).toBeGreaterThanOrEqual(number.length);
      }
      if (floor > 0) expect(a.placed.filter((p) => p.piece === 'figure').length / 3).toBeGreaterThanOrEqual(roomsOf(a.plan).length * 0.9);
    }
    expect(lack.length, lack.join('\n')).toBeLessThanOrEqual(Math.max(2, rooms * 0.04));
  }, 60_000);
});

test('rooms of one hotel wear the same, and hotels differ', () => {
  const worn = new Set<string>();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const f = hotel(square(0, 0, 60, 16), 9, seed);
    const own = new Set<string>();
    for (const floor of [3, 4, 5]) {
      const p = planOn(f, floor, seed);
      const looks = looksOf(p, f, seed, 'hotel');
      for (const { room } of roomsOf(p)) own.add(`${looks[room]?.wall} ${looks[room]?.floor}`);
    }
    expect(own.size, `seed ${seed}`).toBe(1);
    worn.add([...own][0] as string);
  }
  expect(worn.size).toBeGreaterThanOrEqual(3);
});

test('there are as many patterns as the plan asks for, and things to find', () => {
  const kinds = ['room-single', 'room-double', 'room-twin', 'room-family', 'suite'] as const;
  expect(kinds.reduce((s, k) => s + (PATTERNS[k]?.length ?? 0), 0)).toBeGreaterThanOrEqual(8);
  for (const [id, p] of Object.entries<Piece>(HOTEL_PIECES)) if (p.holds && p.is !== 'bed') expect(p.goods, id).not.toBe('none');
  const f = hotel(square(0, 0, 60, 16), 9, 1);
  const found = new Set([0, 3, -1].flatMap((n) => goodsIn(fullOn(f, n).placed)));
  expect([...found]).toEqual(expect.arrayContaining(['clothes', 'drink', 'home', 'food', 'medicine']));
}, 60_000);

test('its lobby and its corridors are lit all night', () => {
  const f = hotel(square(0, 0, 60, 16), 9, 1);
  for (const floor of [0, 4]) {
    const p = planOn(f, floor);
    const lit = litOf(p, f, 1);
    for (const r of all(p, 'hotel-lobby', 'corridor')) expect(lit[r.id], r.use).toBeLessThan(0.01);
    const beds = roomsOf(p).map((r) => lit[r.room] as number);
    // Guests go to sleep when they like.
    expect(beds.filter((v) => v < 0.001)).toEqual([]);
    // A bathroom without a window goes by its room.
    const glass = new Set(windowsOf(f, p).map((g) => g.room));
    for (const r of roomsOf(p)) if (!glass.has(r.bath)) expect(lit[r.bath]).toBe(lit[r.room]);
  }
});

test('a bare floor from an old save has beds in its rooms', () => {
  const f = hotel(square(0, 0, 60, 16), 9, 1);
  const plan = planOn(f, 4);
  const old: FloorPlan = { ...plan, rule: 'bare', rooms: plan.rooms.map((r) => ({ ...r, use: ['corridor', 'core', 'lift'].includes(r.use) ? r.use : 'room' })) };
  expect([...(wingOn(old, f, 1)?.rooms.values() ?? [])].filter((r) => r.startsWith('room-')).length).toBeGreaterThan(6);
});
