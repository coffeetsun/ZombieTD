import { contains } from '../../core/poly.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import { at, type Core, corners, INNER, LIFT, longOf, MOVING, OUTER, STRAIGHT } from '../building/cores.ts';
import { groundOf } from '../building/room.ts';
import { type Storey, storeysIn } from '../building/storeys.ts';
import type { Building, PlaceFile } from '../place/shape.ts';
import { FLOOR } from './mesh.ts';
import { acrossAt, type Cut, type Platform, platformSteps } from './platforms.ts';

/**
 * The stairs that lead out of the hall of a station up onto the platforms over it, and beside them the escalators of a
 * large one. They are stairs of the building (`Core`) that end out of doors. Where they stand follows from the place
 * alone, so that the frame of the building, the walk map of the city and its picture all have the same.
 */
export interface Well {
  platform: number;
  building: number;
  core: Omit<Core, 'id'>;
  /** Metres along the platform's track to its middle. */
  at: number;
}

/** Metres along for each metre up: of stairs, and of escalators at 30 degrees. */
const [STAIR, ESCALATOR] = [1.6, 1.732];
/** Metres that a lane is wide and its landings are deep: where there is room, and where there is little. */
const SIZES = [{ lane: 1.2, land: 1.5 }, { lane: 0.95, land: 1.2 }] as const;
/** What stays free of a platform beside a stair: on an island on both sides, else before its edge. */
const [BESIDE, ONE_SIDE] = [1.15, 1.35];
/** Metres in the hall before a stair and around it. */
const [BEFORE, AROUND] = [2.2, 0.9];
/** Metres of a platform over a hall for each way up from it, the most of them, and the square metres of a hall that has escalators. */
const [EACH, MOST, LARGE] = [48, 3, 1500];
/** Metres that a lift beside a stair takes with its walls. Since the fifth way each platform over a large hall has one. */
const WITH_LIFT = INNER + LIFT + 0.1;
/** Metres between two stairs of one platform. */
const APART = 7;

const known = new WeakMap<PlaceFile, readonly Well[]>();
/** Worked out once for a place. None in places of older ways. */
export const wellsOf = (place: PlaceFile): readonly Well[] => known.get(place) ?? runAll(wellSteps(place));
export function* wellSteps(place: PlaceFile): Steps<readonly Well[]> {
  const found = known.get(place) ?? (yield* findWells(place));
  known.set(place, found);
  return found;
}

function* findWells(place: PlaceFile): Steps<Well[]> {
  const platforms = yield* platformSteps(place);
  if (platforms.length === 0) return [];
  const out: Well[] = [];
  for (const [building, b] of place.buildings.entries()) {
    if (b.kind !== 'station') continue;
    const over = platforms.filter((p) => p.cuts.some((c) => isUnder(b, c, p)));
    if (over.length === 0) continue;
    const storeys = storeysIn(b, 0).filter((s) => s.floor >= 0);
    for (const p of over) {
      out.push(...wellsFor(p, building, storeys, place.formatVersion > 4));
      yield { done: 0, total: 1 };
    }
  }
  return out;
}

/** Whether a piece of the station lies wholly below a platform. */
const isUnder = (b: Building, c: Cut, p: Platform): boolean => {
  const [x, z] = acrossAt(c, p.side, (c.near + c.far) / 2);
  return b.parts.some((s) => s.base === 0 && s.height < c.y && contains(s.rings, x, z));
};

