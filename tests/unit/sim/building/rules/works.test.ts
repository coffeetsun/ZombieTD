import { expect, test } from 'vitest';
import { pieceOf } from '../../../../../src/content/furniture.ts';
import type { Sort } from '../../../../../src/content/sorts.ts';
import type { Frame } from '../../../../../src/sim/building/frame.ts';
import type { Placed } from '../../../../../src/sim/building/furnish.ts';
import { groundOf } from '../../../../../src/sim/building/room.ts';
import { worksOf } from '../../../../../src/sim/building/works.ts';
import { planFlaws, shutOff } from '../../../../helpers/floors.ts';
import { furnitureFlaws, lackingShops } from '../../../../helpers/furniture.ts';
import { frameIn } from '../../../../helpers/city.ts';
import { square } from '../../../../helpers/places.ts';
import { all, beside, built, type Full, fullOn, goodsIn, thingsIn } from '../../../../helpers/work.ts';

const works = (sort: Sort, ring: number[], floors = 1, seed = 1, height = 7): Frame => built('industrial', ring, floors, seed, { sort, floors: Array.from({ length: floors }, () => (floors > 1 ? 4 : height)), height: floors > 1 ? floors * 4 : height });
const sound = (full: Full, frame: Frame): void => {
  expect(planFlaws(full.plan, frame)).toEqual([]);
  expect(shutOff(full.plan, frame)).toEqual([]);
  expect(furnitureFlaws(full.plan, frame, full.placed, full.map)).toEqual([]);
  expect(full.plan.fellBack).toBe(false);
};
const [SMALL, LARGE] = [square(0, 0, 18, 11), square(0, 0, 100, 50)];
const SEEDS = [1, 2, 3, 4, 5, 6];
const racksIn = (full: Full): Placed[] => full.placed.filter((p) => p.piece.startsWith('rack-') && pieceOf(p.piece).size[0] === 2.7);

test('a warehouse is one hall with a few rooms at its side, all of them reached from it', () => {
  for (const ring of [SMALL, LARGE]) for (const seed of SEEDS) {
    const frame = works('warehouse', ring, 1, seed);
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    const [hall, ...others] = all(full.plan, 'warehouse-hall');
    if (!hall) throw new Error('no hall');
    expect(others).toEqual([]);
    const whole = full.plan.rooms.reduce((s, r) => s + r.area, 0);
    expect(hall.area / whole).toBeGreaterThan(ring === SMALL ? 0.55 : 0.8);
    for (const u of ring === SMALL ? ['works-office', 'toilet'] : ['works-office', 'drivers', 'mess', 'toilet', 'cage']) {
      const [room] = all(full.plan, u);
      expect(room, `${u}, seed ${seed}`).toBeDefined();
      expect(beside(full.plan, room?.id as number).map((r) => r.id)).toContain(hall.id);
    }
    expect(lackingShops(full.plan, frame, full.placed).lack).toEqual([]);
  }
});

test('racks stand in straight rows with 3 m for a forklift between them, and one can go round each end', () => {
  for (const seed of SEEDS) {
    const frame = works('warehouse', LARGE, 1, seed);
    const full = fullOn(frame, 0, seed);
    const racks = racksIn(full);
    expect(racks.length, `seed ${seed}`).toBeGreaterThan(100);
    const ways = new Set(racks.map((p) => Math.round((((p.turn % Math.PI) + Math.PI) % Math.PI) * 100) % 314));
    expect(ways.size).toBe(1);
    // Across the rows: where they are, and how far apart.
    const [c, s] = [Math.cos(racks[0]?.turn ?? 0), Math.sin(racks[0]?.turn ?? 0)];
    const rows = [...new Set(racks.map((p) => Math.round((p.x * c + p.z * s) * 10) / 10))].sort((a, b) => a - b);
    for (let i = 1; i < rows.length; i++) {
      const gap = (rows[i] as number) - (rows[i - 1] as number) - 1.1;
      expect(gap < 0.15 || gap > 2.9, `rows ${gap.toFixed(2)} m apart`).toBe(true);
    }
    expect(rows.length).toBeGreaterThan(6);
  }
});

