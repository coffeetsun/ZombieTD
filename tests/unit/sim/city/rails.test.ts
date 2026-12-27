import { describe, expect, test } from 'vitest';
import { toMetres } from '../../../../src/core/geo.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { boardingOf } from '../../../../src/sim/city/boarding.ts';
import { buildGround } from '../../../../src/sim/city/ground.ts';
import { railPierSteps } from '../../../../src/sim/city/railMesh.ts';
import { railsOf, sectionSteps, type Track } from '../../../../src/sim/city/rails.ts';
import { platformsOf } from '../../../../src/sim/city/structures.ts';
import { buildWalkMap, isFree } from '../../../../src/sim/city/walk.ts';
import type { PlaceFile, Street } from '../../../../src/sim/place/shape.ts';
import { cityOf } from '../../../helpers/city.ts';
import { type Landmark, landmark, LANDMARKS, VIADUCTS } from '../../../helpers/landmarks.ts';
import { flaws, triangles, vertices } from '../../../helpers/mesh.ts';
import { placeOf, street, town } from '../../../helpers/places.ts';
import { blockedAt, go } from '../../../helpers/ways.ts';

/** Railways of places made since step 10: every track of the map, one by one, at the height where trains run. */

const now = (has: Parameters<typeof town>[0]): PlaceFile => ({ ...town(has), formatVersion: 3 });
const rail = (pts: number[], more: Partial<Street> = {}): Street => street(pts, { cls: 'rail', width: 3, ...more });
const over = { level: 'bridge', tier: 1 } as const;

type Line = readonly (readonly [number, number])[];
/** How many of these lines go through the cut from one spot to another, and how far along it each does. */
function through(lines: readonly Line[], [ax, az, bx, bz]: readonly [number, number, number, number]): number[] {
  const out: number[] = [];
  for (const line of lines) {
    line.slice(1).forEach(([qx, qz], i) => {
      const [px, pz] = line[i] as readonly [number, number];
      const whole = (bx - ax) * (qz - pz) - (bz - az) * (qx - px);
      if (whole === 0) return;
      const t = ((px - ax) * (qz - pz) - (pz - az) * (qx - px)) / whole;
      const u = ((px - ax) * (bz - az) - (pz - az) * (bx - ax)) / whole;
      if (t >= 0 && t <= 1 && u >= 0 && u < 1) out.push(t * Math.hypot(bx - ax, bz - az));
    });
  }
  return out.sort((a, b) => a - b);
}
const drawn = (tracks: readonly Track[]): Line[] => tracks.map(({ line }) => line.map(([x, , z]) => [x, z] as const));
const mapped = (name: Landmark): Line[] => {
  const { raw, centre } = landmark(name);
  return raw.roads.filter((r) => r.subtype === 'rail' && r.level !== 'tunnel').map((r) => r.pts.map(([lon, lat]) => {
    const { x, z } = toMetres(centre, { lat, lon });
    return [x, z] as const;
  }));
};

describe('at the landmarks', () => {
  // Across the four tracks north of Shibuya and the four at its platforms, the throat of Sapporo station and its other end, and the two lines at Jurong East.
  test.each([
    ['shibuya-crossing', [0, -150, 200, -150], 4],
    ['shibuya-crossing', [60, 180, 260, 180], 4],
    ['sapporo-station', [150, -150, 150, 150], 11],
    ['sapporo-station', [250, -150, 250, 150], 15],
    ['jurong-east', [-50, -200, 250, -200], 2],
    ['jurong-east', [-100, 60, 100, 60], 5],
  ] as const)('%s has as many tracks across %j as the map', (name, cut, count) => {
    const made = through(drawn(railsOf(placeOf(name))), cut);
    const real = through(mapped(name), cut);
    expect(made).toHaveLength(count);
    expect(real).toHaveLength(count);
    // And each where it is.
    made.forEach((at, i) => expect(Math.abs(at - (real[i] as number))).toBeLessThan(0.6));
  });

  test.each([...LANDMARKS, ...VIADUCTS])('no track of %s is lost', (name) => {
    const place = placeOf(name);
    const long = (lines: readonly Line[]): number => lines.reduce((sum, line) => sum + line.slice(1).reduce((s, [x, z], i) => s + Math.hypot(x - (line[i] as readonly [number, number])[0], z - (line[i] as readonly [number, number])[1]), 0), 0);
    const inside = place.streets.filter((s) => s.cls === 'rail' && s.level !== 'tunnel').map((s): Line => Array.from({ length: s.pts.length / 2 }, (_, i) => [s.pts[i * 2] as number, s.pts[i * 2 + 1] as number] as const));
    expect(long(drawn(railsOf(place)))).toBeCloseTo(long(inside), -1);
  });

  test.each([...LANDMARKS, ...VIADUCTS])('no viaduct of %s comes down on a street', (name) => {
    const place = placeOf(name);
    const streets = place.streets.filter((s) => s.level === 'ground' && s.cls !== 'rail');
    const low: string[] = [];
    for (const { line, raised } of railsOf(place)) {
      line.slice(1).forEach((b, i) => {
        const a = line[i] as Track['line'][number];
        if (!raised || Math.min(a[1], b[1]) > 4) return;
        for (const s of streets) for (let k = 0; k + 3 < s.pts.length; k += 2) if (through([[[a[0], a[2]], [b[0], b[2]]]], s.pts.slice(k, k + 4) as [number, number, number, number]).length > 0) low.push(`${s.cls} under ${a[1]} m at ${a[0]}, ${a[2]}`);
      });
    }
    expect(low).toEqual([]);
  });

  test('one can walk under the viaduct at Jurong East, and its columns stand there', () => {
    const place = placeOf('jurong-east');
    const tracks = railsOf(place);
    const piers = runAll(railPierSteps(place, tracks, runAll(sectionSteps(tracks))));
    expect(piers.length).toBeGreaterThan(20);
    const { map } = cityOf('jurong-east');
    for (const p of piers.slice(0, 30)) for (const c of p.columns) expect(isFree(map, p.x + p.dz * c, p.z - p.dx * c, 0)).toBe(false);
    const free = tracks.flatMap(({ line, raised }) => (raised ? line.filter(([x, y, z]) => y > 4 && isFree(map, x, z, 0.3)) : []));
    const all = tracks.flatMap(({ line, raised }) => (raised ? line.filter(([, y]) => y > 4) : []));
    expect(free.length).toBeGreaterThan(all.length * 0.4);
  });
});

