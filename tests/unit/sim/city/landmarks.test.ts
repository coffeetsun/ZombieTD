import { expect, test } from 'vitest';
import { buildBuildings } from '../../../../src/sim/city/buildings.ts';
import { buildGround } from '../../../../src/sim/city/ground.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { flaws } from '../../../helpers/mesh.ts';
import { fullSize, placeOf } from '../../../helpers/places.ts';

const places: [string, () => PlaceFile][] = [...LANDMARKS.map((name): [string, () => PlaceFile] => [name, () => placeOf(name)]), ['6,000 buildings', () => fullSize()]];

test.each(places)('%s can be built whole, soundly and quickly', (name, make) => {
  const place = make();
  const began = performance.now();
  const { chunks } = buildBuildings(place, 200);
  const flat = buildGround(place);
  const took = performance.now() - began;
  let triangles = 0;
  let trims = 0;
  let furthest = 0;
  for (const mesh of [...chunks.map((c) => c.mesh), ...chunks.map((c) => c.trim), flat.ground, flat.streets, flat.water, flat.waterMask, flat.bridges]) {
    expect(flaws(mesh)).toEqual([]);
    // Trims are drawn only on the blocks around the person.
    if (chunks.some((c) => c.trim === mesh)) trims += mesh.indexes.length / 3;
    else triangles += mesh.indexes.length / 3;
    for (const v of mesh.positions) furthest = Math.max(furthest, Math.abs(v));
  }
  process.stdout.write(`${name}: ${place.buildings.length} buildings, ${chunks.length} chunks, ${triangles} triangles and ${trims} of trim, ${Math.round(took)} ms\n`);
  expect(triangles).toBeGreaterThan(1000);
  expect(triangles).toBeLessThan(400_000);
  // Balconies and what else stands out from walls (step 10) took the 6,000 buildings from 1.6 s to about 3 s on a slow machine. The owner accepted that on 26 Dec 2026.
  expect(took).toBeLessThan(4500);
  // Nothing shoots off across the map.
  expect(furthest).toBeLessThan(place.radius + 500);
  expect(chunks.flatMap((c) => c.ranges).length).toBeGreaterThan(place.buildings.length * 0.98);
}, 30_000);
