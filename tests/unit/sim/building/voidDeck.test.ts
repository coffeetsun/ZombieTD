import { describe, expect, test } from 'vitest';
import { pieceOf } from '../../../../src/content/furniture.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { createInsides } from '../../../../src/game/insides.ts';
import type { DoorsRule } from '../../../../src/sim/building/doors.ts';
import { frameOf } from '../../../../src/sim/building/frame.ts';
import { groundUse } from '../../../../src/sim/building/ground.ts';
import { House, moveAbout } from '../../../../src/sim/building/house.ts';
import { litOf } from '../../../../src/sim/building/lamps.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { findRoute } from '../../../../src/sim/building/route.ts';
import { facadeOf } from '../../../../src/sim/city/buildings.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { pick } from '../../../../src/sim/city/pick.ts';
import { propsAndMap } from '../../../../src/sim/city/props.ts';
import { indexAt, isFree } from '../../../../src/sim/city/walk.ts';
import type { Building, PlaceFile } from '../../../../src/sim/place/shape.ts';
import { cityOf } from '../../../helpers/city.ts';
import { shutOffUnder } from '../../../helpers/grounds.ts';
import { placeOf, solid, square, street, town } from '../../../helpers/places.ts';

const AT = { singapore: { lat: 1.3327, lon: 103.8478 }, mumbai: { lat: 19.07, lon: 72.88 }, boston: { lat: 42.36, lon: -71.06 }, seville: { lat: 37.39, lon: -5.99 } } as const;
/** One block of 60 by 11 m between two streets, twelve storeys high. */
const slab = (where: keyof typeof AT, more: Partial<Building> = {}, height = 36, ring = square(-30, 10, 60, 11)): PlaceFile => ({
  ...town({ radius: 120, buildings: [solid('slab', [ring], height, { kind: 'flats', ...more })], streets: [street([-100, 0, 100, 0]), street([-100, 40, 100, 40])] }),
  centre: AT[where],
});

describe('what is under a block', () => {
  test('in Singapore the blocks of public housing stand on void decks, point blocks as well as slabs', () => {
    expect(groundUse(slab('singapore'), 0, 1)).toBe('deck');
    expect(groundUse(slab('singapore', {}, 75, square(-10, 10, 21)), 0, 1)).toBe('deck');
  });
  test('what is too small for one, or no block of flats, has none', () => {
    expect(groundUse(slab('singapore', {}, 36, square(-4, 10, 8)), 0, 1)).toBe('flats');
    expect(groundUse(slab('singapore', { kind: 'office' }), 0, 1)).toBeNull();
  });
  test('where the map has a row of shops, the ground floor is theirs', () => {
    const place = slab('singapore', { shops: [0, 1, 2, 3, 4, 5] });
    for (let i = 0; i < 6; i++) place.points.push({ id: `p${i}`, x: -25 + i * 10, z: 11, cls: 'shop', kind: 'food', name: null } as unknown as PlaceFile['points'][number]);
    expect(groundUse(place, 0, 1)).toBe('flats');
  });
  test('other regions follow their table', () => {
    const uses = (where: keyof typeof AT, height: number): Record<string, number> => {
      const out: Record<string, number> = {};
      for (let seed = 1; seed <= 60; seed++) {
        const use = groundUse(slab(where, {}, height), 0, seed) as string;
        out[use] = (out[use] ?? 0) + 1;
      }
      return out;
    };
    expect(Object.keys(uses('mumbai', 36)).toSorted()).toEqual(['lobby', 'parking']);
    expect(Object.keys(uses('boston', 36)).toSorted()).toEqual(['lobby', 'parking']);
    expect(Object.keys(uses('seville', 36)).toSorted()).toEqual(['flats', 'lobby']);
    expect(uses('seville', 9)['flats']).toBeGreaterThan(40);
  });
});

