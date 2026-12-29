import { describe, expect, test } from 'vitest';
import { CLIMBING, LADDER, PANE } from '../../../../src/content/climbing.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { createInsides, type Insides } from '../../../../src/game/insides.ts';
import { createWalk, type Walk } from '../../../../src/game/walker.ts';
import { House } from '../../../../src/sim/building/house.ts';
import { findRoute, overLow } from '../../../../src/sim/building/route.ts';
import type { Stories } from '../../../../src/sim/building/shutting.ts';
import { airHeight, type Climb, isAloft, longOf, onClimb, onRoof } from '../../../../src/sim/climb/climb.ts';
import { edgeNear, makeRoofMap, roofOf } from '../../../../src/sim/climb/roofs.ts';
import { balconiesOn, gapOf, hangRope, LADDER_TOP, overClimb, type Rig, ropeLong, setLadder, sillClimb } from '../../../../src/sim/climb/ways.ts';
import { type PaneDoor, windowsFound } from '../../../../src/sim/climb/windows.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { findPath } from '../../../../src/sim/city/path.ts';
import { type Prop, propsAndMap } from '../../../../src/sim/city/props.ts';
import { isFree } from '../../../../src/sim/city/walk.ts';
import { cityOf, frameIn } from '../../../helpers/city.ts';
import { placeOf, solid, square, town } from '../../../helpers/places.ts';

/** A house of two floors by itself on a lawn, and a shed with a flat roof beside it. */
const PLACE = town({ radius: 90, buildings: [solid('home', [square(-6, -30, 12, 9)], 6, { kind: 'house', floors: [3, 3] }), solid('shed', [square(20, -30, 8, 8)], 3.2, { kind: 'misc', floors: [3.2], roof: 'flat' })] });
const CITY = propsAndMap(PLACE, 1);
const QUIET: Stories = { building: 'none', home: () => 'none' };
const insides = (): Insides => {
  const own = createInsides(PLACE, CITY.map, CITY.doors, 1);
  runAll((function* () {
    const house = yield* own.houseSteps(0);
    for (const f of [0, 1]) yield* (house as House).floorSteps(f);
  })());
  return own;
};
const INSIDES = insides();
const HOUSE = INSIDES.house(0) as House;
const panesOn = (floor: number): PaneDoor[] => windowsFound(HOUSE.known(floor) as never, HOUSE.frame, 1, QUIET);
const place = (r: Rig | string): Rig => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};
const LADDERS = (): Rig[] => panesOn(1).flatMap((p) => {
  const r = setLadder({ gap: gapOf(p), house: HOUSE }, CITY.map);
  return typeof r === 'string' ? [] : [r];
});

describe('panes', () => {
  test('a house has some on both floors, each in the wall of its own room, and none twice', () => {
    for (const floor of [0, 1]) {
      const all = panesOn(floor);
      expect(all.length).toBeGreaterThan(1);
      expect(new Set(all.map((p) => p.name)).size).toBe(all.length);
      for (const p of all) {
        expect(p.head - p.sill).toBeGreaterThanOrEqual(PANE.high - 0.01);
        expect(p.width).toBeGreaterThanOrEqual(PANE.wide - 0.01);
        expect(Math.hypot(p.nx, p.nz)).toBeCloseTo(1, 6);
        expect(p.sill).toBeGreaterThan(floor * 3);
      }
    }
  });

  test('they are the same each time, and follow what happened there', () => {
    expect(panesOn(0)).toEqual(panesOn(0));
    const share = (story: 'shut' | 'hurry'): number => {
      let [latched, all] = [0, 0];
      for (let seed = 1; seed < 40; seed++) for (const p of windowsFound(HOUSE.known(0) as never, HOUSE.frame, seed, { building: story, home: () => story })) [latched, all] = [latched + (p.locked ? 1 : 0), all + 1];
      return latched / all;
    };
    expect(share('shut')).toBeGreaterThan(share('hurry') + 0.2);
  });

  test('in a building from before there were any, nothing is latched and nothing stands open', () => {
    for (let seed = 1; seed < 20; seed++) for (const p of windowsFound(HOUSE.known(0) as never, HOUSE.frame, seed, { building: 'hurry', home: () => 'hurry' }, true)) expect([p.found, p.locked]).toEqual([false, p.barred || !p.opens]);
  });
});

