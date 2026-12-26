import { describe, expect, test } from 'vitest';
import { contains } from '../../../../src/core/poly.ts';
import { makePlace, takenOut } from '../../../../src/sim/place/make.ts';
import type { RawFeatures } from '../../../../src/sim/place/raw.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { stripOf } from '../../../../src/sim/place/standing.ts';
import { type Landmark, landmark, LANDMARKS, VIADUCTS } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';
import { box, building, CENTRE, houses, lonLat, raw, shopAt } from './rawTown.ts';

/** What the map calls a building and is none. */

const made = (features: RawFeatures, radius = 800): PlaceFile => {
  const r = makePlace(features, 1, CENTRE, radius);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const way = (pts: [number, number][], more: Partial<RawFeatures['roads'][number]> = {}): RawFeatures['roads'][number] => ({ pts: pts.map(([x, z]) => lonLat(x, z)), cls: 'primary', subtype: 'road', level: 'ground', ...more });
const seen = { byMachine: true };
/** Shops in the houses of the town, so that none has to be guessed. */
const SHOPS = ['grocery_store', 'pharmacy_and_drug_store', 'hardware_store', 'restaurant', 'fashion_and_apparel_store', 'cafe'].map((category, i) => shopAt(-295 + i * 40, 425, category));
/** What one outline becomes in a town of houses. */
function becomes(own: RawFeatures['buildings'][number], more: Partial<RawFeatures> = {}): string {
  const place = made(raw([...houses(40), own], { ...more, points: [...SHOPS, ...(more.points ?? [])] }));
  const b = place.buildings.find((o) => o.id === own.id);
  return b ? b.kind : place.structures.length > 0 ? (place.structures[0]?.cls ?? '') : 'nothing';
}

describe('by what it lies on', () => {
  const viaduct = { roads: [way([[-200, 0], [200, 0]], { cls: 'subway', subtype: 'rail', level: 'bridge' })] };
  test('a strip that a machine saw along a viaduct is the viaduct', () => {
    expect(becomes(building('a', 0, -2.4, 16, { d: 4.6, ...seen }), viaduct)).toBe('nothing');
    // The same drawn by people, with a name, is under it.
    expect(becomes(building('a', 0, -4, 16, { d: 8, name: 'Kiosks' }), viaduct)).not.toBe('nothing');
  });
  test('the area of a footbridge is a deck, whoever named it', () => {
    const bridge = { areas: [{ cls: 'bridge', rings: [box(-1, -1, 32, 22)] }] };
    expect(becomes(building('a', 0, 0, 30, { d: 20, name: 'しぶにしデッキ' }), bridge)).toBe('deck');
    expect(becomes(building('a', 0, 0, 30, { d: 20, ...seen }), bridge)).toBe('nothing');
    // With floors, or with somebody in it, it is a building over the street.
    expect(becomes(building('a', 0, 0, 30, { d: 20, floors: 2 }), bridge)).not.toMatch(/deck|nothing/);
  });
  test('what a machine saw in the middle of a road is a lorry or a sign', () => {
    expect(becomes(building('a', 0, -3, 12, { d: 6, ...seen }), { roads: [way([[-200, 0], [200, 0]])] })).toBe('nothing');
  });
  test('over a platform there is a roof', () => {
    expect(becomes(building('a', 0, 0, 40, { d: 7 }), { areas: [{ cls: 'platform', rings: [box(-5, -0.5, 60, 8)] }] })).toBe('canopy');
  });
});

describe('by its word and its shape', () => {
  test('a roof is a roof on posts, unless somebody sells something under it', () => {
    expect(becomes(building('a', 0, 0, 12, { cls: 'roof' }))).toBe('canopy');
    expect(becomes(building('a', 0, 0, 12, { cls: 'roof' }), { points: [shopAt(5, 5, 'cafe')] })).not.toBe('canopy');
  });
  test('a tank has no rooms', () => {
    expect(becomes(building('a', 0, 0, 12, { cls: 'storage_tank' }))).toBe('tank');
  });
  test('a long thin strip is a covered way, and a narrow house that people drew is a house', () => {
    expect(becomes(building('a', 0, 0, 3, { d: 20, ...seen }))).toBe('canopy');
    expect(becomes(building('a', 0, 0, 3, { d: 12 }))).not.toBe('canopy');
    expect(stripOf([0, 0, 3, 0, 3, 20, 0, 20])).toEqual({ wide: 3, long: 20 });
  });
  test('a tall thin thing in a park is no block of flats', () => {
    const park = { areas: [{ cls: 'park', rings: [box(-60, -60, 160)] }] };
    expect(becomes(building('a', 0, 0, 14, { height: 40 }), park)).toBe('mast');
    expect(becomes(building('a', 0, 0, 14, { height: 40 }))).toBe('flats');
  });
  test('what nobody could stand up in is no building', () => {
    expect(becomes(building('a', 0, 0, 14, { height: 0.5 }))).toBe('plinth');
  });
});

describe('better guesses', () => {
  test('where people have drawn the town, what only a machine saw is a hut', () => {
    const { buildings } = made(raw([...houses(40), building('hut', -290, 380, 9, seen), building('drawn', -260, 380, 9)], { points: SHOPS }));
    const kind = (id: string): string | undefined => buildings.find((b) => b.id === id)?.kind;
    expect(kind('hut')).toBe('misc');
    expect(kind('drawn')).toBe('house');
  });
  test('where a machine has drawn all of it, it is a town all the same', () => {
    const { buildings } = made(raw(houses(60).map((b) => ({ ...b, ...seen, cls: undefined, subtype: undefined, floors: undefined }))));
    expect(buildings.filter((b) => b.kind === 'house' || b.kind === 'flats').length).toBeGreaterThan(40);
  });
  test('the land that it stands on tells', () => {
    const on = (cls: string, size = 25): string => becomes(building('a', 0, 0, size), { areas: [{ cls, rings: [box(-50, -50, 150)] }] });
    expect([on('school'), on('industrial'), on('hospital'), on('residential', 12)]).toEqual(['school', 'industrial', 'hospital', 'house']);
    expect(on('parking')).not.toBe('parking');
    expect(becomes(building('a', 0, 0, 25), { areas: [{ cls: 'parking', kind: 'multi-storey', rings: [box(-1, -1, 27)] }] })).toBe('parking');
  });
  test('and so does a name', () => {
    expect(['Genting Hotel Jurong', '新北海道ビルヂング', 'Main Distribution Substation 3', 'St Mary Church'].map((name) => becomes(building('a', 0, 0, 25, { name })))).toEqual(['hotel', 'office', 'misc', 'public']);
  });
});

/** Outlines that the game made into houses, flats and shops before, by where they are in a landmark, and what they are now. */
const NAMED: readonly (readonly [Landmark, x: number, z: number, now: string])[] = [
  ['jurong-east', -272, -341, 'drawn'],
  ['jurong-east', -237, -312, 'drawn'],
  ['jurong-east', -254, -326, 'drawn'],
  ['jurong-east', -201, -283, 'drawn'],
  ['shibuya-crossing', 17, 121, 'deck'],
  ['marina-bay-sands', 87, -218, 'drawn'],
  ['marina-bay-sands', 322, 123, 'mast'],
];
test.each(NAMED)('in %s the outline at %i, %i is no building', (name, x, z, now) => {
  const { raw: features, centre, radius } = landmark(name);
  const found = takenOut(features, 1, centre, radius).find(({ draft }) => Math.hypot(draft.x - x, draft.z - z) < 2);
  expect(found?.verdict === 'drawn' ? 'drawn' : found?.verdict?.cls).toBe(now);
  expect(placeOf(name).buildings.some((b) => b.id === found?.draft.id)).toBe(false);
});

/** How many outlines of each landmark are no building. Whoever changes a rule looks at all of them: `node scripts/map-sheet.ts <landmark>`. */
const COUNTS: Record<string, Record<string, number>> = {
  'marina-bay-sands': { canopy: 14, mast: 14, tower: 3, drawn: 1 },
  'shibuya-crossing': { canopy: 5, deck: 1, drawn: 1 },
  'sapporo-station': { canopy: 3 },
  levittown: { canopy: 3 },
  'bowdoin-square': { canopy: 1, drawn: 2 },
  'harvard-yard': { canopy: 1 },
  digbeth: { canopy: 2, drawn: 2 },
  'jurong-east': { canopy: 21, drawn: 5 },
};
test.each([...LANDMARKS, ...VIADUCTS])('%s loses no real building', (name) => {
  const { raw: features, centre, radius } = landmark(name);
  const gone = takenOut(features, 1, centre, radius);
  const count: Record<string, number> = {};
  for (const { verdict } of gone) count[verdict === 'drawn' ? 'drawn' : verdict.cls] = (count[verdict === 'drawn' ? 'drawn' : verdict.cls] ?? 0) + 1;
  console.log(`${name}: ${gone.length} of ${gone.length + placeOf(name).buildings.length} outlines are no building: ${JSON.stringify(count)}`);
  expect(count).toEqual(COUNTS[name]);
  // Nobody with floors, a kind or a shop is among them, but for what is only a roof.
  for (const { draft: d, verdict } of gone) {
    expect(d.realFloors ?? 1, d.id).toBeLessThan(2);
    if (verdict === 'drawn' || verdict.cls === 'deck') expect([d.cls, d.subtype], d.id).toEqual([undefined, undefined]);
  }
});

test('every bridge that is drawn from an outline has nothing standing on the same spot', () => {
  const { buildings, structures } = placeOf('shibuya-crossing');
  const deck = structures.find((s) => s.cls === 'deck');
  expect(deck).toBeDefined();
  expect(buildings.some((b) => contains(b.rings, 17, 121))).toBe(false);
});
