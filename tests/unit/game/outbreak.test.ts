import { expect, test } from 'vitest';
import { centroid } from '../../../src/core/poly.ts';
import { runAll } from '../../../src/core/steps.ts';
import { createInsides } from '../../../src/game/insides.ts';
import { APPEARS_INSIDE } from '../../../src/content/zombies.ts';
import { floorsOf } from '../../../src/sim/outbreak/gather.ts';
import { homeAt, KnownHomes } from '../../../src/sim/outbreak/homes.ts';
import { NOBODY_DEAD } from '../../../src/sim/outbreak/dead.ts';
import { packOutbreak, unpackOutbreak } from '../../../src/sim/outbreak/kept.ts';
import { createOutbreak, meanwhileOf, minutesOf, type Outbreak, outbreakSteps, wayTo } from '../../../src/game/outbreak.ts';
import type { Spot } from '../../../src/sim/city/levels.ts';
import { defaultLook } from '../../../src/sim/person/look.ts';
import type { Clock } from '../../../src/sim/world/clock.ts';
import { at as inCore, type Core, isEscalator, longOf } from '../../../src/sim/building/cores.ts';
import { hallOf } from '../../helpers/boarding.ts';
import { cityOf } from '../../helpers/city.ts';
import { strayAt } from '../../helpers/crowd.ts';
import { placeOf } from '../../helpers/places.ts';

const place = placeOf('shibuya-crossing');
const city = cityOf('shibuya-crossing');
const clockAt = (minute: number): Clock => ({ day: 1 + Math.floor(minute / 1440), minute: minute % 1440 });
const AT: Spot = { x: 200, z: 100, level: 0 };
function start(clock: Clock, began?: number, kept?: Parameters<typeof createOutbreak>[0]['kept'], at = AT): Outbreak {
  return startWith(clock, began, kept, at)[0];
}
function startWith(clock: Clock, began?: number, kept?: Parameters<typeof createOutbreak>[0]['kept'], at = AT): [Outbreak, ReturnType<typeof createInsides>] {
  const spread = runAll(outbreakSteps(place, 1, clock, kept?.began ?? began));
  const homes = new KnownHomes(kept?.homes);
  const insides = createInsides(place, city.map, city.doors, 1, undefined, undefined, meanwhileOf(() => spread, { homes: () => homes }));
  insides.settle(at);
  return [createOutbreak({ spread, homes, insides, outside: city.map, props: city.props, seed: 1, kept, air: () => ({ night: 0, rain: 0 }), look: defaultLook, now: () => 0 }), insides];
}
const person = (at = AT) => ({ at, speed: 0, crouched: false });

test('the morning is quiet until the minute it begins, and then it goes on with the clock', () => {
  const began = 9 * 60;
  const outbreak = start(clockAt(8 * 60), began);
  outbreak.settle(clockAt(8 * 60), person());
  expect([outbreak.begun(), outbreak.placed(AT, null, () => 99).length]).toEqual([false, 0]);
  outbreak.step(1 / 60, clockAt(began - 1), person(), { x: 0, z: 1 }, false);
  expect(outbreak.crowd?.bodies.length).toBe(0);
  // Two hours of the game, a minute of it in each frame.
  for (let m = 0; m <= 120; m++) for (let k = 0; k < 4; k++) outbreak.step(1 / 60, clockAt(began + m), person(), { x: 0, z: 1 }, false);
  expect(outbreak.begun()).toBe(true);
  expect(outbreak.spread?.minute).toBeGreaterThan(began + 100);
  expect(outbreak.crowd?.bodies.length).toBeGreaterThan(3);
  // The same as when a game is opened at that hour.
  const later = runAll(outbreakSteps(place, 1, clockAt(began + 120), began));
  expect([...(outbreak.spread?.turned ?? [])]).toEqual([...later.turned]);
});

