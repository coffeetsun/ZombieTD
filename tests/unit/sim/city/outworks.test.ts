import { describe, expect, test } from 'vitest';
import { tileIndex } from '../../../../src/content/surfaces.ts';
import { contains, distanceToRing } from '../../../../src/core/poly.ts';
import { aroundOf } from '../../../../src/sim/city/around.ts';
import { buildBuildings, facadeOf, pitchedOf, solidsOf } from '../../../../src/sim/city/buildings.ts';
import { CUT, type MeshData } from '../../../../src/sim/city/mesh.ts';
import { isOnTerrace, onTerrace, terraceOf } from '../../../../src/sim/city/terrace.ts';
import { stairSpot } from '../../../../src/sim/city/trim.ts';
import { createRng } from '../../../../src/core/rng.ts';
import type { Building } from '../../../../src/sim/place/shape.ts';
import { cityOf } from '../../../helpers/city.ts';
import { type Landmark, LANDMARKS, VIADUCTS } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square } from '../../../helpers/places.ts';

/** What stands out from walls: balconies, roofs over doors, terraces. */

const built = new Map<Landmark, ReturnType<typeof buildBuildings>['chunks']>();
const chunksOf = (name: Landmark): ReturnType<typeof buildBuildings>['chunks'] => {
  const known = built.get(name);
  if (known) return known;
  const { chunks } = buildBuildings(placeOf(name), 100, 1, cityOf(name).doors);
  built.set(name, chunks);
  return chunks;
};
interface Corner { x: number; y: number; z: number; cut: number; building: number }
function* cornersOf({ positions, more }: MeshData, of: Float32Array): Generator<Corner> {
  for (let i = 0; i < positions.length / 3; i++) yield { x: positions[i * 3] as number, y: positions[i * 3 + 1] as number, z: positions[i * 3 + 2] as number, cut: more[i * 4 + 3] as number, building: of[i] as number };
}

describe.each([...LANDMARKS, ...VIADUCTS])('in %s', (name) => {
  const place = placeOf(name);
  const { doors } = cityOf(name);

  test('nobody knocks their head on it, and none of it is over a road for cars', () => {
    const around = aroundOf(place);
    const wrong = new Set<string>();
    for (const { trim, trimOf } of chunksOf(name)) for (const { x, y, z, cut, building } of cornersOf(trim, trimOf)) {
      if (cut !== CUT.gone && cut !== CUT.over) continue;
      const { rings, height } = place.buildings[building] as Building;
      const off = contains(rings, x, z) ? 0 : distanceToRing(rings[0] ?? [], x, z);
      // The eaves of a shed may be as low as it is.
      if (y > 0.4 && y < 2 && off > 0.4 && height > 2.8) wrong.add(`${building}: ${off.toFixed(2)} m out at ${y.toFixed(2)} m`);
      if (cut === CUT.over && off > 0.5 && around.streetNear(x, z, -0.05, (s) => s.level === 'ground' && (s.cls === 'main' || s.cls === 'street'))) wrong.add(`${building}: over a road at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    expect([...wrong].slice(0, 8)).toEqual([]);
  });

  test('balconies hang on the walls that have them, clear of the neighbours', () => {
    const around = aroundOf(place);
    let [flats, having] = [0, 0];
    place.buildings.forEach((b, i) => {
      if (b.kind !== 'flats' && b.kind !== 'house' && b.kind !== 'hotel') return;
      const { balconies } = facadeOf(place, i, 1, doors);
      if (b.kind === 'flats' && b.floors.length > 2) [flats, having] = [flats + 1, having + (balconies.length > 0 ? 1 : 0)];
      if (b.kind === 'house') expect(balconies.length).toBeLessThanOrEqual(1);
      for (const { ax, az, bx, bz } of balconies) {
        const long = Math.hypot(bx - ax, bz - az);
        expect(long, `${i}`).toBeGreaterThan(2.3);
        const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
        expect(Math.min(...solidsOf(b).flatMap((s) => s.rings.map((r) => distanceToRing(r, mx, mz)))), `${i}`).toBeLessThan(0.3);
        for (const way of [1, -1]) {
          const [x, z] = [mx + ((bz - az) / long) * way, mz - ((bx - ax) / long) * way];
          if (!contains(b.rings, x, z)) expect(around.roofAt(x, z, i), `${i}`).toBe(0);
        }
      }
    });
    if (flats > 12) {
      expect(having / flats).toBeGreaterThan(0.3);
      expect(having / flats).toBeLessThan(0.95);
    }
  });

  test('large buildings have a roof over their main door where there is room for one', () => {
    const kinds = new Set(['hotel', 'mall', 'hospital', 'station']);
    const hooded = new Set<number>();
    for (const { trim, trimOf } of chunksOf(name)) for (const { cut, building } of cornersOf(trim, trimOf)) if (cut === CUT.over) hooded.add(building);
    const with_ = place.buildings.flatMap((b, i) => (kinds.has(b.kind) && (b.floors[0] ?? 0) >= 2.9 && doors.some((d) => d.building === i && d.kind === 'main') ? [i] : []));
    if (with_.length > 3) expect(with_.filter((i) => hooded.has(i)).length / with_.length).toBeGreaterThan(0.4);
  });
});

test('what is over a door weighs little beside the walls: the fullest square of a landmark has no more than 60,000 triangles of it', () => {
  for (const name of [...LANDMARKS, ...VIADUCTS]) for (const { trim } of chunksOf(name)) expect(trim.indexes.length / 3, name).toBeLessThan(60_000);
});

test('a terrace lies on its roof, away from the edge and from where the stairs come out', () => {
  let seen = 0;
  for (let n = 0; n < 40; n++) {
    const rings = [square(0, 0, 24 + n, 16 + n / 3)];
    const b: Building = { ...solid(`h${n}`, rings, 30, { kind: 'hotel' }) };
    const o = terraceOf(b, rings, 30, 1);
    if (!o) continue;
    seen++;
    for (const u of [-1, 1]) for (const v of [-1, 1]) {
      const [x, z] = onTerrace(o, (u * o.long) / 2, (v * o.wide) / 2);
      expect(contains(rings, x, z) && distanceToRing(rings[0] as number[], x, z) > 1).toBe(true);
    }
    const stairs = stairSpot(rings, createRng(1).fork('dress', b.id).fork('stairs'));
    if (stairs) expect(isOnTerrace(o, stairs.x, stairs.z, 1.8)).toBe(false);
  }
  expect(seen).toBeGreaterThan(12);
});

test('roofs are as the map says: a house may be flat, and a school may have slopes', () => {
  const slopes = (kind: Building['kind'], roof: Building['roof'], height = 8): number => {
    const b = solid('a', [square(0, 0, 14, 9)], height, { kind, roof });
    return pitchedOf(b, solidsOf(b)).length;
  };
  expect([slopes('house', null), slopes('house', 'pitched'), slopes('house', 'flat')]).toEqual([1, 1, 0]);
  expect([slopes('school', null), slopes('school', 'pitched'), slopes('school', 'pitched', 40)]).toEqual([0, 1, 0]);
});

test('a place from before has no roof over a door', () => {
  const place = placeOf('sapporo-station', 1, 2);
  const { chunks } = buildBuildings(place, 100, 1, cityOf('sapporo-station').doors.filter((d) => d.building < place.buildings.length));
  for (const { trim, trimOf } of chunks) for (const { cut } of cornersOf(trim, trimOf)) expect(cut).not.toBe(CUT.over);
  expect(tileIndex('ramp-gate')).toBeLessThan(256);
});
