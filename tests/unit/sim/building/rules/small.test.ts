import { expect, test } from 'vitest';
import { SORTS_OF } from '../../../../../src/content/sorts.ts';
import type { Frame } from '../../../../../src/sim/building/frame.ts';
import { litOf } from '../../../../../src/sim/building/lamps.ts';
import { floorWalk } from '../../../../../src/sim/building/floorWalk.ts';
import { frameIn } from '../../../../helpers/city.ts';
import { planFlaws, shutOff } from '../../../../helpers/floors.ts';
import { furnitureFlaws, lackingShops } from '../../../../helpers/furniture.ts';
import { placeOf, square } from '../../../../helpers/places.ts';
import { all, built, type Full, fullOn } from '../../../../helpers/work.ts';

const hut = (sort: (typeof SORTS_OF)['misc'][number], w: number, d: number, seed = 1): Frame => built('misc', square(0, 0, w, d), 1, seed, { sort, floors: [2.8], height: 2.8 });
const sound = (full: Full, frame: Frame, at: string): void => {
  expect(planFlaws(full.plan, frame), at).toEqual([]);
  expect(shutOff(full.plan, frame), at).toEqual([]);
  expect(furnitureFlaws(full.plan, frame, full.placed, full.map), at).toEqual([]);
  expect(full.plan.fellBack, at).toBe(false);
};
/** Whether somebody stands inside each door with the furniture there. */
function entered(full: Full, frame: Frame): boolean {
  const { map } = full;
  return frame.doors.every((d) => {
    const [x, z] = [d.x - d.nx * 0.75, d.z - d.nz * 0.75];
    const i = Math.floor((z - map.originZ) / map.cell) * map.width + Math.floor((x - map.originX) / map.cell);
    return (map.clear[i] as number) >= 28;
  });
}

test('every sort of small building has in it what it is there for', () => {
  const MUST = {
    shed: /^(garden-tools|shelf|mower|pots|tool-|bicycle|boxes|box|timber|wardrobe)/, garage: /^(car-|tool-|freezer|shelf|bicycle|drums|guitar|box)/, kiosk: /^(counter-kiosk|cafe-till)$/, toilets: /^(toilet|stall)$/, guard: /^(desk|table-small|locker|chair)/,
    shelter: /^(bench|bench-wait|stool)$/, plant: /^(transformer|pump|switch-board)/, boathouse: /^(boat|rack-oars|vests)/, bunker: /^(bunk|shelf|bench|sandbags|locker)/,
  } as const;
  for (const sort of SORTS_OF.misc) for (const [w, d] of [[3.6, 3], [5, 3.6], [8, 6]] as const) for (const seed of [1, 2, 3]) {
    if (sort === 'boathouse' && w < 5) continue;
    const frame = hut(sort, w, d, seed);
    const full = fullOn(frame, 0, seed);
    const at = `${sort} ${w} by ${d}, seed ${seed}`;
    sound(full, frame, at);
    expect(full.placed.some((p) => MUST[sort].test(p.piece)), `${at}: ${full.placed.map((p) => p.piece).join()}`).toBe(true);
    expect(lackingShops(full.plan, frame, full.placed).lack, at).toEqual([]);
  }
});

test('no two sheds side by side are alike, and there are at least six kinds of each', () => {
  for (const sort of ['shed', 'garage'] as const) {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) seen.add([...fullOn(hut(sort, 6.6, 4, seed), 0, seed).patterns.values()].join());
    expect(seen.size, sort).toBeGreaterThan(5);
  }
});

test('toilets for everybody have two sides', () => {
  const full = fullOn(hut('toilets', 6, 4), 0);
  expect(all(full.plan, 'toilet').length).toBe(2);
});

test('five square metres are furnished with three things at most, and one steps in and out again', () => {
  for (const sort of SORTS_OF.misc) for (const [w, d] of [[2.4, 2.1], [2.2, 1.7]] as const) for (const seed of [1, 2]) {
    const frame = hut(sort, w, d, seed);
    const full = fullOn(frame, 0, seed);
    sound(full, frame, `${sort} ${w} by ${d}`);
    expect(full.placed.length).toBeLessThan(4);
    expect(entered(full, frame), `${sort} ${w} by ${d}: ${full.placed.map((p) => p.piece).join()}`).toBe(true);
  }
});

test('every small building of the landmarks can be stepped into, and nothing in it shuts its door', () => {
  let count = 0;
  const kinds = new Set<string>();
  for (const name of ['shibuya-crossing', 'marina-bay-sands', 'sapporo-station', 'levittown', 'bowdoin-square', 'harvard-yard', 'digbeth'] as const) placeOf(name).buildings.forEach((b, i) => {
    if (b.kind !== 'misc') return;
    const frame = frameIn(name, i);
    const [ground] = frame?.storeys ?? [];
    // Nobody fits between the walls of one square metre.
    if (!frame || !ground || ground.area < 2) return;
    const full = fullOn(frame, 0);
    const at = `${name} ${i}, ${frame.sort}, ${ground.area.toFixed(1)} m²`;
    sound(full, frame, at);
    if (ground.area < 6) expect(full.placed.length, at).toBeLessThan(4);
    // Where one could stand inside the door without the things, one can with them.
    if (entered({ ...full, map: floorWalk(full.plan, frame) }, frame)) expect(entered(full, frame), `${at}: ${full.placed.map((p) => p.piece).join()}`).toBe(true);
    count++;
    kinds.add(frame.sort ?? '');
  });
  expect(count).toBeGreaterThan(90);
  expect(kinds.size).toBeGreaterThan(5);
});

test('at night nobody has light on in a shed, a garage or a cellar, but at a kiosk, a guard’s hut and public toilets', () => {
  // The lamps of a room burn from this share of the dark on; nought is always.
  const always = (frame: Frame, floor: number, seed: number): boolean[] => {
    const { plan } = fullOn(frame, floor, seed);
    return litOf(plan, frame, seed).map((l) => l < 0.01);
  };
  for (const seed of [1, 2, 3]) {
    for (const sort of ['shed', 'garage', 'shelter', 'plant', 'boathouse', 'bunker'] as const) expect(always(hut(sort, 8, 6, seed), 0, seed).some(Boolean), sort).toBe(false);
    for (const sort of ['kiosk', 'guard', 'toilets'] as const) expect(always(hut(sort, 5, 3.6, seed), 0, seed)[0], sort).toBe(true);
  }
});
