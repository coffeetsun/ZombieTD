import type { Steps } from '../../core/steps.ts';
import type { Building } from '../place/shape.ts';
import type { Door } from './doors.ts';
import { type Ground, groundOf } from './room.ts';
import { offRamp, type Ramp } from './ramp.ts';
import type { Storey } from './storeys.ts';

/**
 * A stair, and beside it a lift, at the same spot on every floor from `from` to `to`. Its own way of counting: `u` goes
 * from its front into it and `v` across. First comes the landing of the floor, then two lanes side by side that both
 * climb: up on the lane at negative `v`, around on the landing at the back, and up again on the other.
 */
export interface Core {
  id: number;
  /** The middle of its front. */
  x: number;
  z: number;
  /** The way into it, in radians. */
  turn: number;
  /** Metres: how wide a lane is, how long its slope is seen from above, and how deep the landings are. */
  lane: number;
  run: number;
  land: number;
  /** The most that one flight climbs, in metres. A high storey goes around more than once. From `STRAIGHT` on see there. */
  climb: number;
  /** The side of the stair that the lift is on, or 0 without one. */
  lift: -1 | 0 | 1;
  /** The floors it serves, both included. */
  from: number;
  to: number;
  /** A house's stair stands in the room, with no walls of its own. */
  open: boolean;
}

/**
 * Stairs that go straight on, with both lanes side by side: one comes up at the other end of the box, and the floor
 * before both ends is free. `climb` says so, because the stairs of a building that somebody was in are kept in the save,
 * whose shape has no other place for it: from `STRAIGHT` on it is such a stair and from `MOVING` on a pair of
 * escalators, up on the lane at negative `v` and down on the other. What is over that is how many metres it climbs when
 * no storey says so: such a one leads out of a station's hall onto the platform over it, and `to` is then no storey.
 */
export const [STRAIGHT, MOVING] = [100, 200] as const;
export const isStraight = (c: Pick<Core, 'climb'>): boolean => c.climb >= STRAIGHT;
export const isEscalator = (c: Pick<Core, 'climb'>): boolean => c.climb >= MOVING;
/** Whether it leads up onto a platform, which is out of doors. */
export const isWell = (c: Pick<Core, 'climb'>): boolean => isStraight(c) && c.climb % STRAIGHT > 1e-6;
/** Whether it stands on this floor. A stair up to a platform does so only where it begins. */
export const serves = (c: Pick<Core, 'climb' | 'from' | 'to'>, floor: number): boolean => c.from <= floor && (isWell(c) ? floor === c.from : c.to >= floor);
/**
 * The stairs of a building for those who only go from floor to floor: none of them leads up to a platform. They are still
 * in the list where they were, because they stand in the hall, and are known by their numbers.
 */
export const betweenFloors = <T extends Core>(cores: readonly T[]): readonly T[] => (cores.some(isWell) ? cores.map((c) => (isWell(c) ? { ...c, to: c.from } : c)) : cores);
/** What a stair climbs from a storey of this height. */
export const riseOf = (c: Pick<Core, 'climb'>, storey: number): number => (isWell(c) ? c.climb % STRAIGHT : storey);

/** Metres. */
export const OUTER = 0.3;
export const INNER = 0.15;
export const LIFT = 1.6;
/** From a storey this high a stair goes around twice, with this much room over each turn. */
const TWICE = 4.4;
const FLIGHT = 1.2;
/** The room in front of a stair that a corridor runs through. */
const APRON = 1.6;
/** How far a stair stays from a door, and in a building too small for that. */
const [FROM_DOOR, FROM_DOOR_AT_LEAST] = [1.5, 0.8];
/** Half the width of the way that a fire engine needs. */
const DRIVE_HALF = 1.65;
const MOST = 6;
/** Nobody walks further than about 40 m to a stair: as the crow flies this far. */
const FAR = 30;
const [FIRST_AREA, EACH_AREA] = [600, 900];
/** Below this many square metres a stair goes into whatever corner leaves the best room. */
export const SMALL = 160;
const LIFTS_FROM = 5;
/** Spots looked at after the first good one. */
const ENOUGH = 600;
const HOUSE = 3;

