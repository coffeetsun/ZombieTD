import { CARRIES } from '../../content/escalators.ts';
import { runAll, type Steps } from '../../core/steps.ts';
import { heightAt, type Inside, type Spot } from '../city/levels.ts';
import { FLOOR } from '../city/mesh.ts';
import { isFree, move, type WalkMap } from '../city/walk.ts';
import { at, type Core, isEscalator, isStraight, isWell, liftBox, longOf, offBox, riseOf, serves, within } from './cores.ts';
import type { Door } from './doors.ts';
import { heightOnStair, landingWalk, stairWalk, STOOP, turnHeight } from './floorWalk.ts';
import type { Frame } from './frame.ts';
import { type Filling, fillingOf, type Placed } from './furnish.ts';
import { isLarge } from './halls.ts';
import { stampTrain, type Train, trainsBelow } from '../city/trains.ts';
import { airHeight, type Climb, type Roof } from '../climb/climb.ts';
import type { FloorPlan, InnerDoor } from './plan.ts';
import { alongRamp, RAMP, RAMP_FLOOR, riseAt } from './ramp.ts';
import { planSteps } from './rules/index.ts';
import type { Storey } from './storeys.ts';

/** Gives back a floor that was seen before, or null. */
export type Seen = (building: string, floor: number) => FloorPlan | null;

interface Stuff {
  placed: readonly Placed[];
  map: WalkMap;
  /** While there is more to come. */
  filling: Filling | null;
}
/** On a large floor nobody waits for more than what is this near to them, in metres. */
const AROUND = 4;

/** One building with the floors of it that are known just now. All it holds can be made again at any time. */
export class House {
  readonly frame: Frame;
  private readonly seed: number;
  private readonly seen: Seen;
  private readonly plans = new Map<number, FloorPlan>();
  /** What stands in the rooms of a plan, and where one can walk between it. */
  private readonly inside = new WeakMap<FloorPlan, Stuff>();
  private readonly stairs = new Map<number, { stair: WalkMap; landing: WalkMap }>();

  constructor(frame: Frame, seed: number, seen: Seen = () => null) {
    this.frame = frame;
    this.seed = seed;
    this.seen = seen;
  }

  storey(floor: number): Storey | undefined {
    return this.frame.storeys.find((s) => s.floor === floor);
  }

  /**
   * The plan of a floor with its furniture and its walk map, made when it is not there yet. On a large floor only what is
   * around somebody `near` is furnished then, and `moreSteps` does the others.
   */
  *floorSteps(floor: number, near?: { x: number; z: number }): Steps<FloorPlan | null> {
    const known = this.plans.get(floor) ?? this.seen(this.frame.id, floor);
    const plan = known ?? (yield* planSteps(this.frame, floor, this.seed));
    if (!plan) return null;
    if (!this.inside.has(plan)) {
      const filling = yield* fillingOf(plan, this.frame, this.seed);
      if (!this.inside.has(plan)) this.inside.set(plan, { placed: filling.placed, map: filling.map, filling });
    }
    const stuff = this.inside.get(plan) as Stuff;
    // A platform is furnished at once, for its train is put there when that is done.
    if (near && isLarge(plan) && this.frame.metro?.floor !== floor) while (stuff.filling && stuff.filling.nearest(near) < AROUND) yield* stuff.filling.next(near);
    else yield* this.fill(stuff, undefined, this.trainsOn(floor));
    this.plans.set(floor, plan);
    return plan;
  }

  /** The trains that stand on a floor: below ground, at its platform. */
  trainsOn(floor: number): readonly Train[] {
    return this.frame.metro?.floor === floor ? trainsBelow(this.frame) : [];
  }

  /** All that is still to come. */
  private *fill(stuff: Stuff, near?: { x: number; z: number }, trains: readonly Train[] = []): Steps<void> {
    while (stuff.filling && !stuff.filling.done) {
      if (near && stuff.filling.nearest(near) === Infinity) return;
      yield* stuff.filling.next(near);
      if (near) break;
    }
    const { filling } = stuff;
    if (!filling?.done) return;
    const { placed, map } = yield* filling.close();
    if (!stuff.filling) return;
    [stuff.placed, stuff.map, stuff.filling] = [placed, map, null];
    for (const t of trains) stampTrain(map, t, map.clear);
    if (trains.length > 0) map.version++;
  }

