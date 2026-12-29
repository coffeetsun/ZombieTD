import { LEFT_BY, TWO_WHEELS, twoWheels, type VehicleKind } from '../../content/vehicles.ts';
import { regionOf } from '../../content/regions.ts';
import { createRng, hash32 } from '../../core/rng.ts';
import { partOf, type Steps } from '../../core/steps.ts';
import type { Door } from '../building/doors.ts';
import { aroundSteps } from '../city/around.ts';
import { isRoad } from '../city/junctions.ts';
import { isFree, type WalkMap } from '../city/walk.ts';
import type { PlaceFile } from '../place/shape.ts';

/** Two wheels that stand somewhere: what it is, and which of its colours it has. */
export interface TwoWheels {
  kind: Extract<VehicleKind, 'bicycle' | 'scooter' | 'motorbike'>;
  x: number;
  z: number;
  turn: number;
  variant: number;
  /** Before whose door. */
  building: number;
}

/** Metres from the middle of one to the next in a row, how far from a wall the first wheel is, and what stays free on both sides of a door. */
const [ROW, OFF, DOORWAY] = [0.72, 0.35, 0.9];
const HECTARE = 10_000;
const STOP = { done: 0, total: 1 };

/**
 * Bicycles, scooters and motorbikes of a place, by the first rule. The map knows none, and those of the street things
 * never found room, so they are no street things: they stand in rows beside doors, with their front to the wall, as many as
 * the region has. They are on no walk map: one steps round them. So old games have them like new ones, and nothing that
 * those keep is another.
 */
export function* wheelSteps(place: PlaceFile, seed: number, map: WalkMap, doors: readonly Door[]): Steps<TwoWheels[]> {
  const around = yield* partOf(aroundSteps(place), STOP);
  const inTown = Math.min(1, place.buildings.length / Math.max(1, ((Math.PI * place.radius ** 2) / HECTARE) * 4));
  const hectares = ((Math.PI * place.radius ** 2) / HECTARE) * inTown;
  const luck = createRng(seed).fork('two wheels');
  // The likeliest doors first, each by its own luck.
  const spots = doors.flatMap((d, n) => {
    if (d.kind === 'ramp' || d.kind === 'bay') return [];
    const weight = LEFT_BY[place.buildings[d.building]?.kind ?? 'misc'] ?? 0.4;
    return [{ d, n, order: luck.fork(place.buildings[d.building]?.id ?? '', Math.round(d.x * 10), Math.round(d.z * 10)).next() ** (1 / weight) }];
  }).sort((a, b) => b.order - a.order || a.n - b.n);
  yield STOP;
  const out: TwoWheels[] = [];
  const cells = new Map<string, TwoWheels[]>();
  const doorCells = Map.groupBy(doors, (d) => `${Math.floor(d.x / 8)},${Math.floor(d.z / 8)}`);
  const beside = <T>(of: Map<string, T[]>, x: number, z: number): T[] => {
    const all: T[] = [];
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) all.push(...(of.get(`${Math.floor(x / 8) + i},${Math.floor(z / 8) + k}`) ?? []));
    return all;
  };
  /** Whether one may stand there, all of its length on free ground, in no road and before no door. */
  const fits = (x: number, z: number, turn: number, long: number): boolean => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    if (![-0.4, 0, 0.34].every((t) => isFree(map, x + c * long * t, z + s * long * t, 0.16))) return false;
    const road = around.streetNear(x - c * long * 0.5, z - s * long * 0.5, 0.2, (o) => isRoad(o) || o.cls === 'rail');
    if (road) return false;
    if (beside(doorCells, x, z).some((d) => {
      const [ahead, aside] = [(x - d.x) * d.nx + (z - d.z) * d.nz, Math.abs((z - d.z) * d.nx - (x - d.x) * d.nz)];
      return ahead > -0.5 && ahead < 3 && aside < d.width / 2 + DOORWAY - 0.35;
    })) return false;
    return !beside(cells, x, z).some((o) => Math.hypot(o.x - x, o.z - z) < ROW - 0.06);
  };
  const wanted = twoWheels(regionOf(place.centre)).map((each, k) => (place.buildings.length === 0 ? 0 : Math.max(TWO_WHEELS.least[k] as number, Math.min(TWO_WHEELS.most[k] as number, Math.round(each * hectares)))));
  const kinds = ['bicycle', 'scooter', 'motorbike'] as const;
  const left = [...wanted] as [number, number, number];
  for (const [n, { d }] of spots.entries()) {
    if (n % 40 === 39) yield STOP;
    const all = left[0] + left[1] + left[2];
    if (all === 0) break;
    const own = luck.fork('row', place.buildings[d.building]?.id ?? '', Math.round(d.x * 10), Math.round(d.z * 10));
    const many = 1 + Math.floor(own.next() ** 1.8 * (place.buildings[d.building]?.kind === 'station' ? 12 : 5));
    let side: 1 | -1 = own.next() < 0.5 ? 1 : -1;
    for (let tries = 0, put = 0; tries < many + 4 && put < many; tries++) {
      const draw = own.next() * (left[0] + left[1] + left[2]);
      const k = draw < left[0] ? 0 : draw < left[0] + left[1] ? 1 : 2;
      if ((left[k] as number) <= 0) break;
      const long = k === 0 ? 1.75 : k === 1 ? 1.8 : 2.1;
      const aside = d.width / 2 + DOORWAY + (tries % (many + 2)) * ROW;
      const lean = (own.next() - 0.5) * 0.16;
      const [x, z] = [d.x + d.nx * (OFF + long / 2) - d.nz * aside * side, d.z + d.nz * (OFF + long / 2) + d.nx * aside * side];
      const turn = Math.atan2(-d.nz, -d.nx) + lean;
      if (!fits(x, z, turn, long)) {
        if (tries === 1 && put === 0) side = side === 1 ? -1 : 1;
        continue;
      }
      const one: TwoWheels = { kind: kinds[k] as TwoWheels['kind'], x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, turn, variant: hash32('wheels', Math.round(x * 100), Math.round(z * 100)) % 60, building: d.building };
      out.push(one);
      left[k] = (left[k] as number) - 1;
      put++;
      const key = `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
      const list = cells.get(key);
      if (list) list.push(one);
      else cells.set(key, [one]);
    }
  }
  return out;
}
