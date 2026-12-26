import { expect, test } from 'vitest';
import type { Sort } from '../../../../../src/content/sorts.ts';
import { WORSHIP } from '../../../../../src/content/sorts.ts';
import type { Frame } from '../../../../../src/sim/building/frame.ts';
import type { Placed } from '../../../../../src/sim/building/furnish.ts';
import type { Room } from '../../../../../src/sim/building/plan.ts';
import { groundOf } from '../../../../../src/sim/building/room.ts';
import { windowsOf } from '../../../../../src/sim/building/windows.ts';
import { frameIn } from '../../../../helpers/city.ts';
import { planFlaws, shutOff } from '../../../../helpers/floors.ts';
import { furnitureFlaws, lackingShops } from '../../../../helpers/furniture.ts';
import { square } from '../../../../helpers/places.ts';
import { all, beside, built, type Full, fullOn, offGlass, thingsIn } from '../../../../helpers/work.ts';

const open = (sort: Sort, ring: number[] | number[][], floors = 1, seed = 1, more: { name?: string } = {}): Frame => built('public', ring, floors, seed, { sort, floors: Array.from({ length: floors }, () => (floors > 1 ? 4 : 8)), height: floors > 1 ? floors * 4 : 8, ...more }, [], true);
const sound = (full: Full, frame: Frame): void => {
  expect(planFlaws(full.plan, frame)).toEqual([]);
  expect(shutOff(full.plan, frame)).toEqual([]);
  expect(furnitureFlaws(full.plan, frame, full.placed, full.map)).toEqual([]);
  expect(lackingShops(full.plan, frame, full.placed).lack).toEqual([]);
  expect(full.plan.fellBack).toBe(false);
};
const SEEDS = [1, 2, 3];
const only = (full: Full, use: string): Room => {
  const [room] = all(full.plan, use);
  if (!room) throw new Error(`no ${use}`);
  return room;
};
const pieces = (full: Full, room: Room): string[] => thingsIn(full, room).map((p) => p.piece);
const those = (full: Full, piece: RegExp): Placed[] => full.placed.filter((p) => piece.test(p.piece));
/** All of them look the same way, and what they look at stands before them. */
function looksAt(seats: readonly Placed[], focus: Placed): void {
  const [first] = seats;
  if (!first) throw new Error('no seats');
  for (const s of seats) {
    expect(Math.abs(Math.sin(s.turn - first.turn))).toBeLessThan(0.02);
    expect(Math.cos(s.turn - first.turn)).toBeGreaterThan(0.99);
    expect((focus.x - s.x) * Math.cos(s.turn) + (focus.z - s.z) * Math.sin(s.turn), s.piece).toBeGreaterThan(0.6);
  }
}
/** A nave with a tower at one end. */
const WITH_TOWER = [0, 0, 24, 0, 24, 3.5, 29.5, 3.5, 29.5, 9, 24, 9, 24, 12.5, 0, 12.5];

test('every faith has a hall that faces one way, with what belongs into it', () => {
  for (const seed of SEEDS) for (const [sort, hall, seats, focus, beside_] of [
    ['church', 'nave', /^pew/, /^(table-altar)$/, 'vestry'], ['synagogue', 'synagogue-hall', /^pew/, /^ark$/, 'vestry'], ['mosque', 'prayer-hall', /^rug-prayer$/, /^niche$/, 'ablution'],
    ['temple', 'temple-hall', /^cushion-kneel$/, /^altar-temple$/, 'vestry'], ['worship', 'quiet-hall', /^chair-soft$/, /^(table-altar|lectern)$/, 'vestry'],
  ] as const) {
    const frame = open(sort, sort === 'church' ? WITH_TOWER : square(0, 0, 22, 14), 1, seed);
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    const room = only(full, hall);
    const whole = full.plan.rooms.reduce((s, r) => s + r.area, 0);
    expect(room.area / whole, sort).toBeGreaterThan(0.6);
    const own = thingsIn(full, room);
    const rows = own.filter((p) => seats.test(p.piece));
    const [head] = own.filter((p) => focus.test(p.piece));
    expect(rows.length, `${sort}, seed ${seed}`).toBeGreaterThan(sort === 'church' || sort === 'synagogue' ? 7 : 11);
    if (!head) throw new Error(`nothing to look at in ${sort}`);
    looksAt(rows, head);
    expect(all(full.plan, beside_).length, `${sort}: ${beside_}`).toBe(1);
    expect(all(full.plan, 'toilet').length).toBe(1);
    // What one faith has none of the others has.
    for (const p of [/^cross-wall$/, /^niche$/, /^ark$/, /^altar-temple$/]) if (!p.test(head.piece)) expect(those(full, p).length === 0 || sort === 'church', `${p} in a ${sort}`).toBe(true);
  }
});

