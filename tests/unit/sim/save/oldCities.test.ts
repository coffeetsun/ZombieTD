import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { asThen, cityPrints, print } from '../../../helpers/fingerprint.ts';
import { BEFORE } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

/**
 * Places and cities as they were before step 10, for saves that hold them: the first two ways of making a place from the
 * recordings they were made for, and with each the doors that such a save has. `print` says when a millimetre of any of
 * it has changed. With RECORD=1 in the environment the file is written again, which only a fault in the test excuses.
 */
const FILE = new URL('./fixtures/cities-before-10.json', import.meta.url);
const kept: Record<string, unknown> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const again = process.env.RECORD === '1';
const holds = (name: string, now: unknown): void => {
  if (again) {
    kept[name] = now;
    writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(kept).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`);
  }
  expect(now).toEqual(kept[name]);
};

test.each(BEFORE)('%s is made as before in both ways', (name) => {
  for (const making of [1, 2] as const) {
    if (name === 'kansas-crossroads' && making === 1) continue;
    holds(`${name}, way ${making}`, print(asThen(placeOf(name, 1, making))));
  }
});

// The first way with the doors of saves from before step 8a and after it, and the second with those of step 9.
test.each([
  ['shibuya-crossing', 1, 1],
  ['digbeth', 1, 2],
  ['toa-payoh', 1, 2],
  ['shibuya-crossing', 2, 3],
  ['sapporo-station', 2, 3],
  ['toa-payoh', 2, 3],
  ['levittown', 2, 3],
  ['lalibela', 2, 3],
] as const)('the city of %s, way %i and doors %i, is as it was', (name, making, rule) => {
  holds(`${name}, way ${making}, doors ${rule}`, cityPrints(placeOf(name, 1, making), 1, rule));
});
