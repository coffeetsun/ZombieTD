import { describe, expect, test } from 'vitest';
import { layOut, segsOf, sizeOf } from '../../../../src/core/planar.ts';
import { contains } from '../../../../src/core/poly.ts';
import { createRng } from '../../../../src/core/rng.ts';
import type { Steps } from '../../../../src/core/steps.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { at, type Core } from '../../../../src/sim/building/cores.ts';
import { floorWalk, heightOnStair, reaches, stairWalk, turnHeight } from '../../../../src/sim/building/floorWalk.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import type { FloorPlan, FloorRule } from '../../../../src/sim/building/plan.ts';
import { bare } from '../../../../src/sim/building/rules/bare.ts';
import { planFloor, planWith } from '../../../../src/sim/building/rules/index.ts';
import { findPath } from '../../../../src/sim/city/path.ts';
import type { Building } from '../../../../src/sim/place/shape.ts';
import { planFlaws } from '../../../helpers/floors.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';
import { doorsOn } from '../../../helpers/city.ts';

const SHAPES: Record<string, number[][]> = {
  box: [square(0, 0, 25, 20)],
  L: [[0, 0, 40, 0, 40, 14, 14, 14, 14, 40, 0, 40]],
  ring: [square(0, 0, 40), square(12, 12, 16)],
  sliver: [square(0, 0, 60, 2)],
  triangle: [[0, 0, 5, 0, 0, 3.2]],
  hall: [square(0, 0, 60, 50)],
  slanted: [[0, 0, 30, 6, 26, 24, 8, 20]],
};

/** The first rule cuts what no other does: every kind has one of its own now, so this one is asked for by hand. */
const plain = (b: Building): Building => ({ ...b, kind: 'industrial' });
function made(b: Building, seed = 1, shops: [number, number][] = []): Frame {
  const place = town({ radius: 150, buildings: [{ ...b, shops: shops.map((_, i) => i) }], streets: [street([-100, -8, 100, -8])] });
  place.points = shops.map(([x, z]) => ({ x, z, cls: 'shop', kind: 'shop', gives: null, trade: null, name: null, building: 0 }));
  const frame = frameOf(place, 0, seed, doorsOn(place, seed));
  if (!frame) throw new Error('no frame');
  return b.kind === 'industrial' ? { ...frame, rule: 'bare' } : frame;
}
const plans = (frame: Frame, seed = 1): FloorPlan[] => frame.storeys.map((s) => planFloor(frame, s.floor, seed) as FloorPlan);

describe.each(Object.entries(SHAPES))('%s', (_, rings) => {
  test('every floor is filled with rooms that can all be walked to', () => {
    for (const height of [3, 9, 18]) {
      const frame = made(solid('a', rings, height));
      for (const plan of plans(frame)) expect(planFlaws(plan, frame), `${height} m, floor ${plan.floor}`).toEqual([]);
    }
  });
});

test('no two rooms lie over each other', () => {
  const frame = made(solid('a', SHAPES.L as number[][], 12));
  for (const plan of plans(frame)) {
    const spots = Array.from({ length: 2000 }, (_, i) => [(i * 0.618 * 40) % 40, (i / 2000) * 40] as const);
    for (const [x, z] of spots) expect(plan.rooms.filter((r) => contains([r.ring, ...r.holes], x, z)).length).toBeLessThanOrEqual(1);
  }
});

