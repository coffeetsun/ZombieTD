import { describe, expect, test } from 'vitest';
import { area, centroid, contains, distanceToStretch } from '../../../../src/core/poly.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { courtsOn, spotIn } from '../../../../src/sim/city/courts.ts';
import { isPark } from '../../../../src/sim/city/parkThings.ts';
import { footprintOf, propsAndMap } from '../../../../src/sim/city/props.ts';
import { layParks } from '../../../../src/sim/place/parks.ts';
import type { Ground, PlaceFile, Street } from '../../../../src/sim/place/shape.ts';
import { cityOf } from '../../../helpers/city.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, street, town } from '../../../helpers/places.ts';
import { go } from '../../../helpers/ways.ts';

/** Parks of which the map only knows the outline, and what stands in all of them. */

/** A park with a street on each of its sides, and houses across them. */
function parkOf(w: number, d: number, seed = 1, more: { streets?: Street[]; ground?: Ground[] } = {}): PlaceFile {
  const [x0, z0] = [-w / 2, -d / 2];
  const far = 400;
  const base = town({
    radius: far,
    buildings: [-1, 1].map((k) => solid(`h${k}`, [square(k * (w / 2 + 24) - 6, -6, 12, 12)])),
    streets: [street([-far, z0 - 7, far, z0 - 7]), street([-far, -z0 + 7, far, -z0 + 7]), street([x0 - 7, -far, x0 - 7, far]), street([-x0 + 7, -far, -x0 + 7, far]), ...(more.streets ?? [])],
    ground: [{ cls: 'green', use: 'park', rings: [square(x0, z0, w, d)] }, ...(more.ground ?? [])],
  });
  const laid = layParks({ ...base, stands: [] }, createRng(seed));
  return { ...base, formatVersion: 3, streets: [...base.streets, ...laid.streets], ground: [...base.ground, ...laid.ground], structures: laid.structures, spots: laid.spots };
}
const paths = (place: PlaceFile): Street[] => place.streets.filter((s) => s.use === 'path');
const offOf = (s: Street, x: number, z: number): number => {
  let off = Infinity;
  for (let i = 0; i + 3 < s.pts.length; i += 2) off = Math.min(off, distanceToStretch(x, z, ...(s.pts.slice(i, i + 4) as [number, number, number, number])));
  return off - s.width / 2;
};
const endsOf = ({ pts }: Street): [number, number][] => [[pts[0] as number, pts[1] as number], [pts.at(-2) as number, pts.at(-1) as number]];
/** How many pieces the paths fall into: two touch when an end of one is on the other, or both are on one square. */
function pieces(place: PlaceFile): number {
  const all = paths(place);
  const squares = place.ground.filter((g) => g.use === 'plaza').map((g): Street => ({ ...street([...(g.rings[0] as number[]), ...(g.rings[0] as number[]).slice(0, 2)]), width: 1 }));
  const nodes = [...all, ...squares];
  const seen = new Set([0]);
  const touch = (a: Street, b: Street): boolean => endsOf(a).some(([x, z]) => offOf(b, x, z) < 1.2) || endsOf(b).some(([x, z]) => offOf(a, x, z) < 1.2);
  let count = 0;
  const left = new Set(nodes.map((_, i) => i));
  while (left.size > 0) {
    const [first] = left as Set<number>;
    const own = [first as number];
    left.delete(first as number);
    for (const i of own) for (const k of [...left]) if (touch(nodes[i] as Street, nodes[k] as Street)) {
      own.push(k);
      left.delete(k);
    }
    seen.clear();
    // A square under a shelter is no path.
    if (own.some((i) => i < all.length)) count++;
  }
  return count;
}

