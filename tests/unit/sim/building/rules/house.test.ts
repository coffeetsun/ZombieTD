import { describe, expect, test } from 'vitest';
import { contains } from '../../../../../src/core/poly.ts';
import { createRng } from '../../../../../src/core/rng.ts';
import { runAll } from '../../../../../src/core/steps.ts';
import { at } from '../../../../../src/sim/building/cores.ts';
import { type Frame, frameOf } from '../../../../../src/sim/building/frame.ts';
import type { FloorPlan } from '../../../../../src/sim/building/plan.ts';
import { cutHouse } from '../../../../../src/sim/building/rules/house.ts';
import { planFloor, planSteps } from '../../../../../src/sim/building/rules/index.ts';
import { propsAndMap } from '../../../../../src/sim/city/props.ts';
import type { Building } from '../../../../../src/sim/place/shape.ts';
import { planFlaws } from '../../../../helpers/floors.ts';
import { homeFlaws } from '../../../../helpers/homes.ts';
import { placeOf, solid, square, street, town } from '../../../../helpers/places.ts';

const house = (rings: number[][], height: number, more: Partial<Building> = {}): Building => solid('a', rings, height, { kind: 'house', ...more });
const HOUSES: Record<string, Building> = {
  'two storeys': house([square(0, 0, 10, 8)], 6),
  bungalow: house([square(0, 0, 14, 10)], 3),
  L: house([[0, 0, 13, 0, 13, 7, 7, 7, 7, 14, 0, 14]], 6),
  terrace: house([square(0, 0, 4.5, 12)], 6),
  'three storeys and a basement': house([square(0, 0, 9, 9)], 9, { basements: 1 }),
};

function made(b: Building, seed: number): Frame {
  const place = town({ radius: 150, buildings: [b], streets: [street([-100, -8, 100, -8])] });
  const frame = frameOf(place, 0, seed, propsAndMap(place, seed).doors);
  if (!frame) throw new Error('no frame');
  return frame;
}
const useAt = (plan: FloorPlan, x: number, z: number): string | undefined => plan.rooms.find((r) => contains([r.ring, ...r.holes], x, z))?.use;

/** What is wrong with a house as a whole. */
function houseFlaws(frame: Frame, plans: readonly FloorPlan[]): string[] {
  const out: string[] = [];
  for (const plan of plans) {
    out.push(...planFlaws(plan, frame).filter((f) => !/opens nowhere/.test(f) || frame.shut.length === 0).map((f) => `floor ${plan.floor}: ${f}`));
    if (plan.rule !== 'house') {
      out.push(`floor ${plan.floor}: made by ${plan.rule}`);
      continue;
    }
    const alone = plan.rooms.length === 1;
    for (const { core } of plan.stairs) {
      const c = frame.cores[core];
      const use = c && useAt(plan, ...at(c, c.land * 0.4, 0));
      // In a small house the stair stands in the room itself.
      const small = (use === 'open' || use === 'bedsit') && plan.rooms.length < 4;
      if (!alone && !small && plan.floor >= 0 && use !== 'landing' && use !== 'entry') out.push(`floor ${plan.floor}: the stair is in a ${use}`);
    }
    if (plan.floor !== 0) continue;
    for (const d of plan.doors) {
      if (d.outer === null) continue;
      const [kind, use] = [frame.doors[d.outer]?.kind, plan.rooms[d.a]?.use ?? ''];
      if (kind === 'main' && !['entry', 'landing', 'living', 'open', 'studio'].includes(use)) out.push(`the front door opens into a ${use}`);
      if (kind === 'back' && !alone && !['kitchen', 'utility', 'open', 'living', 'dining', 'entry', 'landing'].includes(use)) out.push(`the back door opens into a ${use}`);
    }
    if (!plan.rooms.some((r) => ['kitchen', 'open', 'studio'].includes(r.use))) out.push('no kitchen on the ground floor');
  }
  const uses = plans.flatMap((p) => p.rooms.map((r) => r.use));
  if (!uses.some((u) => u === 'bath' || u === 'studio')) out.push(`no bathroom: ${uses}`);
  if (!uses.some((u) => ['bedroom', 'studio', 'bedsit'].includes(u))) out.push(`no bedroom: ${uses}`);
  if (plans.some((p) => p.floor > 0 && p.rooms.length > 1 && !p.rooms.some((r) => r.use === 'bedroom' || r.use === 'bedsit'))) out.push('no bedroom upstairs');
  return out;
}

