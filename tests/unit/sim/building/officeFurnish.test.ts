import { describe, expect, test } from 'vitest';
import { DESK_LIGHT, DESKS, FIRMS, TURNS } from '../../../../src/content/firms.ts';
import { type Piece, pieceOf } from '../../../../src/content/furniture.ts';
import { PATTERNS } from '../../../../src/content/patterns.ts';
import { OFFICE_PIECES } from '../../../../src/content/pieces/office.ts';
import { firmsOn } from '../../../../src/sim/building/firm.ts';
import type { Frame } from '../../../../src/sim/building/frame.ts';
import { looksOf } from '../../../../src/sim/building/household.ts';
import { litOf } from '../../../../src/sim/building/lamps.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { windowsOf } from '../../../../src/sim/building/windows.ts';
import { wingOn } from '../../../../src/sim/building/wing.ts';
import { furnitureFlaws, lackingShops } from '../../../helpers/furniture.ts';
import { square } from '../../../helpers/places.ts';
import { all, built, ELL, type Full, fullOn, goodsIn, planOn, RING, thingsIn, WIDE } from '../../../helpers/work.ts';

const office = (ring: number[] | number[][], floors: number, seed: number): Frame => built('office', ring, floors, seed, { basements: 1 });
const HOUSES = { '1,500 m²': [WIDE, 7], 'a ring': [RING, 4], 'an L': [ELL, 4], 'around its stairs': [square(0, 0, 19, 16), 6], small: [square(0, 0, 9, 14), 4] } as const;

describe.each(Object.entries(HOUSES))('%s', (_, [ring, floors]) => {
  test.each([1, 2])('is furnished so that one can work in it, seed %i', (seed) => {
    const f = office(ring as number[] | number[][], floors, seed);
    let [rooms, lack] = [0, [] as string[]];
    for (const { floor } of f.storeys) {
      const a = fullOn(f, floor, seed);
      expect(furnitureFlaws(a.plan, f, a.placed, a.map), `floor ${floor}`).toEqual([]);
      const l = lackingShops(a.plan, f, a.placed);
      [rooms, lack] = [rooms + l.rooms, [...lack, ...l.lack]];
      // Nobody works in the dark, and there is one box for first aid.
      const panes = windowsOf(f, a.plan);
      for (const firm of firmsOn(a.plan, f, seed)) for (const p of a.placed) if (p.room === firm.main && DESKS.has(p.piece)) {
        const own = panes.filter((g) => g.room === p.room);
        const off = Math.min(...(own.length > 0 ? own : panes).map((g) => Math.hypot((g.ax + g.bx) / 2 - p.x, (g.az + g.bz) / 2 - p.z) - Math.hypot(g.ax - g.bx, g.az - g.bz) / 2));
        expect(off, `${p.piece} on ${floor}`).toBeLessThanOrEqual(DESK_LIGHT + 0.01);
      }
      if (floor >= 0) expect(a.placed.filter((p) => p.piece === 'first-aid').length, `first aid on ${floor}`).toBe(1);
    }
    expect(rooms).toBeGreaterThan(5);
    expect(lack.length, lack.join('\n')).toBeLessThanOrEqual(rooms * 0.03);
  }, 60_000);
});

test('each firm has its own things', () => {
  const seen = new Map<string, Full[]>();
  const mains = new Map<string, Set<string>>();
  for (const seed of [1, 2]) {
    const f = office(WIDE, 9, seed);
    for (const { floor } of f.storeys.filter((s) => s.floor > 0)) {
      const a = fullOn(f, floor, seed);
      for (const { type, main, rooms } of firmsOn(a.plan, f, seed)) {
        const own = a.placed.filter((p) => rooms.has(p.room));
        seen.set(type, [...(seen.get(type) ?? []), { ...a, placed: own }]);
        mains.set(type, (mains.get(type) ?? new Set()).add(a.patterns.get(main) ?? ''));
      }
    }
  }
  const has = (type: string, ...pieces: string[]): number => {
    const list = seen.get(type) ?? [];
    return list.filter((a) => pieces.some((id) => a.placed.some((p) => p.piece === id))).length / Math.max(1, list.length);
  };
  expect(has('legal', 'bookcase-law')).toBeGreaterThan(0.9);
  expect(has('legal', 'panel-wood')).toBeGreaterThan(0.6);
  expect(has('calls', 'desk-calls')).toBeGreaterThan(0.9);
  expect(has('studio', 'table-drawing', 'table-model', 'plotter', 'board-pins')).toBeGreaterThan(0.9);
  expect(has('open', 'bench-four', 'bench-six', 'desk-corner', 'desk-office')).toBeGreaterThan(0.9);
  expect(has('tech', 'server-rack')).toBeGreaterThan(0.7);
  // To let: a few boxes and no desk of a firm.
  for (const a of seen.get('empty') ?? []) expect(a.placed.length).toBeLessThan(14);
  for (const t of ['open', 'studio', 'calls']) expect(mains.get(t)?.size, t).toBeGreaterThanOrEqual(2);
}, 60_000);