function wellsFor(p: Platform, building: number, storeys: readonly Storey[], lifts: boolean): Well[] {
  /** The highest floor under a cut whose ceiling is below the platform. */
  const floorUnder = (c: Cut): Storey | undefined => {
    const [x, z] = acrossAt(c, p.side, (c.near + c.far) / 2);
    return storeys.findLast((s) => s.base + Math.min(s.height, 2.4) < c.y && s.shapes.some((shape) => contains(shape, x, z)));
  };
  const under = p.cuts.filter((c) => floorUnder(c));
  const [first, last] = [under[0], under.at(-1)];
  if (!first || !last) return [];
  const long = last.s - first.s;
  const isLarge = (floorUnder(under[under.length >> 1] as Cut)?.area ?? 0) >= LARGE;
  const count = Math.max(1, Math.min(MOST, Math.round(long / EACH)));
  const out: Well[] = [];
  /** The best place near a spot of the platform. */
  const place = (goal: number, moving: boolean, lift = false): boolean => {
    let best: Well | null = null;
    let least = Infinity;
    for (const c of under) {
      const off = Math.abs(c.s - goal);
      if (off >= least) continue;
      for (const way of [1, -1] as const) {
        const well = wellAt(c, way, moving, lift);
        if (!well || out.some((o) => Math.abs(o.at - well.at) < (longOf(o.core) + longOf(well.core)) / 2 + APART)) continue;
        [best, least] = [well, off];
        break;
      }
    }
    if (best) out.push(best);
    return best !== null;
  };
  const wellAt = (c: Cut, way: 1 | -1, moving: boolean, lift: boolean): Well | null => {
    const storey = floorUnder(c);
    if (!storey) return null;
    const rise = Math.round((c.y + p.up - storey.base - FLOOR) * 100) / 100;
    const run = Math.round(rise * (moving ? ESCALATOR : STAIR) * 20) / 20;
    for (const { lane, land } of SIZES) {
      const whole = run + land * 2;
      const along = p.cuts.filter((o) => Math.abs(o.s - c.s) <= whole / 2 + 1);
      if ((along.at(-1)?.s ?? 0) - (along[0]?.s ?? 0) < whole - 2) return null;
      const [near, far] = [Math.max(...along.map((o) => o.near)), Math.min(...along.map((o) => o.far))];
      const island = along.some((o) => o.island);
      const more = lift ? WITH_LIFT : 0;
      const room = far - near - lane * 2 - more;
      if (lift && !island) return null;
      if (island ? room / 2 < BESIDE : room < ONE_SIDE) continue;
      const [x, z] = acrossAt(c, p.side, island ? (near + far) / 2 + (p.side * way * more) / 2 : far - lane - 0.12);
      const turn = Math.atan2(c.dz * way, c.dx * way);
      const [fx, fz] = [x - Math.cos(turn) * (whole / 2), z - Math.sin(turn) * (whole / 2)];
      const head = p.cuts.reduce((a, o) => (Math.abs(o.s - (c.s + (way * whole) / 2 - way * land)) < Math.abs(a.s - (c.s + (way * whole) / 2 - way * land)) ? o : a));
      // On a platform that rises the stair ends at the height that it has there.
      const own = Math.round((head.y + p.up - storey.base - FLOOR) * 100) / 100;
      const core: Omit<Core, 'id'> = { x: fx, z: fz, turn, lane, run, land, climb: (moving ? MOVING : STRAIGHT) + own, lift: lift ? 1 : 0, from: storey.floor, to: storey.floor + 1, open: true };
      const shape = storey.shapes.find((s) => contains(s, ...at(core, land / 2, 0)));
      if (!shape || !groundOf(shape).holds(corners(core, [-BEFORE, -lane - AROUND, whole, lane + more + AROUND], OUTER))) continue;
      // The floors below may be other stairs' business, but not another platform's.
      return { platform: p.id, building, core, at: c.s };
    }
    return null;
  };
  for (let i = 0; i < count; i++) {
    const goal = first.s + (long * (i + 0.5)) / count;
    const wants = lifts && isLarge && !out.some((o) => o.core.lift !== 0);
    if (!wants || !place(goal, false, true)) place(goal, false);
  }
  if (isLarge && out.length > 0) place(first.s + long * 0.5, true);
  // One way up is not enough for a platform: another at its other end.
  if (out.length < 2) place((out[0]?.at ?? 0) > first.s + long / 2 ? first.s : last.s, false);
  return out;
}
