import { describe, expect, test } from 'vitest';
import { PIECES, pieceOf } from '../../../../src/content/furniture.ts';
import { fillOf, isNamed, STOCK } from '../../../../src/content/loot/fills.ts';
import { POOLS } from '../../../../src/content/loot/pools.ts';
import { isThing, THINGS } from '../../../../src/content/things.ts';
import { bulkOf, type Stack } from '../../../../src/sim/things/stack.ts';
import { carContainers, type Container, containersIn, contentsOf } from '../../../../src/sim/things/contents.ts';
import { frameIn } from '../../../helpers/city.ts';
import { furnishedIn } from '../../../helpers/furnished.ts';
import { placeOf } from '../../../helpers/places.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';

const on = (name: Landmark, building: number, floor: number): Container[] => {
  const { plan, frame, placed } = furnishedIn(name, building, floor) as NonNullable<ReturnType<typeof furnishedIn>>;
  return containersIn(plan, frame, 1, placed);
};
const kind = (name: Landmark, is: string): number => placeOf(name).buildings.findIndex((b, i) => b.kind === is && (frameIn(name, i)?.storeys.length ?? 0) > 1);
const homes = on('levittown', kind('levittown', 'house'), 0);
const flats = on('shibuya-crossing', kind('shibuya-crossing', 'flats'), 1);
const market = on('levittown', placeOf('levittown').buildings.findIndex((b) => b.kind === 'supermarket'), 0);
const all = [...homes, ...flats, ...market];
const goodsIn = (list: readonly Container[]): Set<string> => new Set(list.flatMap((c) => contentsOf(c, 1).map((s) => THINGS[s.id].goods)));

describe('the tables', () => {
  test('pools name things that are there, some of each and not more than lie together', () => {
    for (const [name, lots] of Object.entries(POOLS)) for (const l of lots) {
      expect(isThing(l.id), `${name}: ${l.id}`).toBe(true);
      expect(l.often > 0 && l.from >= 1 && l.to >= l.from && l.to <= 40, `${name}: ${l.id}`).toBe(true);
    }
  });

  test('every piece that holds something has a line for it, and what it asks for is there', () => {
    const missing = PIECES.filter((p) => pieceOf(p).holds && pieceOf(p).goods !== 'none' && !isNamed(p));
    expect(missing).toEqual([]);
    for (const p of PIECES) {
      const f = fillOf(p, pieceOf(p).holds ? pieceOf(p).goods : 'none', null);
      expect(f !== null, p).toBe(pieceOf(p).holds && pieceOf(p).goods !== 'none');
      for (const d of f?.draws ?? []) if (d.pool !== 'stock') expect(POOLS[d.pool], `${p}: ${d.pool}`).toBeDefined();
      for (const [id, share] of f?.rare ?? []) expect(isThing(id) && share > 0 && share <= 1, `${p}: ${id}`).toBe(true);
    }
    for (const p of Object.values(STOCK)) expect(POOLS[p]).toBeDefined();
  });

  test('every thing can be found somewhere', () => {
    const found = new Set<string>(Object.values(POOLS).flatMap((l) => l.map((o) => o.id)));
    for (const p of PIECES) for (const [id] of fillOf(p, pieceOf(p).goods, 'child')?.rare ?? []) found.add(id);
    for (const p of PIECES) for (const [id] of fillOf(p, pieceOf(p).goods, null)?.rare ?? []) found.add(id);
    // Nobody keeps one of these: somebody has to have fallen ill first.
    expect(Object.keys(THINGS).filter((id) => !found.has(id))).toEqual([]);
  });
});

