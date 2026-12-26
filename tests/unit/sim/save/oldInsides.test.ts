import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { pieceOf } from '../../../../src/content/furniture.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { furnishing, type Placed } from '../../../../src/sim/building/furnish.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { shopsOn } from '../../../../src/sim/building/shop.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { unpackFloor } from '../../../../src/sim/building/stored.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { furnitureFlaws } from '../../../helpers/furniture.ts';
import { oldPlaceOf } from '../../../helpers/places.ts';
import { doorsOn } from '../../../helpers/city.ts';

/** Shibuya as it was saved before shops, hospitals and stations had insides of their own. */
const read = parseSave(JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v4-shibuya.json.gz', import.meta.url))).toString()));
if (!read.ok || !read.value.place) throw new Error('the old save does not load');
const save = read.value;
const place = read.value.place;
const doors = doorsOn(place, save.seed, save.doorsRule);
const kept = Object.entries(save.floors).map(([name, stored]) => {
  const at = name.lastIndexOf(':');
  const [id, floor] = [name.slice(0, at), Number(name.slice(at + 1))];
  const building = place.buildings.findIndex((b) => b.id === id);
  const frame = frameOf(place, building, save.seed, doors, save.stairs[id]) as Frame;
  return { building, floor, frame, plan: unpackFloor(stored, building, floor) as FloorPlan };
});

test('no door has moved, and every kept floor still has its doors to the street where the building has them', () => {
  expect(doors).toEqual(propsAndMap(oldPlaceOf('shibuya-crossing'), save.seed, 1).doors);
  expect(kept.length).toBeGreaterThanOrEqual(2);
  for (const { plan, frame, floor } of kept) {
    const outer = plan.doors.filter((d) => d.outer !== null);
    if (floor === 0) expect(outer.length).toBeGreaterThan(0);
    for (const d of outer) {
      const own = frame.doors[d.outer as number];
      expect(Math.hypot(d.x - (own?.x ?? 0), d.z - (own?.z ?? 0))).toBeLessThan(0.51);
    }
  }
});

test('kept floors keep their rooms, and their flats and shops are furnished', () => {
  const filled = kept.map(({ plan, frame, floor, building }) => ({ plan, frame, floor, building, ...runAll(furnishing(plan, frame, save.seed)) }));
  for (const { plan, frame, placed, map } of filled) expect(furnitureFlaws(plan, frame, placed, map)).toEqual([]);
  const flats = filled.find((f) => f.plan.rule === 'flats');
  expect(flats?.placed.filter((p) => pieceOf(p.piece).is === 'bed').length).toBeGreaterThan(3);
  const bare = filled.find((f) => f.plan.rule === 'bare');
  if (!bare) throw new Error('no bare floor');
  expect(bare.plan.rooms.some((r) => r.use === 'unit')).toBe(true);
  const shops = shopsOn(bare.plan, bare.frame, save.seed);
  expect(shops.length).toBeGreaterThan(0);
  for (const s of shops) expect(bare.placed.filter((p: Placed) => p.room === s.front).length, s.trade).toBeGreaterThan(3);
});

test('bare floors of hospitals and stations are furnished too', () => {
  const frame = place.buildings.map((b, i) => (b.kind === 'hospital' ? frameOf(place, i, save.seed, doors) : null)).find((f) => f !== null && f.storeys.length > 1) as Frame;
  const old = { ...frame, rule: 'bare' };
  for (const { floor } of frame.storeys) {
    const plan = planFloor(old, floor, save.seed) as FloorPlan;
    expect(plan.rule).toBe('bare');
    const { placed, map } = runAll(furnishing(plan, frame, save.seed));
    expect(furnitureFlaws(plan, frame, placed, map)).toEqual([]);
    expect(placed.length, `floor ${floor}`).toBeGreaterThan(4);
  }
});
