import { expect, test } from 'vitest';
import { err, ok } from '../../../../src/core/result.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { newSave } from '../../../../src/sim/save/shape.ts';
import v0Fixture from './fixtures/v0.json' with { type: 'json' };

test('a new save starts outside on the first morning', () => {
  const s = newSave('a', 'x', 5);
  expect(s.player).toEqual({ x: 0, z: 0, floor: 0, building: null });
  expect(s.clock).toEqual({ day: 1, minute: 480 });
});

test('a new save parses as itself', () => {
  const s = newSave('a', 'x', 5);
  expect(parseSave(structuredClone(s))).toEqual(ok(s));
});

test('version 0 is brought up to date', () => {
  const before = structuredClone(v0Fixture);
  const r = parseSave(v0Fixture);
  expect(r).toEqual(ok({ ...before, version: 1, floors: {}, playedSeconds: 0 }));
  expect(v0Fixture).toEqual(before);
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
