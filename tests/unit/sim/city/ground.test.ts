import { expect, test } from 'vitest';
import { clipToCircle, distanceToRing } from '../../../../src/core/poly.ts';
import { buildGround } from '../../../../src/sim/city/ground.ts';
import { SURFACES, tileIndex } from '../../../../src/content/surfaces.ts';
import { landUse } from '../../../../src/sim/city/landUse.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { SURFACE } from '../../../../src/sim/city/mesh.ts';
import { facing, flaws, triangles, vertices } from '../../../helpers/mesh.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

const ROAD = 0.04;
const PAVEMENT = 0.15;
const atHeight = (mesh: Parameters<typeof vertices>[0], y: number) => vertices(mesh).filter((p) => Math.abs(p[1] - y) < 1e-4);
type Mesh = Parameters<typeof vertices>[0];
const tileAt = (mesh: Mesh, corner: number): number => mesh.tiles[corner * 4] ?? -1;
/** The corners that wear a tile. */
const wearing = (mesh: Mesh, id: Parameters<typeof tileIndex>[0]) => vertices(mesh).filter((_, i) => tileAt(mesh, i) === tileIndex(id));
/** The triangles of a bridge that are walked on, and not the tops of its railings. */
const decks = (mesh: Mesh) => triangles(mesh).filter((t, i) => t.normal[1] > 0.5 && tileAt(mesh, mesh.indexes[i * 3] ?? -1) !== tileIndex('render'));
const covers = (mesh: Parameters<typeof triangles>[0], x: number, z: number, y: number): boolean =>
  triangles(mesh).some(({ points }) => {
    if (points.some((p) => Math.abs(p[1] - y) > 1e-4)) return false;
    const side = points.map((a, i) => {
      const b = points[(i + 1) % 3] ?? a;
      return (b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0]);
    });
    return side.every((s) => s >= -1e-6) || side.every((s) => s <= 1e-6);
  });

test('the ground is a disc that reaches 300 m past the place', () => {
  const { ground } = buildGround(town({ radius: 500 }));
  expect(flaws(ground)).toEqual([]);
  expect(Math.max(...vertices(ground).map((p) => Math.hypot(p[0], p[2])))).toBeCloseTo(800, 3);
  expect(new Set(vertices(ground).map((p) => p[1]))).toEqual(new Set([0]));
});

test('green lies on the ground and paved squares with the streets', () => {
  const { ground, streets } = buildGround(
    town({ ground: [{ rings: [square(0, 0, 20), square(5, 5, 5)], cls: 'green' }, { rings: [square(40, 0, 20)], cls: 'paved' }] }),
  );
  expect(covers(ground, 2, 2, 0.02)).toBe(true);
  expect(covers(ground, 7, 7, 0.02)).toBe(false);
  expect(covers(streets, 50, 10, 0.02)).toBe(true);
});

test('a straight street is a ribbon of its width, with a pavement 2 m wider on each side', () => {
  const { streets } = buildGround(town({ streets: [street([-50, 0, 50, 0])] }));
  expect(flaws(streets)).toEqual([]);
  const off = (p: number[]): number => Math.hypot(Math.max(0, Math.abs(p[0] ?? 0) - 50), p[2] ?? 0);
  const road = atHeight(streets, ROAD);
  expect(road.length).toBeGreaterThan(4);
  for (const p of road) expect(Math.abs(off(p) - 4)).toBeLessThan(0.01);
  const pavement = wearing(streets, 'pavement-a').filter((p) => Math.abs(p[1] - PAVEMENT) < 1e-4);
  expect(pavement.length).toBeGreaterThan(4);
  for (const p of pavement) expect(Math.abs(off(p) - 6)).toBeLessThan(0.01);
});

test('a bend is filled and round, never a spike', () => {
  for (const pts of [[-50, 0, 0, 0, 0, 50], [-50, 0, 0, 0, 0, -50], [-50, 0, 0, 0, -50, 3], [-50, 0, 0, 0, 0, 0, 50, 0]]) {
    const { streets } = buildGround(town({ streets: [street(pts, { cls: 'lane' })] }));
    expect(flaws(streets)).toEqual([]);
    for (const p of vertices(streets)) expect(distanceToRing([...pts, ...pts.slice(2, -2)], p[0], p[2])).toBeLessThan(4.01);
    for (let a = 0; a < 16; a++) expect(covers(streets, 3.7 * Math.cos((a * Math.PI) / 8), 3.7 * Math.sin((a * Math.PI) / 8), ROAD), `${pts} at ${a}`).toBe(true);
  }
});

