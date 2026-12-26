import { describe, expect, test } from 'vitest';
import { fullness } from '../../../../src/content/parking.ts';
import { contains } from '../../../../src/core/poly.ts';
import { aroundOf } from '../../../../src/sim/city/around.ts';
import { BAY, type Bay, KERB_BAY } from '../../../../src/sim/city/cars.ts';
import { wantsDropOff } from '../../../../src/sim/city/dropOffs.ts';
import { crossingsOf } from '../../../../src/sim/city/ground.ts';
import { isRoad, junctionsOf } from '../../../../src/sim/city/junctions.ts';
import { footprintOf, propsAndMap } from '../../../../src/sim/city/props.ts';
import { isFree } from '../../../../src/sim/city/walk.ts';
import type { PlaceFile } from '../../../../src/sim/place/shape.ts';
import { cityOf } from '../../../helpers/city.ts';
import { LANDMARKS, VIADUCTS } from '../../../helpers/landmarks.ts';
import { placeOf, solid, square, street, town } from '../../../helpers/places.ts';
import { go } from '../../../helpers/ways.ts';

/** Cars stand where cars are parked, and large buildings have a place to get out of one. */

const sizeOf = (b: Bay): readonly [number, number] => (b.kind === 'lot' ? [BAY.long, BAY.wide] : [KERB_BAY.long, KERB_BAY.wide]);
const inBay = (b: Bay, x: number, z: number, more = 0.5): boolean => {
  const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];
  const [u, v] = [(x - b.x) * c + (z - b.z) * s, (z - b.z) * c - (x - b.x) * s];
  return Math.abs(u) < sizeOf(b)[0] / 2 + more && Math.abs(v) < sizeOf(b)[1] / 2 + more;
};
/** Whether a line can be drawn between two bays. They may touch by a hand's width where a lane bends. */
function apart(a: Bay, b: Bay): boolean {
  const reach = (o: Bay, x: number, z: number): number => Math.abs(Math.cos(o.turn) * x + Math.sin(o.turn) * z) * (sizeOf(o)[0] / 2) + Math.abs(Math.cos(o.turn) * z - Math.sin(o.turn) * x) * (sizeOf(o)[1] / 2);
  return [a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2].some((t) => {
    const [x, z] = [Math.cos(t), Math.sin(t)];
    return Math.abs((b.x - a.x) * x + (b.z - a.z) * z) > reach(a, x, z) + reach(b, x, z) - 0.6;
  });
}
const where = (o: { x: number; z: number }): string => `${o.x.toFixed(1)}, ${o.z.toFixed(1)}`;

