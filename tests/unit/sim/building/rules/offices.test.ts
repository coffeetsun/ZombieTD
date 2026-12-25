import { describe, expect, test } from 'vitest';
import { FIRMS } from '../../../../../src/content/firms.ts';
import type { FloorPlan } from '../../../../../src/sim/building/plan.ts';
import type { Frame } from '../../../../../src/sim/building/frame.ts';
import { windowsOf } from '../../../../../src/sim/building/windows.ts';
import type { PlacePoint } from '../../../../../src/sim/place/shape.ts';
import { planFlaws, storeFlaws } from '../../../../helpers/floors.ts';
import { square } from '../../../../helpers/places.ts';
import { all, beside, built, ELL, firmsIn, isWay, planOn, RING, WIDE } from '../../../../helpers/work.ts';

const SHAPES = { '300 m² around its stairs': [square(0, 0, 19, 16), 8], '1,500 m²': [WIDE, 9], 'a ring': [RING, 5], 'an L': [ELL, 6], 'small and narrow': [square(0, 0, 7, 14), 6] } as const;
const above = (f: Frame, seed: number): FloorPlan[] => f.storeys.filter((s) => s.floor > 0).slice(0, 5).map((s) => planOn(f, s.floor, seed));

describe.each(Object.entries(SHAPES))('%s', (_, [ring, floors]) => {
  test.each([1, 2, 3])('has firms on its floors, seed %i', (seed) => {
    const f = built('office', ring as number[] | number[][], floors, seed);
    let before: string[] = [];
    for (const p of above(f, seed)) {
      const name = `floor ${p.floor}`;
      expect(planFlaws(p, f), name).toEqual([]);
      expect(p.fellBack, name).toBe(false);
      expect(p.rule, name).toBe('offices');
      expect(storeFlaws(p, f), name).toEqual([]);
      const area = p.rooms.reduce((s, r) => s + r.area, 0);
      const firms = firmsIn(p);
      const types = new Set(firms.map((o) => o.type));
      expect(types.size, name).toBeGreaterThanOrEqual(1);
      expect(types.size, name).toBeLessThanOrEqual(area < 200 ? 1 : 4);
      if (area > 1200) expect(types.size, name).toBeGreaterThanOrEqual(3);
      for (const { main, type } of firms) expect(beside(p, main.id).some(isWay), `${name}: a way into ${type} in room ${main.id}`).toBe(true);
      expect(all(p, 'toilet').length, `${name}: toilets`).toBeGreaterThanOrEqual(1);
      // A firm that has a floor to itself may have its toilet behind its own door.
      for (const t of all(p, 'toilet')) expect(beside(p, t.id).some((r) => isWay(r) || (firms.length === 1 && r === firms[0]?.main)), `${name}: the way to the toilet`).toBe(true);
      const now = firms.map((o) => o.type).sort();
      if (types.size === 1 && !types.has('empty')) expect(now, name).not.toEqual(before);
      before = now;
    }
  });
});

test('each type of firm has the rooms it needs', () => {
  const seen = new Map<string, { firms: number; rooms: Map<string, number> }>();
  for (const seed of [1, 2, 3, 4]) for (const ring of [WIDE, square(0, 0, 24, 18)]) {
    const f = built('office', ring, 14, seed);
    for (const s of f.storeys.filter((o) => o.floor > 0)) {
      const p = planOn(f, s.floor, seed);
      // A firm of several blocks has what it needs in one of them.
      for (const [type, list] of Map.groupBy(firmsIn(p), (o) => o.type)) {
        if (list.reduce((n, o) => n + o.rooms.reduce((m, r) => m + r.area, 0), 0) < 150) continue;
        const had = seen.get(type) ?? { firms: 0, rooms: new Map() };
        seen.set(type, had);
        had.firms++;
        for (const use of new Set(list.flatMap((o) => o.rooms.map((r) => r.use)))) had.rooms.set(use, (had.rooms.get(use) ?? 0) + 1);
      }
    }
  }
  const share = (type: string, use: string): number => (seen.get(type)?.rooms.get(use) ?? 0) / (seen.get(type)?.firms ?? 1);
  for (const [type, uses] of [['open', ['meeting', 'pantry']], ['studio', ['meeting', 'print']], ['tech', ['servers', 'pantry']], ['calls', ['pantry', 'manager']], ['cells', ['cell', 'meeting']], ['legal', ['partner', 'archive']], ['board', ['boardroom', 'partner']]] as const) {
    expect(seen.get(type)?.firms ?? 0, type).toBeGreaterThan(1);
    for (const use of uses) expect(share(type, use), `${use} in ${type}`).toBeGreaterThan(0.8);
  }
  expect(seen.has('empty')).toBe(true);
});

