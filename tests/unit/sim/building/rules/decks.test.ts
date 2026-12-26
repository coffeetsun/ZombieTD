import { expect, test } from 'vitest';
import { pieceOf } from '../../../../../src/content/furniture.ts';
import type { Frame } from '../../../../../src/sim/building/frame.ts';
import { litOf } from '../../../../../src/sim/building/lamps.ts';
import type { Placed } from '../../../../../src/sim/building/furnish.ts';
import { frameIn } from '../../../../helpers/city.ts';
import { planFlaws, shutOff } from '../../../../helpers/floors.ts';
import { cornersOf, furnitureFlaws, lackingShops, lap } from '../../../../helpers/furniture.ts';
import { square } from '../../../../helpers/places.ts';
import { all, built, type Full, fullOn } from '../../../../helpers/work.ts';

const park = (ring: number[], floors = 3, seed = 1): Frame => built('parking', ring, floors, seed, { sort: 'decks', floors: Array.from({ length: floors }, () => 3), height: floors * 3 });
const [WIDE, BENT, SLANTED] = [square(0, 0, 60, 34), [0, 0, 70, 0, 70, 34, 36, 34, 36, 60, 0, 60], [0, 0, 62, 9, 55, 48, 4, 40]];
const of = (full: Full, piece: string): Placed[] => full.placed.filter((p) => p.piece === piece);
const cars = (full: Full): Placed[] => full.placed.filter((p) => p.piece.startsWith('car-'));
/** The middle of the lane before a bay. */
const mouth = (b: Placed): [number, number] => [b.x + Math.cos(b.turn) * 5.5, b.z + Math.sin(b.turn) * 5.5];

/** Every bay is on one way round that a car can drive, from the way in where there is one. */
function drivable(full: Full, frame: Frame): string[] {
  const { map, plan } = full;
  const bays = of(full, 'bay-lines');
  const at = (x: number, z: number): number => Math.floor((z - map.originZ) / map.cell) * map.width + Math.floor((x - map.originX) / map.cell);
  const open = (i: number): boolean => (map.clear[i] as number) >= 84;
  const way = plan.floor === 0 ? frame.doors.find((d) => d.kind === 'bay') : undefined;
  const start = way ? at(way.x - way.nx * 3.6, way.z - way.nz * 3.6) : at(...mouth(bays[0] as Placed));
  const seen = new Set([start]);
  for (const i of seen) for (const o of [i - 1, i + 1, i - map.width, i + map.width]) if (open(o)) seen.add(o);
  return bays.filter((b) => !seen.has(at(...mouth(b)))).map((b) => `floor ${plan.floor}: nobody drives to the bay at ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`);
}
function sound(full: Full, frame: Frame): void {
  expect(planFlaws(full.plan, frame)).toEqual([]);
  expect(shutOff(full.plan, frame)).toEqual([]);
  expect(furnitureFlaws(full.plan, frame, full.placed, full.map)).toEqual([]);
  expect(lackingShops(full.plan, frame, full.placed).lack).toEqual([]);
  expect(drivable(full, frame)).toEqual([]);
  // Nothing stands in a bay but a car and what blew in, and all cars stand in one.
  const bays = of(full, 'bay-lines').map((p) => ({ p, q: cornersOf(p, 0.2) }));
  for (const p of full.placed) {
    if (pieceOf(p.piece).size[2] < 0.1 || p.y > 1.9 || Math.min(...bays.map((b) => Math.hypot(b.p.x - p.x, b.p.z - p.z))) > 8) continue;
    const isCar = p.piece.startsWith('car-');
    if (!isCar) expect(bays.some((b) => lap(b.q, cornersOf(p, 0.02))), `${p.piece} in a bay`).toBe(false);
  }
  for (const c of cars(full)) expect(bays.some(({ p }) => Math.abs((c.x - p.x) * Math.cos(p.turn) + (c.z - p.z) * Math.sin(p.turn)) < 0.4 && Math.hypot(c.x - p.x, c.z - p.z) < 0.5), c.piece).toBe(true);
}