test('what is kept brings everybody back to where they were, and doors as they were left', () => {
  const now = clockAt(13 * 60);
  const outbreak = start(now, 540);
  outbreak.settle(now, person());
  outbreak.noise('run', AT);
  for (let n = 0; n < 300; n++) outbreak.step(1 / 60, now, person(), { x: 0, z: 1 }, false);
  const where = (o: Outbreak) => o.crowd?.bodies.filter((b) => b.state !== 'still').map((b) => `${b.who.id} ${b.at.x.toFixed(1)} ${b.at.z.toFixed(1)}`).sort() ?? [];
  const before = where(outbreak);
  expect(before.length).toBeGreaterThan(8);
  const kept = outbreak.kept();
  const again = start(now, undefined, { ...JSON.parse(JSON.stringify(kept)), shifts: new Map(kept.shifts) });
  again.settle(now, person());
  expect(again.spread?.began).toBe(540);
  const after = where(again);
  // Whoever had just lost the way is still there, standing.
  expect(after.filter((b) => before.includes(b)).length).toBeGreaterThan(before.length * 0.9);
  expect(new Set(again.crowd?.bodies.map((b) => `${b.origin.from}/${b.origin.nth}`)).size).toBe(again.crowd?.bodies.length);
});

test('a flat that the person was in from the first morning on is as they left it days later, also when the game was closed', () => {
  const building = place.buildings.findIndex((b) => b.id === 'd51414f3-f1dc-485b-934f-1c1651012526');
  const late = clockAt(3 * 1440 + 9 * 60);
  const corridor: Spot = { x: 252.1, z: -121.35, level: 0, inside: { building, floor: 8, stair: null } };
  const liveOf = (i: ReturnType<typeof createInsides>) => {
    const live = i.floors().find((f) => f.building === building && f.floor === 8);
    if (!live) throw new Error('no floor');
    return { live, homeOf: (p: { x: number; z: number }) => homeAt(live.mesh.plan, live.frame, p.x, p.z) };
  };
  const messy = (o: Outbreak, i: ReturnType<typeof createInsides>, home: number) => {
    const { live, homeOf } = liveOf(i);
    return { left: live.left.filter((p) => homeOf(p) === home).length, turned: o.crowd?.bodies.filter((b) => b.at.inside?.building === building && b.at.inside.floor === 8 && homeOf(b.at) === home).length };
  };
  // Whoever comes to the floor on the third day finds somebody in one of its homes.
  const [stranger, insides] = startWith(late, 540, undefined, corridor);
  stranger.settle(late, person(corridor));
  const { homeOf } = liveOf(insides);
  const flat = stranger.crowd?.bodies.find((b) => b.at.inside?.building === building && b.at.inside.floor === 8 && homeOf(b.at) !== null)?.at;
  if (!flat) throw new Error('nobody in any home');
  const home = homeOf(flat) as number;
  const found = messy(stranger, insides, home);
  expect(found.left).toBeGreaterThan(2);
  expect(found.turned).toBeGreaterThan(0);

  const [own] = startWith(clockAt(8 * 60), 540, undefined, flat);
  own.settle(clockAt(8 * 60), person(flat));
  for (let n = 0; n < 60; n++) own.step(1 / 60, clockAt(8 * 60), person(flat), { x: 0, z: 1 }, false);
  const kept = own.kept();
  const back = unpackOutbreak(JSON.parse(JSON.stringify(packOutbreak(kept))), kept.doors);
  const [again, rooms] = startWith(late, undefined, back, flat);
  again.settle(late, person(flat));
  expect(messy(again, rooms, home)).toEqual({ left: 0, turned: 0 });
});

test('steps, crouching and doors are heard on the meter, which fades', () => {
  const outbreak = start(clockAt(480), 540);
  const at = clockAt(481);
  const go = (speed: number, crouched = false): number => {
    outbreak.step(1 / 60, at, { at: AT, speed, crouched }, { x: 0, z: 1 }, false);
    return outbreak.loud();
  };
  expect(go(1.4)).toBeCloseTo(3.2);
  expect(go(3.6)).toBeCloseTo(9);
  const fading = go(0);
  expect(fading).toBeLessThan(9);
  expect(fading).toBeGreaterThan(8);
  for (let n = 0; n < 90; n++) go(0.7, true);
  expect(outbreak.loud()).toBeCloseTo(1.2);
  outbreak.noise('door', AT);
  expect(outbreak.loud()).toBeCloseTo(7);
});

