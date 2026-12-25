import { describe, expect, test } from 'vitest';
import { type Frame, frameOf } from '../../../../../src/sim/building/frame.ts';
import type { FloorPlan, Room } from '../../../../../src/sim/building/plan.ts';
import { planFloor } from '../../../../../src/sim/building/rules/index.ts';
import { windowsOf } from '../../../../../src/sim/building/windows.ts';
import { propsAndMap } from '../../../../../src/sim/city/props.ts';
import type { Building } from '../../../../../src/sim/place/shape.ts';
import { planFlaws } from '../../../../helpers/floors.ts';
import { solid, square, street, town } from '../../../../helpers/places.ts';

function made(ring: number[], floors: number, seed = 1, more: Partial<Building> = {}): Frame {
  const place = town({ radius: 160, buildings: [solid('a', [ring], floors * 4, { kind: 'hospital', floors: Array.from({ length: floors }, () => 4), ...more })], streets: [street([-120, -8, 120, -8])] });
  const frame = frameOf(place, 0, seed, propsAndMap(place, seed).doors);
  if (!frame) throw new Error('no frame');
  return frame;
}
const plan = (f: Frame, floor: number, seed = 1): FloorPlan => planFloor(f, floor, seed) as FloorPlan;
const all = (p: FloorPlan, use: string): Room[] => p.rooms.filter((r) => r.use === use);
const count = (p: FloorPlan, use: string): number => all(p, use).length;
/** The narrowest that a room is at a door, and the doors of it that lead into others. */
const doorsOf = (p: FloorPlan, r: Room): FloorPlan['doors'] => p.doors.filter((d) => d.outer === null && (d.a === r.id || d.b === r.id));

describe.each([1, 2, 3, 4])('a clinic of 90 square metres, seed %i', (seed) => {
  const f = made(square(0, 0, 10, 9), 1, seed);
  const p = plan(f, 0, seed);
  test('has a waiting room behind its door, consulting rooms, a treatment room, medicine and a toilet', () => {
    expect(planFlaws(p, f)).toEqual([]);
    expect(p.fellBack).toBe(false);
    expect(p.rule).toBe('clinic');
    expect(p.rooms[p.doors.find((d) => d.outer !== null)?.a ?? -1]?.use).toBe('hospital');
    expect(count(p, 'consult')).toBeGreaterThanOrEqual(2);
    for (const use of ['treat', 'dispensary', 'toilet']) expect(count(p, use), use).toBeGreaterThanOrEqual(1);
  });
});

test('a clinic over several small floors has practices upstairs too', () => {
  const f = made(square(0, 0, 14, 9), 3);
  for (const floor of [0, 1, 2]) {
    const p = plan(f, floor);
    expect(planFlaws(p, f)).toEqual([]);
    expect(p.rule).toBe('clinic');
    expect(count(p, 'hospital')).toBeGreaterThanOrEqual(1);
    expect(count(p, 'consult')).toBeGreaterThanOrEqual(1);
  }
});

const BIG: Record<string, number[]> = {
  'a slab': square(0, 0, 48, 25),
  'an L': [0, 0, 56, 0, 56, 18, 20, 18, 20, 50, 0, 50],
};
describe.each(Object.entries(BIG))('a hospital of six floors in %s', (_, ring) => {
  describe.each([1, 2, 3])('seed %i', (seed) => {
    const f = made(ring, 6, seed, { basements: 1 });
    const plans = f.storeys.map((s) => plan(f, s.floor, seed));
    const of = (floor: number): FloorPlan => plans.find((p) => p.floor === floor) as FloorPlan;

    test('every floor can be walked', () => {
      for (const p of plans) {
        expect(planFlaws(p, f), `floor ${p.floor}`).toEqual([]);
        expect([p.fellBack, p.rule], `floor ${p.floor}`).toEqual([false, 'clinic']);
      }
    });

    test('the ground floor has an entrance hall, emergency, a pharmacy with its store, X-ray and consulting rooms', () => {
      const p = of(0);
      const main = p.doors.find((d) => d.outer !== null && f.doors[d.outer]?.kind === 'main');
      expect(p.rooms[main?.a ?? -1]?.use).toBe('reception');
      for (const use of ['emergency', 'waiting', 'dispensary', 'medicines', 'xray', 'toilet']) expect(count(p, use), use).toBeGreaterThanOrEqual(1);
      expect(count(p, 'consult')).toBeGreaterThanOrEqual(2);
      const store = all(p, 'medicines').map((r) => doorsOf(p, r).map((d) => p.rooms[d.a === r.id ? d.b : d.a]?.use));
      expect(store.flat()).toContain('dispensary');
    });

    test('upstairs there are wards at the windows with a station, medicine, linen and bathrooms', () => {
      const wards = plans.filter((p) => p.floor > 0 && count(p, 'ward') >= 4);
      expect(wards.length).toBeGreaterThanOrEqual(3);
      for (const p of wards) {
        for (const use of ['nurses', 'medicines', 'linen', 'wash']) expect(count(p, use), `${use} on ${p.floor}`).toBeGreaterThanOrEqual(1);
        const glass = new Set(windowsOf(f, p).map((g) => g.room));
        for (const w of all(p, 'ward')) {
          expect(glass.has(w.id), `ward ${w.id} on ${p.floor}`).toBe(true);
          expect(w.area).toBeGreaterThanOrEqual(15);
          expect(Math.max(...doorsOf(p, w).map((d) => d.width))).toBeGreaterThanOrEqual(1.2);
        }
      }
    });

    test('one floor has operating theatres, recovery and a laboratory', () => {
      const with_ = plans.filter((p) => count(p, 'theatre') > 0);
      expect(with_).toHaveLength(1);
      const [p] = with_ as [FloorPlan];
      expect(p.floor).toBeGreaterThan(0);
      for (const use of ['recovery', 'laboratory', 'scrub']) expect(count(p, use), use).toBeGreaterThanOrEqual(1);
      for (const t of all(p, 'theatre')) expect(t.area).toBeGreaterThanOrEqual(22);
    });

    test('below there are stores, a laundry and a mortuary', () => {
      const p = of(-1);
      for (const use of ['stock', 'washhouse', 'mortuary']) expect(count(p, use), use).toBeGreaterThanOrEqual(1);
    });
  });
});

test('without a floor below, the mortuary and the laundry are on the ground floor', () => {
  for (const seed of [1, 2, 3]) {
    const f = made(square(0, 0, 48, 25), 5, seed);
    expect(f.storeys.some((s) => s.floor < 0)).toBe(false);
    const p = plan(f, 0, seed);
    expect(planFlaws(p, f)).toEqual([]);
    for (const use of ['mortuary', 'washhouse', 'emergency', 'medicines']) expect(count(p, use), use).toBeGreaterThanOrEqual(1);
  }
});
