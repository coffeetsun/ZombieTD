import { describe, expect, test } from 'vitest';
import { WINDOWS } from '../../../../src/content/windows.ts';
import { SURFACES } from '../../../../src/content/surfaces.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { at, longOf } from '../../../../src/sim/building/cores.ts';
import { floorWalk } from '../../../../src/sim/building/floorWalk.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { type InsideMesh, insideSteps, windowsOn } from '../../../../src/sim/building/insideMesh.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { stairsMesh, stepsIn } from '../../../../src/sim/building/stairsMesh.ts';
import type { Storey } from '../../../../src/sim/building/storeys.ts';
import { chartOf } from '../../../../src/sim/city/chart.ts';
import { facadeOf } from '../../../../src/sim/city/buildings.ts';
import { shaderLuck, tileIn } from '../../../../src/sim/city/facades.ts';
import { FLOOR, type MeshData } from '../../../../src/sim/city/mesh.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { flaws, triangles, vertices } from '../../../helpers/mesh.ts';
import { placeOf, solid, square, street, town } from '../../../helpers/places.ts';
import { doorsOn } from '../../../helpers/city.ts';

interface Made {
  place: PlaceFile;
  frame: Frame;
  mesh(floor: number): { mesh: InsideMesh; plan: FloorPlan; storey: Storey };
}

function open(place: PlaceFile, building: number, doors = doorsOn(place, 1)): Made {
  const frame = frameOf(place, building, 1, doors);
  if (!frame) throw new Error('no frame');
  return {
    place,
    frame,
    mesh(floor) {
      const storey = frame.storeys.find((s) => s.floor === floor) as Storey;
      const plan = planFloor(frame, floor, 1) as FloorPlan;
      return { mesh: runAll(insideSteps(plan, frame, storey, (place.buildings[building] as PlaceFile['buildings'][number]).kind)), plan, storey };
    },
  };
}
const L = [0, 0, 40, 0, 40, 14, 14, 14, 14, 40, 0, 40];
const single = (rings: number[][], height: number, more = {}): Made => open(town({ radius: 150, buildings: [solid('a', rings, height, more)], streets: [street([-100, -8, 100, -8])] }), 0);

/** Whether an upright triangle has a spot in common with a small box around a point, tried on its corners and inside. */
function covers(mesh: MeshData, x: number, y: number, z: number, room = 0.02): boolean {
  return triangles(mesh).some(({ points: [a, b, c], normal }) => {
    if (Math.abs(normal[1]) > 0.5) return false;
    // Off the plane of it?
    if (Math.abs((x - a[0]) * normal[0] + (z - a[2]) * normal[2]) > room) return false;
    const [tx, tz] = [-normal[2], normal[0]];
    const flat = [a, b, c].map((p) => [p[0] * tx + p[2] * tz, p[1]] as const);
    const [u, v] = [x * tx + z * tz, y];
    const side = (p: readonly [number, number], q: readonly [number, number]): number => (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0]);
    const s = [side(flat[0]!, flat[1]!), side(flat[1]!, flat[2]!), side(flat[2]!, flat[0]!)];
    return s.every((k) => k > 1e-9) || s.every((k) => k < -1e-9);
  });
}