test('nobody is there where nothing has happened, and doors work all the same', () => {
  const insides = createInsides(place, city.map, city.doors, 1);
  insides.settle(AT);
  const outbreak = createOutbreak({ spread: null, homes: new KnownHomes(), insides, outside: city.map, props: city.props, seed: 1, air: () => ({ night: 0, rain: 0 }), look: defaultLook });
  outbreak.settle(clockAt(3000), person());
  outbreak.step(1 / 60, clockAt(3000), person(), { x: 0, z: 1 }, false);
  expect([outbreak.begun(), outbreak.crowd, outbreak.slows(1, 0), outbreak.isHunted()]).toEqual([false, null, 1, false]);
  expect(minutesOf(clockAt(3000))).toBe(3000);
});

test('the way to where it began is told as one of eight', () => {
  const spread = { place: { buildings: [{ rings: [[90, -10, 110, -10, 110, 10, 90, 10]] }, { rings: [[-5, -505, 5, -505, 5, -495, -5, -495]] }] }, starts: [1, 0] } as unknown as Parameters<typeof wayTo>[0];
  // East of them, then south-west, then north, when the other is nearer.
  expect(wayTo(spread, { x: 0, z: 0 })).toBe(2);
  expect(wayTo(spread, { x: 140, z: -40 })).toBe(5);
  expect(wayTo(spread, { x: 0, z: -400 })).toBe(0);
  expect(wayTo(null, { x: 0, z: 0 })).toBeNull();
});

test('a door that one of them beats on is told as struck for a moment, blow by blow', () => {
  const now = clockAt(15 * 60);
  // A home on the eighth floor of a block in Shibuya, where somebody has turned behind a door.
  const building = place.buildings.findIndex((b) => b.id === 'd51414f3-f1dc-485b-934f-1c1651012526');
  const flat: Spot = { x: 252.1, z: -121.35, level: 0, inside: { building, floor: 8, stair: null } };
  const outbreak = start(now, 540, undefined, flat);
  outbreak.settle(now, person(flat));
  const beaten = new Set<string>();
  let [blows, frames] = [0, 0];
  for (let n = 0; n < 60 * 14; n++) {
    if (n % 180 === 0) outbreak.noise('clang', flat);
    outbreak.step(1 / 60, now, person(flat), { x: 0, z: 1 }, false);
    for (const { what, door } of outbreak.happened()) {
      if (what !== 'beat' || door === undefined) continue;
      expect(outbreak.struck(door)).toBe(true);
      beaten.add(door);
      blows++;
    }
    frames += [...beaten].filter((d) => outbreak.struck(d)).length;
  }
  expect(blows).toBeGreaterThan(3);
  // Some frames for each, and then it stands still again.
  expect(frames / blows).toBeGreaterThan(3);
  expect(frames / blows).toBeLessThan(12);
  expect(outbreak.struck('no such door')).toBe(false);
});

test('at the minute it begins nobody is there out of nowhere before the eyes of whoever stands where it does', () => {
  const began = 9 * 60;
  const spread = runAll(outbreakSteps(place, 1, clockAt(began + 5), began));
  // The floors of the places it begins in, with somebody who turned at once, and the person two steps from them.
  const [first] = spread.starts.flatMap((building) => [...floorsOf(spread, building, spread.turned[building] as number)].map(([floor, count]) => ({ building, floor, count }))).sort((a, b) => b.count - a.count);
  if (!first) throw new Error('it begins nowhere');
  const on = (x: number, z: number): Spot => ({ x, z, level: 0, inside: { building: first.building, floor: first.floor, stair: null } });
  // Whoever looks stands in that building.
  const heart = centroid(place.buildings[first.building]?.rings[0] ?? []);
  const look = startWith(clockAt(began + 5), began, undefined, on(heart.x, heart.z));
  look[0].settle(clockAt(began + 5), person(on(heart.x, heart.z)));
  const one = look[0].crowd?.bodies.find((b) => b.at.inside?.building === first.building && b.at.inside.floor === first.floor);
  if (!one) throw new Error('nobody on that floor');
  const at = on(one.at.x + 1.5, one.at.z);

  const [outbreak] = startWith(clockAt(8 * 60), began, undefined, at);
  outbreak.settle(clockAt(8 * 60), person(at));
  for (let n = 0; n < 60; n++) outbreak.step(1 / 60, clockAt(began - 1), person(at), { x: 0, z: 1 }, false);
  const came: number[] = [];
  for (let n = 0; n < 120; n++) {
    const before = new Set(outbreak.crowd?.bodies);
    outbreak.step(1 / 60, clockAt(began + 5), person(at), { x: 0, z: 1 }, false);
    for (const b of outbreak.crowd?.bodies ?? []) if (!before.has(b) && b.at.inside?.building === first.building && b.at.inside.floor === first.floor) came.push(Math.hypot(b.at.x - at.x, b.at.z - at.z));
  }
  expect(Math.min(...came, 99)).toBeGreaterThan(APPEARS_INSIDE - 0.1);
}, 30_000);

