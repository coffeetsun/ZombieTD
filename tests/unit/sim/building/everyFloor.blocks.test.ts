import { expect, test } from 'vitest';
import { blocksOf, inWords } from '../../../helpers/blocks.ts';

/** One block of so many is looked at. */
test.each([['shibuya-crossing', 6], ['sapporo-station', 3], ['bowdoin-square', 16]] as const)('%s: its blocks of flats are lived in, not stored in', (name, of) => {
  const b = blocksOf(name, of);
  process.stdout.write(`${name}: ${inWords(b)}\n`);
  expect(b.cutOff).toEqual([]);
  expect(b.lack).toEqual([]);
  expect(b.share.get('store') ?? 0).toBeLessThan(0.1);
  expect(b.largest.size, b.largest.where).toBeLessThanOrEqual(40);
  // On a wall against another building windows come by chance, floor by floor.
  expect(b.dark.length / b.homes, b.dark.join()).toBeLessThan(0.04);
  expect(b.fell / b.floors).toBeLessThan(0.02);
}, 120_000);
