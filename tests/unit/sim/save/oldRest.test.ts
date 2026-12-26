import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import type { Sort } from '../../../../src/content/sorts.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { floorWalk } from '../../../../src/sim/building/floorWalk.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { furnishing } from '../../../../src/sim/building/furnish.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { groundOf } from '../../../../src/sim/building/room.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { packFloor, unpackFloor } from '../../../../src/sim/building/stored.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { indexAt } from '../../../../src/sim/city/walk.ts';
import { sortOf } from '../../../../src/sim/place/sort.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { doorsOn } from '../../../helpers/city.ts';
import { planFlaws } from '../../../helpers/floors.ts';
import { furnitureFlaws } from '../../../helpers/furniture.ts';
import { placeOf } from '../../../helpers/places.ts';

/** Digbeth as it was saved before works, stations, public buildings, car parks, sheds and basements had insides of their own. The person stands in a bare warehouse. */
const raw = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v5-digbeth.json.gz', import.meta.url))).toString());
const read = parseSave(raw);
if (!read.ok || !read.value.place) throw new Error('the old save does not load');
const { value: save } = read;
const place = read.value.place;
const doors = doorsOn(place, save.seed, save.doorsRule);
const kept = Object.entries(save.floors).map(([name, stored]) => {
  const at = name.lastIndexOf(':');
  const [id, floor] = [name.slice(0, at), Number(name.slice(at + 1))];
  const building = place.buildings.findIndex((b) => b.id === id);
  const frame = frameOf(place, building, save.seed, doors, save.stairs[id]) as Frame;
  return { id, building, floor, frame, stored, plan: unpackFloor(stored, building, floor) as FloorPlan };
});

test('no door, no storey and no kept floor of an old save changes', () => {
  expect(doors).toEqual(propsAndMap(placeOf('digbeth', 1, 2), save.seed, save.doorsRule).doors);
  expect(save.floors).toEqual(raw.floors);
  expect(save.stairs).toEqual(raw.stairs);
  expect(new Set(kept.map((k) => k.frame.kind))).toEqual(new Set(['industrial', 'public', 'parking', 'flats', 'misc']));
  for (const { plan, stored, frame, id } of kept) {
    expect(plan.rule).toBe('bare');
    expect(packFloor(plan)).toEqual(stored);
    expect(frame.cores).toEqual(raw.stairs[id] ?? []);
    // Nobody fits between the walls of one square metre.
    if ((frame.storeys[0]?.area ?? 0) > 2) expect(planFlaws(plan, frame)).toEqual([]);
    // Nothing that this step gave to new places is under an old one.
    expect(frame.storeys.filter((s) => s.floor < 0).length > 0).toBe(frame.kind === 'flats' && frame.storeys.some((s) => s.floor < 0));
  }
});

/** What a bare hall of each sort is full of now. */
const FULL_OF: Partial<Record<Sort, RegExp>> = {
  warehouse: /^(rack|pallet|stack)-/, factory: /^(lathe|press|bench|vat|oven|moulder|placer|saw|planer|conveyor|table-cutting|rack)/, workshop: /^(car|lift|rack-tyres|tool)/, depot: /^(lorry|bus|pump|drum|tool)/, decks: /^bay-lines$/, civic: /^counter-civic$/, hall: /^(chairs-stacked|chair|table-fold)$/,
};
test('they are furnished as what they are', () => {
  for (const { floor, plan, frame, building } of kept) {
    if ((frame.storeys[0]?.area ?? 0) < 2) continue;
    const { placed, map } = runAll(furnishing(plan, frame, save.seed));
    const where = `${building}, ${frame.kind} ${frame.sort}, floor ${floor}`;
    expect(furnitureFlaws(plan, frame, placed, map), where).toEqual([]);
    expect(placed.length, where).toBeGreaterThan(0);
    const full = floor === 0 && frame.sort ? FULL_OF[frame.sort] : undefined;
    if (full) expect(placed.some((p) => full.test(p.piece)), `${where}: ${[...new Set(placed.map((p) => p.piece))].join()}`).toBe(true);
    if (frame.sort === 'decks') expect(placed.filter((p) => p.piece === 'bay-lines').length, where).toBeGreaterThan(40);
  }
});

test('the person still stands in the warehouse where they stood', () => {
  const { player } = save;
  const own = kept.find((k) => k.id === player.building && k.floor === player.floor);
  if (!own) throw new Error('nobody is inside');
  const room = own.plan.rooms.find((r) => groundOf([r.ring, ...r.holes]).has(player.x, player.z));
  expect(room?.use).toBe('hall');
  const map = floorWalk(own.plan, own.frame);
  expect(map.clear[indexAt(map, player.x, player.z)] as number).toBeGreaterThan(25);
});

test('a floor that nobody has seen is cut by the new rules, and buildings are what they always were', () => {
  const seen = new Set(kept.map((k) => k.building));
  let count = 0;
  for (const [i, b] of place.buildings.entries()) {
    if (seen.has(i) || b.kind !== 'industrial' || count >= 6) continue;
    const frame = frameOf(place, i, save.seed, doors) as Frame;
    expect(planFloor(frame, 0, save.seed)?.rule).toBe('works');
    expect(sortOf(place, i, save.seed)).toBe(frame.sort);
    count++;
  }
  expect(count).toBe(6);
});
