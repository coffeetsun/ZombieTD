import { expect, test } from 'vitest';
import { contains } from '../../../../../src/core/poly.ts';
import type { Sort } from '../../../../../src/content/sorts.ts';
import type { Frame } from '../../../../../src/sim/building/frame.ts';
import type { FloorPlan, Room } from '../../../../../src/sim/building/plan.ts';
import { litOf } from '../../../../../src/sim/building/lamps.ts';
import { frameIn } from '../../../../helpers/city.ts';
import { planFlaws, shutOff } from '../../../../helpers/floors.ts';
import { furnitureFlaws, lackingShops } from '../../../../helpers/furniture.ts';
import { square } from '../../../../helpers/places.ts';
import { all, beside, built, type Full, fullOn, thingsIn } from '../../../../helpers/work.ts';

const station = (sort: Sort, ring: number[], floors = 1, seed = 1): Frame => built('station', ring, floors, seed, { sort, floors: Array.from({ length: floors }, () => 4.5), height: floors * 4.5 });
const sound = (full: Full, frame: Frame, over = 6): void => {
  expect(planFlaws(full.plan, frame)).toEqual([]);
  expect(shutOff(full.plan, frame, over)).toEqual([]);
  expect(furnitureFlaws(full.plan, frame, full.placed, full.map)).toEqual([]);
  expect(lackingShops(full.plan, frame, full.placed).lack).toEqual([]);
  expect(full.plan.fellBack).toBe(false);
};
const SEEDS = [1, 2, 3, 4];
const only = (plan: FloorPlan, use: string): Room => {
  const [room] = all(plan, use);
  if (!room) throw new Error(`no ${use}`);
  return room;
};
/** Gates and fences across a way from the hall into what lies beyond, for every such way. */
function gatesAcross({ plan, placed }: Full, hall: string, glass = true, least = 0): void {
  const ways = plan.doors.filter((d) => d.outer === null && d.width > least && [d.a, d.b].some((r) => plan.rooms[r]?.use === hall) && [d.a, d.b].some((r) => plan.rooms[r]?.use === 'paid-hall'));
  expect(ways.length).toBeGreaterThan(0);
  for (const d of ways) {
    const off = placed.filter((p) => p.piece === 'gate-ticket').flatMap((p) => {
      const [u, v] = [-(p.x - d.x) * d.nz + (p.z - d.z) * d.nx, Math.abs((p.x - d.x) * d.nx + (p.z - d.z) * d.nz)];
      return Math.abs(u) < d.width / 2 + 0.6 && v < 3 ? [u] : [];
    }).sort((a, b) => a - b);
    expect(off.length, `a way of ${d.width} m`).toBeGreaterThan(0);
    // No lane is wider than for one, and none too narrow.
    for (let i = 1; i < off.length; i++) {
      const [from, to] = [off[i - 1] as number, off[i] as number];
      // Where a stair stands in the way itself there is none before it, nor before its door.
      const stair = Array.from({ length: 12 }, (_, k) => from + ((to - from) * (k + 0.5)) / 12).some((u) => [1.2, 1.7, -1.2, -1.7].some((v) => {
        const [x, z] = [d.x - u * d.nz + v * d.nx, d.z + u * d.nx + v * d.nz];
        return plan.rooms.some((r) => r.use === 'core' && contains([r.ring, ...r.holes], x, z));
      }));
      if (!stair) expect(to - from).toBeCloseTo(1.2, 1);
    }
    // All the way across, with glass at both ends, but where a stair or a wall is as near.
    if (glass) expect((off.at(-1) as number) - (off[0] as number)).toBeGreaterThan(d.width - 2.5);
    if (glass) expect(placed.filter((p) => p.piece === 'fence-glass' && Math.hypot(p.x - d.x, p.z - d.z) < d.width / 2 + 2.6).length).toBeGreaterThan(1);
  }
}

test('a railway station is a hall, gates across every way to the trains, and rooms at its sides', () => {
  for (const seed of SEEDS) {
    const frame = station('rail', square(0, 0, 60, 32), 1, seed);
    const full = fullOn(frame, 0, seed);
    sound(full, frame);
    const [hall, beyond] = [only(full.plan, 'station-hall'), only(full.plan, 'paid-hall')];
    gatesAcross(full, 'station-hall');
    expect(Math.min(hall.area, beyond.area)).toBeGreaterThan(300);
    for (const u of ['ticket-office', 'toilet', 'waiting-room', 'staffroom', 'control-room', 'caretaker', 'lost-property']) expect(all(full.plan, u).length, `${u}, seed ${seed}`).toBeGreaterThan(0);
    // One buys a ticket before the gates.
    expect(beside(full.plan, only(full.plan, 'ticket-office').id).map((r) => r.id)).toContain(hall.id);
    const things = thingsIn(full, hall).map((p) => p.piece as string);
    for (const p of ['machine-ticket', 'board-departures', 'lockers-coin']) expect(things, `${p}, seed ${seed}`).toContain(p);
    expect(thingsIn(full, beyond).some((p) => p.piece === 'machine-ticket')).toBe(false);
    // The main door is before them too.
    const main = frame.doors.find((d) => d.kind === 'main');
    expect(full.plan.doors.some((d) => d.outer !== null && [d.a, d.b].includes(hall.id) && Math.hypot(d.x - (main?.x ?? 0), d.z - (main?.z ?? 0)) < 0.5)).toBe(true);
  }
});

