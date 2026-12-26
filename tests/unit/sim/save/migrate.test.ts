import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { err, ok } from '../../../../src/core/result.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { defaultLook } from '../../../../src/sim/person/look.ts';
import type { StoredFloor } from '../../../../src/sim/building/stored.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { newSave } from '../../../../src/sim/save/shape.ts';
import { placeOf } from '../../../helpers/places.ts';
import { twoBuildings } from '../place/twoBuildings.ts';
import v0Fixture from './fixtures/v0.json' with { type: 'json' };
import v1Fixture from './fixtures/v1.json' with { type: 'json' };
import v2Fixture from './fixtures/v2.json' with { type: 'json' };
import v3Fixture from './fixtures/v3.json' with { type: 'json' };

/** What every save from before there were insides gets: outside, and no floor visited. */
const now = <T extends { player: object }>(old: T) => ({ version: 8, backup: { at: 0, remind: true }, doorsRule: 1, player: { ...old.player, building: null, stair: null }, floors: {}, stairs: {} });

/** What a place from before step 10 says since: nothing. */
const lessKnown = <T extends { buildings: object[]; streets: object[]; ground: object[] }>(place: T) => ({
  ...place,
  buildings: place.buildings.map((b) => ({ ...b, roof: null })),
  streets: place.streets.map((s) => ({ ...s, use: null, oneWay: 0, tier: 0 })),
  ground: place.ground.map((g) => ({ ...g, use: null })),
  structures: [],
  spots: [],
  fences: [],
});
/** And their buildings have no sort. */
const unsorted = <T extends { place: { buildings: object[]; streets: object[]; ground: object[] } }>({ place }: T) => lessKnown({ ...place, buildings: place.buildings.map((b) => ({ ...b, sort: null })) });

test('a new save starts outside on the first morning', () => {
  const s = newSave('a', 'x', 5);
  expect(s.player).toEqual({ x: 0, z: 0, floor: 0, building: null, stair: null });
  expect(s.clock).toEqual({ day: 1, minute: 480 });
});

test('a new save parses as itself', () => {
  const s = newSave('a', 'x', 5);
  expect(parseSave(structuredClone(s))).toEqual(ok(s));
});

test('version 0 is brought up to date', () => {
  const before = structuredClone(v0Fixture);
  const r = parseSave(v0Fixture);
  expect(r).toEqual(ok({ ...before, ...now(before), person: defaultLook(), playedSeconds: 0 }));
  expect(v0Fixture).toEqual(before);
});

test('version 1, which had no place, is brought up to date', () => {
  expect(parseSave(v1Fixture)).toEqual(ok({ ...v1Fixture, ...now(v1Fixture), place: null, person: defaultLook() }));
});

test('version 2, which had nobody in it, gets the first look and keeps its place', () => {
  expect(parseSave(v2Fixture)).toEqual(ok({ ...v2Fixture, ...now(v2Fixture), place: unsorted(v2Fixture), person: defaultLook() }));
});

test('a save from before there was more to choose from loads with the same look', () => {
  const r = parseSave(structuredClone(v3Fixture));
  expect(r).toEqual(ok({ ...v3Fixture, ...now(v3Fixture), place: unsorted(v3Fixture) }));
  expect(r.ok && r.value.person).toEqual(defaultLook());
});

test('version 3, from before anybody could go in, is outside with no floor visited', () => {
  const old = { ...structuredClone(v3Fixture), player: { x: 12.5, z: -3, floor: 1, building: null } };
  const r = parseSave(old);
  // On the deck of a bridge they stay on it.
  expect(r.ok && r.value.player).toEqual({ x: 12.5, z: -3, floor: 1, building: null, stair: null });
  expect(r.ok && [r.value.floors, r.value.stairs]).toEqual([{}, {}]);
});

/** Shibuya, as saved before shops were furnished: a floor of flats and a bare ground floor with shops were visited. */
const v4 = (): Record<string, unknown> & { place: PlaceFile; floors: Record<string, StoredFloor> } => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v4-shibuya.json.gz', import.meta.url))).toString());

test('version 4 keeps its doors, its floors and its stairs, and its points have no trade', () => {
  const old = v4();
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...v4(), version: 8, backup: { at: 0, remind: true }, doorsRule: 1, place: lessKnown({ ...old.place, buildings: old.place.buildings.map((b) => ({ ...b, sort: null })), points: old.place.points.map((p) => ({ ...p, trade: null })) }) });
  expect(old).toEqual(v4());
  expect(newSave('a', 'x', 5).doorsRule).toBe(4);
});

/** Digbeth, as saved before works, stations and public buildings were furnished: bare floors of them and a basement were visited. */
const v5 = (): Record<string, unknown> & { place: PlaceFile; floors: Record<string, StoredFloor> } => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v5-digbeth.json.gz', import.meta.url))).toString());

test('version 5 keeps everything, and its buildings have no sort', () => {
  const old = v5();
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...v5(), version: 8, backup: { at: 0, remind: true }, place: lessKnown({ ...old.place, buildings: old.place.buildings.map((b) => ({ ...b, sort: null })) }) });
  expect(old).toEqual(v5());
  expect(Object.keys(old.floors).length).toBeGreaterThan(8);
});

/** Toa Payoh, as saved before more of the map was read: a place made the second way, with void decks, doors rule 3 and some visited floors. */
const v7 = (): Record<string, unknown> & { place: PlaceFile; floors: Record<string, StoredFloor>; stairs: object } => JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v7-toa-payoh.json.gz', import.meta.url))).toString());

test('version 7 keeps its place, its doors and its floors, and its place says nothing new', () => {
  const old = v7();
  const r = parseSave(old);
  if (!r.ok) throw new Error(r.error);
  expect(r.value).toEqual({ ...v7(), version: 8, place: lessKnown(old.place) });
  expect([r.value.place?.formatVersion, r.value.doorsRule]).toEqual([2, 3]);
  expect(old).toEqual(v7());
  // It is the place that the second way still makes.
  expect(r.value.place).toEqual(placeOf('toa-payoh', 1, 2));
  expect(Object.keys(old.floors).length).toBeGreaterThan(8);
});

test('a save keeps its place', () => {
  const s = { ...newSave('a', 'x', 5), place: twoBuildings() };
  expect(s.version).toBe(8);
  expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(ok(s));
});

test('a newer version is refused', () => {
  expect(parseSave({ ...newSave('a', 'x', 5), version: 99 })).toEqual(err('from-newer-version'));
});

test('not a save', () => {
  for (const raw of [undefined, null, 3, 'x', [], {}, { version: 'one' }, { version: -1 }, { version: 0.5 }]) {
    expect(parseSave(raw)).toEqual(err('not-a-save'));
  }
});

test('damaged', () => {
  const { player: _, ...rest } = newSave('a', 'x', 5);
  expect(parseSave(rest)).toEqual(err('damaged'));
  expect(parseSave({ version: 0 })).toEqual(err('damaged'));
});

test('clock out of range is damaged', () => {
  const s = newSave('a', 'x', 5);
  s.clock.minute = 1440;
  expect(parseSave(s)).toEqual(err('damaged'));
});

test('numbers that are not numbers are damaged', () => {
  const s = newSave('a', 'x', 5);
  s.player.x = Number.NaN;
  expect(parseSave(s)).toEqual(err('damaged'));
});