test('only main roads and streets have pavements, and rail has none', () => {
  for (const cls of ['lane', 'footpath', 'steps', 'rail'] as const) {
    const { streets } = buildGround(town({ streets: [street([0, 0, 50, 0], { cls })] }));
    expect(atHeight(streets, PAVEMENT), cls).toEqual([]);
    expect(atHeight(streets, ROAD).length, cls).toBeGreaterThan(0);
  }
  expect(atHeight(buildGround(town({ streets: [street([0, 0, 50, 0], { cls: 'main' })] })).streets, PAVEMENT).length).toBeGreaterThan(0);
});

test('every pavement comes before every road, so that crossings stay open', () => {
  const { streets } = buildGround(town({ streets: [street([-50, 0, 50, 0]), street([0, -50, 0, 50], { cls: 'main' })] }));
  const heights = triangles(streets).map((t) => t.middle[1]);
  const lastPavement = heights.findLastIndex((y) => y > 0.05);
  const firstRoad = heights.findIndex((y) => y < 0.05);
  expect(firstRoad).toBeGreaterThan(0);
  expect(lastPavement).toBeLessThan(firstRoad);
});

test('water lies low, with a bank around it, and a mask at ground level', () => {
  const { water, waterMask } = buildGround(town({ ground: [{ rings: [square(0, 0, 50), square(20, 20, 10)], cls: 'water' }] }));
  expect(flaws(water)).toEqual([]);
  expect(flaws(waterMask)).toEqual([]);
  expect(covers(water, 5, 5, -0.3)).toBe(true);
  expect(covers(water, 25, 25, -0.3)).toBe(false);
  expect(covers(waterMask, 5, 5, 0)).toBe(true);
  expect(covers(waterMask, 25, 25, 0)).toBe(false);
  const banks = triangles(water).filter((t) => t.normal[1] === 0);
  expect(banks).toHaveLength(16);
  // The banks of the shore face the water, and those of the island face out to it.
  for (const t of banks.filter((b) => b.middle[0] < 1)) expect(t.normal[0]).toBe(1);
  for (const t of banks.filter((b) => Math.abs(b.middle[0] - 20) < 0.01)) expect(t.normal[0]).toBe(-1);
});

test('water that is cut by the edge of the place goes on into the haze', () => {
  // The eastern half of a place, cut as the maker of places cuts it.
  const rim = Array.from({ length: 49 }, (_, i) => -Math.PI / 2 + (i * Math.PI) / 48).flatMap((a) => [500 * Math.cos(a), 500 * Math.sin(a)]);
  const { waterMask } = buildGround(town({ radius: 500, ground: [{ rings: [rim], cls: 'water' }] }));
  expect(covers(waterMask, 700, 0, 0)).toBe(true);
  expect(covers(waterMask, -100, 0, 0)).toBe(false);
});

test('a sea with an island on its rim is still drawn, wherever the island is', () => {
  const round = (x: number, z: number, r: number, n: number) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i * 2 * Math.PI) / n), z + r * Math.sin((i * 2 * Math.PI) / n)]).flat();
  const cents = (ring: number[] | undefined) => (ring ?? []).map((v) => Math.round(v * 100) / 100);
  for (let i = 0; i < 60; i++) {
    const a = i / 9.7;
    const sea = cents(clipToCircle(square(-900, -900, 1800), 800)[0]);
    const island = cents(clipToCircle(round(795 * Math.cos(a), 795 * Math.sin(a), 60, 40), 800)[0]);
    const { water, waterMask } = buildGround(town({ ground: [{ rings: [sea, island], cls: 'water' }] }));
    expect(covers(water, 0, 0, -0.3), `island ${i}`).toBe(true);
    expect(covers(waterMask, 0, 0, 0), `island ${i}`).toBe(true);
  }
});