/** A place with its doors, its walk map and what is inside, by a version of the rule for doors. */
const city = (place: PlaceFile, rule: DoorsRule) => propsAndMap(place, 1, rule);

describe('a void deck', () => {
  const place = slab('singapore');
  const { doors, map } = city(place, 3);
  const open = doors.filter((d) => d.kind === 'open');

  test('is open on every side', () => {
    expect(open.length).toBeGreaterThan(30);
    for (const [nx, nz] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) expect(open.some((d) => Math.abs(d.nx - nx!) + Math.abs(d.nz - nz!) < 0.01), `${nx} ${nz}`).toBe(true);
  });

  test('only by the third rule: under the others it has the doors and the walls it had', () => {
    for (const rule of [1, 2] as const) {
      const old = city(place, rule);
      expect(old.doors.some((d) => d.kind === 'open')).toBe(false);
      expect(old.map.blocked[indexAt(old.map, 0, 15)]).toBe(1);
    }
    expect(map.blocked[indexAt(map, 0, 15)]).toBe(0);
  });

  test('has columns between its openings, and no wall is drawn in one', () => {
    const { pieces } = facadeOf(place, 0, 1, doors);
    for (const d of open) {
      const crossed = pieces.filter((p) => p.low < 2 && Math.hypot(p.bx - p.ax, p.bz - p.az) > 0.01).filter((p) => {
        const long = Math.hypot(p.bx - p.ax, p.bz - p.az);
        const [ux, uz] = [(p.bx - p.ax) / long, (p.bz - p.az) / long];
        const [t, off] = [(d.x - p.ax) * ux + (d.z - p.az) * uz, Math.abs((d.x - p.ax) * uz - (d.z - p.az) * ux)];
        return off < 0.1 && t > -d.width / 2 + 0.05 && t < long + d.width / 2 - 0.05;
      });
      expect(crossed, `at ${d.x}, ${d.z}`).toEqual([]);
    }
    // Between two of them nobody gets through, inside or outside.
    const row = open.filter((d) => d.nz === -1).sort((a, b) => a.x - b.x);
    row.slice(1).forEach((d, i) => expect(isFree(map, (d.x + (row[i] as typeof d).x) / 2, d.z + 0.3, 0)).toBe(false));
  });

  test('somebody walks in at one side and out at the other, by steering and by a tap', () => {
    const insides = createInsides(place, map, doors, 1);
    let here: Spot = { x: open.find((d) => d.nz === -1 && Math.abs(d.x) < 20)?.x ?? 0, z: 8, level: 0 };
    insides.settle(here);
    const from = here;
    let under = 0;
    for (let i = 0; i < 400 && here.z < 23; i++) {
      here = moveAbout(insides, here, here.inside && i % 40 > 30 ? 0.05 : 0, 0.05, 0.3);
      if (here.inside) under++;
    }
    expect(under).toBeGreaterThan(100);
    expect(here.inside ?? null).toBeNull();
    expect(here.z).toBeGreaterThan(22.9);

    const route = runAll(findRoute(insides, from, { x: from.x, z: 24, level: 0 }));
    expect(route?.reached).toBe(true);
    expect(route?.length).toBeLessThan(24);
    expect(route?.points.some((p) => p.inside)).toBe(true);
    // Nowhere on the way is somebody on the ground under the block without being in it.
    for (const p of route?.points ?? []) if (p.z > 10.3 && p.z < 20.7) expect(p.inside?.building).toBe(0);
  });

  test('is seen and pointed at under the floors above it', () => {
    // From the street in front, a little downward, to a spot under the block.
    const line = { from: { x: 0, y: 4, z: -6 }, to: { x: 0, y: 0, z: 15 } };
    expect(pick(place, map, line, () => 1e5)).toMatchObject({ building: 0 });
    const hit = pick(place, map, line, () => 1e5, () => true);
    expect(hit.building).toBeNull();
    expect(hit.z).toBeCloseTo(15, 6);
    expect(pick(place, map, { from: { x: 0, y: 9, z: -6 }, to: { x: 0, y: 5, z: 15 } }, () => 1e5, () => true).building).toBe(0);
  });

  test('a save from before keeps its walls and its flats', () => {
    const old = city(place, 2);
    const frame = frameOf(place, 0, 1, old.doors);
    expect(frame && new House(frame, 1).floor(0)?.rooms.some((r) => r.use === 'void-deck')).toBe(false);
  });
});

