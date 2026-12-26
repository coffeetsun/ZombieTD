import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import type { Door } from '../../../../src/sim/building/doors.ts';
import { floorWalk, freeIn } from '../../../../src/sim/building/floorWalk.ts';
import { type Frame, frameOf } from '../../../../src/sim/building/frame.ts';
import { furnishing } from '../../../../src/sim/building/furnish.ts';
import { packFloor, unpackFloor } from '../../../../src/sim/building/stored.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { SAVE_VERSION } from '../../../../src/sim/save/shape.ts';
import { asThen } from '../../../helpers/fingerprint.ts';
import { planFlaws } from '../../../helpers/floors.ts';
import { LANDMARKS } from '../../../helpers/landmarks.ts';
import { oldPlaceOf } from '../../../helpers/places.ts';

/**
 * A game in each landmark as step 8c left it (save version 6, doors rule 2), with some forty floors that were visited.
 * Its place is made again from the recording and held to what it was then, so that the fixture stays small.
 */
const recorded: Record<(typeof LANDMARKS)[number], { save: Record<string, unknown> & { floors: object; stairs: object }; place: string; doors: unknown[][]; walk: string; storeys: string }> = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v6-landmarks.json.gz', import.meta.url))).toString());
const hash = (v: unknown): string => createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex');
const short = (d: Door): unknown[] => [d.building, ...[d.x, d.z, d.nx, d.nz].map((v) => Math.round(v * 1000) / 1000 + 0), d.width, d.kind, d.shop];

describe.each(LANDMARKS)('a game from before step 9 in %s', (name) => {
  const was = recorded[name];
  const place = oldPlaceOf(name);
  const read = parseSave({ ...was.save, place });
  if (!read.ok || !read.value.place) throw new Error('the old save does not load');
  const { value: save } = read;
  const own = read.value.place;
  const { doors, map } = propsAndMap(own, save.seed, save.doorsRule);

  test('its place is the same, and so are its doors and where one can walk', () => {
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.doorsRule).toBe(2);
    expect(hash(asThen(place))).toBe(was.place);
    expect(own).toEqual(place);
    expect(doors.map(short)).toEqual(was.doors);
    expect(hash(Buffer.from(map.blocked).toString('base64') + Buffer.from(map.clear).toString('base64'))).toBe(was.walk);
  });

  test('its storeys are, and the floors and stairs that were visited', () => {
    const storeys = own.buildings.map((_, i) => frameOf(own, i, save.seed, doors)?.storeys.map((s) => [s.floor, s.base, s.height, Math.round(s.area * 100)]) ?? null);
    expect(hash(storeys)).toBe(was.storeys);
    expect(save.floors).toEqual(was.save.floors);
    expect(save.stairs).toEqual(was.save.stairs);
  }, 60_000);

  test('visited floors stand as they stood, can be walked, and are furnished', () => {
    for (const [key, stored] of Object.entries(save.floors)) {
      const at = key.lastIndexOf(':');
      const [id, floor] = [key.slice(0, at), Number(key.slice(at + 1))];
      const building = own.buildings.findIndex((b) => b.id === id);
      const frame = frameOf(own, building, save.seed, doors, save.stairs[id]) as Frame;
      const plan = unpackFloor(stored, building, floor);
      if (!plan) throw new Error(key);
      expect(packFloor(plan)).toEqual(stored);
      if (frame.shut.length === 0) expect(planFlaws(plan, frame).filter((f) => !/opens nowhere/.test(f)), key).toEqual([]);
      if (plan.rooms.reduce((s, r) => s + r.area, 0) < 700) expect(runAll(furnishing(plan, frame, save.seed)).placed.length, key).toBeGreaterThan(0);
    }
    // And they are still in the room where they left the game.
    const { building, floor, x, z } = save.player;
    const i = own.buildings.findIndex((b) => b.id === building);
    const plan = unpackFloor(save.floors[`${building}:${floor}`] as Parameters<typeof unpackFloor>[0], i, floor);
    const frame = frameOf(own, i, save.seed, doors, save.stairs[building ?? '']) as Frame;
    if (!plan) throw new Error('nobody there');
    expect(freeIn(plan, floorWalk(plan, frame), { x, z })).toEqual({ x, z });
  }, 60_000);
});