describe('a floor as mesh', () => {
  const { mesh, frame } = single([L], 12, { floors: [4.5, 3.75, 3.75] });
  test.each([0, 1, 2])('floor %i is sound', (floor) => {
    const { mesh: made, storey } = mesh(floor);
    for (const part of [made.rooms, made.shell]) {
      expect(flaws(part.mesh)).toEqual([]);
      expect(part.wallOf).toHaveLength(part.mesh.positions.length / 3);
      expect(Math.max(...part.wallOf)).toBeLessThanOrEqual(made.walls.length);
    }
    const highs = vertices(made.rooms.mesh).map((p) => p[1]);
    expect(Math.max(...highs)).toBeCloseTo(storey.base + storey.height, 5);
    expect(Math.min(...highs)).toBeGreaterThanOrEqual(storey.base - 1e-6);
  });

  test.each([0, 1])('every door of floor %i has an opening that no wall crosses', (floor) => {
    const { mesh: made, plan, storey } = mesh(floor);
    for (const d of plan.doors) {
      for (const side of [-0.4, 0, 0.4]) {
        for (const y of [0.3, 1, 2]) {
          for (const out of d.outer === null ? [-0.075, 0.075] : [0, -0.3]) {
            const [x, z] = [d.x - d.nz * side + d.nx * out, d.z + d.nx * side + d.nz * out];
            expect(covers(made.rooms.mesh, x, storey.base + y, z), `${d.x} ${d.z}`).toBe(false);
            if (d.outer !== null) expect(covers(made.shell.mesh, x, storey.base + y, z)).toBe(false);
          }
        }
      }
      // Over it the wall goes on: a wide way is higher than a door.
      const [x, z] = [d.x + d.nx * (d.outer === null ? 0.075 : -0.3), d.z + d.nz * (d.outer === null ? 0.075 : -0.3)];
      expect(covers(made.rooms.mesh, x, storey.base + (d.width > 2 ? storey.height - 0.2 : 2.5), z)).toBe(true);
    }
  });

  test('there is no floor where a stair comes up', () => {
    const { mesh: made, storey } = mesh(1);
    const [c] = frame.cores;
    if (!c) throw new Error('no core');
    const [x, z] = at(c, longOf(c) / 2, 0.4);
    const under = triangles(made.rooms.mesh).filter((t) => t.normal[1] > 0.5 && Math.abs(t.middle[1] - storey.base - FLOOR) < 0.01).some(({ points: [a, b, k] }) => {
      const side = (p: readonly number[], q: readonly number[]): number => ((q[0] as number) - (p[0] as number)) * (z - (p[2] as number)) - ((q[2] as number) - (p[2] as number)) * (x - (p[0] as number));
      const s = [side(a, b), side(b, k), side(k, a)];
      return s.every((v) => v > 0) || s.every((v) => v < 0);
    });
    expect(under).toBe(false);
  });

  test('every door to the street has leaves that move', () => {
    const { mesh: made, plan } = mesh(0);
    expect(new Set(made.leaves.filter((l) => l.outer !== null).map((l) => l.outer))).toEqual(new Set(plan.doors.flatMap((d) => (d.outer === null ? [] : [d.outer]))));
  });

  test('below ground there are no windows', () => {
    const { mesh: deep, frame: low } = single([square(0, 0, 20)], 6, { basements: 1 });
    expect(low.storeys[0]?.floor).toBe(-1);
    const { mesh: made } = deep(-1);
    expect(flaws(made.rooms.mesh)).toEqual([]);
    expect(made.shell.mesh.indexes).toHaveLength(0);
  });
});