/** One way to build a stair. `slope` is metres along for each metre up. */
interface Make {
  lane: number;
  land: number;
  slope: number;
  lift: boolean;
  open: boolean;
}
const PROPER = { lane: FLIGHT, land: 1.2, slope: 1.6 };
const TIGHT = { lane: 0.95, land: 0.95, slope: 1.2 };
/** Where a true stair cannot stand, a steep one does. */
const STEEP = { lane: 0.8, land: 0.8, slope: 0.9 };
const LADDER = { lane: 0.7, land: 0.7, slope: 0.55 };

export const at = ({ x, z, turn }: Pick<Core, 'x' | 'z' | 'turn'>, u: number, v: number): [x: number, z: number] => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [x + u * c - v * s, z + u * s + v * c];
};
/** Where a spot is as the core counts. */
export const within = ({ x, z, turn }: Pick<Core, 'x' | 'z' | 'turn'>, px: number, pz: number): [u: number, v: number] => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [(px - x) * c + (pz - z) * s, (pz - z) * c - (px - x) * s];
};

export type Box = [u0: number, v0: number, u1: number, v1: number];
export const longOf = (c: Pick<Core, 'run' | 'land'>): number => c.run + c.land * 2;
export const stairBox = (c: Pick<Core, 'run' | 'land' | 'lane'>): Box => [0, -c.lane, longOf(c), c.lane];
/** Where the steps are: nobody stands there on a floor, and there is a hole in the floor that they come up through. */
export const stepsBox = (c: Pick<Core, 'run' | 'land' | 'lane' | 'climb'>): Box => [c.land, -c.lane, isStraight(c) ? c.land + c.run : longOf(c), c.lane];
/** The inside of the lift. */
export const liftBox = (c: Pick<Core, 'lift' | 'lane'>): Box | null => {
  if (c.lift === 0) return null;
  const near = c.lane + INNER;
  return c.lift > 0 ? [0, near, LIFT, near + LIFT] : [0, -near - LIFT, LIFT, -near];
};
export const corners = (c: Pick<Core, 'x' | 'z' | 'turn'>, [u0, v0, u1, v1]: Box, grow = 0): [x: number, z: number][] => [at(c, u0 - grow, v0 - grow), at(c, u1 + grow, v0 - grow), at(c, u1 + grow, v1 + grow), at(c, u0 - grow, v1 + grow)];

/** How often a stair goes around between two floors. */
export const turnsOf = (c: Pick<Core, 'climb'>, height: number): number => isStraight(c) ? 1 : Math.max(1, Math.ceil(height / (2 * c.climb) - 1e-6));

/** How far a spot is from a box of a core, 0 inside it. */
export function offBox(c: Pick<Core, 'x' | 'z' | 'turn'>, [u0, v0, u1, v1]: Box, x: number, z: number): number {
  const [u, v] = within(c, x, z);
  return Math.hypot(Math.max(u0 - u, 0, u - u1), Math.max(v0 - v, 0, v - v1));
}

/** How many stairs a piece of floor of this size asks for. */
const wantedFor = (size: number): number => Math.min(MOST, 1 + Math.max(0, Math.ceil((size - FIRST_AREA) / EACH_AREA)));

const STOP = { done: 0, total: 1 };

type Tried = Omit<Core, 'id' | 'from' | 'to'>;

/** The free floor of a small shape in squares, for asking what a stair would cut off. */
class Squares {
  private readonly ground: Ground;
  private readonly cell = 0.25;
  private readonly wide: number;
  private readonly tall: number;
  private readonly free: Uint8Array;
  readonly count: number;

  constructor(ground: Ground) {
    this.ground = ground;
    const [u0, v0, u1, v1] = ground.box;
    this.wide = Math.ceil((u1 - u0) / this.cell);
    this.tall = Math.ceil((v1 - v0) / this.cell);
    this.free = new Uint8Array(this.wide * this.tall);
    let count = 0;
    for (let i = 0; i < this.free.length; i++) {
      const [x, z] = this.middle(i);
      if (ground.has(x, z) && ground.off(x, z) >= OUTER + 0.28) count += this.free[i] = 1;
    }
    this.count = count;
  }

  private middle(i: number): [x: number, z: number] {
    const [u0, v0] = this.ground.box;
    return this.ground.fromOwn(u0 + ((i % this.wide) + 0.5) * this.cell, v0 + (Math.floor(i / this.wide) + 0.5) * this.cell);
  }

