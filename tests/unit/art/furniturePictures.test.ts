import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';

test('no two pictures of furniture have one name: the later would stand in for the other everywhere', async () => {
  const folder = new URL('../../../src/art/furniture/pictures/', import.meta.url);
  const names: string[] = [];
  for (const file of readdirSync(folder).filter((f) => f !== 'kit.ts')) {
    const lists = (await import(`${folder.pathname}${file}`)) as Record<string, object>;
    for (const [name, list] of Object.entries(lists)) if (name.endsWith('_PICTURES')) names.push(...Object.keys(list));
  }
  expect(names.length).toBeGreaterThan(300);
  // These three are from part 1, whose pictures are approved as they are: which of the two is drawn has been seen since.
  const before = ['switches', 'rungs', 'bread-top'];
  expect(names.filter((n, i) => names.indexOf(n) !== i && !before.includes(n))).toEqual([]);
});
