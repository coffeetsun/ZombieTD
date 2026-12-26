import { expect, test } from 'vitest';
import { filesUnder } from './files.ts';

const IMPURE = /\b(Math\.random|Date\b|performance\.|window\b|document\b|navigator\b|fetch\(|indexedDB\b)/;
const CHINESE = /[\u3400-\u9fff]/;

const pure = [...filesUnder('src/core'), ...filesUnder('src/sim')].filter((f) => f.path.endsWith('.ts'));
const offenders = (pattern: RegExp): string[] => pure.filter((f) => pattern.test(f.text)).map((f) => f.path);

test('core and sim are pure', () => {
  expect(pure.length).toBeGreaterThan(0);
  expect(offenders(IMPURE)).toEqual([]);
  expect(offenders(/from ['"]three/)).toEqual([]);
});

test('no Chinese outside the string tables', () => {
  // A picture is no text: read as if it were, its bytes look like any script.
  const files = filesUnder('src').filter((f) => !f.path.startsWith('src/content/strings/') && !f.path.endsWith('.webp'));
  expect(files.length).toBeGreaterThan(0);
  expect(files.filter((f) => CHINESE.test(f.text)).map((f) => f.path)).toEqual([]);
});

test('the patterns catch what they are for', () => {
  for (const bad of ['Math.random()', 'new Date()', 'performance.now()', 'window.x', 'fetch(u)', 'indexedDB.open']) {
    expect(IMPURE.test(bad)).toBe(true);
  }
  expect(IMPURE.test('const updated = 1')).toBe(false);
  expect(CHINESE.test('\u672b')).toBe(true);
});
