import { describe, expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { furnishing } from '../../../../src/sim/building/furnish.ts';
import { homesOf } from '../../../../src/sim/building/home.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { furnishLandmark } from '../../../helpers/furniture.ts';
import { placeOf } from '../../../helpers/places.ts';

/** One building of so many is looked at, and they are other ones than those of the same landmark's other tests. */
describe.each([['shibuya-crossing', 5], ['levittown', 14], ['marina-bay-sands', 9], ['sapporo-station', 1]] as const)('%s', (name, of) => {
  test('its homes are furnished, and one can walk in them', () => {
    const { wrong, lack, rooms, floors } = furnishLandmark(name, 0, of);
    expect(floors).toBeGreaterThan(5);
    expect(wrong).toEqual([]);
    // A few rooms are too narrow for what belongs in them.
    expect(lack.length / rooms, lack.join('\n')).toBeLessThan(0.025);
  }, 240_000);
});

test.each(['shibuya-crossing', 'sapporo-station', 'marina-bay-sands'] as const)('%s: twenty flats side by side are twenty homes', (name) => {
  const place = placeOf(name);
  const { doors } = propsAndMap(place, 1);
  const blocks = place.buildings.map((b, i) => ({ i, b })).filter(({ b }) => b.kind === 'flats').sort((x, y) => size(y.b.rings[0] ?? []) * y.b.floors.length - size(x.b.rings[0] ?? []) * x.b.floors.length);
  let frame: Frame | null = null;
  for (const { i } of blocks) if ((frame ??= frameOf(place, i, 1, doors))) break;
  if (!frame) return console.log(`${name}: no blocks of flats`);
  const seen: { plan: string; patterns: string; finishes: string }[] = [];
  let alike = 0;
  for (const s of frame.storeys.filter((v) => v.floor > 0)) {
    if (seen.length >= 20) break;
    const plan = planFloor(frame, s.floor, 1) as FloorPlan;
    const { placed, patterns } = runAll(furnishing(plan, frame, 1));
    let before = '';
    for (const h of homesOf(plan, frame)) {
      if (seen.length >= 20) break;
      const own = {
        plan: h.rooms.map((r) => `${plan.rooms[r]?.use} ${plan.rooms[r]?.area.toFixed(1)}`).join(),
        patterns: h.rooms.map((r) => patterns.get(r)).join(),
        finishes: placed.filter((p) => h.rooms.includes(p.room)).map((p) => `${p.piece} ${p.finish}`).join(),
      };
      seen.push(own);
      if (`${own.patterns} ${own.finishes}` === before) alike++;
      before = `${own.patterns} ${own.finishes}`;
    }
  }
  const count = (of: (s: (typeof seen)[number]) => string): number => new Set(seen.map(of)).size;
  console.log(`${name}: of ${seen.length} flats side by side in its largest block ${count((s) => s.plan)} plans, ${count((s) => s.patterns)} sets of patterns, ${count((s) => `${s.plan} ${s.patterns}`)} of both, ${count((s) => s.finishes)} lists of things and colours`);
  expect(count((s) => `${s.plan} ${s.patterns}`)).toBe(seen.length);
  expect(alike).toBe(0);
}, 240_000);

const size = (ring: readonly number[]): number => {
  let sum = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) sum += (ring[j] as number) * (ring[i + 1] as number) - (ring[i] as number) * (ring[j + 1] as number);
  return Math.abs(sum) / 2;
};

test('a floor of flats is the same whichever floor was seen before it', () => {
  const place = placeOf('marina-bay-sands');
  const { doors } = propsAndMap(place, 1);
  for (const [building, floor] of [[238, 14], [138, 0], [211, 0]] as const) {
    const fresh = (): Frame => frameOf(place, building, 1, doors) as Frame;
    const other = fresh();
    for (const s of other.storeys) {
      if (floor > 0 && s.floor !== floor) continue;
      const alone = planFloor(fresh(), s.floor, 1);
      const after = fresh();
      for (const o of after.storeys) if (o.floor !== s.floor) planFloor(after, o.floor, 1);
      expect(planFloor(after, s.floor, 1), `building ${building}, floor ${s.floor}`).toEqual(alone);
    }
  }
}, 240_000);
