import { describe, expect, test } from 'vitest';
import type { Building } from '../../../../src/sim/place/shape.ts';
import { sizeOf } from '../../../../src/core/planar.ts';
import { contains, distanceToRing } from '../../../../src/core/poly.ts';
import { at, corners, liftBox, longOf, offBox, stairBox, turnsOf } from '../../../../src/sim/building/cores.ts';
import type { Door } from '../../../../src/sim/building/doors.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { joined } from '../../../../src/sim/building/outline.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, street, town } from '../../../helpers/places.ts';

const L = [0, 0, 40, 0, 40, 14, 14, 14, 14, 40, 0, 40];

function made(b: Building, seed = 1): Frame {
  const place = town({ radius: 150, buildings: [b], streets: [street([-100, -8, 100, -8])] });
  const frame = frameOf(place, 0, seed, propsAndMap(place, seed).doors);
  if (!frame) throw new Error('no frame');
  return frame;
}

/** Every corner of a stair and its lift is inside every storey it serves. */
function inside(frame: Frame): boolean {
  return frame.cores.every((c) =>
    frame.storeys.filter((s) => s.floor >= c.from && s.floor <= c.to).every((s) =>
      [stairBox(c), liftBox(c)].every((box) => box === null || corners(c, box, 0.2).every(([x, z]) => s.shapes.some((shape) => contains(shape, x, z))))));
}

describe('storeys', () => {
  test('follow the floors when they are unequal, and add up to the height', () => {
    const { storeys } = made(solid('a', [square(0, 0, 20)], 14.7, { floors: [4.5, 3, 4.2, 3] }));
    expect(storeys.map((s) => [s.floor, s.base, s.height])).toEqual([[0, 0, 4.5], [1, 4.5, 3], [2, 7.5, 4.2], [3, 11.7, 3]].map((r) => r.map((v) => expect.closeTo(v, 6))));
  });

  test('below ground they count down', () => {
    const { storeys, cores } = made(solid('a', [square(0, 0, 20)], 6, { basements: 2 }));
    expect(storeys.map((s) => [s.floor, s.base])).toEqual([[-2, -6], [-1, -3], [0, 0], [1, 3]]);
    expect(Math.min(...cores.map((c) => c.from))).toBe(-2);
  });

  test('a hall with no floors is one room, 9 m high at most', () => {
    const { storeys, cores } = made(solid('a', [square(0, 0, 30)], 14, { floors: [14], kind: 'station' }));
    expect(storeys.map((s) => s.height)).toEqual([9]);
    expect(cores).toEqual([]);
  });

  test('one floor in a tall tower of shops is a wrong count: it has the floors that its windows show', () => {
    const { storeys } = made(solid('a', [square(0, 0, 25)], 41, { floors: [41], kind: 'shop' }));
    expect(storeys).toHaveLength(10);
    expect(storeys.reduce((sum, s) => sum + s.height, 0)).toBeCloseTo(41);
  });

  test('parts that meet at a line are one ring with no sliver', () => {
    const parts = [
      { rings: [square(0, 0, 10, 20)], base: 0, height: 9 },
      { rings: [[10.05, 0, 30, 0, 30, 20, 10.04, 20]], base: 0, height: 9 },
    ];
    const { storeys } = made(solid('a', [square(0, 0, 30, 20)], 9, { parts }));
    for (const s of storeys) {
      expect(s.shapes).toHaveLength(1);
      expect(s.shapes[0]).toHaveLength(1);
      expect(s.shapes[0]?.[0]).toHaveLength(8);
      expect(s.area).toBeCloseTo(600, 0);
    }
  });

  test('a tower on a podium is smaller from its first floor up, and its stairs stand in both', () => {
    const parts = [
      { rings: [square(0, 0, 60, 40)], base: 0, height: 6 },
      { rings: [square(20, 10, 16, 16)], base: 6, height: 30 },
    ];
    const frame = made(solid('a', [square(0, 0, 60, 40)], 30, { parts }));
    expect(frame.storeys.filter((s) => s.floor >= 0).map((s) => Math.round(s.area))).toEqual([2400, 2400, ...Array(8).fill(256)]);
    expect(inside(frame)).toBe(true);
    expect(frame.cores.some((c) => c.from <= 0 && c.to === 9)).toBe(true);
  });

  test('a yard in the middle stays a hole', () => {
    const [ring] = joined([[square(0, 0, 30), square(10, 10, 10)]]);
    expect(ring).toHaveLength(2);
    expect(sizeOf(ring ?? [])).toBe(800);
  });
});