test('a small church and a small synagogue have seats too, and something to look at', () => {
  for (const seed of SEEDS) for (const [w, d] of [[10, 6.5], [12, 8], [14, 9], [16, 9]] as const) for (const [sort, hall, focus] of [['church', 'nave', /^table-altar$/], ['synagogue', 'synagogue-hall', /^ark$/]] as const) {
    const frame = open(sort, square(0, 0, w, d), 1, seed);
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    const own = thingsIn(full, only(full, hall));
    const [head] = own.filter((p) => focus.test(p.piece));
    if (!head) throw new Error(`nothing to look at in a ${sort} of ${w} by ${d}, seed ${seed}`);
    const rows = own.filter((p) => /^pew/.test(p.piece));
    expect(rows.length, `${sort}, ${w} by ${d}, seed ${seed}`).toBeGreaterThan(1);
    looksAt(rows, head);
  }
});

test('a small shrine is one room with the house for it, a larger one a hall', () => {
  for (const [w, d] of [[5, 4.4], [4, 3.5]] as const) {
    const frame = open('shrine', square(0, 0, w, d));
    const full = fullOn(frame, 0);
    sound(full, frame);
    expect(full.plan.rooms.map((r) => r.use)).toEqual(['shrine-room']);
    expect(those(full, /^house-shrine$/).length).toBe(1);
  }
  const frame = frameIn('shibuya-crossing', '61580917-74ae-4b83-9246-cef727d5593a') as Frame;
  const full = fullOn(frame, 0);
  sound(full, frame);
  expect(pieces(full, only(full, 'temple-hall'))).toContain('altar-temple');
});

test('a library has straight stacks with 1.1 m between them, tables at its windows and a desk to ask at', () => {
  for (const seed of SEEDS) {
    const frame = open('library', square(0, 0, 40, 24), 2, seed);
    for (const floor of [0, 1]) {
      const full = fullOn(frame, floor, seed);
      sound(full, frame);
      const stacks = thingsIn(full, only(full, 'stacks')).filter((p) => p.piece === 'stack-books');
      expect(stacks.length, `seed ${seed}, floor ${floor}`).toBeGreaterThan(30);
      const [c, s] = [Math.cos(stacks[0]?.turn ?? 0), Math.sin(stacks[0]?.turn ?? 0)];
      const rows = [...new Set(stacks.map((p) => Math.round((p.x * c + p.z * s) * 10) / 10))].sort((a, b) => a - b);
      for (let i = 1; i < rows.length; i++) expect((rows[i] as number) - (rows[i - 1] as number) - 0.62, 'metres between two').toBeGreaterThan(1);
      const glass = windowsOf(frame, full.plan);
      const tables = those(full, /^table-read$/).filter((p) => p.room === only(full, 'stacks').id);
      expect(tables.length).toBeGreaterThan(0);
      for (const t of tables) expect(offGlass(t.x, t.z, glass)).toBeLessThan(2.6);
      expect(those(full, /^desk-issue$/).length).toBeGreaterThan(0);
      if (floor === 0) expect(all(full.plan, 'childrens').length).toBe(1);
      expect(all(full.plan, 'study-room').length).toBeGreaterThan(0);
    }
  }
});

