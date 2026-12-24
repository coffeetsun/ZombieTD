import { expect, test } from 'vitest';
import { err, ok } from '../../../../src/core/result.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { defaultLook } from '../../../../src/sim/person/look.ts';
import { newSave } from '../../../../src/sim/save/shape.ts';
import { twoBuildings } from '../place/twoBuildings.ts';
import v0Fixture from './fixtures/v0.json' with { type: 'json' };
import v1Fixture from './fixtures/v1.json' with { type: 'json' };
import v2Fixture from './fixtures/v2.json' with { type: 'json' };
import v3Fixture from './fixtures/v3.json' with { type: 'json' };

/** What every save from before there were insides gets: outside, and no floor visited. */
const now = <T extends { player: object }>(old: T) => ({ version: 4, player: { ...old.player, building: null, stair: null }, floors: {}, stairs: {} });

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
  expect(parseSave(v2Fixture)).toEqual(ok({ ...v2Fixture, ...now(v2Fixture), person: defaultLook() }));
});

test('a save from before there was more to choose from loads with the same look', () => {
  const r = parseSave(structuredClone(v3Fixture));
  expect(r).toEqual(ok({ ...v3Fixture, ...now(v3Fixture) }));
  expect(r.ok && r.value.person).toEqual(defaultLook());
});

test('version 3, from before anybody could go in, is outside with no floor visited', () => {
  const old = { ...structuredClone(v3Fixture), player: { x: 12.5, z: -3, floor: 1, building: null } };
  const r = parseSave(old);
  // On the deck of a bridge they stay on it.
  expect(r.ok && r.value.player).toEqual({ x: 12.5, z: -3, floor: 1, building: null, stair: null });
  expect(r.ok && [r.value.floors, r.value.stairs]).toEqual([{}, {}]);
});

test('a save keeps its place', () => {
  const s = { ...newSave('a', 'x', 5), place: twoBuildings() };
  expect(s.version).toBe(4);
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