  /** Metres from somebody to the nearest room of a floor that is still to be furnished, or Infinity. */
  emptyNear(floor: number, near: { x: number; z: number }): number {
    const plan = this.plans.get(floor);
    const filling = plan && this.inside.get(plan)?.filling;
    return !filling ? Infinity : filling.done ? 0 : filling.nearest(near);
  }

  /** Furnishes one room more of a floor that is known, the nearest to somebody. */
  *moreSteps(floor: number, near: { x: number; z: number }): Steps<void> {
    const plan = this.plans.get(floor);
    const stuff = plan && this.inside.get(plan);
    if (stuff) yield* this.fill(stuff, near, this.trainsOn(floor));
  }

  floor(floor: number): FloorPlan | null {
    return runAll(this.floorSteps(floor));
  }

  /** The plan of a floor that is known just now. */
  known(floor: number): FloorPlan | undefined {
    return this.plans.get(floor);
  }

  /** What stands, lies and hangs on a floor that is known just now. While it is being furnished the list grows at its end. */
  things(floor: number): readonly Placed[] {
    const plan = this.plans.get(floor);
    return (plan && this.inside.get(plan)?.placed) ?? [];
  }

  floors(): number[] {
    return [...this.plans.keys()];
  }

  /** Lets go of every floor but these. */
  keep(floors: readonly number[]): void {
    for (const f of this.plans.keys()) if (!floors.includes(f)) this.plans.delete(f);
  }

  /** The walk map of where somebody is. Null for a floor that is not known just now. */
  mapOf({ floor, stair }: Inside): WalkMap | null {
    if (!stair) {
      const plan = this.plans.get(floor);
      return (plan && this.inside.get(plan)?.map) ?? null;
    }
    const core = this.frame.cores[stair.core] as Core;
    const maps = this.stairs.get(core.id) ?? { stair: stairWalk(core), landing: landingWalk(core) };
    this.stairs.set(core.id, maps);
    return stair.landing ? maps.landing : maps.stair;
  }

  /** Metres above the street. */
  height({ x, z, inside }: Spot): number {
    if (!inside) return 0;
    const storey = this.storey(inside.floor);
    if (!storey) return 0;
    if (inside.stair) {
      const core = this.frame.cores[inside.stair.core] as Core;
      const { tall } = turnHeight(core, storey.height);
      const foot = storey.base + FLOOR + inside.stair.turn * tall;
      return inside.stair.landing ? foot : foot + heightOnStair(core, tall, x, z);
    }
    const { ramp } = this.frame;
    if (ramp && inside.floor === RAMP_FLOOR) {
      // Inside only the lane itself slopes: right beside its walls is the deck. Before the gate the street is level to both sides.
      const [u, v] = alongRamp(ramp, x, z);
      const off = Math.abs(v) - RAMP.wide / 2;
      if (u > -2 && u < 0 && off < 1.6) return 0;
      if (u >= 0 && u < RAMP.run && off < 0) return storey.base * (1 - riseAt(u)) + FLOOR;
    }
    if (inside.floor === 0 && this.frame.doors.some((d) => (x - d.x) * d.nx + (z - d.z) * d.nz > 0 && Math.hypot(x - d.x, z - d.z) < STOOP + 1)) return 0;
    return storey.base + FLOOR;
  }

  /** The floor that is looked at from there: halfway up a stair it is the next one. Up to a platform there is none: see `leadsOut`. */
  looksAt({ x, z, inside }: Spot): number {
    if (!inside) return 0;
    const storey = this.storey(inside.floor);
    if (!inside.stair || !storey) return inside.floor;
    const core = this.frame.cores[inside.stair.core] as Core;
    return !isWell(core) && this.height({ x, z, level: 0, inside }) - storey.base - FLOOR > storey.height / 2 + 1e-6 ? inside.floor + 1 : inside.floor;
  }

  /** Whether somebody is so far up a stair to a platform that they look out over it. */
  leadsOut({ x, z, inside }: Spot): boolean {
    const [core, storey] = [inside?.stair && this.frame.cores[inside.stair.core], inside && this.storey(inside.floor)];
    return core != null && storey != null && isWell(core) && heightOnStair(core, 1, x, z) * riseOf(core, storey.height) > storey.height - 1.2;
  }

