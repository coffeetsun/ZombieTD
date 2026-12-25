import { describe, expect, test } from 'vitest';
import { pieceOf } from '../../../../src/content/furniture.ts';
import { doorOf } from '../../../../src/content/innerDoors.ts';
import { contains } from '../../../../src/core/poly.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { furnishing, type Placed } from '../../../../src/sim/building/furnish.ts';
import { insideSteps } from '../../../../src/sim/building/insideMesh.ts';
import { type Leaf, leafLine, leavesIn, OPEN, WIDE_OPEN } from '../../../../src/sim/building/leaves.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { homesOf } from '../../../../src/sim/building/home.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import type { Building } from '../../../../src/sim/place/shape.ts';
import { cornersOf, lap } from '../../../helpers/furniture.ts';
import { placeOf, solid, square, street, town } from '../../../helpers/places.ts';

type P = [number, number];
const made = (b: Building, seed = 1): Frame => {
  const place = town({ radius: 150, buildings: [b], streets: [street([-100, -8, 100, -8])] });
  const frame = frameOf(place, 0, seed, propsAndMap(place, seed).doors);
  if (!frame) throw new Error('no frame');
  return frame;
};
const full = (frame: Frame, floor: number, seed: number): { plan: FloorPlan; placed: Placed[]; leaves: Leaf[] } => {
  const plan = planFloor(frame, floor, seed) as FloorPlan;
  const placed = runAll(furnishing(plan, frame, seed)).placed;
  return { plan, placed, leaves: leavesIn(plan, frame, seed, placed) };
};
/** Every way that a leaf can stand, a few degrees apart. */
const swings = (l: Leaf): number[] => [...(l.into[1] ? [0, 0.3, 0.6, 0.9, 1.2, OPEN] : []), ...(l.into[0] ? [0, -0.3, -0.6, -0.9, -1.2, -OPEN] : [])];
/** A leaf as a thin box. */
const box = (plan: FloorPlan, l: Leaf, angle: number): P[] => {
  const [[ax, az], [bx, bz]] = leafLine(plan, l, angle);
  const long = Math.hypot(bx - ax, bz - az);
  const [nx, nz] = [(-(bz - az) / long) * 0.02, ((bx - ax) / long) * 0.02];
  return [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
};

export function leafFlaws(plan: FloorPlan, placed: readonly Placed[], leaves: readonly Leaf[]): string[] {
  const out: string[] = [];
  const things = placed.filter((p) => !pieceOf(p.piece).flat && p.y < 2.05).map((p) => ({ p, q: cornersOf(p, 0.012) }));
  leaves.forEach((l, i) => {
    const d = plan.doors[l.door] as FloorPlan['doors'][number];
    if (!l.into[l.rest > 0 ? 1 : 0] && l.rest !== 0) out.push(`leaf ${l.door} stands where it may not swing`);
    for (const angle of swings(l)) {
      const own = box(plan, l, angle);
      const hit = things.find((t) => (t.p.room === d.a || t.p.room === d.b) && lap(own, t.q));
      if (hit) out.push(`leaf ${l.door} goes through ${hit.p.piece} at ${angle}`);
      const tip = leafLine(plan, l, angle)[1];
      const room = plan.rooms[angle > 0 ? d.b : d.a];
      if (Math.abs(angle) > 0.2 && room && !contains([room.ring, ...room.holes], ...tip)) out.push(`leaf ${l.door} goes through a wall`);
      for (const o of leaves.slice(i + 1)) {
        const e = plan.doors[o.door] as FloorPlan['doors'][number];
        if (Math.hypot(e.x - d.x, e.z - d.z) > 2) continue;
        if (swings(o).some((other) => lap(own, box(plan, o, other)))) out.push(`leaf ${l.door} meets leaf ${o.door}`);
      }
    }
  });
  return [...new Set(out)];
}

/** How the doors that the mesh draws itself swing: into a flat, or in from the street. As `DoorLeaves` lays them. */
function drawnFlaws(plan: FloorPlan, frame: Frame, seed: number, placed: readonly Placed[]): string[] {
  const storey = frame.storeys.find((s) => s.floor === plan.floor);
  if (!storey) return ['no storey'];
  const mesh = runAll(insideSteps(plan, frame, storey, frame.kind, seed, placed));
  const own = leavesIn(plan, frame, seed, placed);
  const out: string[] = [];
  for (const l of mesh.leaves) {
    if (l.kind !== 'swing') continue;
    const [rx, rz] = [l.nz, -l.nx];
    const sides = l.width > 1 ? [-1, 1] : [-1];
    const wide = l.width / sides.length;
    for (const side of sides) for (const angle of [0, 0.3, 0.6, 0.9, 1.2, 1.5, WIDE_OPEN]) {
      const [hx, hz] = [l.x + (rx * side * l.width) / 2, l.z + (rz * side * l.width) / 2];
      const [ax, az] = [-rx * side * Math.cos(angle) - l.nx * Math.sin(angle), -rz * side * Math.cos(angle) - l.nz * Math.sin(angle)];
      const q: P[] = [[hx - az * 0.02, hz + ax * 0.02], [hx + ax * wide - az * 0.02, hz + az * wide + ax * 0.02], [hx + ax * wide + az * 0.02, hz + az * wide - ax * 0.02], [hx + az * 0.02, hz - ax * 0.02]];
      for (const o of own) {
        const d = plan.doors[o.door] as FloorPlan['doors'][number];
        if (Math.hypot(d.x - l.x, d.z - l.z) < 3 && swings(o).some((a) => lap(q, box(plan, o, a)))) out.push(`${l.outer === null ? 'a front door' : 'a door to the street'} meets leaf ${o.door}`);
      }
    }
  }
  return [...new Set(out)];
}

const FLATS: [string, Building] = ['a block', solid('a', [square(0, 0, 44, 15)], 15, { kind: 'flats' })];
const DEEP: [string, Building] = ['a deep block', solid('a', [square(0, 0, 34, 30)], 15, { kind: 'flats' })];
const HOUSE: [string, Building] = ['a house', solid('a', [square(0, 0, 13, 10)], 6, { kind: 'house' })];
const OFFICE: [string, Building] = ['an office', solid('a', [square(0, 0, 30, 14)], 12, { kind: 'office' })];

const HOSPITAL: [string, Building] = ['a hospital', solid('a', [square(0, 0, 40, 25)], 12, { kind: 'hospital' })];
const STATION: [string, Building] = ['a police station', solid('a', [square(0, 0, 30, 21)], 12, { kind: 'police_fire', name: 'Police Station' })];
const SHOP: [string, Building] = ['a shop', solid('a', [square(0, 0, 14, 16)], 12, { kind: 'shop' })];

describe.each([FLATS, DEEP, HOUSE, OFFICE, HOSPITAL, STATION, SHOP])('%s', (_, b) => {
  test.each([1, 2, 3])('its rooms have doors that swing clear of everything, seed %i', (seed) => {
    const frame = made(b, seed);
    let [wanted, had] = [0, 0];
    for (const { floor } of frame.storeys.slice(0, 3)) {
      const { plan, placed, leaves } = full(frame, floor, seed);
      expect(leafFlaws(plan, placed, leaves)).toEqual([]);
      expect(drawnFlaws(plan, frame, seed, placed), `floor ${floor}`).toEqual([]);
      plan.doors.forEach((d, i) => {
        if (d.outer !== null || !doorOf(plan.rooms[d.a]?.use ?? '', plan.rooms[d.b]?.use ?? '')) return;
        wanted++;
        if (leaves.some((l) => l.door === i)) had++;
      });
      expect(leaves.every((l) => plan.doors[l.door]?.outer === null)).toBe(true);
      // The same whenever it is asked.
      expect(leavesIn(plan, frame, seed, placed)).toEqual(leaves);
    }
    expect(wanted).toBeGreaterThan(3);
    // Now and then two doors in one corner are in each other's way, and one goes without.
    expect(had / wanted).toBeGreaterThan(0.93);
  }, 30_000);
});

test('bathrooms are mostly shut, other doors stand as somebody left them, and living rooms have none', () => {
  const frame = made(solid('a', [square(0, 0, 40, 12)], 15, { kind: 'flats' }), 1);
  const [baths, beds]: [number[], number[]] = [[], []];
  for (const floor of [1, 2, 3, 4]) {
    const { plan, leaves } = full(frame, floor, 1);
    for (const l of leaves) {
      const d = plan.doors[l.door] as FloorPlan['doors'][number];
      const uses = [plan.rooms[d.a]?.use, plan.rooms[d.b]?.use];
      if (uses.includes('bath')) baths.push(l.rest);
      else if (uses.includes('bedroom')) beds.push(l.rest);
    }
    const arch = plan.doors.findIndex((d) => ['entry', 'living', 'kitchen', 'open'].includes(plan.rooms[d.a]?.use ?? '') && ['entry', 'living', 'kitchen', 'open'].includes(plan.rooms[d.b]?.use ?? ''));
    if (arch >= 0) expect(leaves.some((l) => l.door === arch)).toBe(false);
  }
  const shut = (list: number[]): number => list.filter((r) => r === 0).length / list.length;
  expect(baths.length).toBeGreaterThan(8);
  expect(shut(baths)).toBeGreaterThan(0.6);
  expect(beds.length).toBeGreaterThan(8);
  expect(shut(beds)).toBeLessThan(0.8);
  expect(new Set(beds).size).toBeGreaterThan(3);
});

test('no leaf is in the way of anything on a floor of each landmark', () => {
  for (const [name, building, floor] of [['shibuya-crossing', 195, 1], ['sapporo-station', 18, 2], ['levittown', 15, 0]] as const) {
    const place = placeOf(name);
    const frame = frameOf(place, building, 1, propsAndMap(place, 1).doors) as Frame;
    const { plan, placed, leaves } = full(frame, floor, 1);
    expect(leaves.length).toBeGreaterThan(name === 'levittown' ? 1 : 20);
    expect(leafFlaws(plan, placed, leaves), name).toEqual([]);
  }
}, 60_000);

test('nobody’s front door meets another, on real floors with other seeds', () => {
  for (const [name, building, floor, seed] of [['bowdoin-square', 80, 2, 2], ['sapporo-station', 18, 2, 3], ['shibuya-crossing', 195, 1, 2], ['shibuya-crossing', 9, 2, 3]] as const) {
    const place = placeOf(name, seed);
    const frame = frameOf(place, building, seed, propsAndMap(place, seed).doors) as Frame;
    const { plan, placed } = full(frame, floor, seed);
    expect(drawnFlaws(plan, frame, seed, placed), `${name} ${building}/${floor}`).toEqual([]);
  }
}, 60_000);

test('a flat over a shop has a front door', () => {
  let homes = 0;
  for (const [building, floor] of [[45, 2], [57, 1]] as const) {
    const place = placeOf('shibuya-crossing', 3);
    const frame = frameOf(place, building, 3, propsAndMap(place, 3).doors) as Frame;
    const { plan, placed } = full(frame, floor, 3);
    const storey = frame.storeys.find((s) => s.floor === floor) as Frame['storeys'][number];
    const mesh = runAll(insideSteps(plan, frame, storey, frame.kind, 3, placed));
    for (const h of homesOf(plan, frame)) {
      homes++;
      expect(mesh.leaves.some((l) => l.own && Math.hypot(l.x - (h.door?.x ?? 0), l.z - (h.door?.z ?? 0)) < 0.1), `${building}/${floor}`).toBe(true);
    }
  }
  expect(homes).toBeGreaterThan(0);
}, 60_000);
