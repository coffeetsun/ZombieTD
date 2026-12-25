import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { pieceOf } from '../../../../src/content/furniture.ts';
import { floorWalk } from '../../../../src/sim/building/floorWalk.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { furnishing } from '../../../../src/sim/building/furnish.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { groundOf } from '../../../../src/sim/building/room.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { shopsOn } from '../../../../src/sim/building/shop.ts';
import { packFloor, unpackFloor } from '../../../../src/sim/building/stored.ts';
import { indexAt } from '../../../../src/sim/city/walk.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { doorsOn } from '../../../helpers/city.ts';
import { planFlaws } from '../../../helpers/floors.ts';
import { furnitureFlaws } from '../../../helpers/furniture.ts';

/** Sapporo as it was saved before offices, malls and hotels had insides of their own: two bare floors of each were visited, and the person stands in a corridor of the hotel. */
const raw = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v5-sapporo.json.gz', import.meta.url))).toString());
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

test('kept floors and stairs are as they were', () => {
  expect(save.floors).toEqual(raw.floors);
  expect(save.stairs).toEqual(raw.stairs);
  expect(kept.map((k) => k.frame.kind).sort()).toEqual(['hotel', 'hotel', 'mall', 'mall', 'office', 'office']);
  for (const { plan, stored, frame, id } of kept) {
    expect(plan.rule).toBe('bare');
    expect(packFloor(plan)).toEqual(stored);
    expect(frame.cores).toEqual(raw.stairs[id]);
    expect(planFlaws(plan, frame)).toEqual([]);
  }
});

test('they are furnished as what they are, and the person can still stand where they stood', () => {
  const { player } = save;
  for (const { id, floor, plan, frame } of kept) {
    const { placed, map } = runAll(furnishing(plan, frame, save.seed));
    const where = `${frame.kind}, floor ${floor}`;
    expect(furnitureFlaws(plan, frame, placed, map), where).toEqual([]);
    expect(placed.length, where).toBeGreaterThan(40);
    const is = new Set(placed.map((p) => pieceOf(p.piece).is));
    if (frame.kind === 'hotel' && floor > 0) expect(is).toContain('bed');
    if (frame.kind === 'office') expect(is).toContain('table');
    if (frame.kind === 'mall') expect(shopsOn(plan, frame, save.seed).length, where).toBeGreaterThan(8);
    if (player.building !== id || player.floor !== floor) continue;
    const room = plan.rooms.find((r) => groundOf([r.ring, ...r.holes]).has(player.x, player.z));
    expect(room?.use).toBe('corridor');
    const bare = floorWalk(plan, frame);
    expect(bare.blocked[indexAt(bare, player.x, player.z)]).toBe(0);
    expect(map.blocked[indexAt(map, player.x, player.z)]).toBe(0);
  }
});

test('floors that nobody has seen are cut by the new rules, round the stairs that were there', () => {
  const rules = { hotel: 'hotel', mall: 'mall', office: 'offices' } as const;
  for (const kind of ['hotel', 'mall', 'office'] as const) {
    const { frame } = kept.find((k) => k.frame.kind === kind) as (typeof kept)[number];
    const seen = kept.filter((k) => k.frame.kind === kind).map((k) => k.floor);
    const next = frame.storeys.find((s) => s.floor > 0 && !seen.includes(s.floor))?.floor as number;
    const plan = planFloor(frame, next, save.seed) as FloorPlan;
    expect(plan.rule).toBe(rules[kind]);
    expect(planFlaws(plan, frame)).toEqual([]);
    expect(plan.stairs.map((s) => s.core)).toEqual(frame.cores.filter((c) => c.from <= next && c.to >= next).map((c) => c.id));
  }
});