test('behind every bay there is floor to put things down on, with pallets and a forklift about', () => {
  for (const seed of SEEDS) {
    const frame = works('warehouse', LARGE, 1, seed);
    const full = fullOn(frame, 0, seed);
    const bays = frame.doors.filter((d) => d.kind === 'bay');
    expect(bays.length).toBeGreaterThan(0);
    for (const d of bays) {
      const before = (p: Placed): number => (d.x - p.x) * d.nx + (d.z - p.z) * d.nz;
      const aside = (p: Placed): number => Math.abs((p.z - d.z) * d.nx - (p.x - d.x) * d.nz);
      expect(racksIn(full).filter((p) => before(p) < 5 && aside(p) < 3)).toEqual([]);
      expect(full.placed.filter((p) => /^(pallet|pallets|forklift|charger|jack)/.test(p.piece) && Math.hypot(p.x - d.x, p.z - d.z) < 14).length, `seed ${seed}`).toBeGreaterThan(1);
    }
    expect(full.placed.some((p) => p.piece === 'forklift')).toBe(true);
  }
});

test('what a warehouse stores comes from the seed, and is what stands on its racks', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 24; seed++) {
    const frame = works('warehouse', square(0, 0, 40, 25), 1, seed);
    const { stores } = worksOf(frame, seed);
    expect(worksOf(works('warehouse', square(0, 0, 40, 25), 1, seed), seed)).toEqual(worksOf(frame, seed));
    if (seen.has(stores)) continue;
    seen.add(stores);
    const goods = goodsIn(racksIn(fullOn(frame, 0, seed)));
    expect(goods.length, stores).toBeGreaterThan(8);
    const wanted = { food: 'food', drink: 'drink', building: 'materials', furniture: 'home', parcels: 'home', paper: 'books', chemicals: 'fuel' }[stores];
    expect(goods.filter((g) => g === wanted).length / goods.length, stores).toBeGreaterThan(0.95);
  }
  expect(seen.size).toBeGreaterThan(4);
});

test('the office looks into the hall', () => {
  for (const [sort, hallOf] of [['warehouse', 'warehouse-hall'], ['factory', 'factory-hall']] as const) {
    const frame = works(sort, LARGE);
    const full = fullOn(frame, 0);
    const [office] = all(full.plan, 'works-office');
    const [hall] = all(full.plan, hallOf);
    for (const room of [office, hall]) expect(thingsIn(full, room as NonNullable<typeof room>).some((p) => p.piece === 'glass-inner'), `${sort}: ${room?.use}`).toBe(true);
  }
});

test('a factory has machines in lines, its materials by the bay, and what it needs around them', () => {
  const kinds = new Set<string>();
  for (const seed of SEEDS) {
    const frame = works('factory', square(0, 0, 60, 34), 1, seed);
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    kinds.add(worksOf(frame, seed).makes);
    for (const u of ['factory-hall', 'materials-store', 'goods-store', 'toolroom', 'quality', 'changing', 'works-office', 'toilet']) expect(all(full.plan, u).length, `${u}, seed ${seed}`).toBeGreaterThan(0);
    const [hall] = all(full.plan, 'factory-hall');
    const machines = thingsIn(full, hall as NonNullable<typeof hall>).filter((p) => pieceOf(p.piece).is === 'machine');
    expect(machines.length, `seed ${seed}`).toBeGreaterThan(12);
    const [store] = all(full.plan, 'materials-store');
    const bay = frame.doors.find((d) => d.kind === 'bay');
    if (!store || !bay) throw new Error('no store or no bay');
    const far = Math.min(...store.ring.flatMap((x, i) => (i % 2 === 0 ? [Math.hypot(x - bay.x, (store.ring[i + 1] as number) - bay.z)] : [])));
    expect(far, `seed ${seed}`).toBeLessThan(12);
    expect(goodsIn(thingsIn(full, store)).length).toBeGreaterThan(1);
  }
  expect(kinds.size).toBeGreaterThan(2);
});