  private near(x: number, z: number, has: (i: number) => boolean): number {
    const [u, v] = this.ground.toOwn(x, z);
    const [col, row] = [Math.floor((u - this.ground.box[0]) / this.cell), Math.floor((v - this.ground.box[1]) / this.cell)];
    for (let k = 0; k <= 3; k++) {
      for (let r = row - k; r <= row + k; r++) {
        for (let c = col - k; c <= col + k; c++) {
          if (c < 0 || r < 0 || c >= this.wide || r >= this.tall || Math.max(Math.abs(c - col), Math.abs(r - row)) !== k) continue;
          if (has(r * this.wide + c)) return r * this.wide + c;
        }
      }
    }
    return -1;
  }

  /** The share of what is left of the floor that can be walked to from the stair, and how much is left. Null when a door is cut off. */
  around(core: Tried, doors: readonly Door[]): { reached: number; left: number } | null {
    const wall = core.open ? 0.02 : INNER;
    const lanes: Box = [core.land, -core.lane, longOf(core), core.lane];
    const lift = liftBox(core);
    const shut = (i: number): boolean => {
      const [x, z] = this.middle(i);
      if (offBox(core, lanes, x, z) < 0.28 + wall) return true;
      return lift !== null && offBox(core, lift, x, z) < 0.28 + INNER;
    };
    const state = new Uint8Array(this.free.length);
    let left = 0;
    for (let i = 0; i < state.length; i++) if (this.free[i] && !shut(i)) left += state[i] = 1;
    const first = this.near(...at(core, core.land / 2, 0), (i) => state[i] === 1);
    if (first < 0) return null;
    const queue = [first];
    state[first] = 2;
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head] as number;
      const col = i % this.wide;
      for (const next of [col > 0 ? i - 1 : -1, col < this.wide - 1 ? i + 1 : -1, i - this.wide, i + this.wide]) {
        if (state[next] !== 1) continue;
        state[next] = 2;
        queue.push(next);
      }
    }
    // The lift opens to the front, unless the landing is deep enough for its door.
    if (lift && core.land < 1.1 && this.near(...at(core, -0.6, core.lift * (core.lane + INNER + LIFT / 2)), (i) => state[i] === 2) < 0) return null;
    for (const d of doors) if (this.near(d.x - d.nx * 0.9, d.z - d.nz * 0.9, (i) => state[i] === 2) < 0) return null;
    return { reached: queue.length / Math.max(1, left), left: left / Math.max(1, this.count) };
  }
}

const squares = new WeakMap<Ground, Squares>();
const squaresOf = (g: Ground): Squares => {
  const known = squares.get(g) ?? new Squares(g);
  squares.set(g, known);
  return known;
};

/** Every spot worth trying for a stair inside a shape, against its walls first of all. */
function* spotsFor(g: Ground, size: Pick<Tried, 'lane' | 'run' | 'land' | 'climb' | 'open'>, sides: readonly Core['lift'][], step: number): Generator<Tried> {
  for (const lift of sides) {
    for (let quarter = 0; quarter < 4; quarter++) {
      const turn = g.turn + (quarter * Math.PI) / 2;
      const none = { x: 0, z: 0, turn };
      const own = [stairBox(size), liftBox({ lift, lane: size.lane })].flatMap((b) => (b ? corners(none, b).map((p) => g.toOwn(...p)) : []));
      const [us, vs] = [own.map((p) => p[0]), own.map((p) => p[1])];
      const [u0, u1] = [g.box[0] + OUTER - Math.min(...us), g.box[2] - OUTER - Math.max(...us)];
      const [v0, v1] = [g.box[1] + OUTER - Math.min(...vs), g.box[3] - OUTER - Math.max(...vs)];
      if (u1 < u0 - 1e-6 || v1 < v0 - 1e-6) continue;
      const [nu, nv] = [Math.max(1, Math.ceil((u1 - u0) / step)), Math.max(1, Math.ceil((v1 - v0) / step))];
      for (let i = 0; i <= nu; i++) {
        for (let k = 0; k <= nv; k++) {
          const [x, z] = g.fromOwn(u0 + ((u1 - u0) * i) / nu, v0 + ((v1 - v0) * k) / nv);
          yield { x, z, turn, lift, lane: size.lane, run: size.run, land: size.land, climb: size.climb, open: size.open };
        }
      }
    }
  }
}