test('there are as many patterns as the plan asks for, and pieces', () => {
  for (const t of TURNS) expect(PATTERNS[FIRMS[t].main]?.length, t).toBeGreaterThanOrEqual(3);
  for (const t of ['board', 'empty'] as const) expect(PATTERNS[FIRMS[t].main]?.length, t).toBeGreaterThanOrEqual(3);
  expect(PATTERNS['meeting-room']?.length).toBeGreaterThanOrEqual(5);
  expect(PATTERNS.pantry?.length).toBeGreaterThanOrEqual(4);
  for (const [id, p] of Object.entries<Piece>(OFFICE_PIECES)) if (p.holds) expect(p.goods, id).not.toBe('none');
});

test('two firms of a floor differ in type or in colours, and so do two floors one over the other', () => {
  for (const seed of [1, 2, 3]) {
    const f = office(WIDE, 9, seed);
    let below = '';
    for (const { floor } of f.storeys.filter((s) => s.floor > 0)) {
      const plan = planOn(f, floor, seed);
      const looks = looksOf(plan, f, seed, 'office');
      const firms = firmsOn(plan, f, seed).map(({ type, main, people }) => `${type} ${looks[main]?.wall} ${looks[main]?.floor} ${people.wood % 5} ${people.cloth % 5} ${people.paint % 4}`);
      expect(new Set(firms).size, `floor ${floor}`).toBe(firms.length);
      expect(firms.join(), `floor ${floor}`).not.toBe(below);
      below = firms.join();
    }
  }
});

test('what a firm keeps can be searched for: papers, food and what helps the hurt', () => {
  const f = office(WIDE, 6, 1);
  const found = new Set<string>();
  for (const { floor } of f.storeys) {
    const a = fullOn(f, floor);
    for (const r of a.plan.rooms) {
      const goods = goodsIn(thingsIn(a, r));
      if (r.use === 'archive') expect(goods).toContain('records');
      if (r.use === 'pantry') expect(goods).toContain('food');
      for (const o of goods) found.add(o);
    }
  }
  expect([...found]).toEqual(expect.arrayContaining(['records', 'food', 'medicine', 'electronics']));
}, 60_000);

test('at night the lobby is lit and most of the rest is dark', () => {
  const f = office(WIDE, 9, 1);
  const ground = planOn(f, 0);
  const lit = litOf(ground, f, 1);
  for (const r of all(ground, 'office-lobby', 'guard')) expect(lit[r.id]).toBeLessThan(0.01);
  const rest = ground.rooms.filter((r) => ['meeting', 'bureau', 'archive', 'corridor'].includes(r.use)).map((r) => lit[r.id] as number);
  expect(rest.filter((v) => v > 0.1).length / rest.length).toBeGreaterThan(0.6);
});

test('a bare floor from an old save is furnished by the size and the light of its rooms', () => {
  const f = office(WIDE, 6, 1);
  const plan = planOn(f, 2);
  const names: Record<string, string> = { corridor: 'corridor', core: 'core', lift: 'lift' };
  const old: FloorPlan = { ...plan, rule: 'bare', version: 1, rooms: plan.rooms.map((r) => ({ ...r, use: names[r.use] ?? 'room' })) };
  const wing = wingOn(old, f, 1);
  const glass = new Set(windowsOf(f, old).map((g) => g.room));
  const roles = old.rooms.filter((r) => r.use === 'room').map((r) => [r, wing?.rooms.get(r.id)] as const);
  for (const [r, role] of roles) {
    expect(role, `room ${r.id}`).toBeDefined();
    if (r.area > 60) expect(role).toMatch(/^floor-/);
    if (!glass.has(r.id) && r.area < 60) expect(['archive', 'print', 'pantry', 'servers', 'stock']).toContain(role);
  }
  // The hall of a ground floor from before is a lobby.
  const hall: FloorPlan = { ...planOn(f, 0), rule: 'bare', rooms: planOn(f, 0).rooms.map((r) => ({ ...r, use: r.use === 'office-lobby' ? 'hall' : (names[r.use] ?? 'room') })) };
  expect([...(wingOn(hall, f, 1)?.rooms.values() ?? [])]).toContain('office-lobby');
});

test('a gap as wide as a person is a way for whoever places things only where it is one on the floor too', () => {
  // On this floor chairs once left exactly that much, and all that stood there was taken out again.
  const f = office(WIDE, 6, 1);
  const a = fullOn(f, 4);
  for (const firm of firmsOn(a.plan, f, 1)) expect(a.placed.filter((p) => p.room === firm.main).length, firm.type).toBeGreaterThan(5);
});

test('there are chairs around every table that people meet at', () => {
  let [tables, bare] = [0, 0];
  for (const seed of [1, 2, 3]) {
    // With no cars below it: a ramp moves its stairs by a metre, and that makes more of the rooms narrow.
    const f = built('office', WIDE, 9, seed);
    for (const { floor } of f.storeys.filter((s) => s.floor > 0)) {
      const a = fullOn(f, floor, seed);
      for (const r of all(a.plan, 'boardroom', 'meeting')) {
        const own = thingsIn(a, r);
        if (!own.some((p) => p.piece.startsWith('table-meet') || p.piece === 'table-board')) continue;
        tables++;
        if (own.filter((p) => pieceOf(p.piece).is === 'seat').length < 3) bare++;
      }
    }
  }
  expect(tables).toBeGreaterThan(20);
  // In a room 2.5 m across there is space for a table and hardly for anybody at it.
  expect(bare / tables).toBeLessThan(0.2);
}, 60_000);
