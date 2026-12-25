import { describe, expect, test } from 'vitest';
import type { Trade } from '../../../../src/content/trades.ts';
import { TRADE_FACTS } from '../../../../src/content/trades.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import type { Tenants } from '../../../../src/sim/building/tenants.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import type { PlaceFile, PlacePoint } from '../../../../src/sim/place/shape.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, street, town } from '../../../helpers/places.ts';

const point = (x: number, z: number, trade: Trade | null, more: Partial<PlacePoint> = {}): PlacePoint => ({ x, z, cls: 'shop', kind: 'shop', gives: null, trade, name: null, building: 0, ...more });
const pointsOf = (t: Tenants): number[] => [...t.doors.values(), ...[...t.floors.values()].flat()].flatMap((v) => (v.point === null ? [] : [v.point]));

function block(points: PlacePoint[], floors: number, ring = square(0, 0, 7, 12), more = {}): PlaceFile {
  const place = town({ radius: 100, buildings: [solid('a', [ring], floors * 3.5, { kind: 'shop', floors: Array.from({ length: floors }, () => 3.5), shops: points.map((_, i) => i), ...more })], streets: [street([-80, -8, 80, -8])] });
  place.points.push(...points);
  return place;
}
const frame = (place: PlaceFile, building = 0): Frame => frameOf(place, building, 1, propsAndMap(place, 1).doors) as Frame;

test('a narrow block with 14 tenants and 7 floors has them all, each once, food and shops low and bars high', () => {
  const trades: Trade[] = ['bar', 'bar', 'salon', 'clothes', 'noodles', 'restaurant', 'office', 'convenience', 'bar', 'clinic', 'cafe', 'salon', 'office', 'restaurant'];
  const f = frame(block(trades.map((t, i) => point(1 + (i % 6), 2, t)), 7));
  const found = pointsOf(f.tenants);
  expect(found.length).toBe(14);
  expect(new Set(found).size).toBe(14);
  expect(f.tenants.left).toEqual([]);
  // Every shop door leads to its own.
  f.doors.forEach((d, i) => d.kind === 'shop' && expect(f.tenants.doors.get(i)?.point).toBe(d.shop));
  const up = (low: boolean): number[] => [...f.tenants.floors].flatMap(([floor, list]) => list.filter((t) => TRADE_FACTS[t.trade].up === (low ? 0 : 2)).map(() => floor));
  const mean = (list: number[]): number => list.reduce((s, v) => s + v, 0) / list.length;
  expect(mean(up(false))).toBeGreaterThan(mean([...up(true), 1]));
  // The same again, whatever is asked first.
  expect(frame(block(trades.map((t, i) => point(1 + (i % 6), 2, t)), 7)).tenants).toEqual(f.tenants);
});

test('a shop that the map lists nobody in is one all the same', () => {
  const f = frame(block([], 1));
  expect(f.tenants.doors.size).toBe(1);
  const [only] = f.tenants.doors.values();
  expect(only?.point).toBeNull();
  expect(TRADE_FACTS[only?.trade as Trade].does).not.toBe('works');
  const food = frame(block([], 1, undefined, { kind: 'food' }));
  expect(TRADE_FACTS[[...food.tenants.doors.values()][0]?.trade as Trade].does).toBe('cooks');
});

test('points of an old save have a trade too', () => {
  const f = frame(block([point(2, 1, null, { gives: 'medicine' }), point(5, 1, null, { kind: 'food', gives: 'food' })], 2));
  const trades = [...f.tenants.doors.values(), ...[...f.tenants.floors.values()].flat()].map((t) => t.trade);
  expect(trades).toContain('pharmacy');
  expect(trades.some((t) => TRADE_FACTS[t].does === 'cooks')).toBe(true);
});

describe.each(LANDMARKS)('%s', (name) => {
  test('nobody rents twice, and nearly everybody finds a place in the shop buildings', () => {
    const place = placeOf(name);
    const { doors } = propsAndMap(place, 1);
    let [all, left, other] = [0, 0, 0];
    place.buildings.forEach((b, i) => {
      if (b.shops.length === 0) return;
      const f = frameOf(place, i, 1, doors);
      if (!f) return;
      const found = pointsOf(f.tenants);
      expect(new Set(found).size, `building ${i}`).toBe(found.length);
      expect([...found, ...f.tenants.left].sort((p, q) => p - q), `building ${i}`).toEqual([...b.shops].sort((p, q) => p - q));
      if (f.rule === 'shops') [all, left] = [all + b.shops.length, left + f.tenants.left.length];
      else other += f.tenants.left.length;
    });
    process.stdout.write(`${name}: ${left} of ${all} points in shop buildings found no floor (${((100 * left) / Math.max(1, all)).toFixed(0)}%), and ${other} in buildings of other kinds\n`);
    expect(left / Math.max(1, all)).toBeLessThan(0.2);
  }, 60_000);
});