describe('what is in a container', () => {
  test('is the same whenever it is asked, and on a floor that was made again', () => {
    const again = on('levittown', kind('levittown', 'house'), 0);
    expect(again.map((c) => contentsOf(c, 1))).toEqual(homes.map((c) => contentsOf(c, 1)));
    expect(homes.length).toBeGreaterThan(10);
  });

  test('goes by the seed and by the piece', () => {
    expect(homes.map((c) => contentsOf(c, 2))).not.toEqual(homes.map((c) => contentsOf(c, 1)));
    const words = flats.filter((c) => c.piece === 'fridge' || c.piece === 'fridge-small').map((c) => JSON.stringify(contentsOf(c, 1)));
    expect(new Set(words).size).toBeGreaterThan(words.length * 0.8);
  });

  test('no two containers of a floor have one key', () => {
    for (const list of [homes, flats, market]) expect(new Set(list.map((c) => c.key)).size).toBe(list.length);
  });

  test('never takes up more litres than there are', () => {
    for (const c of all) {
      const bulk = contentsOf(c, 1).reduce((s, x) => s + bulkOf(x), 0);
      expect(bulk, `${c.piece} of ${c.litres} l`).toBeLessThanOrEqual(c.litres + 1e-6);
    }
  });

  test('a fridge holds food and drink, a wardrobe clothes, a chemist medicine', () => {
    const more = [1, 2, 3, 4].flatMap((floor) => on('shibuya-crossing', kind('shibuya-crossing', 'flats'), floor));
    const fridges = [...homes, ...flats, ...more].filter((c) => c.piece.startsWith('fridge'));
    expect(fridges.length).toBeGreaterThan(2);
    for (const g of goodsIn(fridges)) expect(['food', 'drink', 'medicine']).toContain(g);
    const wardrobes = [...homes, ...flats].filter((c) => c.piece.startsWith('wardrobe'));
    const clothes = wardrobes.flatMap((c) => contentsOf(c, 1));
    expect(clothes.filter((s) => THINGS[s.id].goods === 'clothes').length / clothes.length).toBeGreaterThan(0.7);
    const shelves = market.filter((c) => c.whose?.trade === 'pharmacy' && c.goods === 'medicine');
    expect(shelves.length).toBeGreaterThan(5);
    expect([...goodsIn(shelves)].every((g) => g === 'medicine' || g === 'food' || g === 'home')).toBe(true);
  });

  test('beds and what holds nothing are no containers', () => {
    const { plan, frame, placed } = furnishedIn('levittown', kind('levittown', 'house'), 1) as NonNullable<ReturnType<typeof furnishedIn>>;
    const found = containersIn(plan, frame, 1, placed);
    expect(placed.some((p) => p.piece.startsWith('bed-'))).toBe(true);
    for (const c of found) expect(pieceOf(c.piece as never).holds && pieceOf(c.piece as never).goods !== 'none').toBe(true);
  });

  test('a shop has much more in it than a home', () => {
    const count = (list: readonly Container[]): number => list.reduce((s, c) => s + contentsOf(c, 1).reduce((n, x) => n + x.n, 0), 0);
    expect(count(market) / market.length).toBeGreaterThan((count(homes) / homes.length) * 1.5);
  });

  test('photos show as many people as live there', () => {
    const found = Array.from({ length: 60 }, (_, seed) => homes.flatMap((c) => contentsOf(c, seed).map((s) => [s, c.whose?.heads ?? 0] as const))).flat().filter(([s]) => s.id === 'family-photo');
    expect(found.length).toBeGreaterThan(3);
    for (const [s, heads] of found) expect(s.v).toBe(Math.max(2, heads));
  });

  test('garments have a cut and a colour that can be drawn', () => {
    const garments: Stack[] = all.flatMap((c) => contentsOf(c, 1)).filter((s) => THINGS[s.id].garment);
    expect(garments.length).toBeGreaterThan(10);
    for (const s of garments) expect(s.v).toBeGreaterThanOrEqual(0);
  });

  test('a parked car has a boot and a glovebox, each its own', () => {
    const car = { kind: 'car', x: 12.5, z: -7.25 } as const;
    const [boot, glove] = carContainers(car, placeOf('levittown'));
    expect(boot?.litres).toBeGreaterThan(200);
    expect(glove?.litres).toBeLessThan(15);
    expect(contentsOf(boot as Container, 1)).toEqual(contentsOf((carContainers(car, placeOf('levittown')))[0] as Container, 1));
    const other = carContainers({ ...car, x: 30 }, placeOf('levittown'));
    expect(other[0]?.key).not.toBe(boot?.key);
  });

  test('where nobody may own a gun, no home has one', () => {
    const list = on('toa-payoh', kind('toa-payoh', 'flats'), 2);
    for (let seed = 0; seed < 25; seed++) for (const c of list) for (const s of contentsOf(c, seed)) expect(['pistol', 'revolver', 'shotgun', 'hunting-rifle', 'pistol-ammo', 'shotgun-shells', 'rifle-ammo']).not.toContain(s.id);
  });
});
