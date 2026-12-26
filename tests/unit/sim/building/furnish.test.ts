import { describe, expect, test } from 'vitest';
import { pieceOf, stops } from '../../../../src/content/furniture.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { type Furnished, furnish, furnishing } from '../../../../src/sim/building/furnish.ts';
import { homesOf } from '../../../../src/sim/building/home.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { planFloor, planWith, RULES } from '../../../../src/sim/building/rules/index.ts';
import { packFloor, unpackFloor } from '../../../../src/sim/building/stored.ts';
import type { Building } from '../../../../src/sim/place/shape.ts';
import { furnitureFlaws, lacking, near } from '../../../helpers/furniture.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';
import { contains } from '../../../../src/core/poly.ts';
import { chartOf } from '../../../../src/sim/city/chart.ts';
import { indexAt } from '../../../../src/sim/city/walk.ts';
import { freeIn } from '../../../../src/sim/building/floorWalk.ts';
import { doorsOn, frameIn } from '../../../helpers/city.ts';

const turned = (ring: number[], degrees: number): number[] => {
  const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return ring.flatMap((_, i) => (i % 2 === 0 ? [(ring[i] as number) * c - (ring[i + 1] as number) * s, (ring[i] as number) * s + (ring[i + 1] as number) * c] : []));
};
function made(ring: number[], kind: 'flats' | 'house', height: number, seed = 1, more: Partial<Building> = {}): Frame {
  const place = town({ radius: 200, buildings: [solid('a', [ring], height, { kind, ...more })], streets: [street([-100, -12, 100, -12])] });
  const frame = frameOf(place, 0, seed, doorsOn(place, seed));
  if (!frame) throw new Error('no frame');
  return frame;
}
const block = square(0, 0, 40, 16);
const BUILDINGS: Record<string, [number[], 'flats' | 'house', number, Partial<Building>?]> = {
  'a block': [block, 'flats', 15],
  'a block at 37 degrees': [turned(block, 37), 'flats', 15],
  'a wedge': [[0, 0, 34, 0, 34, 6, 0, 18], 'flats', 12],
  'a small tower': [square(0, 0, 13, 12), 'flats', 24],
  'five walls': [[0, 0, 16, 0, 20, 7, 12, 14, 0, 12], 'flats', 12],
  'a house': [square(0, 0, 10, 8), 'house', 6],
  'a house at 37 degrees': [turned([0, 0, 13, 0, 13, 7, 7, 7, 7, 14, 0, 14], 37), 'house', 6],
  'a bungalow': [square(0, 0, 14, 10), 'house', 3],
  'a hut': [square(0, 0, 5), 'house', 3],
  'a house with a cellar': [square(0, 0, 9, 9), 'house', 9, { basements: 1 }],
};
const filled = (frame: Frame, floor: number, seed: number): Furnished & { plan: FloorPlan } => {
  const plan = planFloor(frame, floor, seed) as FloorPlan;
  return { plan, ...runAll(furnishing(plan, frame, seed)) };
};

describe.each(Object.entries(BUILDINGS))('%s', (name, [ring, kind, height, more]) => {
  test.each([1, 2, 3])('is furnished, and one can walk in it, seed %i', (seed) => {
    const frame = made(ring, kind, height, seed, more);
    const lack: string[] = [];
    for (const { floor } of frame.storeys.slice(0, 4)) {
      const { plan, placed, map } = filled(frame, floor, seed);
      expect(furnitureFlaws(plan, frame, placed, map)).toEqual([]);
      lack.push(...lacking(plan, placed));
      const empty = plan.rooms.filter((r) => r.area > 5 && !lacking(plan, placed).some((f) => f.includes(`room ${r.id}:`)) && !['core', 'lift', 'corridor', 'hall', 'entry', 'landing', 'unit'].includes(r.use) && !placed.some((p) => p.room === r.id));
      expect(empty.map((r) => `${r.use} ${r.area}`)).toEqual([]);
    }
    // In a crooked outline one floor in a few has a room with no space for its bed or its toilet.
    expect(new Set(lack.map((f) => f.replace(/^floor \d+/, ''))).size, lack.join('\n')).toBeLessThanOrEqual(/wedge|five|37|tower/.test(name) ? 2 : 0);
  });
});

test('what belongs at a wall has its back to it, on slanting walls too', () => {
  const frame = made(turned(block, 37), 'flats', 9);
  const { plan, placed } = filled(frame, 1, 1);
  const list = placed.filter((p) => ['wardrobe', 'wardrobe-wide', 'bookcase', 'fridge', 'worktop', 'hob', 'toilet', 'picture', 'cabinet'].includes(p.piece));
  expect(list.length).toBeGreaterThan(20);
  for (const p of list) expect(plan.walls.some((w) => near(w, p, pieceOf(p.piece))), `${p.piece} at ${p.x}, ${p.z}`).toBe(true);
});

test('the same floor is furnished the same each time, from the save too', () => {
  const frame = made(block, 'flats', 15);
  const plan = planFloor(frame, 2, 1) as FloorPlan;
  const first = runAll(furnish(plan, frame, 1));
  expect(runAll(furnish(planFloor(frame, 2, 1) as FloorPlan, frame, 1))).toEqual(first);
  expect(runAll(furnish(unpackFloor(packFloor(plan), 0, 2) as FloorPlan, frame, 1))).toEqual(first);
  expect(runAll(furnish(plan, frame, 2))).not.toEqual(first);
  expect(runAll(furnish(planFloor(frame, 3, 1) as FloorPlan, frame, 1)).length).not.toBe(first.length);
});