test('over a hall of works lie smaller ones, off a corridor for goods', () => {
  const frame = works('factory', square(0, 0, 40, 26), 3, 2);
  for (const floor of [1, 2]) {
    const full = fullOn(frame, floor, 2);
    sound(full, frame);
    expect(all(full.plan, 'light-unit').length).toBeGreaterThan(2);
    expect(all(full.plan, 'corridor').length).toBeGreaterThan(0);
  }
});

test('a garage has cars in its bays, one of them in the air, tyres, oil and a place to wait', () => {
  let up = 0;
  for (const seed of SEEDS) {
    const frame = works('workshop', square(0, 0, 15, 10), 1, seed, 5);
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    const [hall] = all(full.plan, 'garage-hall');
    const things = thingsIn(full, hall as NonNullable<typeof hall>).map((p) => p.piece);
    if (things.includes('car-lifted')) up++;
    expect(things.some((p) => p.startsWith('car-') || p === 'lift-car' || p === 'pit-inspection'), `seed ${seed}: ${things}`).toBe(true);
    expect(things.includes('rack-tyres') || things.includes('tool-bench')).toBe(true);
    expect(all(full.plan, 'front-office').length).toBe(1);
    expect(goodsIn(full.placed)).toContain('tools');
  }
  expect(up).toBeGreaterThan(3);
});

test('a depot has lorries or buses in lanes, and fuel', () => {
  const frame = works('depot', square(0, 0, 46, 28));
  const full = fullOn(frame, 0);
  sound(full, frame);
  expect(full.placed.filter((p) => p.piece === 'lorry' || p.piece === 'bus').length).toBeGreaterThan(1);
  expect(all(full.plan, 'duty-room', 'fuel-store').length).toBe(2);
  expect(goodsIn(full.placed)).toContain('fuel');
});

test('a small depot has something to drive too', () => {
  for (const seed of SEEDS) for (const [w, d] of [[22, 16], [26, 14], [30, 18]] as const) {
    const full = fullOn(works('depot', square(0, 0, w, d), 1, seed), 0, seed);
    expect(full.placed.filter((p) => /^(lorry|bus|car-van)$/.test(p.piece)).length, `${w} by ${d}, seed ${seed}`).toBeGreaterThan(0);
  }
  expect(fullOn(frameIn('digbeth', '7b51baaf-f40b-4b91-bf79-78b02301fe57') as Frame, 0).placed.filter((p) => /^(lorry|bus|car-van)$/.test(p.piece)).length).toBeGreaterThan(0);
});

test('a barn, a glasshouse and a silo', () => {
  const uses = new Set<string>();
  for (const seed of SEEDS) {
    const frame = works('farm', square(0, 0, 26, 12), 1, seed, 5);
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    uses.add(full.plan.rooms.reduce((a, b) => (b.area > a.area ? b : a)).use);
    expect(full.placed.length).toBeGreaterThan(8);
  }
  expect([...uses].sort()).toEqual(['barn', 'glasshouse']);
  const tank = works('tank', square(0, 0, 9, 9), 1, 1, 12);
  const full = fullOn(tank, 0);
  sound(full, tank);
  expect(full.placed.map((p) => p.piece)).toContain('ladder-tank');
});

test('a crooked works is cut and furnished too', () => {
  const ell = [0, 0, 44, 0, 44, 16, 17, 16, 17, 42, 0, 42];
  const slanted = [0, 0, 38, 6, 34, 30, 3, 26];
  for (const ring of [ell, slanted]) for (const sort of ['warehouse', 'factory', 'workshop', 'depot'] as const) {
    const frame = works(sort, ring, 1, 3);
    const full = fullOn(frame, 0, 3);
    sound(full, frame);
    expect(groundOf([ring]).size).toBeGreaterThan(600);
    expect(full.plan.rooms.length, sort).toBeGreaterThan(3);
  }
});