describe.each([...LANDMARKS, ...VIADUCTS])('in %s', (name) => {
  const place = placeOf(name);
  const { props, cars, doors, map } = cityOf(name);
  const parked = props.filter((p) => p.kind === 'car' || p.kind === 'taxi');

  test('no car stands outside a bay, a drive or the bay before a door', () => {
    const lost = parked.filter((p) => !cars.bays.some((b) => inBay(b, p.x, p.z)) && !cars.dropOffs.some((d) => Math.hypot(d.x - p.x, d.z - p.z) < d.long / 2));
    expect(lost.map(where)).toEqual([]);
  });

  test('none is at a junction, a crossing, a bus stop or a door for cars', () => {
    const near = (list: readonly { x: number; z: number }[], off: number): string[] => cars.bays.filter((b) => b.kind === 'kerb' || b.kind === 'load').filter((b) => list.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < off)).map(where);
    expect(near(junctionsOf(place).filter((j) => j.arms.length > 2), 8)).toEqual([]);
    expect(near(crossingsOf(place), 6)).toEqual([]);
    expect(near(props.filter((p) => p.kind === 'busStop'), 4)).toEqual([]);
    expect(near(doors.filter((d) => d.kind === 'bay').map((d) => ({ x: d.x + d.nx * 3, z: d.z + d.nz * 3 })), 4)).toEqual([]);
  });

  test('no two bays lie in each other, and none in a road or a building', () => {
    const around = aroundOf(place);
    const wrong: string[] = [];
    cars.bays.forEach((b, i) => {
      for (let k = i + 1; k < cars.bays.length; k++) {
        const o = cars.bays[k] as Bay;
        if (Math.abs(o.x - b.x) + Math.abs(o.z - b.z) < 9 && !apart(b, o)) wrong.push(`bays at ${where(b)} and ${where(o)}`);
      }
      const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];
      for (const u of [-0.4, 0, 0.4]) {
        const [x, z] = [b.x + c * u * sizeOf(b)[0], b.z + s * u * sizeOf(b)[0]];
        const road = b.kind === 'lot' || b.kind === 'drive' ? around.streetNear(x, z, 0, (o) => isRoad(o) && o.use !== 'driveway') : null;
        if (road) wrong.push(`a ${b.kind} at ${where(b)} on a ${road.street.cls}`);
        if (around.roofAt(x, z, -1, 2.4) > 0) wrong.push(`a ${b.kind} at ${where(b)} in a house`);
      }
    });
    expect(wrong).toEqual([]);
  });

  test('nothing stands on a drive, or in the bay before a door', () => {
    const shut = props.filter((p) => p.y === 0 && p.blocks > 0 && p.kind !== 'car' && p.kind !== 'taxi').filter((p) => cars.dropOffs.some((d) => {
      const [u, v] = [(p.x - d.x) * d.dx + (p.z - d.z) * d.dz, (p.x - d.x) * d.nx + (p.z - d.z) * d.nz];
      return Math.abs(u) < d.long / 2 - d.deep * 1.3 && v > -0.4 && v < d.deep;
    }));
    expect(shut.map((p) => `${p.kind} at ${where(p)}`)).toEqual([]);
  });

  test('from the bay before a door one can walk to it', () => {
    for (const d of cars.dropOffs) {
      const from = [0, 3, -3, 6, -6].map((u) => ({ x: d.x + d.dx * u + d.nx * (d.deep + 1.1), z: d.z + d.dz * u + d.nz * (d.deep + 1.1), level: 0 as const })).find((s) => isFree(map, s.x, s.z, 0.3));
      expect(from, `before ${d.kind} ${d.building}`).toBeDefined();
      const door = doors.find((o) => o.building === d.building && Math.hypot(o.x - d.door.x, o.z - d.door.z) < 0.01);
      if (!from || !door) continue;
      const way = go(map, from, { x: door.x + door.nx * 0.7, z: door.z + door.nz * 0.7, level: 0 });
      expect(way.reached, `to ${d.kind} ${d.building}`).toBe(true);
      expect(way.length).toBeLessThan(d.far + d.long);
    }
  });
});

/** A long building with its front so many metres from a wide road. */
const front = (kind: 'mall' | 'office' | 'house', off: number, more: Partial<PlaceFile> = {}): PlaceFile => ({ ...town({ radius: 200, buildings: [solid('b', [square(-30, off + 4, 60, 40)], 12, { kind }), solid('c', [square(-30, -60, 60, 20)], 9, { kind: 'house' })], streets: [street([-190, 0, 190, 0])] }), formatVersion: 3, ...more });

describe('before a large door', () => {
  test('is a bay where there is room, and none where there is not', () => {
    expect(propsAndMap(front('mall', 12), 1).cars.dropOffs).toMatchObject([{ kind: 'mall', long: 26, taxi: true, queue: true }]);
    expect(propsAndMap(front('mall', 3), 1).cars.dropOffs).toEqual([]);
    expect(propsAndMap(front('office', 12), 1).cars.dropOffs).toMatchObject([{ kind: 'office', taxi: false }]);
    expect(propsAndMap(front('house', 12), 1).cars.dropOffs).toEqual([]);
  });
  test('most of those at the landmarks that want one have one', () => {
    const all = [...LANDMARKS, ...VIADUCTS].map((name) => [cityOf(name).cars.dropOffs.length, placeOf(name).buildings.filter(wantsDropOff).length] as const);
    const [have, want] = [0, 1].map((k) => all.reduce((sum, a) => sum + (a[k as 0 | 1] as number), 0)) as [number, number];
    expect(have).toBeGreaterThan(55);
    expect(have / want).toBeGreaterThan(0.45);
  });
});