test('homes beside each other are not alike', () => {
  const frame = made(square(0, 0, 60, 16), 'flats', 15);
  const looks = [1, 2, 3].flatMap((floor) => {
    const { plan, placed, patterns } = filled(frame, floor, 1);
    return homesOf(plan, frame).map((h) => h.rooms.map((r) => `${plan.rooms[r]?.use}: ${patterns.get(r)}: ${placed.filter((p) => p.room === r).map((p) => `${p.piece} ${p.finish}`).join()}`).join('; '));
  });
  expect(looks.length).toBeGreaterThan(12);
  expect(new Set(looks).size).toBe(looks.length);
});

test('flats have their numbers beside their doors', () => {
  const frame = made(block, 'flats', 15);
  const { plan, placed } = filled(frame, 2, 1);
  const figures = placed.filter((p) => p.piece === 'figure');
  const homes = homesOf(plan, frame);
  expect(figures.length).toBe(homes.length * 4);
  for (const h of homes) {
    const own = figures.filter((f) => Math.hypot(f.x - (h.door?.x ?? 0), f.z - (h.door?.z ?? 0)) < 1).map((f) => f.finish).join('');
    expect(own).toBe(h.number);
  }
});

test('floors that older saves hold are furnished as they are', () => {
  for (const [kind, height] of [['flats', 15], ['house', 6]] as const) {
    const frame = made(kind === 'flats' ? block : square(0, 0, 12, 9), kind, height);
    let beds = 0;
    for (const { floor } of frame.storeys) {
      const storey = frame.storeys.find((s) => s.floor === floor);
      if (!storey || !RULES.bare) throw new Error('no floor');
      const plan = runAll(planWith(RULES.bare, frame, storey, 1));
      expect(plan.rule).toBe('bare');
      const { placed, map } = runAll(furnishing(plan, frame, 1));
      expect(furnitureFlaws(plan, frame, placed, map)).toEqual([]);
      beds += placed.filter((p) => pieceOf(p.piece).is === 'bed').length;
    }
    expect(beds).toBeGreaterThan(0);
  }
});

test('a bare floor of works, as old saves have them, is furnished as what it is', () => {
  const place = town({ radius: 150, buildings: [solid('a', [block], 9, { kind: 'industrial' })], streets: [street([-100, -12, 100, -12])] });
  const frame = { ...(frameOf(place, 0, 1, doorsOn(place, 1)) as Frame), rule: 'bare' };
  for (const floor of [0, 1]) expect(filled(frame, floor, 1).placed.length).toBeGreaterThan(10);
});

test('somebody whose spot is taken stands in the same room, and can walk out of it', () => {
  const frame = made(block, 'flats', 15);
  const { plan, placed, map } = filled(frame, 2, 1);
  const chart = chartOf(map);
  const roomAt = (x: number, z: number): number | undefined => plan.rooms.find((r) => contains([r.ring, ...r.holes], x, z))?.id;
  let count = 0;
  for (const p of placed.filter((t) => stops(pieceOf(t.piece), t.y) && (plan.rooms[t.room]?.area ?? 0) > 3)) {
    const at = freeIn(plan, map, p);
    expect(roomAt(at.x, at.z), p.piece).toBe(p.room);
    expect(chart.size[chart.regionAt(indexAt(map, at.x, at.z), 0)], p.piece).toBeGreaterThan(20);
    count++;
  }
  expect(count).toBeGreaterThan(50);
  // A free square behind things is no place to be left in.
  const shut = { x: -1, z: -1 };
  for (let i = 0; i < map.clear.length && shut.x < 0; i++) if ((map.clear[i] as number) >= 30 && (chart.size[chart.regionAt(i, 0)] as number) < 6) [shut.x, shut.z] = [map.originX + ((i % map.width) + 0.5) * map.cell, map.originZ + (Math.floor(i / map.width) + 0.5) * map.cell];
  if (shut.x < 0) return;
  const at = freeIn(plan, map, shut);
  expect(chart.size[chart.regionAt(indexAt(map, at.x, at.z), 0)]).toBeGreaterThan(20);
});

test('under a low ceiling nothing goes through it', () => {
  for (const [kind, ring] of [['flats', block], ['house', square(0, 0, 12, 9)]] as const) {
    const frame = made(ring as number[], kind, 6.45, 1, { floors: [2.15, 2.15, 2.15] });
    for (const { floor, height } of frame.storeys) {
      const { placed } = filled(frame, floor, 1);
      expect(placed.length).toBeGreaterThan(10);
      expect(placed.filter((p) => p.y + pieceOf(p.piece).size[2] > height - 0.04).map((p) => p.piece)).toEqual([]);
    }
  }
});

test('nobody is put into an end of a room that cannot be walked to', () => {
  // A house in Birmingham whose landing has a corner behind a neck between its stair and its wall.
  const frame = frameIn('digbeth', '96803209-6892-44fe-a4b5-664c191f9c86');
  const plan = frame && planFloor(frame, 0, 1);
  if (!frame || !plan) throw new Error('no plan');
  const { map } = runAll(furnishing(plan, frame, 1));
  const chart = chartOf(map);
  const { x, z } = freeIn(plan, map);
  expect(chart.regionAt(indexAt(map, x, z), 0)).toBe(chart.largest);
  // Nor is somebody who comes back to where a thing stands by now.
  const back = freeIn(plan, map, { x: -15.79, z: -120.08 });
  expect(chart.regionAt(indexAt(map, back.x, back.z), 0)).toBe(chart.largest);
});
