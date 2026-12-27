import { expect, test } from 'vitest';
import { hash32 } from '../../../../src/core/rng.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { beginSteps, spreadUntil } from '../../../../src/sim/outbreak/spread.ts';
import { placeOf } from '../../../helpers/places.ts';

/** Saves from before there were people on trains go on by the first way: the same counts, hour by hour, as were recorded from it on 27 Dec 2026. */
const RECORDED = {
  'jurong-east': [3488848990, 3873439567, 3704109258, 1278118664, 1528822958],
  'shibuya-crossing': [2055553605, 1292654047, 1145493791, 3614127112, 1176575186],
  levittown: [2590611976, 1454411730, 599915400, 3340080555, 550542734],
} as const;

test.each(Object.entries(RECORDED))('%s', (name, prints) => {
  // Places as such saves have them. Trains stand there, and nobody is on them.
  const place = placeOf(name as keyof typeof RECORDED, 1, 4);
  propsAndMap(place, 1, 4);
  const s = runAll(beginSteps(place, 7, undefined, 1));
  const print = (): number => hash32(...[s.living, s.children, s.bitten, s.turned, s.left, s.died, s.hit].flatMap((list) => [list.length, ...list]), s.gone, s.dead, s.outside, s.nearby);
  const found = [0, 2, 24, 72, 100].map((hour) => {
    spreadUntil(s, s.began + hour * 60);
    return print();
  });
  expect(found).toEqual(prints);
}, 30_000);