const fitsIn = (g: Ground, t: Tried, apron = 0): boolean => {
  // A hair less than the thickness of the wall, so that one built right against it fits.
  const grow = OUTER - 0.02;
  const lift = liftBox(t);
  if (!g.holds(corners(t, stairBox(t), grow)) || (lift && !g.holds(corners(t, lift, grow)))) return false;
  if (apron === 0) return true;
  const [v0, v1] = lift ? [Math.min(-t.lane, lift[1]), Math.max(t.lane, lift[3])] : [-t.lane, t.lane];
  return g.holds(corners(t, [-apron, v0, 0, v1], 0.1));
};

/** Places stairs from the top down: whatever stands high up needs a way to the ground. */
class Mason {
  readonly cores: Core[] = [];
  private readonly storeys: readonly Storey[];
  private readonly doors: readonly Door[];
  /** Where an engine drives in and stands, or cars come off a ramp: spots on the middle line. */
  private readonly drives: readonly (readonly [x: number, z: number])[];
  private readonly house: boolean;
  private readonly makes: readonly Make[];
  private readonly runs = new Map<Make, { run: number; climb: number }>();

  private readonly banned: readonly Core[];

  /** Stairs that stand already: those of a hall up to its platforms, and escalators. The others stay clear of them, and are as many as without them. */
  private readonly fixed: readonly Core[];

  constructor(b: Building, storeys: readonly Storey[], doors: readonly Door[], banned: readonly Core[], ramp: Ramp | null, fixed: readonly Core[]) {
    this.fixed = fixed;
    this.banned = banned;
    this.storeys = storeys;
    this.doors = doors;
    this.drives = b.kind === 'police_fire' ? doors.filter((d) => d.kind === 'bay').flatMap((d) => Array.from({ length: 9 }, (_, i): [number, number] => [d.x - d.nx * i * 0.8, d.z - d.nz * i * 0.8])) : ramp ? offRamp(ramp) : [];
    const above = storeys.filter((s) => s.floor >= 0).length;
    this.house = b.kind === 'house' && above <= HOUSE;
    const lift = above >= LIFTS_FROM;
    this.makes = this.house
      ? [PROPER, TIGHT, STEEP, LADDER].map((m) => ({ ...m, lift: false, open: true }))
      : [
          { ...PROPER, lift, open: false },
          { ...TIGHT, lift, open: false },
          { ...STEEP, lift, open: true },
          ...(lift ? [{ ...PROPER, lift: false, open: false }, { ...STEEP, lift: false, open: true }] : []),
          { ...LADDER, lift: false, open: true },
        ];
    for (const m of this.makes) {
      // The top storey is climbed to, not from.
      const climbs = storeys.slice(0, -1).map((s) => s.height / 2 / (s.height < TWICE ? 1 : Math.floor(s.height / (TWICE / 2))));
      const climb = Math.max(1, ...climbs);
      this.runs.set(m, { climb, run: Math.ceil(climb * m.slope * 20 - 1e-6) / 20 });
    }
  }

  /** The cores that a piece of floor has. */
  private on(storey: number, g: Ground): Core[] {
    const { floor } = this.storeys[storey] as Storey;
    // Stairs of a hall below ground count as any other. Those to a platform lead nowhere else, and escalators take the place of none.
    return [...this.cores, ...this.fixed.filter((c) => !isWell(c) && !isEscalator(c))].filter((c) => c.from <= floor && c.to >= floor && g.has(...at(c, c.land / 2, 0)));
  }

  /** How many storeys further down a stair at this spot goes on. */
  private down(storey: number, t: Tried): number {
    const known = this.fits;
    known.clear();
    let i = storey - 1;
    for (; i >= 0; i--) {
      const { shapes, floor } = this.storeys[i] as Storey;
      const ok = shapes.some((s) => {
        const was = known.get(groundOf(s)) ?? fitsIn(groundOf(s), t);
        known.set(groundOf(s), was);
        return was;
      });
      if (!ok || (floor === 0 && !this.clearOfDoors(t))) break;
    }
    return storey - 1 - i;
  }

  private readonly fits = new Map<Ground, boolean>();
  private room = FROM_DOOR;

