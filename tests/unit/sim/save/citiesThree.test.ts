import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { cityPrints, print } from '../../../helpers/fingerprint.ts';
import { RECORDED } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

/**
 * Places and cities of the third way, as games since step 10 hold them, for as long as there are such saves: what new
 * games do otherwise is asked for by a fourth way. As `oldCities.test.ts` does it for the first two, and with RECORD=1 in
 * the environment the file is written again, which only a fault in the test excuses.
 */
const FILE = new URL('./fixtures/cities-way-3.json', import.meta.url);
const kept: Record<string, unknown> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const again = process.env.RECORD === '1';
const holds = (name: string, now: unknown): void => {
  if (again) {
    kept[name] = now;
    writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(kept).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`);
  }
  expect(now).toEqual(kept[name]);
};

test.each(RECORDED)('%s is made as before in the third way', (name) => holds(name, print(placeOf(name, 1, 3))));

// Those with railways, and one of each region without.
test.each(['jurong-east', 'shibuya-crossing', 'sapporo-station', 'digbeth', 'bowdoin-square', 'toa-payoh', 'levittown'] as const)('the city of %s, way 3 and doors 4, is as it was', (name) => {
  holds(`${name}, doors 4`, cityPrints(placeOf(name, 1, 3), 1, 4));
});
