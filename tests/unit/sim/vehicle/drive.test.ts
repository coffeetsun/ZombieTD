import { expect, test } from 'vitest';
import { VEHICLE_KINDS, VEHICLES, type VehicleKind } from '../../../../src/content/vehicles.ts';
import { isRoad } from '../../../../src/sim/city/junctions.ts';
import { able, circlesOf, drive, type Hands, type Met, type Motion, outsideWays, standingAt, STEP, type Ways } from '../../../../src/sim/vehicle/drive.ts';
import { cityOf } from '../../../helpers/city.ts';
import { placeOf } from '../../../helpers/places.ts';

const WELL = { engine: 1, flat: 0 };
/** A road without end, with a wall across it at `wall` metres. */
const open = (wall = Infinity): Ways => ({ room: (x) => Math.min(1, wall - x), ground: (_x, _z, _h, at) => ({ high: 0, level: at.level }), isRoad: () => true });
const go = (kind: VehicleKind, hands: (t: number, m: Motion) => Hands, seconds: number, ways = open(), state = WELL, from: Motion = standingAt({ x: 0, z: 0, turn: 0, level: 0 })): { m: Motion; mets: Met[]; way: Motion[] } => {
  const facts = VEHICLES[kind];
  const can = able(facts, state, true);
  let m = from;
  const [mets, way]: [Met[], Motion[]] = [[], []];
  for (let t = 0; t < seconds; t += STEP) {
    const r = drive(m, hands(t, m), facts, can, ways);
    m = r.motion;
    way.push(m);
    if (r.met) mets.push(r.met);
  }
  return { m, mets, way };
};

test.each(VEHICLE_KINDS)('a %s gets near its top, and stops again within a few lengths', (kind) => {
  const facts = VEHICLES[kind];
  const { m } = go(kind, () => ({ wheel: 0, pedal: 1 }), 30);
  expect(m.speed).toBeGreaterThan(facts.top * 0.9);
  expect(m.speed).toBeLessThanOrEqual(facts.top);
  expect(Math.abs(m.at.z)).toBeLessThan(1e-9);
  const stopped = go(kind, (_, now) => ({ wheel: 0, pedal: now.speed > 0.1 ? -1 : 0 }), 8, open(), WELL, { ...m, at: { x: 0, z: 0, turn: 0, level: 0 } });
  expect(stopped.m.speed).toBeCloseTo(0, 1);
  const brakes = (facts.top ** 2) / 2 / facts.brakes;
  expect(stopped.m.at.x).toBeGreaterThan(brakes * 0.7);
  expect(stopped.m.at.x).toBeLessThan(brakes * 1.2);
});

test.each(VEHICLE_KINDS)('a %s turns on the circle that its table says, and wider the faster it goes', (kind) => {
  const facts = VEHICLES[kind];
  const wide = (pace: number): number => {
    const { way } = go(kind, (_, m) => ({ wheel: 1, pedal: m.speed < pace ? 0.7 : 0 }), 40);
    const late = way.slice(-1500);
    return (Math.max(...late.map((o) => o.at.x)) - Math.min(...late.map((o) => o.at.x))) / 2;
  };
  expect(wide(1.6)).toBeGreaterThan(facts.circle * 0.95);
  expect(wide(1.6)).toBeLessThan(facts.circle * 1.12);
  expect(wide(facts.top * 0.7)).toBeGreaterThan(facts.circle * 1.3);
});

test('the brake at a standstill goes backwards, slowly', () => {
  const { m } = go('saloon', () => ({ wheel: 0, pedal: -1 }), 6);
  expect(m.speed).toBeLessThan(-3);
  expect(m.speed).toBeGreaterThanOrEqual(-VEHICLES.saloon.back);
  expect(m.at.x).toBeLessThan(-8);
});