test('a deck is lanes with bays on both sides, all on one way round, whatever its outline', () => {
  for (const [name, ring] of [['wide', WIDE], ['bent', BENT], ['slanted', SLANTED]] as const) for (const seed of [1, 2, 3]) {
    const frame = park(ring, 3, seed);
    for (const floor of [0, 1, 2]) {
      const full = fullOn(frame, floor, seed);
      sound(full, frame);
      const deck = Math.max(...all(full.plan, 'deck').map((r) => r.area));
      expect(of(full, 'bay-lines').length / deck, `${name}, floor ${floor}, seed ${seed}`).toBeGreaterThan(1 / (floor === 0 ? 52 : 48));
      expect(of(full, 'column-deck').length).toBeGreaterThan(3);
      expect(of(full, 'lamp-tube').length).toBeGreaterThan(3);
      expect(all(full.plan, 'deck-lobby').length, name).toBeGreaterThan(0);
      expect(of(full, 'machine-pay').length).toBeGreaterThan(0);
      expect([...of(full, 'ramp-car'), ...of(full, 'ramp-end')].length).toBe(1);
      expect(of(full, 'ramp-end').length).toBe(floor === 2 ? 1 : 0);
    }
  }
});

test('the ground is nearly full and the top nearly empty, and no two decks are parked alike', () => {
  const frame = park(WIDE, 6);
  const share = [0, 5].map((floor) => {
    const full = fullOn(frame, floor);
    return cars(full).length / of(full, 'bay-lines').length;
  });
  expect(share[0]).toBeGreaterThan(0.5);
  expect(share[1]).toBeLessThan(0.45);
  const [a, b] = [1, 2].map((floor) => cars(fullOn(frame, floor)).map((p) => `${p.x.toFixed(0)} ${p.z.toFixed(0)}`).join());
  expect(a).not.toBe(b);
});

test('bays have numbers that nobody has twice', () => {
  const full = fullOn(park(WIDE), 1);
  const read = of(full, 'bay-lines').map((b) => of(full, 'figure-floor').filter((f) => Math.abs((f.x - b.x) * Math.cos(b.turn) + (f.z - b.z) * Math.sin(b.turn) - 2.15) < 0.1 && Math.abs((f.z - b.z) * Math.cos(b.turn) - (f.x - b.x) * Math.sin(b.turn)) < 1).map((f) => f.finish).join(''));
  expect(read.every((r) => r.length === 3 && r.startsWith('1'))).toBe(true);
  expect(new Set(read).size).toBe(read.length);
});

test('whoever drives in passes a booth, and the way in is on a lane', () => {
  const frame = frameIn('marina-bay-sands', '77a197a7-becc-48db-bd3b-2553ac7ec927') as Frame;
  const full = fullOn(frame, 0);
  sound(full, frame);
  const bay = frame.doors.find((d) => d.kind === 'bay');
  const [booth] = of(full, 'booth-park');
  if (!bay || !booth) throw new Error('no way in or no booth');
  expect(Math.hypot(booth.x - bay.x, booth.z - bay.z)).toBeLessThan(5);
  expect(of(full, 'barrier-up').length).toBe(1);
  expect(of(full, 'bay-lines').length).toBeGreaterThan(90);
  sound(fullOn(frame, 1), frame);
});

test('a tiny one is a single row, or a place for one', () => {
  for (const ring of [square(0, 0, 12, 13), square(0, 0, 9, 8.5)]) {
    const frame = park(ring, 2);
    for (const floor of [0, 1]) {
      const full = fullOn(frame, floor);
      expect(planFlaws(full.plan, frame)).toEqual([]);
      expect(furnitureFlaws(full.plan, frame, full.placed, full.map)).toEqual([]);
      expect(full.placed.length).toBeGreaterThan(2);
    }
  }
});

test('its decks and its lobbies are lit all night', () => {
  const frame = park(WIDE);
  const { plan } = fullOn(frame, 1);
  const lit = litOf(plan, frame, 1);
  for (const r of all(plan, 'deck', 'deck-lobby')) expect(lit[r.id], r.use).toBeLessThan(0.01);
});