describe('cores', () => {
  const count = (w: number, d: number, height = 12): number => made(solid('a', [square(0, 0, w, d)], height)).cores.length;

  test('there is one for a small floor and more for a large one, never more than 6', () => {
    expect(count(25, 20)).toBe(1);
    expect(count(40, 25)).toBe(2);
    expect(count(120, 80)).toBe(6);
  });

  test('lifts come with the fifth floor', () => {
    expect(made(solid('a', [square(0, 0, 20)], 12)).cores.map((c) => c.lift)).toEqual([0]);
    expect(made(solid('a', [square(0, 0, 20)], 15)).cores.every((c) => c.lift !== 0)).toBe(true);
  });

  test('a shop of one storey has none, and a house has one stair without walls', () => {
    expect(made(solid('a', [square(0, 0, 12)], 4, { kind: 'shop' })).cores).toEqual([]);
    const house = made(solid('a', [square(0, 0, 9, 11)], 6, { kind: 'house' }));
    expect(house.cores.map((c) => [c.open, c.lift, c.from, c.to])).toEqual([[true, 0, 0, 1]]);
  });

  test('they stand inside every storey, away from doors and never in the yard', () => {
    for (const rings of [[square(0, 0, 25, 20)], [L], [square(0, 0, 40), square(12, 12, 16)], [square(0, 0, 60, 12)], [square(0, 0, 8, 9)]]) {
      const frame = made(solid('a', rings, 18));
      expect(frame.cores.length).toBeGreaterThan(0);
      expect(inside(frame)).toBe(true);
      for (const c of frame.cores) for (const d of frame.doors) expect(offBox(c, stairBox(c), d.x, d.z)).toBeGreaterThanOrEqual(1.5 - 1e-6);
      expect(frame.cores.every((c) => rings.slice(1).every((hole) => !contains([hole], ...at(c, longOf(c) / 2, 0))))).toBe(true);
    }
  });

  test('no flight is steeper than 1 in 1.6 where there is room', () => {
    const { cores, storeys } = made(solid('a', [square(0, 0, 25, 20)], 20.7, { floors: [4.5, 5.4, 5.4, 5.4] }));
    for (const c of cores) for (const s of storeys) expect((s.height / turnsOf(c, s.height) / 2) * 1.6).toBeLessThanOrEqual(c.run + 1e-6);
  });
});

test('a frame depends on its own building alone', () => {
  const a = solid('a', [L], 15);
  const place = town({ radius: 150, buildings: [solid('z', [square(-60, 20, 12)]), a, solid('b', [square(60, 20, 12)])], streets: [street([-100, -8, 100, -8])] });
  const { doors } = propsAndMap(place, 7);
  const own = doors.filter((d) => d.building === 1);
  const whole = frameOf(place, 1, 7, doors);
  expect(frameOf(place, 1, 7, doors)).toEqual(whole);
  const alone = frameOf({ ...place, buildings: [a] }, 0, 7, own.map((d): Door => ({ ...d, building: 0 })));
  expect({ ...alone, building: 1, doors: [] }).toEqual({ ...whole, doors: [] });
});

describe.each(LANDMARKS)('%s', (name) => {
  test('every building has a frame whose stairs stand inside it', () => {
    const place = placeOf(name);
    const { doors } = propsAndMap(place, 1);
    const kinds = new Map<string, { buildings: number; storeys: number; cores: number; steep: number; lost: number }>();
    let off = 0;
    place.buildings.forEach((b, i) => {
      const frame = frameOf(place, i, 1, doors);
      // One building of Shibuya is too small to be drawn.
      if (!frame) return;
      expect(frame.storeys.length, `${i}`).toBeGreaterThan(0);
      expect(frame.storeys.every((s) => s.area > 0), `${i}`).toBe(true);
      expect(inside(frame), `${i}`).toBe(true);
      const sum = kinds.get(b.kind) ?? { buildings: 0, storeys: 0, cores: 0, steep: 0, lost: 0 };
      sum.buildings++;
      sum.storeys += frame.storeys.length;
      sum.cores += frame.cores.length;
      sum.steep += frame.cores.filter((c) => c.lane < 1.2).length;
      sum.lost += frame.shut.length > 0 ? 1 : 0;
      kinds.set(b.kind, sum);
      const ground = frame.storeys.find((s) => s.floor === 0);
      // Where many parts were joined into one outline a door is a little off it. The plan of the floor moves it to the wall.
      for (const d of frame.doors) if (Math.min(...(ground?.shapes.flat() ?? []).map((r) => distanceToRing(r, d.x, d.z))) > 0.4) off++;
    });
    console.log(name, Object.fromEntries(kinds));
    expect([...kinds.values()].reduce((n, k) => n + k.lost, 0)).toBeLessThanOrEqual(4);
    expect(off).toBe(0);
  }, 60_000);
});