describe.each(Object.entries(HOUSES))('%s', (_, b) => {
  test.each([1, 2, 3, 4, 5, 6])('is a house, seed %i', (seed) => {
    const frame = made(b, seed);
    const plans = frame.storeys.map((s) => planFloor(frame, s.floor, seed) as FloorPlan);
    expect(houseFlaws(frame, plans)).toEqual([]);
    for (const plan of plans) if (plan.floor >= 0) expect(homeFlaws(plan, frame), `floor ${plan.floor}`).toEqual([]);
  });
});

test('a hut is one room', () => {
  const frame = made(house([square(0, 0, 5)], 3), 1);
  const plan = planFloor(frame, 0, 1) as FloorPlan;
  expect(plan.rooms.map((r) => r.use)).toEqual(['studio']);
});

test('a basement is one room under the house', () => {
  const frame = made(HOUSES['three storeys and a basement'] as Building, 1);
  expect((planFloor(frame, -1, 1) as FloorPlan).rooms.map((r) => r.use)).toEqual(['cellar']);
});

test.each(['levittown', 'marina-bay-sands', 'sapporo-station'] as const)('%s: its houses are houses, cut in many ways', (name) => {
  const place = placeOf(name);
  const { doors } = propsAndMap(place, 1);
  const [ways, wrong] = [new Map<string, number>(), [] as string[]];
  let [count, floors] = [0, 0];
  const houses = place.buildings.flatMap((b, i) => (b.kind === 'house' ? [i] : []));
  // Forty of them, from all over the place.
  const every = Math.max(1, Math.floor(houses.length / 40));
  houses.filter((_, n) => n % every === 0).slice(0, 40).forEach((i) => {
    const frame = frameOf(place, i, 1, doors);
    if (!frame) return;
    count++;
    const plans = frame.storeys.map((s) => planFloor(frame, s.floor, 1) as FloorPlan);
    floors += plans.length;
    const flaws = houseFlaws(frame, plans);
    if (flaws.length > 0) wrong.push(`${i}: ${flaws.slice(0, 2).join('; ')}`);
    for (const s of frame.storeys) {
      if (s.floor < 0) continue;
      const { way } = runAll(cutHouse(frame, s, createRng(1).fork('floor', frame.id, s.floor), createRng(1).fork('building', frame.id)));
      ways.set(way, (ways.get(way) ?? 0) + 1);
    }
  });
  console.log(`${name}: ${count} houses, ${floors} floors, ${wrong.length} awkward; ${[...ways].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${n} ${w}`).join(', ')}`);
  // Outlines are what they are: a few houses are too narrow or too crooked for all of it.
  expect(wrong.length / count, wrong.join('\n')).toBeLessThan(name === 'levittown' ? 0.03 : 0.2);
  if (count > 30) expect(ways.size).toBeGreaterThanOrEqual(5);
}, 120_000);

test('the most awkward house of all is given up in good time, and no part of the search holds up a frame', () => {
  const place = placeOf('marina-bay-sands');
  const { doors } = propsAndMap(place, 1);
  // No hall fits it: a score of searches comes to nothing, and it is one room at last. It took 6 to 14 seconds.
  const frame = frameOf(place, 243, 1, doors) as Frame;
  const times: number[] = [];
  let whole = Infinity;
  for (let run = 0; run < 3; run++) {
    const steps = planSteps(frame, 1, 1);
    let sum = 0;
    for (let n = 0; ; n++) {
      const began = performance.now();
      const { done } = steps.next();
      const took = performance.now() - began;
      sum += took;
      // A busy machine holds up any step now and then, but not the same one each time.
      times[n] = Math.min(times[n] ?? Infinity, took);
      if (done) break;
    }
    whole = Math.min(whole, sum);
  }
  console.log(`house 243: ${whole.toFixed(0)} ms, its longest step ${Math.max(...times).toFixed(1)} ms`);
  expect(whole).toBeLessThan(3000);
  expect(Math.max(...times)).toBeLessThan(16);
}, 60_000);