  /** How fast an escalator that runs carries whoever is on it, in metres a second seen from above. Null for nobody on one. */
  carries({ x, z, inside }: Spot): { dx: number; dz: number } | null {
    const core = inside?.stair && this.frame.cores[inside.stair.core];
    if (!core || !isEscalator(core)) return null;
    const [u, v] = within(core, x, z);
    if (u < core.land - 0.1 || u > core.land + core.run + 0.1) return null;
    // Up on the one lane and down on the other. It climbs at 30 degrees.
    const way = (v < 0 ? 1 : -1) * CARRIES * 0.866;
    return { dx: Math.cos(core.turn) * way, dz: Math.sin(core.turn) * way };
  }

  /** Everywhere else that a spot belongs to: a landing is part of a floor and of its stairs. */
  besides({ x, z, inside }: Spot): Inside[] {
    if (!inside) return [];
    const { building, floor, stair } = inside;
    const out: Inside[] = [];
    const cores = stair ? [this.frame.cores[stair.core] as Core] : this.frame.cores.filter((c) => serves(c, floor));
    for (const c of cores) {
      const [u, v] = within(c, x, z);
      const on = (f: number, turn: number, landing = false): Inside => ({ building, floor: f, stair: { core: c.id, turn, landing } });
      if (isStraight(c)) {
        if (Math.abs(v) > c.lane || u < 0 || u > longOf(c)) continue;
        const [low, high] = [u < c.land + 0.05, u > c.land + c.run - 0.05];
        if (stair ? low : low && c.to > floor) out.push(stair ? { building, floor, stair: null } : on(floor, 0));
        if (high && !isWell(c)) {
          if (stair) out.push({ building, floor: floor + 1, stair: null });
          else if (c.from < floor) out.push(on(floor - 1, 0));
        }
        continue;
      }
      if (u < 0 || u > c.land + 0.05 || Math.abs(v) > c.lane) continue;
      const turnsFrom = (f: number): number => turnHeight(c, (this.storey(f) as Storey).height).turns;
      if (!stair) {
        if (v < 0 && c.to > floor) out.push(on(floor, 0));
        if (v > 0 && c.from < floor) out.push(on(floor - 1, turnsFrom(floor - 1) - 1));
      } else if (stair.landing) out.push(on(floor, v < 0 ? stair.turn : stair.turn - 1));
      else if (v < 0) out.push(stair.turn === 0 ? { building, floor, stair: null } : on(floor, stair.turn, true));
      else out.push(stair.turn === turnsFrom(floor) - 1 ? { building, floor: floor + 1, stair: null } : on(floor, stair.turn + 1, true));
    }
    return out;
  }

  /** The lift that a spot of a floor is in, or null. */
  liftAt({ x, z, inside }: Spot): Core | null {
    if (!inside || inside.stair) return null;
    return this.frame.cores.find((c) => {
      const box = liftBox(c);
      return box !== null && serves(c, inside.floor) && offBox(c, box, x, z) < 0.01;
    }) ?? null;
  }
}

/** A climb that a way may lead over, and which way along it. */
export interface OpenClimb {
  climb: Climb;
  up: boolean;
  down: boolean;
}

/** What the person may walk on: the outside, and the houses that are known just now. */
export interface Ways {
  readonly outside: WalkMap;
  readonly doors: readonly Door[];
  /** A house that is known, or undefined. */
  house(building: number): House | undefined;
  /** The same, made when it is not known. Null for one that has no inside. */
  houseSteps(building: number): Steps<House | null>;
  /** Doors within so many metres of a spot. */
  doorsNear(x: number, z: number, within: number): Door[];
  /** The block that stands open over a spot of the ground, or null. */
  under(x: number, z: number): number | null;
  /** Doors to the street that somebody found locked, by the building's id and their place among its doors: a way goes by another where there is one. */
  readonly tried?: ReadonlySet<string>;
  /** The stairs that lead up out of stations onto platforms, those within so many metres of a spot. None where nobody says. */
  wellsNear?(x: number, z: number, within: number): WellAt[];
  /** The climbs that may be part of a way: what is open, set and hangs, and would hurt nobody. Asked for the houses that a way is about; without them only those from the ground onto roofs. */
  climbs?(houses: readonly House[]): readonly OpenClimb[];
  /** Climbs over what stands low in a street between two spots. */
  low?(from: { x: number; z: number }, to: { x: number; z: number }): readonly Climb[];
  /** Where one can walk on a roof. */
  roof?(roof: Roof): WalkMap | null;
  /** The platform out of doors that a spot of the upper level is on, or whose train it is in. Null for a bridge, and for stairs in the open. */
  platformAt?(x: number, z: number): number | null;
}