test('a bridge rises to 5 m and comes down at both ends', () => {
  const { bridges, streets } = buildGround(town({ streets: [street([-100, 0, 100, 0], { level: 'bridge' })] }));
  expect(flaws(bridges)).toEqual([]);
  expect(streets.indexes).toHaveLength(0);
  const top = vertices(bridges);
  expect(Math.max(...top.map((p) => p[1]))).toBeCloseTo(6.1, 5);
  expect(Math.min(...top.map((p) => p[1]))).toBe(0);
  const deck = decks(bridges);
  expect(Math.max(...deck.flatMap((t) => t.points.map((p) => p[1])))).toBeCloseTo(5, 5);
  const heightAt = (x: number): number => Math.max(...deck.flatMap((t) => t.points).filter((p) => Math.abs(p[0] - x) < 0.01).map((p) => p[1]));
  expect(heightAt(-60)).toBeCloseTo(5, 5);
  expect(heightAt(-100)).toBeCloseTo(0, 5);
  expect(heightAt(100)).toBeCloseTo(0, 5);
});

test('no ramp is steeper than one in eight, so a short bridge stays low', () => {
  const { bridges } = buildGround(town({ streets: [street([0, 0, 30, 0], { level: 'bridge' }), street([0, 50, 6, 50], { level: 'bridge' })] }));
  const top = (z: number) => Math.max(...decks(bridges).flatMap((t) => t.points).filter((p) => Math.abs(p[2] - z) < 5).map((p) => p[1]));
  expect(top(0)).toBeCloseTo(15 / 8, 4);
  expect(top(50)).toBeCloseTo(3 / 8, 4);
});

test('a bridge that ends on the side of another joins it up there, though the other has no point at the spot', () => {
  const { bridges } = buildGround(
    town({ streets: [street([-100, 0, 100, 0], { level: 'bridge' }), street([0, 0.3, 0, 60], { level: 'bridge', cls: 'footpath', width: 2 })] }),
  );
  const joint = decks(bridges).flatMap((t) => t.points).filter((p) => Math.abs(Math.abs(p[0]) - 1) < 0.01 && Math.abs(p[2]) < 0.5);
  expect(joint.length).toBeGreaterThan(0);
  expect(Math.max(...joint.map((p) => p[1]))).toBeCloseTo(5, 4);
  expect(Math.max(...decks(bridges).flatMap((t) => t.points).filter((p) => p[2] > 59.9).map((p) => p[1]))).toBeCloseTo(0, 4);
});

test('pieces of one bridge do not come down where they meet', () => {
  const { bridges } = buildGround(
    town({ streets: [street([-100, 0, 0, 0], { level: 'bridge' }), street([0, 0, 100, 0], { level: 'bridge' }), street([0, 0, 0, 60], { level: 'bridge', cls: 'footpath', width: 2 })] }),
  );
  const middle = decks(bridges).flatMap((t) => t.points).filter((p) => Math.abs(p[0]) < 0.01 && Math.abs(Math.abs(p[2]) - 4) < 0.01);
  expect(Math.max(...middle.map((p) => p[1]))).toBeCloseTo(5, 5);
  expect(Math.max(...decks(bridges).flatMap((t) => t.points).filter((p) => p[2] > 59.9).map((p) => p[1]))).toBeCloseTo(0, 5);
});

test('a rail bridge has no ramps, and stands on piers', () => {
  const { bridges } = buildGround(town({ streets: [street([0, 0, 100, 0], { level: 'bridge', cls: 'rail', width: 4 })] }));
  const deck = decks(bridges);
  expect(new Set(deck.flatMap((t) => t.points.map((p) => p[1])))).toEqual(new Set([5]));
  const feet = vertices(bridges).filter((p) => p[1] === 0);
  expect(new Set(feet.map((p) => Math.round(p[0] / 20 - 0.5)))).toEqual(new Set([0, 1, 2, 3, 4]));
});

test('tunnels and broken lines give nothing', () => {
  const none = buildGround(town({ streets: [street([0, 0, 50, 0], { level: 'tunnel' }), street([3, 3, 3, 3]), street([3, 3, 3, 3], { level: 'bridge' })], ground: [{ rings: [square(0, 0, 0.5)], cls: 'water' }] }));
  for (const mesh of [none.streets, none.bridges, none.water, none.waterMask]) expect(mesh.indexes).toHaveLength(0);
});

test('everything flat faces up', () => {
  const { ground, streets, waterMask } = buildGround(
    town({ streets: [street([0, 0, 50, 10, 20, 60])], ground: [{ rings: [square(0, 0, 9)], cls: 'green' }, { rings: [square(0, 0, 9)], cls: 'water' }] }),
  );
  for (const mesh of [ground, streets, waterMask]) for (const t of triangles(mesh)) expect(facing(t)[1]).toBeGreaterThanOrEqual(0);
});