test('a large floor has corridors 1.2 m wide all along, with rooms off them', () => {
  for (const name of ['box', 'L', 'ring', 'hall', 'slanted'] as const) {
    const frame = made(plain(solid('a', SHAPES[name] as number[][], 12)));
    const plan = planFloor(frame, 1, 1) as FloorPlan;
    const ways = plan.rooms.filter((r) => r.use === 'corridor');
    expect(ways.length, name).toBeGreaterThan(0);
    expect(plan.rooms.filter((r) => r.use === 'room').length, name).toBeGreaterThan(3);
    for (const way of ways) {
      // Wherever a wall of it is, the wall across is that far away: walls are 0.15 m thick.
      const inner = plan.walls.filter((w) => w.rooms.includes(way.id));
      for (const w of inner) {
        const long = Math.hypot(w.bx - w.ax, w.bz - w.az);
        const [nx, nz] = [-(w.bz - w.az) / long, (w.bx - w.ax) / long];
        const side = w.rooms[1] === way.id ? 1 : -1;
        const [x, z] = [(w.ax + w.bx) / 2, (w.az + w.bz) / 2];
        for (const off of [0.2, 0.7, 1.3]) expect(contains([way.ring, ...way.holes], x + nx * side * off, z + nz * side * off), `${name} ${x} ${z}`).toBe(true);
      }
    }
  }
});

test('a small floor is one room', () => {
  const frame = made(plain(solid('a', [square(0, 0, 10, 12)], 9)));
  expect((planFloor(frame, 1, 1) as FloorPlan).rooms.filter((r) => r.core === null).map((r) => r.use)).toEqual(['room']);
});

test('each shop has a unit of its own behind its door, and a way into the building', () => {
  const frame = made(plain(solid('a', [square(-20, 0, 40, 18)], 12)), 1, [[-14, 1], [-8, 1], [8, 1], [15, 1]]);
  const plan = planFloor(frame, 0, 1) as FloorPlan;
  const shops = frame.doors.flatMap((d, i) => (d.kind === 'shop' ? [i] : []));
  expect(shops.length).toBe(4);
  const units = shops.map((i) => plan.rooms[plan.doors.find((d) => d.outer === i)?.a ?? -1]);
  expect(units.map((u) => u?.use)).toEqual(shops.map((i) => frame.tenants.doors.get(i)?.trade));
  expect(new Set(units.map((u) => u?.id)).size).toBe(4);
  for (const u of units) {
    expect(u?.area).toBeGreaterThanOrEqual(12);
    expect(plan.doors.some((d) => d.outer === null && (d.a === u?.id || d.b === u?.id))).toBe(true);
  }
  const main = plan.doors.find((d) => d.outer !== null && frame.doors[d.outer]?.kind === 'main');
  expect(plan.rooms[main?.a ?? -1]?.use).toBe('hall');
});

/** Four walls around a room that has no door, in the middle of a box. */
const sealed: FloorRule = function* (frame, storey, rng, whole): Steps<FloorPlan> {
  const plan = yield* bare(frame, storey, rng, whole);
  return { ...plan, doors: plan.doors.filter((d) => d.outer !== null || (plan.rooms[d.a]?.use !== 'room' && plan.rooms[d.b]?.use !== 'room')) };
};

test('a room with no door is found', () => {
  const frame = made(solid('a', SHAPES.box as number[][], 12));
  const storey = frame.storeys[1];
  if (!storey) throw new Error('no storey');
  const { ok, cutOff } = reaches(runAll(sealed(frame, storey, createRng(1), createRng(1))), frame);
  expect(ok).toBe(false);
  expect(cutOff.length).toBeGreaterThan(3);
});

test('a rule whose floor cannot be walked gives way to one open room', () => {
  const frame = made(solid('a', SHAPES.box as number[][], 12));
  const storey = frame.storeys[1];
  if (!storey) throw new Error('no storey');
  // Its walls stand so that no door would fit into them either.
  const shut: FloorRule = function* (f, s, rng, whole): Steps<FloorPlan> {
    const plan = yield* bare(f, s, rng, whole);
    const net = layOut([...segsOf([square(3, 3, 1.4)])]);
    const [ring] = net.faces;
    const id = plan.rooms.length;
    return { ...plan, rooms: [...plan.rooms, { id, use: 'room', ring: ring?.[0] ?? [], holes: [], area: sizeOf(ring ?? []), core: null }], walls: [...plan.walls, ...net.edges.map((e) => ({ ax: e.ax, az: e.az, bx: e.bx, bz: e.bz, outer: false, rooms: [e.left < 0 ? 0 : id, e.right < 0 ? 0 : id] as [number, number] }))] };
  };
  const plan = runAll(planWith(shut, frame, storey, 1));
  expect(plan.fellBack).toBe(true);
  expect(reaches(plan, frame).ok).toBe(true);
  expect(plan.rooms.filter((r) => r.core === null)).toHaveLength(1);
});