test('the rooms of a museum make a round: one comes back without going through a door twice', () => {
  const ring = [square(0, 0, 46, 34), square(16, 11, 14, 12)];
  for (const seed of SEEDS) for (const shape of [square(0, 0, 44, 26), ring]) {
    const frame = open('museum', shape, 2, seed);
    for (const floor of [0, 1]) {
      const full = fullOn(frame, floor, seed);
      sound(full, frame);
      const rooms = all(full.plan, 'gallery');
      expect(rooms.length, `seed ${seed}, floor ${floor}`).toBeGreaterThan(3);
      const ways = full.plan.doors.filter((d) => d.outer === null && [d.a, d.b].every((r) => full.plan.rooms[r]?.use === 'gallery'));
      // As many ways as rooms, and each room on two of them: nothing but a round is like that.
      expect(ways.length, `seed ${seed}, floor ${floor}`).toBeGreaterThanOrEqual(rooms.length);
      for (const r of rooms) expect(ways.filter((d) => d.a === r.id || d.b === r.id).length, `gallery ${r.id}`).toBeGreaterThan(1);
      for (const r of rooms) expect(pieces(full, r).some((p) => /^(painting|case|plinth|bones|table-model)/.test(p)), `gallery ${r.id}`).toBe(true);
    }
    const ground = fullOn(frame, 0, seed);
    for (const u of ['cloakroom', 'collection', 'toilet']) expect(all(ground.plan, u).length, u).toBeGreaterThan(0);
  }
});

test('a theatre has rows that face its stage, with steps to its doors, a foyer before it and rooms behind', () => {
  for (const seed of SEEDS) for (const [w, d] of [[26, 18], [44, 32]] as const) {
    const frame = open('theatre', square(0, 0, w, d), 1, seed);
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    const hall = only(full, 'auditorium');
    const own = thingsIn(full, hall);
    const seats = own.filter((p) => p.piece === 'seats-row');
    const [stage] = own.filter((p) => /^(stage-|screen-film)/.test(p.piece));
    expect(seats.length, `${w} by ${d}, seed ${seed}`).toBeGreaterThan(w > 30 ? 30 : 9);
    if (!stage) throw new Error('no stage');
    looksAt(seats, stage);
    // From the door in, nobody climbs over a row.
    const way = full.plan.doors.find((o) => [o.a, o.b].includes(hall.id) && [o.a, o.b].includes(only(full, 'foyer').id));
    if (!way) throw new Error('no way in from the foyer');
    expect(Math.min(...seats.map((p) => Math.hypot(p.x - way.x, p.z - way.z)))).toBeGreaterThan(1.3);
    for (const u of ['foyer', 'box-office', 'toilet', 'dressing', 'props']) expect(all(full.plan, u).length, `${u}, ${w} by ${d}, seed ${seed}`).toBeGreaterThan(0);
  }
});

test('no theatre of any size is without a stage or a screen', () => {
  const without: string[] = [];
  for (let seed = 1; seed <= 6; seed++) for (const [w, d] of [[16, 11], [20, 14], [26, 18], [24, 30], [34, 22], [44, 32]] as const) {
    const full = fullOn(open('theatre', square(0, 0, w, d), 1, seed), 0, seed);
    const own = pieces(full, only(full, 'auditorium'));
    if (!own.some((p) => /^(stage-|screen-film)/.test(p)) || !own.includes('seats-row')) without.push(`${w} by ${d}, seed ${seed}`);
  }
  expect(without).toEqual([]);
});