const SIZES = [[25, 20], [40, 28], [70, 45], [120, 90], [250, 200]] as const;
describe.each(SIZES)('a park of %i by %i metres', (w, d) => {
  test.each([1, 2, 3])('has paths from street to street that hang together (%i)', (seed) => {
    const place = parkOf(w, d, seed);
    expect(pieces(place)).toBe(1);
    // Ends that lie on a pavement outside are gates.
    const gates = paths(place).flatMap(endsOf).filter(([x, z]) => Math.abs(x) > w / 2 + 0.5 || Math.abs(z) > d / 2 + 0.5);
    expect(gates.length).toBeGreaterThanOrEqual(w * d < 1500 ? 2 : 3);
    const { map } = propsAndMap(place, 1);
    const [first, ...rest] = gates.map(([x, z]) => ({ x, z, level: 0 as const }));
    for (const to of rest) expect(go(map, first as { x: number; z: number; level: 0 }, to).reached).toBe(true);
    // And one gets to everything there is.
    for (const g of place.ground.filter((o) => o.use === 'playground' || o.use === 'fitness' || o.use === 'tennis' || o.use === 'basketball' || o.use === 'football')) {
      const way = go(map, first as { x: number; z: number; level: 0 }, { ...centroid(g.rings[0] as number[]), level: 0 });
      const end = way.points.at(-1) as { x: number; z: number };
      expect(contains(g.rings, end.x, end.z), g.use ?? '').toBe(true);
    }
  });

  test('has what its size asks for', () => {
    const place = parkOf(w, d);
    const { props } = propsAndMap(place, 1);
    const own = props.filter((p) => Math.abs(p.x) < w / 2 && Math.abs(p.z) < d / 2);
    const count = (kind: string): number => own.filter((p) => p.kind === kind).length;
    const has = (use: string): boolean => place.ground.some((g) => g.use === use);
    const size = w * d;
    expect(count('bench')).toBeGreaterThanOrEqual(Math.max(1, Math.min(20, Math.floor(size / 900))));
    expect(count('tree')).toBeGreaterThanOrEqual(Math.min(60, Math.floor(size / 160)));
    expect(count('flowers')).toBeGreaterThan(0);
    expect(count('parkLamp')).toBeGreaterThan(0);
    if (size > 1500) expect(has('playground') || has('fitness')).toBe(true);
    if (size > 3000) expect([place.structures.some((s) => s.cls === 'canopy'), has('playground')]).toEqual([true, true]);
    if (size > 40_000) {
      expect(['tennis', 'basketball', 'football'].some(has)).toBe(true);
      expect(new Set(own.filter((p) => p.kind === 'tree').map((p) => p.variant)).size).toBeGreaterThan(3);
      expect(count('swing') + count('slide') + count('climber')).toBeGreaterThan(1);
    }
    // There is lawn left between it all.
    const laid = place.ground.filter((g) => !isPark(g)).reduce((sum, g) => sum + Math.abs(area(g.rings[0] as number[])), 0) + paths(place).reduce((sum, s) => sum + s.width * s.pts.slice(2).reduce((l, v, i) => l + (i % 2 === 0 ? Math.hypot(v - (s.pts[i] as number), (s.pts[i + 3] as number) - (s.pts[i + 1] as number)) : 0), 0), 0);
    expect(laid / size).toBeLessThan(0.5);
  });
});

test('what the map knows of a park stays, and only what it lacks is added', () => {
  const own = [[-60, 0, 60, 0], [0, -45, 0, 45], [-60, -40, 0, 0, 60, 40]].map((pts) => street(pts, { cls: 'footpath', width: 2 }));
  const place = parkOf(120, 90, 1, { streets: own, ground: [{ cls: 'green', use: 'playground', rings: [square(20, -38, 16, 14)] }] });
  for (const s of own) expect(place.streets).toContainEqual(s);
  // No second playground, and nothing in the one there is. Paths of its own only lead to what was added.
  expect(place.ground.filter((g) => g.use === 'playground')).toHaveLength(1);
  expect(paths(place).every((s) => s.width < 2)).toBe(true);
});

test('greens beside roads are no parks', () => {
  const laid = layParks({ ...town({ streets: [street([-50, 0, 50, 0])], ground: [{ cls: 'green', rings: [square(-50, 5, 100, 40)] }] }), stands: [] }, createRng(1));
  expect([laid.streets, laid.ground]).toEqual([[], []]);
});

test.each(LANDMARKS)('in %s nothing stands on a path of a park, on a bed or in a pond', (name) => {
  const place = placeOf(name);
  const { props } = cityOf(name);
  const all = paths(place);
  const shut = place.ground.filter((g) => g.use === 'pond' || g.use === 'bed');
  const wrong = props.filter((p) => p.y === 0 && p.blocks > 0 && p.kind !== 'car' && footprintOf(p).some(([x, z]) => all.some((s) => Math.hypot((s.pts[0] as number) - x, (s.pts[1] as number) - z) < 300 && offOf(s, x, z) < -0.35) || (p.kind !== 'flowers' && shut.some((g) => contains(g.rings, x, z)))));
  expect(wrong.map((p) => `${p.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`)).toEqual([]);
});

test('courts have their real size, and as many as there is room for', () => {
  const on = (use: 'tennis' | 'basketball' | 'football', w: number, d: number) => courtsOn({ cls: 'paved', use, rings: [square(0, 0, w, d)] });
  expect(on('tennis', 36, 18)).toHaveLength(1);
  expect(on('tennis', 36, 60)).toHaveLength(4);
  expect(on('basketball', 30, 17).map((c) => c.game)).toEqual(['basketball']);
  expect(on('basketball', 16, 16).map((c) => c.game)).toEqual(['half']);
  expect(on('football', 110, 72)[0]).toMatchObject({ long: 105, wide: 68 });
  expect(on('tennis', 10, 10)).toEqual([]);
  for (const c of on('tennis', 36, 60)) for (const u of [-1, 1]) for (const v of [-1, 1]) expect(contains([square(0, 0, 36, 60)], ...spotIn(c, (u * c.long) / 2, (v * c.wide) / 2))).toBe(true);
});