test('steps rise evenly from one floor to the next', () => {
  const { frame } = single([L], 13.2, { floors: [4.5, 3.7, 5] });
  for (const s of frame.storeys.slice(0, -1)) {
    const mesh = stairsMesh(frame, s)?.mesh;
    if (!mesh) throw new Error('no stairs');
    expect(flaws(mesh)).toEqual([]);
    const [c] = frame.cores.filter((k) => k.from <= s.floor && k.to > s.floor);
    if (!c) throw new Error('no core');
    const highs = triangles(mesh)
      .filter((t) => t.normal[1] > 0.5 && Math.hypot(t.middle[0] - c.x, t.middle[2] - c.z) < longOf(c) + 2)
      .map((t) => t.middle[1] - s.base - FLOOR);
    const steps = [...new Set([0, ...highs, s.height].map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => a - b).filter((v, i, all) => i === 0 || v - (all[i - 1] as number) > 0.005);
    const rises = steps.slice(1).map((v, i) => v - (steps[i] as number));
    expect(Math.max(...rises) - Math.min(...rises), `floor ${s.floor}: ${steps}`).toBeLessThan(0.01);
    expect(Math.max(...rises)).toBeLessThan(0.21);
    expect(stepsIn(1.5)).toBe(9);
  }
});

test('the luck of the shader is a number from 0 to 1 that hardly repeats', () => {
  const seen = new Set(Array.from({ length: 300 }, (_, i) => shaderLuck(i % 17, i % 23, i % 13)));
  expect(seen.size).toBeGreaterThan(250);
  for (const v of seen) expect(v >= 0 && v < 1).toBe(true);
});

test('windows inside are where the outside shows them, on 200 walls of the landmarks', () => {
  let walls = 0;
  let windows = 0;
  for (const name of ['shibuya-crossing', 'levittown'] as const) {
    const place = placeOf(name);
    const doors = doorsOn(place, 1);
    for (let i = 0; i < place.buildings.length && walls < (name === 'levittown' ? 200 : 140); i += 5) {
      const frame = frameOf(place, i, 1, doors);
      if (!frame) continue;
      const pieces = facadeOf(place, i, 1, doors).pieces;
      const storey = frame.storeys[Math.min(1, frame.storeys.length - 1)] as Storey;
      const plan = planFloor(frame, storey.floor, 1) as FloorPlan;
      for (const w of plan.walls.filter((o) => o.outer)) {
        walls++;
        const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
        for (const o of windowsOn(pieces, w, storey.base, storey.base + storey.height)) {
          windows++;
          // Back to the outside: which piece, bay and storey is this, and does its picture have glass right there?
          const [x, z] = [w.ax + ((w.bx - w.ax) * (o.from + o.to)) / 2 / long, w.az + ((w.bz - w.az) * (o.from + o.to)) / 2 / long];
          const y = (o.low + o.high) / 2;
          const found = pieces.some((p) => {
            const size = Math.hypot(p.bx - p.ax, p.bz - p.az);
            const along = ((x - p.ax) * (p.bx - p.ax) + (z - p.az) * (p.bz - p.az)) / size;
            const off = Math.abs((x - p.ax) * (p.bz - p.az) - (z - p.az) * (p.bx - p.ax)) / size;
            if (off > 0.2 || along < 0 || along > size || y < p.low || y > p.high) return false;
            const [low, first, each] = p.brush.facts;
            const h = y - low;
            const level = h < first ? 0 : Math.floor((h - first) / each) + (first > 0 ? 1 : 0);
            const f = h < first ? h : (h - first) % each;
            const u = p.along[0] + ((p.along[1] - p.along[0]) * along) / size;
            const bay = Math.floor(u / 3);
            const half = ((o.to - o.from) / 2) * 32;
            const [tx, ty] = [(u - bay * 3) * 32, 96 - f * 32];
            return (WINDOWS[SURFACES[tileIn(p.brush, bay, level)] as (typeof SURFACES)[number]] ?? []).some(([wx, wy, ww, wh]) => tx - half >= wx - 0.64 && tx + half <= wx + ww + 0.64 && ty >= wy && ty <= wy + wh);
          });
          expect(found, `${name} ${i}: ${x} ${y} ${z}`).toBe(true);
        }
      }
    }
  }
  expect(walls).toBeGreaterThanOrEqual(200);
  expect(windows).toBeGreaterThan(200);
}, 60_000);

test('the largest floor of a landmark is planned, walked and drawn in good time', () => {
  const place = placeOf('sapporo-station');
  const doors = doorsOn(place, 1);
  const frames = place.buildings.map((_, i) => frameOf(place, i, 1, doors));
  // The largest floor beside a ground floor: the shops of the station, which are below it since trains run over it.
  const [first] = frames.flatMap((f, i) => (f?.storeys ?? []).filter((s) => s.floor !== 0).map((s) => ({ i, floor: s.floor, area: s.area }))).sort((a, b) => b.area - a.area);
  if (!first) throw new Error('no floors');
  const { i: largest, floor } = first;
  const made = open(place, largest, doors);
  made.mesh(0);
  const began = performance.now();
  const { mesh, plan, storey } = made.mesh(floor);
  const walk = floorWalk(plan, made.frame);
  chartOf(walk);
  const took = performance.now() - began;
  console.log(`building ${largest}, floor ${floor}, ${Math.round(storey.area)} m²: ${plan.rooms.length} rooms, ${mesh.rooms.mesh.indexes.length / 3 + mesh.shell.mesh.indexes.length / 3} triangles, ${took.toFixed(0)} ms`);
  expect(mesh.rooms.mesh.indexes.length).toBeGreaterThan(1000);
  // The cloud is several times slower than the owner's iPad. This is a floor of 270 rooms: a mall over a station.
  expect(took).toBeLessThan(2600);
}, 60_000);
