import { describe, expect, test } from 'vitest';
import type { Kind } from '../../../../src/content/kinds.ts';
import { allDoors, type Door, type DoorsRule } from '../../../../src/sim/building/doors.ts';
import { frameOf } from '../../../../src/sim/building/frame.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { groundOf } from '../../../../src/sim/building/room.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import { shopFronts } from '../../../../src/sim/building/leaves.ts';
import { isTrade } from '../../../../src/content/units.ts';
import { storeysIn } from '../../../../src/sim/building/storeys.ts';
import { buildWalkMap } from '../../../../src/sim/city/walk.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { tradeOf } from '../../../../src/sim/place/trade.ts';
import { planFlaws } from '../../../helpers/floors.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, street, town } from '../../../helpers/places.ts';

const make = (place: PlaceFile, rule: DoorsRule): Door[] => allDoors(place, 1, buildWalkMap(place), rule);
const FEW: ReadonlySet<Kind> = new Set<Kind>(['mall', 'station', 'supermarket']);
const sizeOf = (place: PlaceFile, i: number): number => {
  const b = place.buildings[i];
  return b ? (storeysIn(b, 1).find((s) => s.floor === 0)?.area ?? 0) : 0;
};

describe.each(['marina-bay-sands', 'shibuya-crossing', 'sapporo-station', 'toa-payoh'] as readonly Landmark[])('the third version in %s', (name) => {
  const place = placeOf(name);
  const [two, three] = [make(place, 2), make(place, 3)];
  const of = (doors: readonly Door[], i: number): Door[] => doors.filter((d) => d.building === i);
  const large = place.buildings.flatMap((b, i) => (FEW.has(b.kind) && sizeOf(place, i) > 700 ? [i] : []));

  test('a mall, a station or a supermarket has a few wide ways in, and no door for each shop', () => {
    const said: string[] = [];
    for (const i of large) {
      const kind = place.buildings[i]?.kind as Kind;
      const [was, is] = [of(two, i), of(three, i)];
      const wide = is.filter((d) => d.kind === 'main' && d.width === 3);
      said.push(`${kind} ${i} of ${sizeOf(place, i).toFixed(0)} m²: ${wide.length} of ${is.length} in place of ${was.length}`);
      if (kind !== 'supermarket') expect(is.filter((d) => d.kind === 'shop'), `${kind} ${i}`).toEqual([]);
      const most = kind === 'mall' ? 8 : kind === 'station' ? 6 : 2;
      expect(wide.length, `${kind} ${i}`).toBeLessThanOrEqual(most);
      expect(is.filter((d) => d.kind === 'main').length, `${kind} ${i}`).toBeGreaterThanOrEqual(1);
      for (const a of wide) for (const b of wide) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(12);
    }
    process.stdout.write(`${name}: ${said.join('; ')}\n`);
    // Where there is wall enough: some stand between others with hardly any street before them.
    const malls = large.filter((i) => place.buildings[i]?.kind === 'mall');
    const few = malls.filter((i) => of(three, i).filter((d) => d.kind === 'main' && d.width === 3).length < 2);
    expect(few.length, few.join()).toBeLessThanOrEqual(Math.ceil(malls.length * 0.2));
  });

  test('every piece of them has a door, and its ground floor can be walked', () => {
    for (const i of large) {
      const b = place.buildings[i] as PlaceFile['buildings'][number];
      const shapes = storeysIn(b, 1).find((s) => s.floor === 0)?.shapes ?? [];
      const has = (doors: readonly Door[], s: number[][]): boolean => doors.some((d) => groundOf(s).has(d.x - d.nx * 0.4, d.z - d.nz * 0.4));
      for (const s of shapes) if (has(of(two, i), s)) expect(has(of(three, i), s), `${b.kind} ${i}`).toBe(true);
      const frame = frameOf(place, i, 1, three);
      if (!frame) continue;
      const plan = planFloor(frame, 0, 1) as FloorPlan;
      expect(plan.fellBack, `${b.kind} ${i}`).toBe(false);
      if (frame.shut.length === 0) expect(planFlaws(plan, frame).slice(0, 2), `${b.kind} ${i}`).toEqual([]);
    }
  }, 60_000);

  test('nobody whom the map has there is lost, and all others keep their doors', () => {
    for (const i of large) {
      if (place.buildings[i]?.kind === 'supermarket') continue;
      // The offices of the map are among the firms upstairs, which have no names.
      const left = ([two, three] as const).map((doors) => frameOf(place, i, 1, doors)?.tenants.left.filter((p) => tradeOf(place.points[p] as PlaceFile['points'][number], 1, place.buildings[i]) !== 'office').length ?? 0) as [number, number];
      expect(left[1], `${place.buildings[i]?.kind} ${i}`).toBeLessThanOrEqual(left[0] + 2);
    }
    place.buildings.forEach((b, i) => {
      if (!FEW.has(b.kind) && b.kind !== 'flats') expect(of(three, i)).toEqual(of(two, i));
    });
  });
});

const shops = (count: number, building: number): PlaceFile['points'] => Array.from({ length: count }, (_, n) => ({ x: -28 + n * 5, z: 9, cls: 'shop' as const, kind: 'shop' as const, gives: null, trade: 'clothes' as const, name: null, building }));

test('the shops of a mall stand open to its concourse, under a shutter or behind glass that slides', () => {
  const place = { ...town({ radius: 120, buildings: [solid('a', [square(-35, 8, 70, 45)], 13.5, { kind: 'mall', floors: [4.5, 4.5, 4.5], shops: Array.from({ length: 12 }, (_, n) => n) })], streets: [street([-110, 0, 110, 0])] }), points: shops(12, 0) };
  const doors = make(place, 3);
  expect(doors.filter((d) => d.width === 3 && d.kind === 'main').length).toBeGreaterThanOrEqual(2);
  const frame = frameOf(place, 0, 1, doors);
  if (!frame) throw new Error('no frame');
  const seen = new Set<number>();
  for (const floor of [0, 1, 2]) {
    const plan = planFloor(frame, floor, 1) as FloorPlan;
    const fronts = new Map(shopFronts(plan, frame, 1).map((f) => [f.door, f]));
    plan.doors.forEach((d, n) => {
      if (d.outer !== null) return;
      const [a, b] = [plan.rooms[d.a]?.use ?? '', plan.rooms[d.b]?.use ?? ''];
      const ways = ['corridor', 'food-court'];
      if (!((isTrade(a) && ways.includes(b)) || (isTrade(b) && ways.includes(a)))) return expect(fronts.has(n), `${a} to ${b}`).toBe(false);
      const front = fronts.get(n);
      expect(front, `${a} to ${b}, ${d.width} m`).toBeDefined();
      seen.add(front?.panes ?? -1);
      // A pane is no wider than one can push aside.
      if (front && front.panes > 0) expect(d.width / front.panes).toBeLessThanOrEqual(1.7);
    });
  }
  expect(seen.has(0)).toBe(true);
  expect([...seen].some((panes) => panes >= 2)).toBe(true);
});