  private clearOfDoors(t: Tried): boolean {
    const lift = liftBox(t);
    // Somebody may come in right onto the landing, but not into the side of a stair.
    const stair = this.room < FROM_DOOR ? ([t.land, -t.lane, longOf(t), t.lane] as const) : stairBox(t);
    const off = (x: number, z: number): number => Math.min(offBox(t, [...stair], x, z), lift === null ? Infinity : offBox(t, lift, x, z));
    if (this.room === FROM_DOOR && this.drives.some(([x, z]) => off(x, z) < DRIVE_HALF)) return false;
    return this.doors.every((d) => off(d.x, d.z) >= this.room);
  }

  /** Never in the way of a stair that is there. */
  private apart(storey: number, t: Tried, down: number): boolean {
    const [low, high] = [(this.storeys[storey - down] as Storey).floor, (this.storeys[storey] as Storey).floor];
    const boxes = (c: Tried): Box[] => [stairBox(c), liftBox(c)].filter((b) => b !== null);
    return [...this.cores, ...this.fixed].every((c) => c.from > high || c.to < low || boxes(t).every((b) => {
      const [u0, v0, u1, v1] = b;
      const spots = [at(t, (u0 + u1) / 2, (v0 + v1) / 2), ...corners(t, b), at(t, (u0 + u1) / 2, v0), at(t, (u0 + u1) / 2, v1)];
      const near = isStraight(c) ? 1.6 : 2.4;
      return spots.every((p) => boxes(c).every((o) => offBox(c, o, ...p) > near)) && (!isStraight(c) || boxes(c).every((o) => corners(c, o).every((p) => offBox(t, b, ...p) > near)));
    }));
  }

  private keep(storey: number, t: Tried, down: number): Core {
    const core: Core = { id: this.cores.length, ...t, from: (this.storeys[storey - down] as Storey).floor, to: (this.storeys[storey] as Storey).floor };
    this.cores.push(core);
    return core;
  }

  *run(): Steps<Core[]> {
    for (let i = this.storeys.length - 1; i >= 0; i--) {
      const { shapes, floor } = this.storeys[i] as Storey;
      for (const shape of shapes) {
        const g = groundOf(shape);
        const have = (): Core[] => this.on(i, g);
        yield STOP;
        if (i > 0 && !have().some((c) => c.from < floor)) yield* this.add(i, g);
        if (this.house || this.storeys.length === 1) continue;
        const has = have().length;
        const wanted = wantedFor(g.size);
        // Where there was no room for one more on a floor above, there is none on the same floor below.
        if (has >= MOST || (has === 0 && i > 0) || this.full.get(g) === has) continue;
        const spots = g.spots(150);
        const far = (): boolean => spots.some(([x, z]) => have().every((c) => Math.hypot(c.x - x, c.z - z) > FAR));
        for (let n = has; n < wanted || (n < MOST && far()); n++) {
          if (i === 0 ? yield* this.addUp(g, spots) : yield* this.addWide(i, g, spots)) continue;
          this.full.set(g, n);
          break;
        }
      }
    }
    return this.cores;
  }

  /** The way down from a piece of floor. */
  private *add(storey: number, g: Ground): Steps<boolean> {
    if (g.size > SMALL && !this.house && (yield* this.addWide(storey, g, []))) return true;
    // Down to the street if there is any way at all, however steep. Else as far as it goes.
    for (const whole of [true, false]) for (const room of [FROM_DOOR, FROM_DOOR_AT_LEAST]) if (yield* this.addSmall(storey, g, room, whole)) return true;
    return false;
  }

  private readonly full = new Map<Ground, number>();

  /** The lowest storey may ask for more than the ones above it. Those go up as far as they fit. */
  private *addUp(g: Ground, spots: readonly [number, number][]): Steps<boolean> {
    let top = 0;
    for (; top + 1 < this.storeys.length; top++) if (!(this.storeys[top + 1] as Storey).shapes.some((s) => s === g.shape)) break;
    return top > 0 && (yield* this.addWide(top, g, spots));
  }

