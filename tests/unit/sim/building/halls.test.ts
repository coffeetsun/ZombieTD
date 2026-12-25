import { expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { pieceOf, stops } from '../../../../src/content/furniture.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { fillingOf, furnishing, type Placed } from '../../../../src/sim/building/furnish.ts';
import { leavesIn } from '../../../../src/sim/building/leaves.ts';
import { partsOf } from '../../../../src/sim/building/halls.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { groundOf } from '../../../../src/sim/building/room.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import type { PlacePoint } from '../../../../src/sim/place/shape.ts';
import { doorsOn } from '../../../helpers/city.ts';
import { furnitureFlaws } from '../../../helpers/furniture.ts';
import { longest } from '../../../helpers/longest.ts';
import { solid, square, street, town } from '../../../helpers/places.ts';

/** A supermarket that is one hall with some rooms behind it. */
function market(w: number, d: number, seed = 1): Frame {
  const place = town({ radius: 160, buildings: [solid('a', [square(0, 0, w, d)], 5, { kind: 'supermarket', floors: [5], shops: [0] })], streets: [street([-100, -8, 140, -8])] });
  place.points = [{ x: w / 2, z: 0.5, cls: 'shop', kind: 'supermarket', gives: null, trade: 'grocery', name: null, building: 0 } as PlacePoint];
  const frame = frameOf(place, 0, seed, doorsOn(place, seed));
  if (!frame) throw new Error('no frame');
  return frame;
}
const named = (list: readonly Placed[]): string[] => list.map((p) => `${p.piece} ${p.x.toFixed(3)} ${p.z.toFixed(3)} ${p.y.toFixed(2)} ${p.finish}`).sort();
/** Right behind the main door, where nothing ever stands. */
const behind = ({ doors }: Frame): { x: number; z: number } => {
  const d = doors.find((o) => o.kind === 'main') as Frame['doors'][number];
  return { x: d.x - d.nx * 0.8, z: d.z - d.nz * 0.8 };
};
const large = market(70, 42);
const plan = planFloor(large, 0, 1) as FloorPlan;
const front = plan.rooms.find((r) => r.use === 'grocery') as FloorPlan['rooms'][number];

test('a hall over 1,000 m² is full of things, and one can walk between them', () => {
  expect(front.area).toBeGreaterThan(1000);
  const { placed, map } = runAll(furnishing(plan, large, 1));
  expect(furnitureFlaws(plan, large, placed, map)).toEqual([]);
  const own = placed.filter((p) => p.room === front.id).map((p) => pieceOf(p.piece));
  const covered = own.filter((p) => stops(p)).reduce((s, p) => s + p.size[0] * p.size[1], 0);
  expect(covered / front.area).toBeGreaterThan(0.17);
  // One pays at one end of it, not everywhere.
  const tills = placed.filter((p) => p.room === front.id && pieceOf(p.piece).is === 'till');
  expect(tills.length).toBeGreaterThan(1);
  const spread = Math.max(...tills.map((p) => p.x)) - Math.min(...tills.map((p) => p.x));
  expect(spread).toBeLessThan(20);
});

test('it comes out the same wherever the person is while it is filled', () => {
  const from = ([x, z]: readonly [number, number]): string[] => {
    const filling = runAll(fillingOf(plan, large, 1));
    while (filling.nearest({ x, z }) < Infinity) runAll(filling.next({ x, z }));
    // What would stand where they are comes once they are gone.
    while (!filling.done) runAll(filling.next());
    return named(runAll(filling.close()).placed);
  };
  const whole = named(runAll(furnishing(plan, large, 1)).placed);
  expect(from([0, 0])).toEqual(whole);
  expect(from([70, 42])).toEqual(whole);
});

test('what is nearest to the person comes first', () => {
  const filling = runAll(fillingOf(plan, large, 1));
  const at = behind(large);
  let far = 0;
  while (filling.nearest(at) < Infinity) {
    const more = runAll(filling.next(at));
    if (far === 0) expect(more.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < 8)).toBe(true);
    const near = Math.min(...more.map((p) => Math.hypot(p.x - at.x, p.z - at.z)));
    if (more.length > 0) expect(near).toBeGreaterThan(far - 24);
    far = Math.max(far, more.length > 0 ? near : 0);
  }
  expect(far).toBeGreaterThan(30);
});

test('no step of it holds up a frame, and the first things are there soon', () => {
  const huge = market(120, 86);
  const floor = planFloor(huge, 0, 1) as FloorPlan;
  const { ms, steps } = longest(() => furnishing(floor, huge, 1), 3);
  const at = behind(huge);
  const began = performance.now();
  const filling = runAll(fillingOf(floor, huge, 1));
  const first = runAll(filling.next(at));
  const soon = performance.now() - began;
  while (!filling.done) runAll(filling.next());
  console.log(`a hall of 10,000 m²: ${steps} steps, the longest ${ms.toFixed(1)} ms; the first ${first.length} things after ${soon.toFixed(0)} ms, all ${filling.placed.length} after ${(performance.now() - began).toFixed(0)} ms`);
  expect(first.length).toBeGreaterThan(10);
  expect(ms).toBeLessThan(16);
  expect(soon).toBeLessThan(400);
}, 60_000);

test('on a large floor doors are hung before there is furniture, and nothing is in their way after', () => {
  const { placed } = runAll(furnishing(plan, large, 1));
  const before = leavesIn(plan, large, 1, []);
  expect(before.length).toBeGreaterThan(2);
  expect(leavesIn(plan, large, 1, placed)).toEqual(before);
});

test('a hall that goes round corners has no part without floor', () => {
  // A concourse of eight metres round two sides of a floor that lies aslant.
  const [c, s] = [Math.cos(0.5), Math.sin(0.5)];
  const ring = [0, 0, 90, 0, 90, 8, 8, 8, 8, 90, 0, 90].flatMap((_, i, all) => (i % 2 === 0 ? [(all[i] as number) * c - (all[i + 1] as number) * s, (all[i] as number) * s + (all[i + 1] as number) * c] : []));
  const room = { id: 0, use: 'corridor', ring, holes: [], area: 1376, core: null };
  const parts = partsOf(room, { ...plan, rooms: [room], doors: [] });
  const g = groundOf([ring]);
  for (const p of parts) {
    const [u0, v0, u1, v1] = p.box;
    const on = Array.from({ length: 400 }, (_, i): [number, number] => [u0 + ((i % 20) + 0.5) * ((u1 - u0) / 20), v0 + (Math.floor(i / 20) + 0.5) * ((v1 - v0) / 20)]);
    expect(on.some(([u, v]) => g.has(u * Math.cos(p.turn) - v * Math.sin(p.turn), u * Math.sin(p.turn) + v * Math.cos(p.turn))), `part ${p.nth}`).toBe(true);
  }
  expect(parts.length).toBeGreaterThan(8);
  expect(parts.filter((p) => p.front).length).toBe(1);
});