/** A stair out of a station's hall onto a platform: its building, which platform, on which floor it begins, and where its head is. */
export interface WellAt {
  building: number;
  platform: number;
  floor: number;
  x: number;
  z: number;
}
/** The stair of a known house that has its head there. */
export const wellAt = (house: House, { x, z }: Pick<WellAt, 'x' | 'z'>): Core | undefined => house.frame.cores.find((c) => isWell(c) && Math.hypot(...minus(at(c, longOf(c) - c.land / 2, 0), x, z)) < 0.3);
const minus = ([a, b]: readonly [number, number], x: number, z: number): [number, number] => [a - x, b - z];

/** The lift that somebody stands in, on a floor of a known house or on the platform that it goes up to. */
export function liftOn(ways: Ways, s: Spot): { building: number; core: Core } | null {
  if (s.inside) {
    const core = ways.house(s.inside.building)?.liftAt(s);
    return core ? { building: s.inside.building, core } : null;
  }
  if (s.level !== 1) return null;
  for (const { building } of ways.wellsNear?.(s.x, s.z, 24) ?? []) {
    const core = ways.house(building)?.frame.cores.find((c) => {
      const box = liftBox(c);
      return box !== null && isWell(c) && offBox(c, box, s.x, s.z) < 0.01;
    });
    if (core) return { building, core };
  }
  return null;
}

/**
 * Where somebody stands who comes up in a lift onto a platform: in its cabin, on the spot nearest to theirs that is free
 * there. The map out of doors is coarser than that of a hall, so not every spot of the one is free on the other.
 */
export function outOfLift(ways: Pick<Ways, 'outside'>, core: Omit<Core, 'id'>, { x, z }: { x: number; z: number }, radius: number): Spot {
  const box = liftBox(core);
  let [best, off] = [{ x, z }, isFree(ways.outside, x, z, radius, 1) || !box ? 0 : Infinity];
  if (box && off > 0) for (let u = box[0]; u <= box[2] + 1e-6; u += 0.05) for (let v = box[1]; v <= box[3] + 1e-6; v += 0.05) {
    const [px, pz] = at(core, u, v);
    const far = Math.hypot(px - x, pz - z);
    if (far < off && isFree(ways.outside, px, pz, radius, 1)) [best, off] = [{ x: px, z: pz }, far];
  }
  return { ...best, level: 1 };
}

/** The stairs of known houses whose head on a platform is right here. */
function headsAt(ways: Ways, x: number, z: number): Spot[] {
  const out: Spot[] = [];
  for (const { building } of ways.wellsNear?.(x, z, 3) ?? []) {
    const house = ways.house(building);
    for (const c of house?.frame.cores ?? []) {
      if (!isWell(c)) continue;
      const [u, v] = within(c, x, z);
      if (u > c.land + c.run - 0.05 && u < longOf(c) && Math.abs(v) < c.lane) out.push({ x, z, level: 0, inside: { building, floor: c.from, stair: { core: c.id, turn: 0, landing: false } } });
    }
  }
  return out;
}

/** Metres over the ground of any spot. */
export function heightIn(ways: Ways, s: Spot): number {
  return s.air ? (airHeight(s) as number) : s.inside ? (ways.house(s.inside.building)?.height(s) ?? 0) : heightAt(ways.outside, s);
}

const STRIDE = 0.1;
/** Somebody this near to a door may be on either side of it. */
const AT_DOOR = STOOP + 0.9;