describe('other ground floors', () => {
  const planned = (where: keyof typeof AT, use: string) => {
    const place = slab(where);
    const seed = Array.from({ length: 40 }, (_, i) => i + 1).find((s) => groundUse(place, 0, s) === use) as number;
    const { doors } = propsAndMap(place, seed, 3);
    const frame = frameOf(place, 0, seed, doors);
    if (!frame) throw new Error('no frame');
    const house = new House(frame, seed);
    return { doors, house, plan: house.floor(0) as FloorPlan, things: new Set(house.things(0).map((p) => p.piece)) };
  };

  test('a lobby has letter boxes and the rooms that everybody shares, and nobody lives there', () => {
    const { doors, plan, things } = planned('boston', 'lobby');
    expect(doors.some((d) => d.kind === 'open')).toBe(false);
    const uses = new Set(plan.rooms.map((r) => r.use));
    expect([...uses].filter((u) => /^(living|bedroom|child|kitchen|studio|open|bath)$/.test(u))).toEqual([]);
    expect(uses.has('refuse') || uses.has('cycles')).toBe(true);
    expect(uses.size).toBeGreaterThan(5);
    expect(things.has('letter-boxes')).toBe(true);
  });

  test('parking under a block has bays with cars between its columns, and a way to the lift', () => {
    const { doors, plan, things } = planned('mumbai', 'parking');
    expect(doors.filter((d) => d.kind === 'open').length).toBeGreaterThan(25);
    expect(plan.rooms.some((r) => r.use === 'deck')).toBe(true);
    expect([...things].some((t) => t.startsWith('car-'))).toBe(true);
    expect(things.has('bay-lines')).toBe(true);
  });
});

describe('the estate of Toa Payoh', () => {
  const place = placeOf('toa-payoh');
  const { doors } = cityOf('toa-payoh');
  const decks = [...new Set(doors.filter((d) => d.kind === 'open').map((d) => d.building))];

  test('its blocks stand on void decks', () => {
    const large = place.buildings.flatMap((b, i) => (b.kind === 'flats' && (groundUse(place, i, 1) === 'deck') ? [i] : []));
    expect(large.length).toBeGreaterThan(8);
    expect(decks.toSorted((a, b) => a - b)).toEqual(large);
  });

  test.each(decks)('block %i: from every opening to every lift and stair, with all that stands there', (building) => {
    const frame = frameOf(place, building, 1, doors);
    if (!frame) throw new Error('no frame');
    const house = new House(frame, 1);
    const plan = house.floor(0);
    expect(plan?.rooms.some((r) => r.use === 'void-deck')).toBe(true);
    expect(plan?.rooms.some((r) => /^(living|bedroom|kitchen|studio)$/.test(r.use))).toBe(false);
    expect(frame.cores.length).toBeGreaterThan(0);
    expect(shutOffUnder(plan as FloorPlan, frame)).toEqual([]);
    // Its lamps burn all night.
    for (const r of (plan as FloorPlan).rooms) if (r.use === 'void-deck') expect(litOf(plan as FloorPlan, frame, 1)[r.id]).toBeLessThan(0.02);
    const is = new Set(house.things(0).map((p) => p.piece));
    for (const piece of ['table-chess', 'letter-boxes'] as const) expect(is.has(piece), piece).toBe(true);
    expect(house.things(0).filter((p) => pieceOf(p.piece).is === 'bed')).toEqual([]);
  }, 60_000);
});