describe('climbs', () => {
  test('one through a pane goes from free ground into the room behind it', () => {
    const climbs = panesOn(0).flatMap((p) => sillClimb(gapOf(p), HOUSE, CITY.map) ?? []);
    expect(climbs.length).toBeGreaterThan(0);
    for (const c of climbs) {
      const [out, within] = c.ends as [Spot, Spot];
      expect(isFree(CITY.map, out.x, out.z, 0.3)).toBe(true);
      expect(isFree(HOUSE.mapOf(within.inside as never) as never, within.x, within.z, 0.3)).toBe(true);
      expect(onClimb(c, 0).inside).toBeUndefined();
      expect(onClimb(c, longOf(c)).inside?.building).toBe(0);
      expect(longOf(c)).toBeLessThan(6);
    }
  });

  test('a ladder reaches the first floor, stands on the ground, and is no longer than it is', () => {
    const all = LADDERS();
    expect(all.length).toBeGreaterThan(0);
    for (const r of all) {
      const long = Math.hypot(...r.foot.map((v, i) => v - (r.top[i] as number)));
      expect(long).toBeLessThanOrEqual(LADDER.long + 0.02);
      expect(r.foot[1]).toBe(0);
      expect((r.climb.ends[1] as Spot).inside?.floor).toBe(1);
    }
    const high = { ...gapOf(panesOn(1)[0] as PaneDoor), sill: LADDER_TOP + LADDER.over + 0.1 };
    expect(setLadder({ gap: high, house: HOUSE }, CITY.map)).toBe('too-high');
  });

  test('a ladder stands against a flat roof, and up there one walks and does not fall over the edge', () => {
    const edge = edgeNear(PLACE, 1, { x: 24, z: -20 }, 5);
    if (!edge) throw new Error('no roof');
    const map = makeRoofMap(PLACE, edge.roof, CITY.props);
    const r = place(setLadder({ ...edge, map }, CITY.map));
    const up = r.climb.ends[1] as Spot;
    expect(airHeight(up)).toBeCloseTo(3.2);
    const own = insides();
    own.roof = () => map;
    own.climbs = () => [{ climb: r.climb, up: true, down: true }];
    const walk = createWalk(CITY.map, up, undefined, own);
    for (let i = 0; i < 600; i++) walk.step(1 / 60, { dx: 0, dz: 1.4 });
    expect(walk.at().z).toBeLessThan(-22);
    expect(walk.at().z).toBeGreaterThan(-22.5);
    expect(airHeight(walk.at())).toBeCloseTo(3.2);
  });

  test('a rope hangs clear of the balconies that it passes, and close to a wall that has none', () => {
    const [p] = panesOn(1);
    const high = { ...gapOf(p as PaneDoor), floor: 2, sill: 6.9 };
    // The same wall with balconies along it on every floor over the ground.
    const [ux, uz] = [-high.nz, high.nx];
    const like = (balconies: House['frame']['balconies']): House => ({ frame: { ...HOUSE.frame, balconies }, known: () => HOUSE.known(1), mapOf: () => HOUSE.mapOf({ building: 0, floor: 1, stair: null }) }) as unknown as House;
    const [bare, house] = [like([]), like([{ ax: high.x - ux * 2, az: high.z - uz * 2, bx: high.x + ux * 2, bz: high.z + uz * 2 }])];
    const away = (h: House, gap: typeof high): number => {
      const { foot } = place(hangRope({ gap, house: h }, [gap.x - gap.nx, 7, gap.z - gap.nz], 1, CITY.map));
      return (foot[0] - gap.x) * gap.nx + (foot[2] - gap.z) * gap.nz;
    };
    expect(away(bare, high)).toBeCloseTo(0.35, 6);
    expect(away(house, high)).toBeGreaterThan(1.4);
    // From the first floor there is none below it.
    expect(away(house, { ...high, floor: 1, sill: 3.9 })).toBeCloseTo(0.35, 6);
  });

  test('a rope ends in the air where it is too short, and more of them reach', () => {
    const free = panesOn(1).find((p) => typeof setLadder({ gap: gapOf(p), house: HOUSE }, CITY.map) !== 'string') as PaneDoor;
    const gap = { ...gapOf(free), sill: 14 };
    const tied = [gap.x - gap.nx, 13, gap.z - gap.nz] as const;
    const [one, two] = [1, 2].map((n) => place(hangRope({ gap, house: HOUSE }, tied, n, CITY.map))) as [Rig, Rig];
    expect(one.climb.ends[0]).toBeNull();
    expect((one.climb.line[0] as { y: number }).y).toBeCloseTo(14 - ropeLong(1, 1), 1);
    expect(two.climb.ends[0]).not.toBeNull();
  });

  test('a fence is climbed over from the side one stands on, and nothing that is higher than somebody', () => {
    const rail = { kind: 'railing', x: 0, z: 30, turn: 0, variant: 0, blocks: 0.05 } as Prop & { kind: 'railing' };
    for (const z of [28, 32]) {
      const c = overClimb(rail, CITY.map, { x: 0.3, z }) as Climb;
      expect(Math.sign((c.ends[0] as Spot).z - 30)).toBe(Math.sign(z - 30));
      expect(Math.sign((c.ends[1] as Spot).z - 30)).toBe(-Math.sign(z - 30));
    }
  });

  test('what is over their heads is out of reach', () => {
    const [r] = LADDERS();
    const c = (r as Rig).climb;
    expect([isAloft(onClimb(c, 0.2)), isAloft(onClimb(c, 2.6)), isAloft({})]).toEqual([false, true, false]);
  });

  test('balconies of real flats are found with their rails, and hold a rope', () => {
    let found = 0;
    for (const [i, b] of placeOf('bowdoin-square').buildings.entries()) {
      if (found > 2) break;
      if (b.kind !== 'flats') continue;
      const frame = frameIn('bowdoin-square', i);
      const house = frame && new House(frame, 1);
      const plan = house?.floor(2);
      if (!house || !plan) continue;
      for (const g of balconiesOn(plan, house.frame).slice(0, 4)) {
        const r = hangRope({ gap: g, house }, [g.x, g.sill, g.z], 2, cityOf('bowdoin-square').map);
        if (typeof r === 'string') continue;
        found++;
        expect((r.climb.ends[1] as Spot).inside).toMatchObject({ floor: 2 });
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});

/** Goes on until they stand still. Gives the seconds that it took. */
const arrive = (walk: Walk, most = 400): number => {
  let frames = 0;
  while ((walk.busy() || frames === 0) && frames < 60 * most) (walk.step(1 / 60, { dx: 0, dz: 0 }), frames++);
  return frames / 60;
};

describe('on their way', () => {
  const own = insides();
  const [ladder] = LADDERS() as [Rig];
  own.climbs = () => [{ climb: ladder.climb, up: true, down: true }];
  const [foot, top] = ladder.climb.ends as [Spot, Spot];

  test('a way goes up a ladder when that is the short one, and down again', () => {
    for (const [from, to] of [[foot, top], [top, foot]] as const) {
      const path = runAll(findRoute(own, from, to));
      expect(path.reached).toBe(true);
      expect(path.points.some((p) => p.air?.climb?.name === ladder.climb.name)).toBe(true);
      const walk = createWalk(CITY.map, from, undefined, own);
      walk.send(to);
      const heights: number[] = [];
      for (let i = 0; i < 60 * 60 && (walk.busy() || i === 0); i++) {
        walk.step(1 / 60, { dx: 0, dz: 0 });
        heights.push(airHeight(walk.at()) ?? -1);
      }
      expect(walk.at().x).toBeCloseTo(to.x, 1);
      expect(walk.at().z).toBeCloseTo(to.z, 1);
      expect(walk.at().air).toBeUndefined();
      // It is climbed and not jumped: no frame goes further than the pace.
      const air = heights.filter((h) => h >= 0);
      for (let i = 1; i < air.length; i++) expect(Math.abs((air[i] as number) - (air[i - 1] as number))).toBeLessThan(CLIMBING.ladder.down / 60 + 0.01);
      expect(air.length / 60).toBeGreaterThan(longOf(ladder.climb) / CLIMBING.ladder.down - 0.2);
    }
  });

  test('without it the same way goes by the door and the stair', () => {
    const path = runAll(findRoute(insides(), foot, top));
    expect(path.points.some((p) => p.air)).toBe(false);
    expect(path.points.some((p) => p.inside?.stair)).toBe(true);
  });

  test('half way up they hold on, go up and down with the thumb, and find a way from there', () => {
    const half = onClimb(ladder.climb, 1.6);
    const walk = createWalk(CITY.map, half, undefined, own);
    for (let i = 0; i < 60; i++) walk.step(1 / 60, { dx: 0, dz: 0 });
    expect(walk.at()).toEqual(half);
    const { nx, nz } = ladder.climb;
    for (let i = 0; i < 30; i++) walk.step(1 / 60, { dx: -nx * 1.4, dz: -nz * 1.4 });
    expect(airHeight(walk.at())).toBeGreaterThan(airHeight(half) as number);
    for (let i = 0; i < 90; i++) walk.step(1 / 60, { dx: nx * 1.4, dz: nz * 1.4 });
    expect(airHeight(walk.at())).toBeLessThan(airHeight(half) as number);
    walk.send(foot);
    arrive(walk);
    expect(walk.at().air).toBeUndefined();
    walk.put(half);
    walk.send(top);
    arrive(walk);
    expect(walk.at().inside?.floor).toBe(1);
  });

  test('over a long fence it is shorter to climb, and round a short one it is not', () => {
    const line = (n: number): (Prop & { kind: 'railing' })[] => Array.from({ length: n }, (_, i) => ({ kind: 'railing', x: (i - (n - 1) / 2) * 2, z: 40, turn: 0, variant: 0, blocks: 0.05 }) as Prop & { kind: 'railing' });
    for (const [n, climbs] of [[40, true], [1, false]] as const) {
      const props = line(n);
      const { map } = propsAndMap(PLACE, 1);
      for (const p of props) blockIt(map, p);
      const ways = { ...insides(), outside: map, low: (from: Spot) => props.filter((p) => Math.abs(p.x - from.x) < 2).flatMap((p) => overClimb(p, map, from) ?? []) };
      const [from, to]: [Spot, Spot] = [{ x: 0.2, z: 36, level: 0 }, { x: 0.2, z: 44, level: 0 }];
      const path = runAll(overLow(ways, from, to, runAll(findPath(map, from, to))));
      expect(path.reached).toBe(true);
      expect(path.points.some((p) => p.air?.climb?.kind === 'over')).toBe(climbs);
    }
  });

  test('whoever is on a roof stays there while no ladder leads down', () => {
    const roof = roofOf(PLACE, { building: 1, solid: 0 });
    if (!roof) throw new Error('no roof');
    const map = makeRoofMap(PLACE, roof, []);
    const ways = insides();
    ways.roof = () => map;
    const path = runAll(findRoute(ways, onRoof({ building: 1, solid: 0, y: 3.2 }, 24, -26), foot));
    expect(path.reached).toBe(false);
  });
});

function blockIt(map: ReturnType<typeof propsAndMap>['map'], p: Prop): void {
  // As the city does with a railing.
  const { block } = walkModule;
  block(map, { x: p.x, z: p.z, turn: p.turn, halfLong: 1, halfWide: 0.04, round: 0 });
}
import * as walkModule from '../../../../src/sim/city/walk.ts';
