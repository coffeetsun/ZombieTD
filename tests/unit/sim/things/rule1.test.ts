import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Building } from '../../../../src/sim/place/shape.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { carContainers, containersIn, contentsOf } from '../../../../src/sim/things/contents.ts';
import { frameIn } from '../../../helpers/city.ts';
import { print } from '../../../helpers/fingerprint.ts';
import { furnishedIn } from '../../../helpers/furnished.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

/**
 * What the first rule for things puts into cupboards, held to what it put there when saves began to have it: a save keeps only
 * what is different from that, so another content would change what is left in every cupboard somebody has opened. A change to
 * weights, pools or fills means a second rule for new games (`THINGS_RULE`). Where the pieces stand is part of it, because a
 * container is known by its piece and its spot. With RECORD=1 the file is written again, which only a fault in the test excuses.
 */
const FILE = new URL('./fixtures/things-rule-1.json', import.meta.url);
const kept: Record<string, unknown> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const holds = (name: string, now: unknown): void => {
  if (process.env.RECORD === '1') {
    kept[name] = now;
    writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(kept).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`);
  }
  expect(now).toEqual(kept[name]);
};

test.each([
  ['levittown', 'house', 0],
  ['levittown', 'supermarket', 0],
  ['shibuya-crossing', 'flats', 1],
  ['shibuya-crossing', 'office', 1],
  ['shibuya-crossing', 'shop', 0],
  ['bowdoin-square', 'hospital', 0],
  ['harvard-yard', 'school', 0],
  ['digbeth', 'industrial', 0],
] as const satisfies readonly (readonly [Landmark, Building['kind'], number])[])('%s: the first %s, floor %i', (name, kind, floor) => {
  const building = placeOf(name).buildings.findIndex((b, i) => b.kind === kind && (frameIn(name, i)?.storeys.some((s) => s.floor === floor) ?? false));
  const { plan, frame, placed } = furnishedIn(name, building, floor) as NonNullable<ReturnType<typeof furnishedIn>>;
  const list = containersIn(plan, frame, 1, placed);
  expect(list.length).toBeGreaterThan(3);
  holds(`${name}, ${kind}, floor ${floor}`, { containers: list.length, keys: print(list.map((c) => c.key)), things: print(list.map((c) => contentsOf(c, 1))) });
});

test('the cars in the streets', () => {
  const cars = propsAndMap(placeOf('levittown'), 1).props.filter((p) => p.kind === 'car').slice(0, 200);
  const list = cars.flatMap((c) => carContainers(c, placeOf('levittown')));
  expect(list.length).toBe(cars.length * 2);
  holds('levittown, cars', { keys: print(list.map((c) => c.key)), things: print(list.map((c) => contentsOf(c, 1))) });
});