test('the order of visiting changes nothing', () => {
  const b = solid('a', SHAPES.L as number[][], 30);
  const text = (floor: number, before: number[]): string => {
    const frame = made(structuredClone(b));
    for (const f of before) planFloor(frame, f, 1);
    return JSON.stringify(planFloor(frame, floor, 1));
  };
  const first = text(9, []);
  expect(text(9, [8])).toBe(first);
  expect(text(9, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])).toBe(first);
  expect(JSON.stringify(planFloor(made(b, 2), 9, 2))).not.toBe(first);
});

test('stairs lead from floor to floor, rising evenly', () => {
  const frame = made(solid('a', SHAPES.L as number[][], 15.5, { floors: [4.5, 3, 5, 3] }));
  for (const s of frame.storeys.slice(0, -1)) {
    for (const c of frame.cores.filter((k) => k.from <= s.floor && k.to > s.floor)) {
      const { turns, tall } = turnHeight(c, s.height);
      expect(turns * tall).toBeCloseTo(s.height);
      const map = stairWalk(c);
      const foot = at(c, c.land / 2, -c.lane / 2);
      const head = at(c, c.land / 2, c.lane / 2);
      const path = runAll(findPath(map, { x: foot[0], z: foot[1], level: 0 }, { x: head[0], z: head[1], level: 0 }));
      expect(path.reached).toBe(true);
      // Around at the back, not through the rail.
      expect(path.length).toBeGreaterThan(c.run * 2);
      let before = 0;
      for (const [i, p] of path.points.entries()) {
        const from = path.points[i - 1];
        const n = from ? 40 : 0;
        for (let k = 1; k <= n && from; k++) {
          const high = heightOnStair(c, tall, from.x + ((p.x - from.x) * k) / n, from.z + ((p.z - from.z) * k) / n);
          expect(high).toBeGreaterThanOrEqual(before - 1e-6);
          before = high;
        }
      }
      expect(before).toBeCloseTo(tall);
      // Both ends are on the landings of the two floors as well.
      for (const [floor, p] of [[s.floor, foot], [s.floor + 1, head]] as const) {
        const walk = floorWalk(planFloor(frame, floor, 1) as FloorPlan, frame);
        const i = Math.floor((p[1] - walk.originZ) / walk.cell) * walk.width + Math.floor((p[0] - walk.originX) / walk.cell);
        expect(walk.clear[i]).toBeGreaterThanOrEqual(30);
      }
    }
  }
});

test('from any outer door there is a way to the far room of the top floor', () => {
  const frame = made(solid('a', SHAPES.ring as number[][], 12));
  const steps = plans(frame);
  const [core] = frame.cores as [Core];
  const land = at(core, core.land / 2, 0);
  for (const d of (steps[0] as FloorPlan).doors.filter((o) => o.outer !== null)) {
    const path = runAll(findPath(floorWalk(steps[0] as FloorPlan, frame), { x: d.x + d.nx * 0.6, z: d.z + d.nz * 0.6, level: 0 }, { x: land[0], z: land[1], level: 0 }));
    expect(path.reached).toBe(true);
  }
  const top = steps.at(-1) as FloorPlan;
  const walk = floorWalk(top, frame);
  for (const room of top.rooms) {
    const d = top.doors.find((o) => o.a === room.id || o.b === room.id);
    if (!d) continue;
    const way = d.a === room.id ? -1 : 1;
    const path = runAll(findPath(walk, { x: land[0], z: land[1], level: 0 }, { x: d.x + d.nx * 0.6 * way, z: d.z + d.nz * 0.6 * way, level: 0 }));
    expect(path.reached, room.use).toBe(true);
  }
});