describe('a car park', () => {
  const lot = (w: number, d: number, streets = [street([-190, -14, 190, -14])]): PlaceFile => ({ ...town({ radius: 200, buildings: [solid('b', [square(-20, d + 20, 40, 20)], 9, { kind: 'shop' })], streets, ground: [{ cls: 'paved', use: 'parking', rings: [square(-w / 2, 0, w, d)] }] }), formatVersion: 3 });
  test('that the map only has the outline of has rows with lanes between them, and a way in', () => {
    const { cars } = propsAndMap(lot(60, 50), 1);
    expect(cars.lanes.length).toBeGreaterThanOrEqual(3);
    expect(cars.bays.filter((b) => b.kind === 'lot').length).toBeGreaterThan(75);
    expect(cars.drives).toMatchObject([{ kind: 'lot' }]);
    for (const b of cars.bays) for (const { pts: [ax, az, bx, bz] } of cars.lanes.map((l) => ({ pts: l.pts as [number, number, number, number] }))) if (b.kind === 'lot') expect(Math.abs((b.x - ax) * (bz - az) - (b.z - az) * (bx - ax)) / Math.hypot(bx - ax, bz - az)).toBeGreaterThan(5.4);
  });
  test('has its bays along the lanes that the map knows', () => {
    const { cars } = propsAndMap(lot(60, 16, [street([-190, -30, 190, -30]), street([0, -30, 0, 8, 25, 8], { cls: 'lane', width: 6, use: 'aisle' }), street([0, 8, -25, 8], { cls: 'lane', width: 6, use: 'aisle' })]), 1);
    expect([cars.lanes, cars.drives]).toEqual([[], []]);
    expect(cars.bays.filter((b) => b.kind === 'lot').length).toBeGreaterThan(24);
    for (const b of cars.bays) expect(contains([square(-30, 0, 60, 16)], b.x, b.z)).toBe(true);
  });
  test('is as full as the hour asks for, with the same cars each time', () => {
    const place = lot(60, 50);
    const at = (hour: number) => propsAndMap(place, 1, 3, hour).props.filter((p) => p.kind === 'car');
    expect(at(13).length).toBeGreaterThan(at(3).length * 4);
    expect(at(13)).toEqual(at(13));
    for (const p of at(13)) expect(footprintOf(p).every(([x, z]) => contains([square(-31, -1, 62, 52)], x, z))).toBe(true);
  });
});

test('homes are full by night, offices by day, and no share is more than all', () => {
  expect(fullness('flats', 2)).toBeGreaterThan(0.8);
  expect(fullness('office', 2)).toBeLessThan(0.2);
  expect(fullness('office', 11)).toBeGreaterThan(0.8);
  for (let h = 0; h < 24; h += 0.5) for (const k of ['flats', 'mall', 'station', 'misc'] as const) {
    expect(fullness(k, h)).toBeGreaterThanOrEqual(0);
    expect(fullness(k, h)).toBeLessThanOrEqual(1);
  }
});

test('no bay before a door lies across the lane to a ramp', () => {
  for (const name of [...LANDMARKS, ...VIADUCTS]) {
    const { cars } = cityOf(name);
    for (const lane of cars.drives.filter((d) => d.kind === 'ramp')) for (const d of cars.dropOffs) {
      const [ax, az, bx, bz] = lane.pts as [number, number, number, number];
      for (let t = 0; t <= 1; t += 0.1) {
        const [x, z] = [ax + (bx - ax) * t - d.x, az + (bz - az) * t - d.z];
        const [u, v] = [x * d.dx + z * d.dz, x * d.nx + z * d.nz];
        expect(Math.abs(u) < d.long / 2 + 2.2 && v > -0.3 && v < d.deep + 1.8, `${name}: ${d.building}`).toBe(false);
      }
    }
  }
});