test('the same place gives the same bytes', () => {
  const place = town({ streets: [street([-100, 0, 100, 0], { level: 'bridge' }), street([0, 0, 50, 10])], ground: [{ rings: [square(0, 0, 9)], cls: 'water' }] });
  expect(buildGround(place)).toEqual(buildGround(place));
});

/** What the corners of the painted strip of a street say: across and along in tiles, the width, and the marks. */
const strip = (mesh: Mesh) =>
  vertices(mesh).flatMap((p, i) => (mesh.more[i * 4 + 2] === SURFACE.road && Math.abs(p[1] - ROAD) < 1e-4 ? [{ x: p[0], z: p[2], u: mesh.uvs[i * 2] ?? 0, v: mesh.uvs[i * 2 + 1] ?? 0, width: mesh.facts[i * 4] ?? 0, marks: mesh.facts[i * 4 + 1] ?? 0 }] : []));

test('the pattern of a street runs along it in true metres', () => {
  const at = strip(buildGround(town({ streets: [street([-20, -40, 40, 40])] })).streets);
  expect(Math.min(...at.map((c) => c.v))).toBeCloseTo(0, 2);
  expect(Math.max(...at.map((c) => c.v))).toBeCloseTo(33.333, 2);
  expect(Math.min(...at.map((c) => c.u))).toBeCloseTo(0, 5);
  expect(Math.max(...at.map((c) => c.u))).toBeCloseTo(8 / 3, 5);
});

test('main roads and streets have lines, lanes have none, and there are none in a junction', () => {
  const marks = (cls: 'main' | 'street' | 'lane') => new Set(strip(buildGround(town({ streets: [street([0, 0, 50, 0], { cls })] })).streets).map((c) => c.marks));
  expect(marks('main')).toEqual(new Set([2]));
  expect(marks('street')).toEqual(new Set([1]));
  expect(marks('lane')).toEqual(new Set([0]));
  const cross = strip(buildGround(town({ streets: [street([-50, 0, 0, 0, 50, 0]), street([0, -50, 0, 0, 0, 50])] })).streets);
  expect(cross.some((c) => c.marks === 0)).toBe(true);
  for (const c of cross) if (c.marks > 0) expect(Math.hypot(c.x, c.z)).toBeGreaterThan(4);
});

test('a kerb stands 0.15 m high between road and pavement', () => {
  const { streets } = buildGround(town({ streets: [street([-50, 0, 50, 0])] }));
  const kerb = wearing(streets, 'kerb').filter((p) => Math.abs(p[0]) < 49);
  const along = wearing(streets, 'kerb').filter((p) => Math.abs(p[0]) <= 50.001 && Math.abs(p[2]) >= 3.99);
  expect(kerb.length + along.length).toBeGreaterThan(0);
  expect(Math.max(...along.map((p) => p[1]))).toBeCloseTo(0.15, 5);
  expect(Math.min(...along.map((p) => p[1]))).toBeCloseTo(ROAD, 5);
  for (const p of along) expect(Math.abs(p[2]) >= 3.99 && Math.abs(p[2]) <= 4.16).toBe(true);
  expect(wearing(buildGround(town({ streets: [street([-50, 0, 50, 0], { cls: 'lane' })] })).streets, 'kerb')).toEqual([]);
});

const zebras = (streets: Parameters<typeof street>[]) => {
  const { streets: mesh } = buildGround(town({ streets: streets.map((s) => street(...s)) }));
  const at = wearing(mesh, 'zebra');
  return Array.from({ length: at.length / 4 }, (_, i) => at.slice(i * 4, i * 4 + 4));
};

test('a street that ends at a main road gets one crossing, 3 m wide and 2 m back', () => {
  const found = zebras([[[-60, 0, 60, 0], { cls: 'main', width: 14 }], [[0, 0, 0, 60]]]);
  expect(found).toHaveLength(1);
  const zs = found[0]?.map((p) => p[2]) ?? [];
  expect(Math.min(...zs)).toBeCloseTo(9, 5);
  expect(Math.max(...zs)).toBeCloseTo(12, 5);
  expect(Math.max(...(found[0] ?? []).map((p) => Math.abs(p[0])))).toBeCloseTo(4, 5);
  expect(zebras([[[-60, 0, 60, 0], { cls: 'main', width: 14 }], [[0, -60, 0, 60], { cls: 'main', width: 14 }]])).toEqual([]);
});

