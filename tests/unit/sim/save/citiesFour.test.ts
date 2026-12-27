import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { cityPrints, print } from '../../../helpers/fingerprint.ts';
import { RECORDED } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { frameSteps } from '../../../../src/sim/building/frame.ts';
import { boardingOf } from '../../../../src/sim/city/boarding.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { trainsAt } from '../../../../src/sim/city/trains.ts';
import { isRailway } from '../../../../src/sim/place/sort.ts';

/**
 * Places and cities of the fourth way, the one with stations that trains can stop at, as games of 27 Dec 2026 hold
 * them: what new games do otherwise is asked for by a fifth way. Their stations with them: which platforms can be come to
 * and how, their trains, and the stairs of their halls, which a save keeps only once somebody was there. As `oldCities.test.ts` does it for the first two, and with RECORD=1 in
 * the environment the file is written again, which only a fault in the test excuses.
 */
const FILE = new URL('./fixtures/cities-way-4.json', import.meta.url);
const kept: Record<string, unknown> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const again = process.env.RECORD === '1';
const holds = (name: string, now: unknown): void => {
  if (again) {
    kept[name] = now;
    writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(kept).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`);
  }
  expect(now).toEqual(kept[name]);
};

test.each(RECORDED)('%s is made as before in the fourth way', (name) => holds(name, print(placeOf(name, 1, 4))));

// Those with railways, and one of each region without.
test.each(['jurong-east', 'shibuya-crossing', 'sapporo-station', 'digbeth', 'bowdoin-square', 'toa-payoh', 'levittown'] as const)('the city of %s, way 4 and doors 4, is as it was', (name) => {
  holds(`${name}, doors 4`, cityPrints(placeOf(name, 1, 4), 1, 4));
});

test.each(['jurong-east', 'shibuya-crossing', 'sapporo-station', 'digbeth', 'bowdoin-square', 'marina-bay-sands', 'harvard-yard', 'toa-payoh'] as const)('the stations of %s, way 4, are as they were', (name) => {
  const place = placeOf(name, 1, 4);
  const { doors } = propsAndMap(place, 1, 4);
  const boarding = boardingOf(place);
  const halls = place.buildings.flatMap((_, i) => (isRailway(place, i) ? [runAll(frameSteps(place, i, 1, doors))?.cores ?? null] : []));
  holds(`${name}, stations`, { platforms: print(boarding.platforms), ways: [...boarding.ways], stairs: print([boarding.wells, boarding.stairs, boarding.planks]), trains: print(trainsAt(place, boarding)), halls: print(halls) });
});