test('small stations have what fits: a way into the ground, a hall with bays, a hall by the sea', () => {
  for (const seed of SEEDS) {
    const tiny = station('metro', square(0, 0, 6, 4.5), 1, seed);
    const own = fullOn(tiny, 0, seed);
    sound(own, tiny);
    expect(own.placed.some((p) => p.piece === 'stairs-closed' || p.piece === 'machine-ticket')).toBe(true);
    const metro = station('metro', square(0, 0, 24, 20), 1, seed);
    const full = fullOn(metro, 0, seed);
    sound(full, metro);
    gatesAcross(full, 'metro-hall');
    expect(full.placed.some((p) => p.piece === 'stairs-closed'), `seed ${seed}`).toBe(true);
    const bus = station('bus', square(0, 0, 30, 14), 1, seed);
    const coaches = fullOn(bus, 0, seed);
    sound(coaches, bus);
    expect(only(coaches.plan, 'ticket-office').area).toBeGreaterThan(8);
    // Bays are numbered, from one on.
    const posts = coaches.placed.filter((p) => p.piece === 'post-bay');
    expect(posts.length, `seed ${seed}`).toBeGreaterThan(1);
    const ferry = station('ferry', square(0, 0, 26, 14), 1, seed);
    const sea = fullOn(ferry, 0, seed);
    sound(sea, ferry);
    expect(thingsIn(sea, only(sea.plan, 'ferry-hall')).filter((p) => p.piece === 'bench-station').length, `seed ${seed}`).toBeGreaterThan(5);
  }
});

test('shops of a station are who the map says, and stand before the gates or behind them', () => {
  const [neck, narrow] = ['4bde4bdb-06f2-424c-bf26-beba7c3197a1', '3c3460b5-e59a-4084-b6d0-032094cc1b51'];
  for (const id of [neck, narrow]) {
    const frame = frameIn('shibuya-crossing', id) as Frame;
    const full = fullOn(frame, 0);
    // The first one ends in a neck of four metres with a stair in it: nobody gets behind that.
    sound(full, frame, id === neck ? 20 : 6);
    // Nor are there gates at the narrow door in that neck: nobody could pass them.
    gatesAcross(full, 'station-hall', false, id === neck ? 1 : 0);
    // They have no door to the street, and stand open to the hall.
    expect(frame.tenants.doors.size).toBe(0);
    const trades = (frame.tenants.floors.get(0) ?? []).map((t) => t.trade);
    // The second is seven metres wide and has room for three.
    const count = id === narrow ? 3 : trades.length;
    expect(trades.length).toBeGreaterThan(2);
    expect(trades.filter((t) => full.plan.rooms.some((r) => r.use === t)).length).toBeGreaterThan(count * 0.75);
    expect(full.plan.rooms.filter((r) => trades.includes(r.use as (typeof trades)[number])).length).toBeGreaterThan(count * 0.75);
  }
});

test('over the hall of a large station are shops along concourses, and the points of the map that have no door', () => {
  const frame = frameIn('shibuya-crossing', '3458f359-af55-4257-886b-ee3f829c1542') as Frame;
  const up = fullOn(frame, 1);
  expect(up.plan.rule).toBe('mall');
  expect(planFlaws(up.plan, frame)).toEqual([]);
  expect(lackingShops(up.plan, frame, up.placed).lack).toEqual([]);
  expect([...frame.tenants.floors.values()].flat().length).toBeGreaterThan(10);
  expect(frame.tenants.left.length).toBeLessThan(12);
  expect(fullOn(frame, 2).plan.rule).toBe('offices');
});

test('a station is lit all night', () => {
  const frame = station('rail', square(0, 0, 60, 32));
  const { plan } = fullOn(frame, 0);
  const lit = litOf(plan, frame, 1);
  for (const u of ['station-hall', 'paid-hall', 'ticket-office', 'waiting-room']) expect(lit[only(plan, u).id], u).toBeLessThan(0.01);
});