test('rooms of the edge have windows, and one large room is most of a firm that works in one', () => {
  for (const seed of [1, 2]) {
    const f = built('office', WIDE, 9, seed);
    for (const p of above(f, seed)) {
      const glass = new Set(windowsOf(f, p).map((g) => g.room));
      for (const r of all(p, 'cell', 'partner', 'manager', 'boardroom')) expect(glass.has(r.id), `${r.use} ${r.id} on ${p.floor}`).toBe(true);
      for (const { type, main, rooms } of firmsIn(p)) if (FIRMS[type].plan === 'floor') expect(main.area / rooms.reduce((s, r) => s + r.area, 0), `${type} on ${p.floor}`).toBeGreaterThan(0.45);
    }
  }
});

test('the ground floor has a lobby behind its main door, with a clear way to the lifts', () => {
  for (const seed of [1, 2, 3]) for (const ring of [WIDE, ELL, square(0, 0, 24, 18)]) {
    const f = built('office', ring, 9, seed);
    const p = planOn(f, 0, seed);
    expect(planFlaws(p, f)).toEqual([]);
    const door = p.doors.find((d) => d.outer !== null && f.doors[d.outer]?.kind === 'main');
    const lobby = p.rooms[door?.a ?? -1];
    expect(lobby?.use).toBe('office-lobby');
    expect(lobby?.area).toBeGreaterThan(18);
    const reached = new Set([lobby?.id as number]);
    for (const id of reached) for (const o of beside(p, id)) if (isWay(o)) reached.add(o.id);
    expect(all(p, 'core').some((c) => reached.has(c.id))).toBe(true);
    for (const use of ['guard', 'toilet']) expect(all(p, use).length, use).toBeGreaterThanOrEqual(1);
  }
});

test('shop doors of an office block are shops, and a dentist upstairs is one', () => {
  const at = (x: number, trade: PlacePoint['trade']): PlacePoint => ({ x, z: 0.5, cls: 'shop', kind: 'shop', gives: null, trade, name: null, building: 0 });
  // More points than there are doors: some go upstairs.
  const f = built('office', square(0, 0, 26, 18), 6, 1, {}, [at(4, 'cafe'), at(12, 'convenience'), at(13, 'clinic'), at(12.5, 'clinic'), at(12.2, 'office'), at(20, 'books')]);
  const p = planOn(f, 0);
  expect(planFlaws(p, f)).toEqual([]);
  for (const [i, t] of f.tenants.doors) expect(p.doors.some((d) => d.outer === i && p.rooms[d.a]?.use === t.trade)).toBe(true);
  const up = [...f.tenants.floors.values()].flat().map((t) => t.trade);
  expect(up).not.toContain('office');
  for (const [floor, list] of f.tenants.floors) {
    const q = planOn(f, floor);
    expect(planFlaws(q, f)).toEqual([]);
    for (const t of list) expect(all(q, t.trade).length, `${t.trade} on ${floor}`).toBeGreaterThanOrEqual(1);
  }
});

test('the same seed gives the same floor, whatever was asked for before', () => {
  const [a, b] = [built('office', WIDE, 9, 5), built('office', WIDE, 9, 5)];
  const last = planOn(a, 7, 5);
  for (const floor of [1, 3, 2]) planOn(b, floor, 5);
  expect(planOn(b, 7, 5)).toEqual(last);
});