test('where the map has a footpath over a road, the road has a crossing that lies as the path does', () => {
  const [one, ...more] = zebras([[[-60, 0, 60, 0]], [[-10, -10, 10, 10], { cls: 'footpath', width: 2 }]]);
  expect(more).toEqual([]);
  // It fills the road from kerb to kerb, slanted.
  expect(Math.max(...(one ?? []).map((p) => p[2]))).toBeCloseTo(4, 5);
  expect(Math.min(...(one ?? []).map((p) => p[2]))).toBeCloseTo(-4, 5);
  for (const p of one ?? []) expect(Math.abs(p[0] - p[2])).toBeCloseTo(1.5, 5);
  // Two paths side by side make one crossing.
  expect(zebras([[[-60, 0, 60, 0]], [[0, -10, 0, 10], { cls: 'footpath' }], [[1, -10, 1, 10], { cls: 'footpath' }]])).toHaveLength(1);
});

test('land is lawn among houses and paved among shops', () => {
  const rows = (kind: 'house' | 'shop', x: number) => Array.from({ length: 30 }, (_, i) => solid(`${kind}${i}`, [square(x + (i % 5) * 20, Math.floor(i / 5) * 20, 9)], 6, { kind }));
  const { land } = buildGround(town({ buildings: [...rows('house', -300), ...rows('shop', 200)] }));
  const at = (x: number, z: number) => land.green[Math.floor((z - land.origin) / land.cell) * land.size + Math.floor((x - land.origin) / land.cell)] ?? -1;
  expect(at(-250, 50)).toBeGreaterThan(200);
  expect(at(250, 50)).toBeLessThan(60);
  // Open country.
  expect(at(0, -600)).toBeGreaterThan(150);
});

test('around a dense town the open land is paved too', () => {
  const blocks = Array.from({ length: 64 }, (_, i) => solid(`b${i}`, [square(-200 + (i % 8) * 50, -200 + Math.floor(i / 8) * 50, 30)], 20));
  const { land } = buildGround(town({ radius: 250, buildings: blocks }));
  expect(Math.max(...land.green)).toBeLessThan(110);
});

test('farmland is laid out in parcels with different crops, in rows, and a strip of grass between them', () => {
  const { ground } = buildGround(town({ ground: [{ cls: 'field', rings: [square(-400, -400, 700)] }] }));
  const crops = new Set(vertices(ground).flatMap((_, i) => (tileAt(ground, i) === tileIndex('field-rows') ? ['rows'] : tileAt(ground, i) === tileIndex('field-grain') ? ['grain'] : [])));
  expect([...crops].toSorted()).toEqual(['grain', 'rows']);
  expect(flaws(ground)).toEqual([]);
  // Between two parcels one sees the grass under them.
  const sown = triangles(ground).filter((_, i) => /^field/.test(SURFACES[tileAt(ground, ground.indexes[i * 3] ?? -1)] ?? ''));
  const size = sown.reduce((sum, { points: [a, b, c] }) => sum + Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2, 0);
  expect(size).toBeGreaterThan(150_000);
  expect(size).toBeLessThan(480_000);
});

test('in a new place the middle of a wide open space in a dense town is grass, and a gap between buildings is not', () => {
  const buildings = Array.from({ length: 196 }, (_, i) => solid(`b${i}`, [square((i % 14) * 30 - 210, Math.floor(i / 14) * 30 - 210, 22)], 15, { kind: 'flats' })).filter((b) => Math.hypot(b.rings[0]?.[0] ?? 0, b.rings[0]?.[1] ?? 0) > 110);
  const greenAt = (place: PlaceFile, x: number, z: number): number => {
    const { green, size, cell, origin } = landUse(place, 300);
    return green[Math.floor((z - origin) / cell) * size + Math.floor((x - origin) / cell)] ?? -1;
  };
  const place = town({ radius: 230, buildings });
  expect(greenAt(place, 0, 0)).toBeLessThan(60);
  const made = { ...place, formatVersion: 2 as const };
  expect(greenAt(made, 0, 0)).toBeGreaterThan(200);
  expect(greenAt(made, 175, 175)).toBeLessThan(60);
});
