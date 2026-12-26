import { describe, expect, test } from 'vitest';
import { pieceOf } from '../../../../src/content/furniture.ts';
import type { Placed } from '../../../../src/sim/building/fit.ts';
import { containerOf, searchable } from '../../../../src/sim/things/contents.ts';
import { ALL_SHOWN, intoBox, pileAt, pointedAt } from '../../../../src/sim/things/point.ts';
import { BODY, standAt } from '../../../../src/sim/things/reach.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { contains } from '../../../../src/core/poly.ts';
import { furnishing } from '../../../../src/sim/building/furnish.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { isFree } from '../../../../src/sim/city/walk.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { frameIn } from '../../../helpers/city.ts';
import { placeOf } from '../../../helpers/places.ts';

const at = (piece: Placed['piece'], x: number, z: number, turn = 0, y = 0): Placed => ({ piece, x, z, y, turn, finish: 0, room: 0 });
/** From above and in front, through a spot. */
const down = (x: number, y: number, z: number) => ({ from: { x: x + 6, y: y + 8, z }, to: { x, y, z } });

describe('pointing', () => {
  test('a line goes into a box where it meets it first', () => {
    const b = { x: 0, z: 0, turn: 0, halfDeep: 1, halfWide: 2, foot: 0, top: 1 };
    expect(intoBox({ from: { x: 5, y: 0.5, z: 0 }, to: { x: 0, y: 0.5, z: 0 } }, b)).toBeCloseTo(0.8);
    expect(intoBox({ from: { x: 5, y: 3, z: 0 }, to: { x: 0, y: 3, z: 0 } }, b)).toBeNull();
    // Turned by a quarter it is as deep as it was wide.
    expect(intoBox({ from: { x: 5, y: 0.5, z: 0 }, to: { x: 0, y: 0.5, z: 0 } }, { ...b, turn: Math.PI / 2 })).toBeCloseTo(0.6);
  });

  test('the nearest that can be searched is meant, past chairs and small things but not past a wall or a bath', () => {
    const things = [at('fridge', 0, 0), at('chair', 0.9, 0)];
    expect(pointedAt(things, [], 0, down(0, 0.5, 0))?.at).toBe(0);
    expect(pointedAt([...things, at('bath', 1.4, 0)], [], 0, { from: { x: 6, y: 0.9, z: 0 }, to: { x: 0, y: 0.3, z: 0 } })).toBeNull();
    const wall = { ax: 1, az: -3, bx: 1, bz: 3, base: 0, top: 3, rooms: [0, 1] as [number, number] };
    const level = { from: { x: 6, y: 1.5, z: 0 }, to: { x: 0, y: 1, z: 0 } };
    expect(pointedAt([at('fridge', 0, 0)], [wall], 0, level)).toBeNull();
    // One that is cut down is seen over.
    expect(pointedAt([at('fridge', 0, 0)], [wall], 0, level, { ...ALL_SHOWN, wall: () => 1 })?.at).toBe(0);
    // So is a tall thing that has come down for the camera.
    expect(pointedAt([at('wardrobe', 2, 0), at('fridge', 0, 0)], [], 0, level)?.at).toBe(0 + 0);
    expect(pointedAt([at('wardrobe', 2, 0), at('fridge', 0, 0)], [], 0, level, { ...ALL_SHOWN, thing: (i) => (i === 0 ? 1 : Infinity) })?.at).toBe(1);
  });

  test('a bed is walked to, not searched', () => {
    expect(searchable('bed-double')).toBe(false);
    expect(pointedAt([at('bed-double', 0, 0)], [], 0, down(0, 0.4, 0))).toBeNull();
  });

  test('the pile under the finger is the nearest, and none when there is none', () => {
    const piles = [{ id: 'pen', n: 1, x: 0, z: 0 }, { id: 'book', n: 1, x: 0.35, z: 0 }] as const;
    expect(pileAt(piles, { x: 0.25, z: 0 })?.id).toBe('book');
    expect(pileAt(piles, { x: 2, z: 0 })).toBeNull();
  });
});

test('one stands in the room of a thing, on free floor, near it, and before its front when that is open', () => {
  const { buildings } = placeOf('levittown');
  const frame = frameIn('levittown', buildings.findIndex((b) => b.kind === 'house'));
  if (!frame) throw new Error('no house');
  const plan = planFloor(frame, 0, 1) as FloorPlan;
  const { placed, map } = runAll(furnishing(plan, frame, 1));
  let fronts = 0;
  const own = placed.filter((p) => containerOf(p, plan, frame, 1));
  expect(own.length).toBeGreaterThan(10);
  for (const p of own) {
    const spot = standAt(p, plan, map);
    expect(spot, p.piece).not.toBeNull();
    if (!spot) continue;
    const { size, stand } = pieceOf(p.piece);
    const room = plan.rooms[p.room];
    expect(isFree(map, spot.x, spot.z, BODY)).toBe(true);
    expect(contains([room?.ring ?? [], ...(room?.holes ?? [])], spot.x, spot.z)).toBe(true);
    expect(Math.hypot(spot.x - p.x, spot.z - p.z)).toBeLessThan(Math.hypot(size[0], size[1]) / 2 + 2.1);
    if (stand === 'front' && (spot.x - p.x) * Math.cos(p.turn) + (spot.z - p.z) * Math.sin(p.turn) > size[1] / 2) fronts++;
  }
  expect(fronts).toBeGreaterThan(own.filter((p) => pieceOf(p.piece).stand === 'front').length * 0.9);
});
