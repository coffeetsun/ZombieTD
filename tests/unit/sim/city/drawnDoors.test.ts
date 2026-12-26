import { describe, expect, test } from 'vitest';
import { SURFACES } from '../../../../src/content/surfaces.ts';
import { type Door, outsideOf } from '../../../../src/sim/building/doors.ts';
import { buildBuildings, type Chunk } from '../../../../src/sim/city/buildings.ts';
import { SURFACE } from '../../../../src/sim/city/mesh.ts';
import { footprintOf, propsAndMap } from '../../../../src/sim/city/props.ts';
import { regionsOf } from '../../../../src/sim/city/regions.ts';
import { isFree } from '../../../../src/sim/city/walk.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, street, town } from '../../../helpers/places.ts';
import { cityOf } from '../../../helpers/city.ts';

const DOOR = 255;
interface Bay {
  building: number;
  x: number;
  z: number;
  nx: number;
  nz: number;
  tile: string;
}

/** The middle of every bay that has a door on it, from the mesh alone. */
function drawn({ mesh, ranges }: Chunk): Bay[] {
  const out: Bay[] = [];
  for (const r of ranges) {
    for (let t = r.firstIndex; t < r.firstIndex + r.indexCount; t += 3) {
      const [a, , b] = [mesh.indexes[t], mesh.indexes[t + 1], mesh.indexes[t + 2]] as [number, number, number];
      // The first of the two triangles of a wall.
      if (mesh.indexes[t + 1] !== a + 1 || b !== a + 2) continue;
      if (mesh.more[a * 4 + 2] !== SURFACE.wall || mesh.tints[a * 4 + 3] === DOOR) continue;
      const at = (i: number): { x: number; z: number; u: number } => ({ x: mesh.positions[i * 3] ?? 0, z: mesh.positions[i * 3 + 2] ?? 0, u: mesh.uvs[i * 2] ?? 0 });
      const [p, q] = [at(a), at(b)];
      const u = ((mesh.tints[a * 4 + 3] ?? 0) + 0.5) * 3;
      const s = (u - p.u) / (q.u - p.u);
      // A bay that goes on around a slight bend is seen on both pieces, but its middle is on one.
      if (s < -1e-4 || s > 1 + 1e-4) continue;
      out.push({ building: r.building, x: p.x + (q.x - p.x) * s, z: p.z + (q.z - p.z) * s, nx: mesh.normals[a * 3] ?? 0, nz: mesh.normals[a * 3 + 2] ?? 0, tile: SURFACES[mesh.more[a * 4] ?? 0] ?? '' });
    }
  }
  return out;
}

const near = (bay: Bay, d: Door): boolean => bay.building === d.building && Math.hypot(bay.x - d.x, bay.z - d.z) < 0.05 && bay.nx * d.nx + bay.nz * d.nz > 0.99;

describe.each(LANDMARKS)('%s', (name) => {
  const place = placeOf(name);
  const { props, map, doors } = cityOf(name);
  const { chunks } = buildBuildings(place, 200, 1, doors);
  const bays = chunks.flatMap(drawn);

  test('every door is drawn in the middle of a bay, and no other bay has one', () => {
    // What is too small or broken to draw has no wall to show its door on.
    const there = new Set(chunks.flatMap((c) => c.ranges.map((r) => r.building)));
    // What stands open between columns has no door to draw.
    for (const d of doors) if (there.has(d.building) && d.kind !== 'open') expect(bays.some((b) => near(b, d)), `${d.kind} of ${d.building} at ${d.x}, ${d.z}`).toBe(true);
    for (const b of bays) {
      expect(doors.some((d) => near(b, d)), `${b.tile} on ${b.building} at ${b.x}, ${b.z}`).toBe(true);
      expect(b.tile).toMatch(/door|shut|single|ramp-gate/);
    }
  });

  test('nothing stands in front of a door, and everybody can still get to it', () => {
    const { inLargest } = regionsOf(map);
    for (const d of doors) {
      const out = outsideOf(d);
      expect(isFree(map, out.x, out.z, 0.3) && inLargest(out.x, out.z), `${d.kind} of ${d.building} at ${d.x}, ${d.z}`).toBe(true);
    }
    for (const p of props) {
      if (p.y > 1) continue;
      for (const [x, z] of footprintOf(p)) {
        for (const d of doors) {
          const [dx, dz] = [x - d.x, z - d.z];
          if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
          const [ahead, beside] = [dx * d.nx + dz * d.nz, Math.abs(dx * d.nz - dz * d.nx)];
          expect(ahead > 0 && ahead < 1.5 && beside < d.width / 2, `${p.kind} at ${p.x}, ${p.z}`).toBe(false);
        }
      }
    }
  });
});

test('a door near a corner cuts its own bay and leaves the windows above whole', () => {
  const place = town({ radius: 60, buildings: [solid('a', [square(-1, 10, 2)], 9, { kind: 'house' })], streets: [street([-50, 0, 50, 0])] });
  const { doors } = propsAndMap(place, 1);
  const chunk = buildBuildings(place, 1000, 1, doors).chunks.find((c) => c.ranges.length > 0) as Chunk;
  expect(drawn(chunk).filter((b) => near(b, doors[0] as Door))).toHaveLength(1);
});
