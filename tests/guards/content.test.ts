import { expect, test } from 'vitest';
import { stringProblems } from '../../scripts/check-content.ts';

test('empty words and copies are reported', () => {
  expect(stringProblems({ a: '一', b: '二' })).toEqual([]);
  expect(stringProblems({ a: ' ' })).toEqual(['a: empty']);
  expect(stringProblems({ a: '不能保存', b: '不能保存' })).toEqual(['b: same text as a']);
});

test('short words may repeat', () => {
  expect(stringProblems({ a: '确定', b: '确定' })).toEqual([]);
});