describe('one by one', () => {
  test('a way goes under a viaduct, over no track that lies on the ground', () => {
    const map = (level: Partial<Street>) => buildWalkMap(now({ radius: 120, streets: [rail([-120, 0, 120, 0], level), rail([-120, 4, 120, 4], level)] }));
    const [from, to] = [{ x: 0, z: -20, level: 0 as const }, { x: 0, z: 24, level: 0 as const }];
    const under = map(over);
    const path = go(under, from, to);
    expect([path.reached, blockedAt(under, path)]).toEqual([true, null]);
    expect(path.length).toBeLessThan(46);
    expect(go(map({}), from, to).reached).toBe(false);
  });

  test('a tunnel draws nothing above it', () => {
    const [with_, without] = [now({ radius: 120, streets: [rail([-120, 0, 120, 0], { level: 'tunnel' })] }), now({ radius: 120 })];
    expect(railsOf(with_)).toEqual([]);
    const [a, b] = [buildGround(with_), buildGround(without)];
    for (const k of ['streets', 'bridges'] as const) expect(vertices(a[k]).length, k).toBe(vertices(b[k]).length);
  });

  test('a bank comes down to where a road crosses, and a street so near a bridge goes under as well', () => {
    const line = (road: number): Track[] => [...railsOf(now({ radius: 400, streets: [rail([-300, 0, -20, 0]), rail([-20, 0, 20, 0], over), rail([20, 0, 300, 0]), street([0, -40, 0, 40]), street([road, -40, road, 40])] }))];
    const heightAt = (tracks: Track[], x: number): number => Math.min(...tracks.flatMap(({ line: l }) => l.filter((p) => Math.abs(p[0] - x) < 4).map((p) => p[1])));
    expect(heightAt(line(200), 200)).toBe(0);
    expect(heightAt(line(200), 0)).toBe(5);
    expect(heightAt(line(40), 40)).toBeGreaterThan(4.5);
    expect(heightAt(line(40), 0)).toBe(5);
  });

  test('where two tracks become one, no wall stands across them', () => {
    const place = now({ radius: 200, streets: [rail([-150, 0, 0, 0, 150, 0], over), rail([-150, 5, -60, 5, 0, 0], over)] });
    const { bridges } = buildGround(place);
    expect(flaws(bridges)).toEqual([]);
    const tracks = railsOf(place);
    const high = triangles(bridges).filter(({ points }) => points.some((p) => p[1] > 5.3));
    expect(high.length).toBeGreaterThan(20);
    for (const { points } of high) {
      const [x, z] = [0, 2].map((k) => points.reduce((sum, p) => sum + (p[k as 0 | 2] as number), 0) / 3) as [number, number];
      const off = Math.min(...tracks.flatMap(({ line }) => line.slice(1).map((b, i) => {
        const a = line[i] as Track['line'][number];
        const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(a[0] + dx * t - x, a[2] + dz * t - z);
      })));
      expect(off).toBeGreaterThan(1.6);
    }
  });

  test('a platform in the open is as high as its track needs', () => {
    const beside = (level: Partial<Street>) => platformsOf(now({ radius: 200, streets: [rail([-150, 0, 150, 0], level)], ground: [{ cls: 'paved', use: 'platform', rings: [[-40, 2, 40, 2, 40, 6, -40, 6]] }] }));
    expect(beside({})).toEqual([]);
    expect(beside(over)).toMatchObject([{ cls: 'deck', height: 5.9 }]);
  });

  test('places from before keep the railways they have', () => {
    expect(railsOf(placeOf('shibuya-crossing', 1, 2))).toEqual([]);
  });
});

test('a railway for all of a place weighs little: a long straight viaduct is a few pieces', () => {
  // A copy, for which nobody has asked yet how its platforms are come to: they are weighed below.
  const alone = buildGround({ ...placeOf('jurong-east') }).bridges.indexes.length / 3;
  // Six kilometres of track on 14 lines, their piers, 23 roofs and the footbridges.
  expect(alone).toBeLessThan(14_000);
});

test.each(['jurong-east', 'sapporo-station', 'shibuya-crossing', 'digbeth'] as const)('the platforms of %s with their roofs and stairs weigh little too', (name) => {
  const place = { ...placeOf(name) };
  const alone = buildGround({ ...place }).bridges.indexes.length / 3;
  buildWalkMap(place);
  const { platforms } = boardingOf(place);
  expect(platforms.length).toBeGreaterThan(0);
  expect((buildGround(place).bridges.indexes.length / 3 - alone) / platforms.length).toBeLessThan(1_600);
});
