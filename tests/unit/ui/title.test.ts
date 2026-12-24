import { expect, test } from 'vitest';
import { S } from '../../../src/content/strings/zh.ts';
import type { ListedSave } from '../../../src/sim/save/store.ts';
import { newSaveName, titleModel } from '../../../src/ui/title.ts';

const saved = (id: string, savedAt: number, more: Partial<ListedSave> = {}): ListedSave => ({
  id,
  name: `save ${id}`,
  day: 1,
  playedSeconds: 0,
  savedAt,
  ...more,
});

test('no saves', () => {
  expect(titleModel([], true)).toEqual({ canContinue: false, newest: null, rows: [], notice: null });
});

test('newest first, continue points at it', () => {
  const given = [saved('old', 10), saved('new', 20)];
  const m = titleModel(given, true);
  expect(m.rows.map((r) => r.id)).toEqual(['new', 'old']);
  expect(m).toMatchObject({ canContinue: true, newest: 'new' });
  expect(given.map((s) => s.id)).toEqual(['old', 'new']);
});

test('storage unusable shows the notice and no continue', () => {
  const m = titleModel([], false);
  expect(m.notice).toBe(S.storageOff);
  expect(m.canContinue).toBe(false);
});

test('a line has the name, the day and the time played in hours and minutes', () => {
  const line = titleModel([saved('a', 1, { day: 12, playedSeconds: 3_725 })], true).rows[0]?.line;
  expect(line).toContain('save a');
  expect(line).toContain('第12天');
  expect(line).toContain('1小时2分钟');
});

test('under an hour reads in minutes alone', () => {
  const line = titleModel([saved('a', 1, { playedSeconds: 3_599 })], true).rows[0]?.line;
  expect(line).toContain('59分钟');
  expect(line).not.toContain('小时');
});

test('a new save never takes a name in use', () => {
  expect(newSaveName([])).toBe('第1个存档');
  expect(newSaveName([saved('b', 1, { name: '第2个存档' })])).toBe('第3个存档');
});
