import { expect, test } from 'vitest';
import { CAR } from '../../../../src/content/trains.ts';
import { carAt, doorsOfTrain, inCar, type Train } from '../../../../src/sim/city/trains.ts';
import type { WalkMap } from '../../../../src/sim/city/walk.ts';
import { Ground } from '../../../../src/sim/vehicle/ground.ts';
import { Railway } from '../../../../src/sim/vehicle/railway.ts';
import { cityOf } from '../../../helpers/city.ts';
import { placeOf } from '../../../helpers/places.ts';

const drives = (r: Railway, id: string, way: 1 | -1, steps: number): void => {
  if (!r.start(id, way)) return;
  for (let i = 0; i < steps && r.moving(); i++) r.step(0.2);
  while (r.moving()) {
    r.halt();
    r.step(0.2);
  }
};
/** How many squares of the decks two maps have otherwise. */
const others = (a: WalkMap, b: WalkMap): number => {
  let n = 0;
  for (let i = 0; i < a.clear.length; i++) if (a.decks?.high[i] !== b.decks?.high[i] || a.decks?.clear[i] !== b.decks?.clear[i] || a.decks?.cost[i] !== b.decks?.cost[i]) n++;
  return n;
};

test('a train that went past others leaves the walk map as if all had been put there at once', () => {
  const place = placeOf('digbeth');
  const { map } = cityOf('digbeth');
  const ground = new Ground(map, new Map());
  const railway = new Railway(place, ground);
  // Its tracks lie beside those of two others, and it is lifted from between them.
  expect(railway.train('3:-1:-221:-81')).toBeDefined();
  drives(railway, '3:-1:-221:-81', -1, 159);
  const again = new Ground(map, new Map());
  new Railway(place, again, Object.fromEntries(railway.trains.map((t) => [t.id, t.from])));
  expect(others(ground.map, again.map)).toBe(0);
});

test('where the rails of two lines come together a train stops before one that stands there', () => {
  const place = placeOf('sapporo-station');
  const { map } = cityOf('sapporo-station');
  const railway = new Railway(place, new Ground(map, new Map()));
  drives(railway, '6:1:-3:-37', -1, 10_000);
  drives(railway, '2:-1:-1:-21', -1, 10_000);
  const [first, second] = ['6:1:-3:-37', '2:-1:-1:-21'].map((id) => railway.train(id) as Train) as [Train, Train];
  let shared = 0;
  for (const c of second.cars) for (let u = -CAR.long / 2; u <= CAR.long / 2; u += 0.7) for (const v of [-1.4, 0, 1.4]) if (carAt(first, ...inCar(c, u, v)) !== null) shared++;
  expect(shared).toBe(0);
});

test('a car that leaves the street under a platform changes nothing up there, where another train stands by now', () => {
  const place = placeOf('shibuya-crossing');
  const { map } = cityOf('shibuya-crossing');
  const ground = new Ground(map, new Map());
  const railway = new Railway(place, ground);
  const t = railway.trains.find((o) => ([1, -1] as const).some((way) => railway.ahead(o, way)?.what === 'platform'));
  if (!t) throw new Error('no train with a platform before it');
  drives(railway, t.id, railway.ahead(t, 1)?.what === 'platform' ? 1 : -1, 10_000);
  const now = railway.train(t.id);
  if (!now) throw new Error('it is gone');
  expect(now.platform).not.toBe(t.platform);
  // What lies lower is where a platform comes down to the street.
  const { decks } = ground.map;
  const before = { ...ground.map, decks: ground.map.decks && { ...ground.map.decks, clear: ground.map.decks.clear.slice() } } as WalkMap;
  for (const d of [...doorsOfTrain(t), ...doorsOfTrain(now)]) {
    ground.put('a car', { x: d.x + d.nx, z: d.z + d.nz, turn: 0.3, halfLong: 2.2, halfWide: 0.9, round: 0 }, 0);
    ground.lift('a car');
  }
  const changed = [...(decks?.high ?? [])].filter((high, i) => high >= 100 && decks?.clear[i] !== before.decks?.clear[i]);
  expect(changed).toEqual([]);
});