  private *addWide(storey: number, g: Ground, spots: readonly [number, number][]): Steps<boolean> {
    const { floor } = this.storeys[storey] as Storey;
    const others = this.on(storey, g);
    const all = spots.length > 0 ? spots : g.spots(150);
    yield STOP;
    const [make] = this.makes;
    if (!make) return false;
    // Toward the middle of whatever is far from the stairs there are.
    const share = Math.max(1, wantedFor(g.size));
    const goal = middleOf(all, others.map((c) => [c.x, c.z]), share);
    const size = { ...make, ...(this.runs.get(make) as { run: number; climb: number }) };
    let best: { t: Tried; down: number; cost: number } | null = null;
    const step = Math.max(0.5, Math.sqrt(g.size) / 40);
    const tries: { t: Tried; rough: number }[] = [];
    for (const t of spotsFor(g, size, make.lift ? [1, -1] : [0], step)) {
      const [fx, fz] = at(t, -0.8, 0);
      if (tries.push({ t, rough: Math.hypot(fx - goal[0], fz - goal[1]) }) % 1500 === 0) yield STOP;
    }
    tries.sort((a, b) => a.rough - b.rough);
    /** Looked at since one was found. */
    let since = 0;
    for (const [n, { t, rough }] of tries.entries()) {
      if (n % 8 === 0) yield STOP;
      if (best && (rough - 6 >= best.cost || since++ > ENOUGH)) break;
      if (!fitsIn(g, t, APRON) || (floor === 0 && !this.clearOfDoors(t))) continue;
      const down = this.down(storey, t);
      if (down === 0) continue;
      const cost = rough + (storey - down) * 25 + awkward(g, t) - (others.some((c) => inLine(c, t)) ? 6 : 0);
      if ((best === null || cost < best.cost - 1e-6) && this.apart(storey, t, down)) best = { t, down, cost };
    }
    if (!best) return false;
    this.keep(storey, best.t, best.down);
    return true;
  }

  /** In a corner, where it leaves the best room, and never in the way from a door. */
  private *addSmall(storey: number, g: Ground, room: number, whole: boolean): Steps<boolean> {
    this.room = room;
    const done = yield* this.tryAll(storey, g, whole);
    this.room = FROM_DOOR;
    return done;
  }

  private *tryAll(storey: number, g: Ground, whole: boolean): Steps<boolean> {
    const { floor } = this.storeys[storey] as Storey;
    let n = 0;
    let fallback: { t: Tried; down: number } | null = null;
    for (const make of this.makes) {
      const size = { ...make, ...(this.runs.get(make) as { run: number; climb: number }) };
      const found: { t: Tried; down: number; cost: number }[] = [];
      for (const t of spotsFor(g, size, make.lift ? [1, -1] : [0], g.size < 60 ? 0.25 : g.size < 200 ? 0.5 : 1)) {
        if (n++ % 25 === 0) yield STOP;
        if (this.banned.some((c) => c.lane === t.lane && c.lift === t.lift && Math.abs(c.turn - t.turn) < 0.01 && Math.hypot(c.x - t.x, c.z - t.z) < 0.6)) continue;
        if (!fitsIn(g, t) || (floor === 0 && !this.clearOfDoors(t))) continue;
        const down = this.down(storey, t);
        if (down === 0 || (whole && (this.storeys[storey - down] as Storey).floor > 0)) continue;
        const long = longOf(t);
        const against = [at(t, long, 0), at(t, long / 2, -t.lane), at(t, long / 2, t.lane)].filter((p) => g.off(...p) < OUTER + 0.1).length;
        const door = Math.min(20, ...this.doors.map((d) => Math.hypot(...minus(at(t, 0, 0), [d.x, d.z]))));
        found.push({ t, down, cost: (storey - down) * 100 - Math.min(against, 2) * 8 - door * 0.5 - Math.min(4, g.off(t.x, t.z)) });
      }
      found.sort((a, b) => a.cost - b.cost);
      const sound = squaresOf(g);
      // One that shuts nothing off, or hardly anything. In a narrow building that is at one of its ends.
      const last = found.length > 240 ? found.filter((_, i) => i % Math.ceil(found.length / 120) === 0) : [];
      let good: { t: Tried; down: number } | null = null;
      for (const { t, down } of [...found.slice(0, 120), ...last]) {
        yield STOP;
        const low = this.storeys[storey - down] as Storey;
        const doors = low.floor <= 0 && floor >= 0 ? this.doors : [];
        const own = this.storeys.find((s) => s.floor === 0)?.shapes.map(groundOf).find((o) => o.has(...at(t, t.land / 2, 0)));
        const here = sound.around(t, floor === 0 ? this.doorsOn(g) : []);
        if (!here) continue;
        const ground = doors.length > 0 && own && own.size <= SMALL * 3 ? squaresOf(own).around(t, this.doorsOn(own)) : here;
        if (!ground || !this.apart(storey, t, down)) continue;
        fallback ??= { t, down };
        if (Math.min(here.left, ground.left) < 0.3 || Math.min(here.reached, ground.reached) < 0.8) continue;
        good ??= { t, down };
        if (Math.min(here.reached, ground.reached) < 0.96) continue;
        good = { t, down };
        break;
      }
      if (good) {
        this.keep(storey, good.t, good.down);
        return true;
      }
    }
    if (!fallback) return false;
    this.keep(storey, fallback.t, fallback.down);
    return true;
  }

