import { runAll, type Steps } from '../../core/steps.ts';
import { heightAt, type Inside, type Spot } from '../city/levels.ts';
import { FLOOR } from '../city/mesh.ts';
import { isFree, move, type WalkMap } from '../city/walk.ts';
import { at, type Core, liftBox, offBox, within } from './cores.ts';
import type { Door } from './doors.ts';
import { heightOnStair, landingWalk, stairWalk, STOOP, turnHeight } from './floorWalk.ts';
import type { Frame } from './frame.ts';
import { type Filling, fillingOf, type Placed } from './furnish.ts';
import { isLarge } from './halls.ts';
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
    if (near && isLarge(plan)) while (stuff.filling && stuff.filling.nearest(near) < AROUND) yield* stuff.filling.next(near);
    else yield* this.fill(stuff);
    this.plans.set(floor, plan);
    return plan;
  }

  /** All that is still to come. */
  private *fill(stuff: Stuff, near?: { x: number; z: number }): Steps<void> {
    while (stuff.filling && !stuff.filling.done) {
      if (near && stuff.filling.nearest(near) === Infinity) return;
      yield* stuff.filling.next(near);
      if (near) break;
    }
    const { filling } = stuff;
    if (!filling?.done) return;
    const { placed, map } = yield* filling.close();
    if (stuff.filling) [stuff.placed, stuff.map, stuff.filling] = [placed, map, null];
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
    if (stuff) yield* this.fill(stuff, near);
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

  /** The floor that is looked at from there: halfway up a stair it is the next one. */
  looksAt({ x, z, inside }: Spot): number {
    if (!inside) return 0;
    const storey = this.storey(inside.floor);
    if (!inside.stair || !storey) return inside.floor;
    return this.height({ x, z, level: 0, inside }) - storey.base - FLOOR > storey.height / 2 + 1e-6 ? inside.floor + 1 : inside.floor;
  }

  /** Everywhere else that a spot belongs to: a landing is part of a floor and of its stairs. */
  besides({ x, z, inside }: Spot): Inside[] {
    if (!inside) return [];
    const { building, floor, stair } = inside;
    const out: Inside[] = [];
    const cores = stair ? [this.frame.cores[stair.core] as Core] : this.frame.cores.filter((c) => c.from <= floor && c.to >= floor);
    for (const c of cores) {
      const [u, v] = within(c, x, z);
      if (u < 0 || u > c.land + 0.05 || Math.abs(v) > c.lane) continue;
      const on = (f: number, turn: number, landing = false): Inside => ({ building, floor: f, stair: { core: c.id, turn, landing } });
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
      return box !== null && c.from <= inside.floor && c.to >= inside.floor && offBox(c, box, x, z) < 0.01;
    }) ?? null;
  }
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
}

/** Metres over the ground of any spot. */
export function heightIn(ways: Ways, s: Spot): number {
  return s.inside ? (ways.house(s.inside.building)?.height(s) ?? 0) : heightAt(ways.outside, s);
}

const STRIDE = 0.1;
/** Somebody this near to a door may be on either side of it. */
const AT_DOOR = STOOP + 0.9;

/** The spots right here on every map that this one belongs to. */
function twins(ways: Ways, s: Spot): Spot[] {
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
  const { ramp } = house.frame;
  const goesOut = (d: Pick<Door, 'x' | 'z' | 'nx' | 'nz'>): boolean => (s.x - d.x) * d.nx + (s.z - d.z) * d.nz > 0.2 && Math.hypot(d.x - s.x, d.z - s.z) < AT_DOOR;
  if (ramp && s.inside.floor === RAMP_FLOOR && !s.inside.stair && goesOut(ramp.door)) out.push({ x: s.x, z: s.z, level: 0 });
  if (s.inside.floor === 0 && !s.inside.stair && house.frame.doors.some(goesOut)) out.push({ x: s.x, z: s.z, level: 0 });
  return out;
}

const mapAt = (ways: Ways, s: Spot): WalkMap | null => (s.inside ? (ways.house(s.inside.building)?.mapOf(s.inside) ?? null) : ways.outside);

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
      if (!s.inside && s.level === 0 && ways.under(moved.x, moved.z) !== null && ways.under(s.x, s.z) === null) return null;
      return { to: { ...moved, ...(s.inside ? { inside: s.inside } : {}) }, gone: (moved.x - s.x) * sx + (moved.z - s.z) * sz };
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

/** Where a stair is stepped onto and off, on the landing before it. */
export const footOf = (c: Core): [x: number, z: number] => at(c, c.land * 0.42, -c.lane / 2);
export const headOf = (c: Core): [x: number, z: number] => at(c, c.land * 0.42, c.lane / 2);

/** The spot so far inside a door to the street. */
export const behindDoor = (d: Pick<Door, 'x' | 'z' | 'nx' | 'nz'>, deep: number): { x: number; z: number } => ({ x: d.x - d.nx * deep, z: d.z - d.nz * deep });

export type { InnerDoor };