test('a sports hall has its floor free, and where to change', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 8; seed++) {
    const frame = open('sports', square(0, 0, 40, 26), 1, seed);
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    const [hall] = all(full.plan, 'sports-hall', 'pool-hall');
    if (!hall) throw new Error('no hall');
    seen.add(hall.use);
    expect(hall.area).toBeGreaterThan(500);
    expect(pieces(full, hall).some((p) => /^(court|pool)-/.test(p)), `seed ${seed}`).toBe(true);
    expect(all(full.plan, 'changing').length).toBe(2);
    for (const u of ['kit-store', 'sick-room', 'desk-hall']) expect(all(full.plan, u).length, u).toBe(1);
  }
  expect(seen.size).toBe(2);
});

test('a town hall has counters, offices and a room for its council, and a court has its courtrooms', () => {
  for (const seed of SEEDS) for (const [name, large] of [['Town Hall', 'chamber'], ['Courthouse', 'courtroom']] as const) {
    const frame = open('civic', square(0, 0, 48, 34), 2, seed, { name });
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    const hall = only(full, 'public-hall');
    expect(pieces(full, hall)).toContain('counter-civic');
    expect(all(full.plan, large).length, `${name}, seed ${seed}`).toBeGreaterThan(0);
    expect(pieces(full, only(full, large)).some((p) => (large === 'chamber' ? /^(desk-council|table-meet)/ : /^bench-judge/).test(p)), `${name}, seed ${seed}`).toBe(true);
    expect(all(full.plan, 'bureau').length).toBeGreaterThan(4);
    expect(all(full.plan, 'cells').length > 0).toBe(name === 'Courthouse');
    const up = fullOn(frame, 1, seed);
    sound(up, frame);
    expect(all(up.plan, 'bureau').length).toBeGreaterThan(5);
  }
});

test('a hall for everybody is put away or set for something, with a kitchen', () => {
  for (const seed of SEEDS) {
    const frame = open('hall', square(0, 0, 18, 12), 1, seed);
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    expect(pieces(full, only(full, 'community-hall')).some((p) => /^(chairs-stacked|chair)$/.test(p))).toBe(true);
    expect(all(full.plan, 'galley').length).toBe(1);
  }
});

test('the public buildings of the landmarks are what the map says', () => {
  const HALLS: Partial<Record<Sort, string>> = { church: 'nave', library: 'stacks', museum: 'gallery', theatre: 'auditorium', shrine: 'temple-hall' };
  for (const [name, list] of [['bowdoin-square', [10, 20, 29, 308, 325, 330]], ['harvard-yard', [20, 30, 48, 94, 112]], ['marina-bay-sands', [48, 106, 194]], ['shibuya-crossing', [431]]] as const) for (const i of list) {
    const frame = frameIn(name, i) as Frame;
    const full = fullOn(frame, 0);
    expect(planFlaws(full.plan, frame), `${name} ${i}`).toEqual([]);
    expect(full.plan.fellBack, `${name} ${i}`).toBe(false);
    expect(furnitureFlaws(full.plan, frame, full.placed, full.map), `${name} ${i}`).toEqual([]);
    expect(lackingShops(full.plan, frame, full.placed).lack, `${name} ${i}`).toEqual([]);
    const hall = HALLS[frame.sort as Sort];
    if (hall) expect(all(full.plan, hall).length, `${name} ${i}`).toBeGreaterThan(0);
    expect(WORSHIP.has(frame.sort as Sort) ? groundOf([only(full, hall as string).ring]).size : 1).toBeGreaterThan(0);
  }
});

test('beside each other they are not alike', () => {
  const looks = SEEDS.map((seed) => {
    const frame = open('library', square(0, 0, 24, 16), 1, seed);
    return thingsIn(fullOn(frame, 0, seed), only(fullOn(frame, 0, seed), 'stacks')).map((p) => p.piece).sort().join();
  });
  expect(new Set(looks).size).toBeGreaterThan(1);
  expect(beside(fullOn(open('library', square(0, 0, 24, 16)), 0).plan, 0).length).toBeGreaterThan(0);
});