  private doorsOn(g: Ground): Door[] {
    return this.doors.filter((d) => g.has(d.x - d.nx * 0.4, d.z - d.nz * 0.4));
  }
}

const minus = (a: readonly [number, number], b: readonly [number, number]): [number, number] => [a[0] - b[0], a[1] - b[1]];

/** Whether one corridor runs past both. */
function inLine(a: Pick<Core, 'x' | 'z' | 'turn'>, b: Pick<Core, 'x' | 'z' | 'turn'>): boolean {
  const [u] = within(a, b.x, b.z);
  const same = Math.cos(a.turn - b.turn);
  return same > 0.99 ? Math.abs(u) < 0.3 : same < -0.99 ? Math.abs(u + APRON) < 0.3 : false;
}

/** Strips of floor too narrow for a room, in front of a stair or behind it, cost metres. */
function awkward(g: Ground, t: Tried): number {
  const look = (u: number, way: number): number => {
    let far = 0;
    while (far < 4 && g.has(...at(t, u + way * (far + 0.25), 0))) far += 0.25;
    return far;
  };
  const [behind, ahead] = [look(longOf(t), 1), look(-APRON, -1)];
  return (behind > 0.5 && behind < 2.6 ? 6 : 0) + (ahead > 0.5 && ahead < 2.6 ? 4 : 0);
}

/** The middle of the spots that are nearest to none of the stairs there are: of so many shares, the furthest from them all. */
function middleOf(spots: readonly [number, number][], taken: readonly [number, number][], shares: number): [number, number] {
  const free = Math.max(1, shares - taken.length);
  let middles: [number, number][] = [];
  const off = (p: readonly [number, number], list: readonly [number, number][]): number => list.reduce((m, q) => Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1])), Infinity);
  for (let k = 0; k < free; k++) {
    let best = spots[0] ?? [0, 0];
    let most = -1;
    if (k === 0 && taken.length === 0) {
      // The first is as far as can be from the middle, so that the shares lie along the building.
      const mean: [number, number] = [spots.reduce((s, p) => s + p[0], 0) / spots.length, spots.reduce((s, p) => s + p[1], 0) / spots.length];
      for (const p of spots) if (off(p, [mean]) > most) [best, most] = [p, off(p, [mean])];
    } else for (const p of spots) if (off(p, [...taken, ...middles]) > most) [best, most] = [p, off(p, [...taken, ...middles])];
    middles.push([best[0], best[1]]);
  }
  for (let turn = 0; turn < 8; turn++) {
    const sums = middles.map(() => [0, 0, 0] as [number, number, number]);
    for (const p of spots) {
      let [own, near] = [-1, off(p, taken)];
      middles.forEach((m, i) => {
        const d = Math.hypot(p[0] - m[0], p[1] - m[1]);
        if (d < near) [own, near] = [i, d];
      });
      const sum = sums[own];
      if (sum) [sum[0], sum[1], sum[2]] = [sum[0] + p[0], sum[1] + p[1], sum[2] + 1];
    }
    middles = middles.map((m, i) => {
      const [x, z, n] = sums[i] as [number, number, number];
      return n > 0 ? [x / n, z / n] : m;
    });
  }
  // The one nearest to any spot of floor: in a ring the middle is a yard.
  return middles[0] ?? [0, 0];
}

/** `banned` are stairs that turned out to stand in the way, and `fixed` those that are placed already: they come last. */
export function* placeCores(b: Building, storeys: readonly Storey[], doors: readonly Door[], banned: readonly Core[] = [], ramp: Ramp | null = null, fixed: readonly Omit<Core, 'id'>[] = []): Steps<Core[]> {
  const stand = fixed.map((c, i): Core => ({ ...c, id: -1 - i }));
  return [...(yield* new Mason(b, storeys, doors, banned, ramp, stand).run()), ...stand];
}