test('what it runs into stops it, and says how hard', () => {
  const fast = go('saloon', () => ({ wheel: 0, pedal: 1 }), 12, open(60));
  expect(fast.mets[0]?.speed).toBeGreaterThan(12);
  expect(fast.mets[0]?.ahead).toBeGreaterThan(0.95);
  expect(Math.max(...fast.way.map((o) => o.at.x))).toBeLessThan(60 - VEHICLES.saloon.long / 2 + 0.1);
  // Whoever keeps the pedal down at a wall is not hit by it again and again.
  expect(fast.mets.filter((m) => m.speed > 2.2)).toHaveLength(1);
});

test('along a wall it scrapes on and is not stopped', () => {
  const wall: Ways = { ...open(), room: (_x, z) => Math.min(1, 3 - z) };
  const { m, mets } = go('hatchback', () => ({ wheel: 0, pedal: 0.6 }), 6, wall, WELL, { ...standingAt({ x: 0, z: 0, turn: 0.2, level: 0 }), speed: 9 });
  expect(m.at.x).toBeGreaterThan(28);
  expect(m.at.z).toBeLessThan(3);
  expect(m.speed).toBeGreaterThan(5);
  expect(Math.max(...mets.map((o) => o.speed))).toBeLessThan(3);
});

test('no engine, no drive; a hurt one and a flat tyre are slow', () => {
  const far = (state: { engine: number; flat: number }): number => go('saloon', () => ({ wheel: 0, pedal: 1 }), 10, open(), state).m.at.x;
  const facts = VEHICLES.saloon;
  let m = standingAt({ x: 0, z: 0, turn: 0, level: 0 });
  for (let t = 0; t < 5; t += STEP) m = drive(m, { wheel: 0, pedal: 1 }, facts, able(facts, { engine: 0, flat: 0 }, true), open()).motion;
  expect(m.at.x).toBeCloseTo(0, 6);
  expect(far({ engine: 0.2, flat: 0 })).toBeLessThan(far(WELL) * 0.85);
  expect(far({ engine: 1, flat: 2 })).toBeLessThan(far(WELL) * 0.85);
});

test('the same hands give the same drive', () => {
  const hands = (t: number): Hands => ({ wheel: Math.sin(t), pedal: Math.cos(t * 0.3) });
  expect(go('van', hands, 20).m).toEqual(go('van', hands, 20).m);
});

test.each(['levittown', 'digbeth', 'marina-bay-sands'] as const)('through the roads of %s nothing is ever in a wall, a tree or another car', (name) => {
  const { map } = cityOf(name);
  const place = placeOf(name);
  const ways = outsideWays(map);
  const facts = VEHICLES.estate;
  const { off, radius } = circlesOf(facts);
  let [drives, far] = [0, 0];
  for (const s of place.streets.filter((o) => isRoad(o) && o.cls !== 'lane').slice(0, 24)) {
    const [ax, az, bx, bz] = s.pts as [number, number, number, number];
    const turn = Math.atan2(bz - az, bx - ax);
    const [x, z] = [(ax + bx) / 2, (az + bz) / 2];
    if (!off.every((u) => ways.room(x + Math.cos(turn) * u, z + Math.sin(turn) * u, 0) >= radius)) continue;
    drives++;
    let m = standingAt({ x, z, turn, level: 0 });
    let gone = 0;
    for (let t = 0; t < 25; t += STEP) {
      const before = m.at;
      m = drive(m, { wheel: Math.sin(t * 1.3 + ax) * 0.8, pedal: Math.sin(t * 0.4) > -0.7 ? 1 : -1 }, facts, able(facts, WELL, true), ways).motion;
      gone += Math.hypot(m.at.x - before.x, m.at.z - before.z);
      for (const u of off) expect(ways.room(m.at.x + Math.cos(m.at.turn) * u, m.at.z + Math.sin(m.at.turn) * u, m.high + Math.max(-0.2, Math.min(0.2, m.climbs)) * u)).toBeGreaterThan(radius - 0.12);
      expect(Number.isFinite(m.at.x + m.at.z + m.at.turn)).toBe(true);
    }
    far += gone;
  }
  expect(drives).toBeGreaterThan(8);
  expect(far / drives).toBeGreaterThan(25);
});