/** The spots right here on every map that this one belongs to. */
function twins(ways: Ways, s: Spot): Spot[] {
  // Nobody steps off a roof, or off a wall.
  if (s.air) return [];
  if (!s.inside && s.level === 1) return headsAt(ways, s.x, s.z);
  if (!s.inside) {
    return ways.doorsNear(s.x, s.z, AT_DOOR).flatMap((d): Spot[] => {
      const floor = d.kind === 'ramp' ? RAMP_FLOOR : 0;
      const known = ways.house(d.building)?.known(floor);
      return known ? [{ x: s.x, z: s.z, level: 0, inside: { building: d.building, floor, stair: null } }] : [];
    });
  }
  const house = ways.house(s.inside.building);
  if (!house) return [];
  const out: Spot[] = house.besides(s).map((inside) => ({ x: s.x, z: s.z, level: 0, inside }));
  const own = s.inside.stair && house.frame.cores[s.inside.stair.core];
  if (own && isWell(own) && within(own, s.x, s.z)[0] > own.land + own.run - 0.05) out.push({ x: s.x, z: s.z, level: 1 });
  const { ramp } = house.frame;
  const goesOut = (d: Pick<Door, 'x' | 'z' | 'nx' | 'nz'>): boolean => (s.x - d.x) * d.nx + (s.z - d.z) * d.nz > 0.2 && Math.hypot(d.x - s.x, d.z - s.z) < AT_DOOR;
  if (ramp && s.inside.floor === RAMP_FLOOR && !s.inside.stair && goesOut(ramp.door)) out.push({ x: s.x, z: s.z, level: 0 });
  if (s.inside.floor === 0 && !s.inside.stair && house.frame.doors.some(goesOut)) out.push({ x: s.x, z: s.z, level: 0 });
  return out;
}

const mapAt = (ways: Ways, s: Spot): WalkMap | null => (s.air ? (s.air.roof ? (ways.roof?.(s.air.roof) ?? null) : null) : s.inside ? (ways.house(s.inside.building)?.mapOf(s.inside) ?? null) : ways.outside);

/** As `move`, and through doors, up stairs and down them. */
export function moveAbout(ways: Ways, from: Spot, dx: number, dz: number, radius: number): Spot {
  const strides = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STRIDE));
  const [sx, sz] = [dx / strides, dz / strides];
  let here = from;
  for (let n = 0; n < strides; n++) {
    const go = (s: Spot): { to: Spot; gone: number } | null => {
      const map = mapAt(ways, s);
      if (!map || (s !== here && !isFree(map, s.x, s.z, radius, s.level))) return null;
      const moved = move(map, s, sx, sz, radius);
      // The ground goes on under a block that stands open, but whoever is there is in it, where its columns and tables are.
      if (!s.inside && !s.air && s.level === 0 && ways.under(moved.x, moved.z) !== null && ways.under(s.x, s.z) === null) return null;
      return { to: { ...moved, ...(s.inside ? { inside: s.inside } : {}), ...(s.air ? { air: s.air } : {}) }, gone: (moved.x - s.x) * sx + (moved.z - s.z) * sz };
    };
    let best = go(here);
    const enough = (sx * sx + sz * sz) * 0.98;
    if (!best || best.gone < enough) {
      for (const other of twins(ways, here)) {
        const tried = go(other);
        if (tried && tried.gone > (best?.gone ?? 0) + 1e-6) best = tried;
      }
    }
    if (!best || best.gone <= 1e-9) {
      if (best) here = best.to;
      break;
    }
    here = best.to;
  }
  return here;
}

/** Where a stair is stepped onto from below, and from above, on the landing before it. Of escalators each way has a lane of its own. */
export const footOf = (c: Core): [x: number, z: number] => at(c, c.land * 0.42, -c.lane / 2);
export const headOf = (c: Core): [x: number, z: number] => (isStraight(c) ? at(c, longOf(c) - c.land * 0.42, isEscalator(c) ? c.lane / 2 : -c.lane / 2) : at(c, c.land * 0.42, c.lane / 2));
/** Where whoever came along a stair steps off it: at its head when they came up, at its foot when they came down. */
export const offOf = (c: Core, up: boolean): [x: number, z: number] => (isStraight(c) ? (up ? at(c, longOf(c) - c.land * 0.42, -c.lane / 2) : at(c, c.land * 0.42, isEscalator(c) ? c.lane / 2 : -c.lane / 2)) : up ? headOf(c) : footOf(c));

/** The spot so far inside a door to the street. */
export const behindDoor = (d: Pick<Door, 'x' | 'z' | 'nx' | 'nz'>, deep: number): { x: number; z: number } => ({ x: d.x - d.nx * deep, z: d.z - d.nz * deep });

export type { InnerDoor };