test('of those at a station one sees who is on the platform and at the head of its stairs, and from the hall nobody over it', () => {
  const { building, wells, hall, platform } = hallOf('jurong-east');
  const [station, own] = [placeOf('jurong-east'), cityOf('jurong-east')];
  const well = wells.find((c) => !isEscalator(c)) as Core;
  const [x, z] = inCore(well, longOf(well) - well.land, 0);
  const onStair: Spot = { x, z, level: 0, inside: { building, floor: well.from, stair: { core: well.id, turn: 0, landing: false } } };
  const now = clockAt(9 * 60);
  const spread = runAll(outbreakSteps(station, 1, now, 540));
  for (const list of [spread.turned, spread.bitten]) list.fill(0);
  const insides = createInsides(station, own.map, own.doors, 1);
  const strays = [onStair, platform(well, 9), hall(well, 6)].map((at, n) => strayAt(n, at));
  const kept = { rule: 2 as const, began: 540, strays, shifts: new Map(), doors: {}, homes: {}, waiting: {}, dead: NOBODY_DEAD };
  const outbreak = createOutbreak({ spread, homes: new KnownHomes(), insides, outside: own.map, props: own.props, seed: 1, kept, air: () => ({ night: 0, rain: 0 }), look: defaultLook, now: () => 0 });
  const seen = (at: Spot, floor: number | null): string[] => {
    insides.settle(at);
    outbreak.settle(now, person(at));
    return outbreak.placed(at, floor, () => 99).map((p) => `${p.body.origin.nth}${p.hidden ? ' behind a roof' : ''}`).sort();
  };
  // The hall is a floor over the street there, and nobody sees into those from outside.
  expect(seen(platform(well, 3), null)).toEqual(['0', '1']);
  expect(seen(hall(well, 3), well.from)).toEqual(['0', '2']);
}, 30_000);

test('glass before a shop lies there however far off somebody is who sees that street, also in a game that was opened again', () => {
  const now = clockAt(15 * 60);
  const nth = (d: (typeof city.doors)[number]): number => city.doors.filter((o) => o.building === d.building && o.kind !== 'ramp').indexOf(d);
  const shop = city.doors.find((d) => d.kind === 'shop' && Math.hypot(d.x - AT.x, d.z - AT.z) < 60);
  if (!shop) throw new Error('no shop');
  const id = place.buildings[shop.building]?.id;
  const far: Spot = { x: shop.x + shop.nx * 30, z: shop.z + shop.nz * 30, level: 0 };
  const [outbreak, insides] = startWith(now, 540, { ...start(now, 540).kept(), doors: { [`${id}:out:${nth(shop)}`]: [2, 60] } }, far);
  outbreak.settle(now, person(far));
  outbreak.step(1 / 60, now, person(far), { x: 0, z: 1 }, false);
  expect(insides.floors().some((f) => f.building === shop.building)).toBe(false);
  const glass = (at: Spot): string => JSON.stringify(outbreak.lying(at, 60).filter((p) => p.piece === 'glass-strewn' && Math.hypot(p.x - shop.x, p.z - shop.z) < 3));
  const seen = glass(far);
  expect(JSON.parse(seen).length).toBeGreaterThan(0);
  // Up close, with the floor behind it there, it is the same glass.
  const close: Spot = { x: shop.x + shop.nx * 2, z: shop.z + shop.nz * 2, level: 0 };
  insides.settle(close);
  const door = insides.floors().flatMap((f) => f.doors).find((d) => d.name === `${id}:out:${nth(shop)}`);
  expect([door?.kind, door && Math.hypot(door.x - shop.x, door.z - shop.z) < 0.01, door?.width]).toEqual(['shop', true, shop.width]);
  expect(glass(close)).toBe(seen);
}, 60_000);
