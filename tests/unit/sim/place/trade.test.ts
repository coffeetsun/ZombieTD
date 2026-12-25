import { describe, expect, test } from 'vitest';
import { TRADES } from '../../../../src/content/trades.ts';
import { stationOf, tradeOf } from '../../../../src/sim/place/trade.ts';
import type { PlacePoint } from '../../../../src/sim/place/shape.ts';
import { landmark, LANDMARKS } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, town } from '../../../helpers/places.ts';

const point = (more: Partial<PlacePoint>): PlacePoint => ({ x: 1, z: 2, cls: 'shop', kind: 'shop', gives: null, trade: null, name: null, building: null, ...more });

describe.each(LANDMARKS)('%s', (name) => {
  const place = placeOf(name);

  test('whatever is no tree has a trade, and trees have none', () => {
    for (const p of place.points) expect(p.trade !== null, `${p.cls} ${p.kind} ${p.name}`).toBe(p.cls !== 'tree');
  });

  test('without one, the same point always gets the same, and one that fits it', () => {
    for (const p of place.points) {
      if (p.cls === 'tree') continue;
      const old = { ...p, trade: null };
      const trade = tradeOf(old, 1, place.buildings[p.building ?? -1]);
      expect(TRADES).toContain(trade);
      expect(tradeOf({ ...old }, 1, place.buildings[p.building ?? -1])).toBe(trade);
      if (p.gives === 'medicine') expect(['pharmacy', 'clinic', 'hospital']).toContain(trade);
      if (p.gives === 'tools') expect(trade).toBe('hardware');
      if (p.kind === 'food') expect(['restaurant', 'noodles', 'cafe', 'bar', 'fast_food', 'bakery']).toContain(trade);
      if (p.kind === 'police_fire') expect(['police', 'fire']).toContain(trade);
    }
  });
});

test('the map’s own words decide where they are clear', () => {
  const all = LANDMARKS.flatMap((name) => {
    const { raw } = landmark(name);
    // Only names that come once say for sure which point it is.
    const by = new Map([...Map.groupBy(raw.points, (p) => p.name)].flatMap(([n, l]) => (l.length === 1 ? [[n, l[0]?.category] as const] : [])));
    return placeOf(name).points.map((p) => ({ trade: p.trade, category: by.get(p.name ?? undefined) }));
  });
  const only = (category: string): Set<string | null> => new Set(all.filter((p) => p.category === category).map((p) => p.trade));
  expect(only('pharmacy_and_drug_store')).toEqual(new Set(['pharmacy']));
  expect(only('convenience_store')).toEqual(new Set(['convenience']));
  expect(only('coffee_shop')).toEqual(new Set(['cafe']));
  expect(only('fire_station')).toEqual(new Set(['fire']));
  // A restaurant may be any of several.
  expect(only('restaurant').size).toBeGreaterThan(2);
  process.stdout.write(`${Object.entries(Object.groupBy(all, (p) => p.trade ?? '-')).map(([t, l]) => `${l?.length} ${t}`).join(', ')}\n`);
});

test('another seed guesses otherwise, and shops of an old save are not all alike', () => {
  const many = Array.from({ length: 80 }, (_, i) => point({ x: i * 7 }));
  const trades = many.map((p) => tradeOf(p, 1, undefined));
  expect(new Set(trades).size).toBeGreaterThan(8);
  expect(many.map((p) => tradeOf(p, 2, undefined))).not.toEqual(trades);
});

test('police or fire: by who is in it, else by its name, else by luck', () => {
  const place = town({
    buildings: [
      solid('a', [square(0, 0, 10)], 6, { kind: 'police_fire', shops: [0] }),
      solid('b', [square(20, 0, 10)], 6, { kind: 'police_fire', name: 'Lambeth Fire Station' }),
      solid('c', [square(40, 0, 10)], 6, { kind: 'police_fire', name: '中央警察署' }),
      solid('d', [square(60, 0, 10)], 6, { kind: 'police_fire' }),
    ],
  });
  place.points.push(point({ kind: 'police_fire', trade: 'fire', building: 0 }));
  expect([0, 1, 2].map((i) => stationOf(place, i, 1))).toEqual(['fire', 'fire', 'police']);
  expect(new Set(Array.from({ length: 30 }, (_, seed) => stationOf(place, 3, seed))).size).toBe(2);
});
