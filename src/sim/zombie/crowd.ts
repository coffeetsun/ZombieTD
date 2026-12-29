import { type HoldKind, holdOf } from '../../content/holds.ts';
import type { Part } from '../../content/people.ts';
import { APPEARS_FROM, APPEARS_INSIDE, BEATS, BODY, CALLED_AGAIN, CLIMBS, COMES, FALLS, HOLD, LIGHTS, LURCH, MIND, MUFFLED, NEAR, NOISES, type NoiseKind, PACE, PACES, PRESS, RESTLESS, STAGGERS, STRAYS, TAKES_SO_MUCH } from '../../content/zombies.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import { type Core, isWell } from '../building/cores.ts';
import { type Door, outsideOf } from '../building/doors.ts';
import type { Frame } from '../building/frame.ts';
import type { Placed } from '../building/furnish.ts';
import { footOf, headOf, heightIn, type House, wellAt, type Ways } from '../building/house.ts';
import type { FloorPlan } from '../building/plan.ts';
import { climb } from '../building/route.ts';
import { TURNED_CLIMB } from '../../content/climbing.ts';
import { type Climb, isAloft, longOf, onClimb } from '../climb/climb.ts';
import { closedBy, type DoorStates, type HungDoor, shutOn, type Stories } from '../building/shutting.ts';
import { heightAt, type Spot } from '../city/levels.ts';
import { carAt, type Train } from '../city/trains.ts';
import { indexAt, isFree, room, type WalkMap } from '../city/walk.ts';
import type { Hit } from '../fight/blow.ts';
import { Dead, type KeptDead } from '../outbreak/dead.ts';
import { BELOW_GROUND, type Found, floorNameOf, floorsOf, inStreet, inTrain, onFloor, stretchName, trainName } from '../outbreak/gather.ts';
import { homeAt, type KnownHomes, livedOn } from '../outbreak/homes.ts';
import type { Spread } from '../outbreak/spread.ts';
import { lookFor } from '../person/crowd.ts';
import type { Look } from '../person/look.ts';
import { type Act, type Body, isDown, type Origin, shownAt, type State, type Who } from './body.ts';
import { coverInside } from './cover.ts';
import { type Field, fieldSteps, type Source } from './field.ts';
import { type Air, carries, type Cover, isHeard, isSeen, type Noise, notices, type Shown } from './senses.ts';

/**
 * The turned near the person, each with a place and a state: taken out of the counts of the outbreak as the person
 * comes near, and put back as they go. They hear, see, follow, crowd and beat on doors by the numbers in
 * `src/content/zombies.ts`. Whoever reaches the person draws back, lurches and holds on. What that does to the person, and
 * what the person does about it, is `src/sim/fight/fight.ts`: here is only what becomes of the turned.
 */

/** A floor that is there, with the doors on it that can be shut. */
export interface HeldFloor {
  building: number;
  floor: number;
  plan: FloorPlan;
  frame: Frame;
  things: readonly Placed[];
  doors: readonly HungDoor[];
  /** What happened there, as it was when the floor was made. */
  stories: Stories;
}

/** What the crowd is told of the world. */
export interface Surroundings {
  ways: Ways;
  spread: Spread;
  doors: DoorStates;
  /** Homes that the person has been in. */
  homes: KnownHomes;
  /** What hides people out of doors. */
  outside: Cover;
  /** The doors of the trains that stand in the open, the same list as long as they are the same. Left out where there are none. */
  trainDoors?(): readonly HungDoor[];
  /** Whether a spot on the upper level out of doors is in a train. Left out where there are none. */
  inTrain?(at: { x: number; z: number }): boolean;
  /** Where a train of the counts is by now, when somebody drove it. */
  trainNow?(id: string): Train | undefined;
  /** The panes of a building at street level that are open or broken, each as the way through it: its lower end is in the street. Left out where nobody knows of any. */
  sills?(building: number): readonly Climb[];
  floors(): readonly HeldFloor[];
  air(): Air;
  /** Nobody gets this look. */
  player(): Look;
}

/** The person as they are seen and heard. */
export interface Someone {
  at: Spot;
  /** Metres a second. */
  speed: number;
  crouched: boolean;
  /** The way they look, one metre long. Left out by whoever does not care: then nothing comes from behind. */
  hx?: number;
  hz?: number;
  /** The car that they sit in. Nobody walks through it, and as long as it is shut nobody lays hands on them. */
  cabin?: Cabin | undefined;
}

/** A car with somebody in it, as those see it who want them. */
export interface Cabin {
  x: number;
  z: number;
  turn: number;
  halfLong: number;
  halfWide: number;
  /** None of its windows is broken. */
  shut: boolean;
  /** One of them beats on it. */
  struck?(): void;
}
/** Metres from the side of a box to a spot, 0 within it. */
export function offBox({ x, z, turn, halfLong, halfWide }: Pick<Cabin, 'x' | 'z' | 'turn' | 'halfLong' | 'halfWide'>, at: { x: number; z: number }): number {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [dx, dz] = [at.x - x, at.z - z];
  return Math.hypot(Math.max(0, Math.abs(dx * c + dz * s) - halfLong), Math.max(0, Math.abs(dz * c - dx * s) - halfWide));
}
/** Metres from the side of a car within which hands reach whoever sits in it, and somebody beats on it. */
const [THROUGH_WINDOW, AT_CAR] = [0.45, 0.62];

/** What happened, for whoever shows it or, later, lets it be heard. */
export const HAPPENINGS = ['noticed', 'lost', 'woken', 'groan', 'step', 'beat', 'gave', 'reach', 'lurch', 'grabbed', 'struck', 'fell', 'died'] as const;
export interface Happening {
  what: (typeof HAPPENINGS)[number];
  at: Spot;
  /** The one that did it. */
  body: Body;
  /** For a door its name, and what it holds like. */
  door?: string;
  holds?: HoldKind;
}

/** One that left their own street or floor, or that a save knows. Positions are kept as they were. */
export interface Stray {
  who: Who;
  origin: Origin;
  part: Part | null;
  at: Spot;
  hx: number;
  hz: number;
  state: State;
  /** What they were after, and how many seconds ago they knew of somebody. */
  after: Spot | null;
  knew: number | null;
  /** How much harm they have taken. */
  taken?: number | undefined;
}

/** What a save remembers of a crowd. */
export interface CrowdKept {
  strays?: readonly Stray[] | undefined;
  /** Counts that a noise from far off moved, by the name of a stretch. */
  shifts?: ReadonlyMap<string, number> | undefined;
  /** Those of a count who were not let in, because the person would have seen them come from nowhere: by the count's name. */
  waiting?: Readonly<Record<string, readonly number[]>> | undefined;
  /** Those who were put down. */
  dead?: KeptDead | undefined;
}

/** Outside, or a floor of a building, as one number. */
type Where = number;
const OUT: Where = -1;
const whereIs = (building: number, floor: number): Where => building * 512 + floor + 64;
const whereOf = ({ inside }: Pick<Spot, 'inside'>): Where => (inside ? whereIs(inside.building, inside.floor) : OUT);

interface Goal {
  id: number;
  spot: Spot;
  kind: 'person' | 'noise' | 'last';
  /** How far around it anybody looks for a way. */
  reach: number;
  used: number;
  ways: Map<Where, Way>;
}
/** A way over from the outside into a station whose stairs lead to a goal, or away from the platform that somebody is on: one of its doors, or the head of such a stair. */
interface Over extends Source {
  building: number;
}
/** Where on one map one has to go to for a goal. */
interface Ends {
  sources: Source[];
  middle: { x: number; z: number };
  /** Out of doors: the ways over among them. */
  over?: readonly Over[];
  /** On a floor of a station: its stairs up to the platform that the goal is on. They are the only way that anybody there takes. */
  wells?: readonly Core[];
}
/** The way of all to a goal on one map. */
interface Way {
  field: Field | null;
  /** The next one while it is made. */
  growing: Field | null;
  work: Steps<Field> | null;
  made: { x: number; z: number; where: Where };
  over: readonly Over[];
  wells: readonly Core[];
  doors: number;
  /** The open panes that it may lead to. */
  sills: readonly Climb[];
  /** Which halls of stations were there. */
  halls: number;
  map: WalkMap;
  version: number;
}

const NO_SILLS: readonly Climb[] = [];

/** The doors on one map that can be shut, and the squares on one of its levels that those close which are. */
interface Hung {
  doors: readonly HungDoor[];
  shut: Uint8Array | null;
  level: 0 | 1;
  version: number;
}
const NO_DOORS: Hung = { doors: [], shut: null, level: 0, version: 0 };

/** What is known of a floor just now. */
interface Known {
  held: HeldFloor;
  house: House;
  map: WalkMap;
  version: number;
  doors: number;
  things: number;
  shut: Uint8Array | null;
  cover: Cover | null;
}

/** A stretch of street or a floor whose turned are looked for, and how. */
interface Want {
  name: string;
  far: number;
  count: number;
  map: WalkMap;
  list(count: number): (Found | null)[];
}

/** Stops of making fields that a step has time for: each is some thousand squares. */
const WORK = 2;
/** Seconds between two looks at who is near, and between two steps that are heard. */
const [LOOKS_EVERY, STEP_EVERY] = [0.4, 0.45];
/** Seconds that one is moved for at once, near and far off, and between two thoughts. */
const [NEAR_BY, MOVES, MOVES_FAR, THINKS, THINKS_FAR] = [45, 0.1, 0.2, 0.35, 0.9];
/** Metres that the person goes before the way to them is worked out anew, and that two noises are apart that are not the same. */
const [STALE, SAME] = [0.9, 3];
/** Metres from a door's threshold at which one is through it, and from the foot of a stair at which one is on it. */
const [THRESHOLD, FOOT] = [0.35, 0.65];
/** The ways to turn aside when something is right ahead, in radians. */
const ASIDE = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1] as const;
/** So many of the newly come are given a body in one look. */
const AT_ONCE = 14;
/** Metres from a door to the street within which somebody stands before it. */
const BEFORE_DOOR = 2.6;
/** Metres that a floor of stairs counts for on a way, and how much longer than a straight line ways are. */
const [FLOOR_OF_STAIRS, WINDS] = [14, 1.2];
/** Whoever is so many metres off a way over, at a door and at the head of a stair, goes through it when their way is no shorter than by it, but for so much. */
const [AT_DOOR, AT_HEAD, ABOUT_AS_LONG] = [1.25, 0.8, 1.5];
/** Metres a second along a stair up to a platform: they are as long as they are, and not one floor. */
const ALONG = 0.4;
/** Metres that a sill counts for on their way, that a shut door does beside an open pane, and from its end within which one gets hold of it. */
const [SILL, SHUT_BESIDE, AT_SILL] = [9, 25, 0.75];
/** Metres around somebody up a wall within which they stand below and beat on it. */
const BELOW = 1.7;
/** From so many metres over the street nobody is seen through the doors of a house. */
const OVER_DOORS = 1.5;
/** Metres from the line of a train's door to its side, at most. */
const SIDE = 0.5;
/** Metres around a shot from which those who heard it find the way there. */
const WAY_TO_SHOT = 130;
/** Metres between two on a stair. */
const ON_STAIR = 0.75;

/** Metres along a platform within which its stairs are looked for. */
const PLATFORM = 260;
const spotAt = ([x, z]: readonly [number, number]): { x: number; z: number } => ({ x, z });

export class Crowd {
  readonly bodies: Body[] = [];
  /** Seconds since the crowd was made. */
  time = 0;
  /** What happened in the last step. Whoever wants to know looks after each. */
  readonly happened: Happening[] = [];
  private readonly world: Surroundings;
  private readonly luck: Rng;
  private readonly goals = new Map<number, Goal>();
  private nextGoal = 1;
  private readonly floors = new Map<Where, Known>();
  /** Goes up when a floor of a station with stairs to platforms comes or goes. */
  private halls = 0;
  private strays: Stray[];
  /** Counts that a noise from far off moved, by the name of a stretch. */
  readonly shifts: Map<string, number>;
  private readonly found = new Map<string, { count: number; map: WalkMap; list: (Found | null)[] }>();
  /** Those that are out of the counts, by origin. */
  private readonly out = new Set<string>();
  /** Those of the counts who are not let in while the person would see them come from nowhere, by origin. */
  private held: Set<string>;
  private readonly grid = new Map<number, Body[]>();
  private looked = -Infinity;
  private stepped = 0;
  private began = false;
  private person: Someone = { at: { x: 0, z: 0, level: 0 }, speed: 0, crouched: false };
  private readonly personGoal: Goal;
  /** When those in streets further off were called last. */
  private called = -Infinity;
  /** How many reach for the person just now. */
  pressing = 0;
  /** Those who hold the person. */
  holding: Body[] = [];
  /** Those who were put down for good. */
  readonly dead: Dead;

  constructor(world: Surroundings, seed: number, { strays = [], shifts = new Map(), waiting = {}, dead }: CrowdKept = {}) {
    this.world = world;
    this.luck = createRng(seed).fork('crowd');
    this.dead = new Dead(dead);
    // Whoever lies there does not walk about as well.
    this.strays = strays.filter(({ origin }) => !this.dead.isSlain(origin));
    // They are out of the counts, near or not.
    for (const { origin } of strays) this.out.add(`${origin.from}/${origin.nth}`);
    for (const name of this.dead.names()) this.out.add(name);
    this.shifts = new Map(shifts);
    this.held = new Set(Object.entries(waiting).flatMap(([from, list]) => list.map((nth) => `${from}/${nth}`)));
    this.personGoal = { id: 0, spot: this.person.at, kind: 'person', reach: 55, used: 0, ways: new Map() };
    this.goals.set(0, this.personGoal);
  }

  /** One frame. */
  step(dt: number, person: Someone): void {
    this.happened.length = 0;
    this.person = person;
    this.time += Math.max(0, dt);
    this.personGoal.spot = person.at;
    this.readFloors();
    if (this.time - this.looked >= LOOKS_EVERY || !this.began) {
      this.looked = this.time;
      this.gather();
      this.began = true;
    }
    this.sort();
    this.footsteps(dt);
    this.makeWays();
    let pressing = 0;
    for (const b of this.bodies) {
      // Put down since the last frame.
      if (this.gone.has(b)) continue;
      if (b.act) this.acts(b);
      else if (b.climb) this.climbs(b);
      else {
        if (this.time >= b.thinks) this.think(b);
        if (this.time >= b.moves) this.go(b);
      }
      if (b.reaches) pressing++;
    }
    this.pressing = pressing;
    if (this.holding.length > 0) this.holding = this.holding.filter((b) => b.act?.is === 'holds' && !this.gone.has(b));
    this.clear();
  }

  /** One frame of the hours before it begins: nobody is there yet, but homes that the person goes into are known from then on. */
  waits(dt: number, person: Someone): void {
    this.time += Math.max(0, dt);
    if (this.time - this.looked < LOOKS_EVERY) return;
    [this.looked, this.person] = [this.time, person];
    // Somebody is here and sees what comes: when it begins, nobody is there all at once.
    this.began = true;
    this.readFloors();
    this.enter();
  }

  private readonly gone = new Set<Body>();
  /** Takes out those that were dropped. Never while somebody goes through the list. */
  private clear(): void {
    if (this.gone.size === 0) return;
    let kept = 0;
    for (const b of this.bodies) if (!this.gone.has(b)) this.bodies[kept++] = b;
    this.bodies.length = kept;
    this.gone.clear();
  }

  /** Where one of them is just now, for whoever draws them. */
  where(b: Body): { x: number; z: number } {
    return shownAt(b, this.time);
  }

  /** Looks at who is near at once, as when a game is opened. */
  settle(person: Someone): void {
    this.person = person;
    this.personGoal.spot = person.at;
    this.readFloors();
    this.began = false;
    this.gather();
    this.began = true;
    this.looked = this.time;
  }

  /** These are there from now on, from nowhere: for looking around by hand, and for stills. */
  bring(strays: readonly Stray[]): Body[] {
    return strays.map((s) => {
      this.add(s.who, s.origin, s.part, s.at, s);
      return this.bodies.at(-1) as Body;
    });
  }

  // The floors that are there.

  private readFloors(): void {
    const { ways, doors } = this.world;
    this.readTrains();
    const here = new Set<Where>();
    for (const held of this.world.floors()) {
      const where = whereIs(held.building, held.floor);
      const house = ways.house(held.building);
      const map = house?.mapOf({ building: held.building, floor: held.floor, stair: null });
      if (!house || !map) continue;
      here.add(where);
      const had = this.floors.get(where);
      if (had && had.map === map && had.version === map.version && had.doors === doors.version && had.held.doors === held.doors && had.things === held.things.length) {
        had.held = held;
        continue;
      }
      const same = had && had.map === map && had.doors === doors.version && had.held.doors === held.doors;
      if (!had && held.frame.cores.some(isWell)) this.halls++;
      this.floors.set(where, { held, house, map, version: map.version, doors: doors.version, things: held.things.length, shut: same ? had.shut : shutOn(map, held.doors, doors), cover: null });
    }
    for (const [where, { held }] of this.floors) {
      if (here.has(where)) continue;
      this.floors.delete(where);
      if (held.frame.cores.some(isWell)) this.halls++;
    }
  }

  /** The doors of trains out of doors, and which squares of the decks they close. The ground is large, so only what changes is written. */
  private readonly outer: Hung & { closed: readonly number[]; states: number } = { ...NO_DOORS, level: 1, closed: [], states: -1 };
  private readTrains(): void {
    const { ways, doors: states, trainDoors } = this.world;
    const doors = trainDoors?.() ?? NO_DOORS.doors;
    const { outer } = this;
    if (outer.doors === doors && outer.states === states.version) return;
    const closed = closedBy(ways.outside, doors.filter((d) => !states.isOpen(d)));
    [outer.doors, outer.states] = [doors, states.version];
    if (closed.length === outer.closed.length && closed.every((i, n) => i === outer.closed[n])) return;
    const shut = (outer.shut ??= new Uint8Array(ways.outside.clear.length));
    for (const i of outer.closed) shut[i] = 0;
    for (const i of closed) shut[i] = 1;
    outer.closed = closed;
    outer.version++;
  }
  private hungOn(where: Where): Hung {
    if (where === OUT) return this.outer;
    const known = this.floors.get(where);
    return known ? { doors: known.held.doors, shut: known.shut, level: 0, version: this.world.doors.version } : NO_DOORS;
  }

  private coverOf(where: Where): Cover | null {
    if (where === OUT) return this.world.outside;
    const known = this.floors.get(where);
    if (!known) return null;
    const { held, map } = known;
    return (known.cover ??= coverInside(held.plan, held.frame, map, held.things, held.doors, this.world.doors));
  }

  private mapOf(where: Where): WalkMap | null {
    return where === OUT ? this.world.ways.outside : (this.floors.get(where)?.map ?? null);
  }

  // Counts and bodies.

  private count(node: number, name: string): number {
    return Math.max(0, (this.world.spread.turned[node] as number) + (this.shifts.get(name) ?? 0));
  }

  private gather(): void {
    const { spread, ways } = this.world;
    const { at } = this.person;
    const houses = spread.place.buildings.length;
    const away = (s: { x: number; z: number }): number => Math.hypot(s.x - at.x, s.z - at.z);
    // Those too far off, or on a floor that is not there any more, are numbers again.
    for (const b of this.bodies) {
      if (away(b.at) > NEAR.beyond) this.fold(b);
      else if (b.at.inside && !this.floors.has(whereOf(b.at)) && !b.climb && !this.stepsOut(b)) this.fold(b);
    }
    const wants: Want[] = [];
    for (const [i, s] of spread.streets.stretches.entries()) {
      const far = away(s);
      if (far > NEAR.within + 24) continue;
      const name = stretchName(s);
      wants.push({ name, far, count: this.count(houses + i, name), map: ways.outside, list: (n) => inStreet(spread, i, n, ways.outside) });
    }
    for (const { held, map } of this.floors.values()) {
      const { building, floor, plan, frame } = held;
      const name = floorNameOf(frame.id, floor);
      wants.push({ name, far: 0, count: floorsOf(spread, building, spread.turned[building] as number).get(floor) ?? 0, map, list: (n) => onFloor(spread, plan, frame, n, map) });
    }
    // Those of trains: in the open like in a street, and below ground when its platform is there.
    for (const [i, { train: first }] of spread.trains.entries()) {
      const train = this.world.trainNow?.(first.id) ?? first;
      const far = Math.min(...train.cars.map(away));
      const map = train.building === null ? ways.outside : this.floors.get(whereIs(train.building, BELOW_GROUND))?.map;
      if (!map || far > NEAR.within) continue;
      const name = trainName(train);
      wants.push({ name, far: train.building === null ? far : 0, count: this.count(houses + spread.streets.stretches.length + i, name), map, list: (n) => inTrain(spread, train, n, map) });
    }
    wants.sort((a, b) => a.far - b.far);
    const counts = new Map(wants.map((w) => [w.name, w.count]));
    for (const b of this.bodies) {
      // The count went down: they went in somewhere, once nobody looks.
      const count = counts.get(b.origin.from);
      if (count !== undefined && b.origin.nth >= count && b.state === 'still' && !this.gone.has(b) && !this.inView(b.at)) {
        this.drop(b);
        this.world.homes.left(b.origin.from, b.origin.nth);
      }
    }
    this.clear();
    this.makeRoom(wants.filter((w) => w.far === 0).reduce((sum, w) => sum + w.count - this.dead.among(w.name, w.count), 0));
    this.fill(wants);
    this.enter();
    if (this.found.size > 300) this.found.clear();
  }

  /** Gives bodies to those who are near and have none: first to the ones that are remembered, then to those of the counts. */
  private fill(wants: readonly Want[]): void {
    const { at } = this.person;
    const away = (s: { x: number; z: number }): number => Math.hypot(s.x - at.x, s.z - at.z);
    let room = this.began ? AT_ONCE : Infinity;
    const isFull = (): boolean => room <= 0 || this.bodies.length >= NEAR.most;
    this.strays = this.strays.filter((s) => {
      const where = whereOf(s.at);
      if (isFull() || away(s.at) > NEAR.within || (where !== OUT && !this.floors.has(where))) return true;
      room--;
      this.add(s.who, s.origin, s.part, s.at, s);
      return false;
    });
    const waited = this.held;
    this.held = new Set();
    for (const want of wants) {
      if (want.count === 0) continue;
      let known = this.found.get(want.name);
      if (!known || known.count < want.count || known.map !== want.map) {
        known = { count: want.count, map: want.map, list: want.list(want.count) };
        this.found.set(want.name, known);
      }
      for (let nth = 0; nth < want.count; nth++) {
        const name = `${want.name}/${nth}`;
        if (isFull()) {
          if (waited.size === 0) return;
          if (waited.has(name)) this.held.add(name);
          continue;
        }
        const own = known.list[nth];
        if (!own || this.out.has(name) || away(own.at) > NEAR.within || !this.world.homes.mayBeIn(want.name, own.home, nth)) continue;
        // When a game is opened they are all there at once, but for those who had to wait when it was kept.
        if ((this.began || waited.has(name)) && this.inView(own.at)) {
          this.held.add(name);
          continue;
        }
        // Furniture may have come to that spot since, or another of them.
        if (!isFree(want.map, own.at.x, own.at.z, BODY.round, own.at.level) || this.bodies.some((o) => whereOf(o.at) === whereOf(own.at) && o.at.level === own.at.level && Math.hypot(o.at.x - own.at.x, o.at.z - own.at.z) < BODY.apart)) continue;
        room--;
        this.add(own.who, { from: want.name, nth }, own.part, own.at, null);
      }
    }
  }

  /** The home that the person is in is known from now on, with those who are in it. A house is one home on all its floors. */
  private enter(): void {
    const { inside, x, z } = this.person.at;
    const known = inside && !inside.stair ? this.floors.get(whereIs(inside.building, inside.floor))?.held : undefined;
    const home = known ? homeAt(known.plan, known.frame, x, z) : null;
    if (!known || home === null) return;
    const all = livedOn(known.plan, known.frame).house ? [...this.floors.values()].map((f) => f.held).filter((h) => h.building === known.building && livedOn(h.plan, h.frame).house) : [known];
    for (const { frame, floor, stories } of all) {
      const name = floorNameOf(frame.id, floor);
      if (this.world.homes.has(name, home)) continue;
      const there = (this.found.get(name)?.list ?? []).flatMap((f, nth) => (f?.home === home && this.out.has(`${name}/${nth}`) ? [nth] : []));
      this.world.homes.enter(name, home, there, stories.home(home));
    }
  }

  /** The door to the street that somebody stands before on the outer side, or undefined. */
  private frontOf({ x, z }: { x: number; z: number }): Door | undefined {
    return this.world.ways.doorsNear(x, z, BEFORE_DOOR).find((d) => (x - d.x) * d.nx + (z - d.z) * d.nz > 0 && Math.abs((z - d.z) * d.nx - (x - d.x) * d.nz) < d.width / 2 + 1);
  }

  /** Whoever stands in the street before a door is on the map of the floor behind it. When that goes they are in the street, and stay. */
  private stepsOut(b: Body): boolean {
    const { x, z, inside } = b.at;
    if (inside?.floor !== 0 || this.frontOf(b.at)?.building !== inside.building || !isFree(this.world.ways.outside, x, z, 0)) return false;
    b.at = { x, z, level: 0 };
    b.left = Infinity;
    // They do not see through it where the person went meanwhile.
    if (b.goal === this.personGoal.id && b.state === 'beating') b.goal = this.goalAt(this.lastOf(b), 'last', 45).id;
    return true;
  }

  /** Whoever is on the floors around the person comes before those in the streets below, of whom the furthest go. */
  private makeRoom(own: number): void {
    const { at } = this.person;
    if (!at.inside) return;
    const others = this.bodies.filter((b) => !b.at.inside && !b.climb);
    const spare = NEAR.most - this.bodies.length;
    const there = this.bodies.length - others.length;
    const wanted = Math.min(own - there, NEAR.most) - spare;
    if (wanted <= 0) return;
    const off = (b: Body): number => Math.hypot(b.at.x - at.x, b.at.z - at.z);
    for (const b of others.sort((p, q) => off(q) - off(p)).slice(0, wanted)) this.fold(b);
    this.clear();
  }

  /** Whether the person could see something appear there. */
  private inView(at: Spot): boolean {
    const far = Math.hypot(at.x - this.person.at.x, at.z - this.person.at.z);
    if (far > APPEARS_FROM) return false;
    const [a, b] = [whereOf(at), whereOf(this.person.at)];
    if (a !== OUT) {
      if (a !== b) return false;
      // One looks into the rooms around from above, over walls that are cut. Further off a wall is enough.
      const cover = this.coverOf(a);
      return far < APPEARS_INSIDE || !cover || isSeen(cover, this.person.at, at, false);
    }
    if (b !== OUT) return far < 25;
    return isSeen(this.world.outside, this.person.at, at, false);
  }

  private add(who: Who, origin: Origin, part: Part | null, at: Spot, kept: Stray | null): void {
    const { time, luck } = this;
    const own = createRng(this.world.spread.seed).fork('body', origin.from, origin.nth);
    const angle = own.next() * Math.PI * 2;
    const b: Body = {
      who, origin, part, at, seen: lookFor(this.world.spread.seed, who.id, who.wardrobe, { avoid: this.world.player(), old: who.old }),
      hx: kept?.hx ?? Math.cos(angle), hz: kept?.hz ?? Math.sin(angle), speed: 0, pace: PACES[0] + (PACES[1] - PACES[0]) * own.next(),
      state: 'still', until: time + luck.next() * MIND.stands[1], goal: null, sure: -Infinity, reaches: false, gained: time, left: Infinity,
      thinks: time + luck.next() * THINKS_FAR, moves: time + luck.next() * MOVES_FAR, strikes: time, strolls: false, turns: time + luck.next() * MIND.stands[1],
      was: { x: at.x, z: at.z }, went: time, comes: time, climb: null,
      tough: TAKES_SO_MUCH[0] + (TAKES_SO_MUCH[1] - TAKES_SO_MUCH[0]) * own.next(), taken: kept?.taken ?? 0, act: null, again: time,
    };
    if (kept && kept.state !== 'still') {
      if (kept.knew !== null) b.sure = time - kept.knew;
      if (kept.after) this.send(b, this.goalAt(kept.after, 'last', 40), 'drawn');
      else this.search(b);
    }
    this.out.add(`${origin.from}/${origin.nth}`);
    this.bodies.push(b);
  }

  /** Out of the crowd, back into the count that they came from. */
  private drop(b: Body): void {
    this.out.delete(`${b.origin.from}/${b.origin.nth}`);
    this.gone.add(b);
  }

  private strayOf(b: Body): Stray {
    const goal = b.goal === null ? undefined : this.goals.get(b.goal);
    const at = b.climb ? this.offStairs(b) : b.at;
    return { who: b.who, origin: b.origin, part: b.part, at, hx: b.hx, hz: b.hz, state: b.state, after: goal?.spot ?? null, knew: b.sure === -Infinity ? null : this.time - b.sure, ...(b.taken > 0 ? { taken: b.taken } : {}) };
  }

  /** The foot of the stair for whoever is on it. */
  private offStairs(b: Body): Spot {
    const first = (b.climb?.way[0] ?? b.at) as Spot;
    return { x: first.x, z: first.z, level: first.level, ...(first.inside ? { inside: { ...first.inside, stair: null } } : {}) };
  }

  /** Whether they still are where the counts have them. */
  private isHome(b: Body): boolean {
    const { spread } = this.world;
    // One that was struck is remembered, or its wounds would be gone.
    if (b.climb || b.taken > 0) return false;
    const own = this.trainOf(b.origin.from);
    if (own) return carAt(own, b.at.x, b.at.z) !== null && (b.at.inside?.building ?? null) === own.building;
    if (b.at.inside) return floorNameOf(spread.place.buildings[b.at.inside.building]?.id ?? '', b.at.inside.floor) === b.origin.from;
    const at = spread.streets.at(b.at.x, b.at.z);
    return at !== undefined && stretchName(spread.streets.stretches[at] as { col: number; row: number }) === b.origin.from;
  }

  /** A train goes: whoever is in it goes along, on their feet or not. `by` says where a spot of it is now, and how far that turned. */
  carry(train: Train, by: (at: { x: number; z: number }, name?: string) => { x: number; z: number; turn: number } | null): void {
    const over = <T extends Spot>(at: T, name?: string): T => {
      const to = at.inside || at.level !== 1 ? null : by(at, name);
      return to ? { ...at, x: to.x, z: to.z } : at;
    };
    for (const b of this.bodies) {
      const to = b.climb || b.at.inside || b.at.level !== 1 ? null : by(b.at, `${b.origin.from}/${b.origin.nth}`);
      if (!to) continue;
      const was = by(b.was) ?? { x: b.was.x + to.x - b.at.x, z: b.was.z + to.z - b.at.z };
      [b.at, b.was] = [{ ...b.at, x: to.x, z: to.z }, { x: was.x, z: was.z }];
      const [c, s] = [Math.cos(to.turn), Math.sin(to.turn)];
      [b.hx, b.hz] = [b.hx * c - b.hz * s, b.hx * s + b.hz * c];
    }
    this.strays = this.strays.map((s) => {
      const at = over(s.at, `${s.origin.from}/${s.origin.nth}`);
      return at === s.at ? s : { ...s, at };
    });
    for (const g of this.goals.values()) if (g.id !== 0) g.spot = over(g.spot);
    this.dead.carry(over);
    // Where the counts have those aboard is found anew.
    this.found.delete(trainName(train));
  }

  private readonly aboard = new Map<string, Train>();
  /** The train that a count is of. */
  private trainOf(name: string): Train | undefined {
    if (this.aboard.size === 0) for (const { train } of this.world.spread.trains) this.aboard.set(trainName(train), train);
    const own = this.aboard.get(name);
    return own && (this.world.trainNow?.(own.id) ?? own);
  }

  private fold(b: Body): void {
    if (this.gone.has(b)) return;
    if (this.isHome(b)) return this.drop(b);
    this.gone.add(b);
    this.strays.push(this.strayOf(b));
    // The oldest goes back to where it came from.
    if (this.strays.length > STRAYS) for (const { origin } of this.strays.splice(0, this.strays.length - STRAYS)) this.out.delete(`${origin.from}/${origin.nth}`);
  }

  /** Everybody who is not where the counts would have them, for the save. */
  kept(): Stray[] {
    const moved = this.bodies.filter((b) => {
      if (this.gone.has(b)) return false;
      if (b.state !== 'still' || b.taken > 0) return true;
      const own = this.found.get(b.origin.from)?.list[b.origin.nth];
      return !own || whereOf(own.at) !== whereOf(b.at) || Math.hypot(own.at.x - b.at.x, own.at.z - b.at.z) > 0.3;
    });
    return [...this.strays, ...moved.map((b) => this.strayOf(b))];
  }

  /** Those of the counts around who wait until nobody looks, for the save. */
  waiting(): Record<string, number[]> {
    const out: Record<string, number[]> = {};
    for (const name of this.held) {
      const cut = name.lastIndexOf('/');
      (out[name.slice(0, cut)] ??= []).push(Number(name.slice(cut + 1)));
    }
    return out;
  }

  // Neighbours.

  private keyOf(where: Where, cx: number, cz: number): number {
    return (where + 2) * 4_194_304 + (cx & 2047) * 2048 + (cz & 2047);
  }

  private sort(): void {
    this.grid.clear();
    for (const b of this.bodies) {
      // One steps over those who lie.
      if (b.climb || isDown(b.act)) continue;
      const key = this.keyOf(whereOf(b.at), Math.floor(b.at.x), Math.floor(b.at.z));
      const list = this.grid.get(key);
      if (list) list.push(b);
      else this.grid.set(key, [b]);
    }
  }

  // Ways.

  private goalAt(spot: Spot, kind: 'noise' | 'last', reach: number): Goal {
    const where = whereOf(spot);
    for (const g of this.goals.values()) {
      if (g.kind === kind && whereOf(g.spot) === where && Math.hypot(g.spot.x - spot.x, g.spot.z - spot.z) < SAME && g.reach >= reach) {
        g.used = this.time;
        return g;
      }
    }
    const goal: Goal = { id: this.nextGoal++, spot: { ...spot }, kind, reach, used: this.time, ways: new Map() };
    this.goals.set(goal.id, goal);
    return goal;
  }

  /** Where on one map one has to go to for a goal: the goal itself, a door, or a stair. */
  private sourcesTo(goal: Goal, where: Where): Ends | null {
    const { spot } = goal;
    const to = whereOf(spot);
    const off = (s: { x: number; z: number }): number => Math.hypot(s.x - spot.x, s.z - spot.z) * WINDS;
    const list = (spots: { x: number; z: number; level?: 0 | 1; cost: number }[]): Ends | null => {
      const best = spots.reduce<(typeof spots)[number] | null>((a, b) => (a === null || b.cost < a.cost ? b : a), null);
      return best && { sources: spots.map(({ x, z, level = 0, cost }) => ({ x, z, level, cost })), middle: best };
    };
    if (where === OUT) {
      const over = this.oversTo(goal);
      if (!spot.inside) return { sources: [{ x: spot.x, z: spot.z, level: spot.level, cost: 0 }, ...over], middle: spot, over };
      const deep = Math.abs(spot.inside.floor) * FLOOR_OF_STAIRS;
      const sills = this.sillsOf(spot.inside.building);
      const own = list([
        ...this.doorsTo(spot.inside.building).map((d, nth) => ({ ...outsideOf(d), cost: off(d) + deep + (sills.length > 0 && this.isShutDoor(spot.inside?.building ?? -1, nth) ? SHUT_BESIDE : 0) })),
        ...sills.flatMap(({ ends: [foot] }) => (foot ? [{ x: foot.x, z: foot.z, cost: off(foot) + deep + SILL }] : [])),
      ]);
      return own && { ...own, sources: [...own.sources, ...over], over };
    }
    const known = this.floors.get(where);
    if (!known) return null;
    const { frame, building, floor } = known.held;
    if (to === where && !spot.inside?.stair) return { sources: [{ x: spot.x, z: spot.z, level: 0, cost: 0 }], middle: spot };
    const same = spot.inside?.building === building;
    const wells = this.wellsTo(spot, known.held);
    if (wells.some((c) => c.from === floor)) {
      const own = list(wells.filter((c) => c.from === floor).map((c) => ({ ...spotAt(footOf(c)), cost: off(spotAt(headOf(c))) + FLOOR_OF_STAIRS })));
      return own && { ...own, wells };
    }
    if (!same && floor === 0 && wells.length === 0) return list([...frame.doors.map((d) => ({ ...outsideOf(d), cost: off(d) })), ...this.sillsOf(building).flatMap(({ ends: [, within] }) => (within ? [{ x: within.x, z: within.z, cost: off(within) + SILL }] : []))]);
    const goes = this.nextFloor(spot, building, floor, wells);
    const cores = frame.cores.filter((c) => !isWell(c) && c.from <= Math.min(floor, goes) && c.to >= Math.max(floor, goes) && (wells.length > 0 || !spot.inside?.stair || !same || spot.inside.stair.core === c.id));
    const own = list(cores.map((c) => {
      const [x, z] = goes > floor ? footOf(c) : headOf(c);
      return { x, z, cost: (same ? off({ x, z }) : 0) + 10 };
    }));
    return own && { ...own, wells };
  }

  private sillsOf(building: number): readonly Climb[] {
    return this.world.sills?.(building) ?? NO_SILLS;
  }
  /** The open panes that the way to a goal over one map may lead to: one that was shut since makes it another way. */
  private sillsFor({ spot }: Goal, where: Where): readonly Climb[] {
    if (where === OUT) return spot.inside ? this.sillsOf(spot.inside.building) : NO_SILLS;
    const held = this.floors.get(where)?.held;
    return held && held.floor === 0 && spot.inside?.building !== held.building ? this.sillsOf(held.building) : NO_SILLS;
  }
  /** Whether one of the doors of a building to the street is shut, as far as that is known. */
  private isShutDoor(building: number, nth: number): boolean {
    const hung = this.floors.get(whereIs(building, 0))?.held.doors.find((d) => d.outer === nth);
    return hung !== undefined && !this.world.doors.isOpen(hung);
  }

  private doorsTo(building: number): readonly Door[] {
    const { ways } = this.world;
    return ways.house(building)?.frame.doors ?? ways.doors.filter((d) => d.building === building && d.kind !== 'ramp');
  }

  /** The stairs of a station that lead up to the platform that a spot is on, or the one that somebody stands on. */
  private wellsTo(spot: Spot, { frame, building }: Pick<HeldFloor, 'frame' | 'building'>): readonly Core[] {
    if (spot.inside) return spot.inside.building !== building ? [] : frame.cores.filter((c) => isWell(c) && c.id === spot.inside?.stair?.core);
    const { ways } = this.world;
    const on = spot.level === 1 ? (ways.platformAt?.(spot.x, spot.z) ?? null) : null;
    if (on === null) return [];
    const heads = (ways.wellsNear?.(spot.x, spot.z, PLATFORM) ?? []).filter((w) => w.building === building && w.platform === on);
    const house = heads.length > 0 && ways.house(building);
    return house ? heads.flatMap((w) => wellAt(house, w) ?? []) : [];
  }

  /**
   * The ways over between the outside and stations that may lead to a goal: to a platform through the doors of a hall
   * whose stairs go up to it, and away from every other platform by the heads of its stairs. Only where the floor behind it
   * is there: otherwise nobody gets through, and there may be another way.
   */
  private oversTo({ spot, reach }: Goal): Over[] {
    const { ways } = this.world;
    const on = !spot.inside && spot.level === 1 ? (ways.platformAt?.(spot.x, spot.z) ?? null) : null;
    const out: Over[] = [];
    const doors = new Map<string, Over>();
    const far = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z) * WINDS;
    const heads = ways.wellsNear?.(spot.x, spot.z, on === null ? reach : PLATFORM) ?? [];
    for (const w of heads) {
      if (!this.floors.has(whereIs(w.building, w.floor))) continue;
      const deep = Math.abs(w.floor - (spot.inside?.building === w.building ? spot.inside.floor : 0)) * FLOOR_OF_STAIRS;
      if (on === null || w.platform !== on) {
        // Down there one goes on to the goal, or to the stairs up to it.
        if (far(w, spot) <= reach * WINDS) out.push({ building: w.building, x: w.x, z: w.z, level: 1, cost: far(w, spot) + deep + FLOOR_OF_STAIRS * (on === null ? 1 : 2) });
        continue;
      }
      if (!this.floors.has(whereIs(w.building, 0))) continue;
      for (const d of this.doorsTo(w.building)) {
        const [x, z] = [d.x + d.nx * 0.6, d.z + d.nz * 0.6];
        const cost = far(d, w) + far(w, spot) + deep + FLOOR_OF_STAIRS;
        const name = `${w.building}/${d.x}/${d.z}`;
        if (Math.hypot(d.x - spot.x, d.z - spot.z) <= reach && cost < (doors.get(name)?.cost ?? Infinity)) doors.set(name, { building: w.building, x, z, level: 0, cost });
      }
    }
    return [...out, ...doors.values()];
  }

  /** Whether one is at a way over that its way to a goal leads through, and which. */
  private overAt(b: Body, goal: Goal): Over | undefined {
    const way = goal.ways.get(OUT);
    if (!way || way.over.length === 0) return undefined;
    const left = way.field?.cost(b.at.x, b.at.z, b.at.level) ?? way.growing?.cost(b.at.x, b.at.z, b.at.level) ?? Infinity;
    if (left === Infinity) return undefined;
    return way.over.find((o) => o.level === b.at.level && Math.hypot(o.x - b.at.x, o.z - b.at.z) < (o.level === 1 ? AT_HEAD : AT_DOOR) && left > o.cost - ABOUT_AS_LONG);
  }

  /** The floor to climb to from this one for a goal. `wells` are the stairs up to it when it is on a platform. */
  private nextFloor(spot: Spot, building: number, floor: number, wells: readonly Core[] = []): number {
    const [well] = wells;
    if (well) return well.from > floor ? floor + 1 : floor - 1;
    const own = spot.inside?.building === building ? spot.inside : null;
    // Whoever is on a stair is between its floor and the next.
    const to = own ? (own.stair && floor > own.floor ? own.floor : own.stair ? own.floor + 1 : own.floor) : 0;
    return to > floor ? floor + 1 : floor - 1;
  }

  private wayTo(goal: Goal, where: Where): Field | null {
    goal.used = this.time;
    const map = this.mapOf(where);
    if (!map) return null;
    let way = goal.ways.get(where);
    const { shut, level, version: doors } = this.hungOn(where);
    const sills = this.sillsFor(goal, where);
    const stale = !way || way.sills.length !== sills.length || way.sills.some((c, i) => c !== sills[i]) || way.map !== map || way.version !== map.version || way.doors !== doors || (where === OUT && way.halls !== this.halls) || way.made.where !== whereOf(goal.spot) || Math.hypot(way.made.x - goal.spot.x, way.made.z - goal.spot.z) > STALE;
    if (stale && !way?.work) {
      const to = this.sourcesTo(goal, where);
      if (!to) return way?.field ?? null;
      const own: Way = { field: way?.map === map ? (way.field ?? null) : null, growing: null, work: null, made: { x: goal.spot.x, z: goal.spot.z, where: whereOf(goal.spot) }, over: to.over ?? [], wells: to.wells ?? [], doors, sills, halls: this.halls, map, version: map.version };
      own.work = fieldSteps(map, shut, to.sources, to.middle, goal.reach, (f) => (own.growing = f), level);
      goal.ways.set(where, own);
      way = own;
    }
    return way?.field ?? way?.growing ?? null;
  }

  private makeWays(): void {
    let left = WORK;
    for (const goal of this.goals.values()) {
      if (goal.id !== 0 && this.time - goal.used > 4) {
        this.goals.delete(goal.id);
        continue;
      }
      for (const [where, way] of goal.ways) {
        if (!way.work) {
          if (where !== OUT && !this.floors.has(where)) goal.ways.delete(where);
          continue;
        }
        if (left <= 0) continue;
        while (left > 0) {
          left--;
          const next = way.work.next();
          if (next.done) {
            [way.field, way.growing, way.work] = [next.value, null, null];
            break;
          }
        }
      }
    }
  }

  // What they hear.

  /** Something is heard by all who are near enough. Those further off than bodies are come a street nearer. */
  noise(kind: NoiseKind, at: Spot, byPerson: boolean): void {
    const reach = carries(kind, this.world.air(), at.inside != null);
    this.hear({ kind, at, byPerson }, reach);
    // Several shots one after the other are one call: nobody is a street further in two seconds.
    if (reach > NEAR.within && this.time >= this.called + CALLED_AGAIN) {
      this.called = this.time;
      this.callFar(at, reach);
    }
  }

  private hear({ at, byPerson, kind }: Noise, reach: number): void {
    const where = whereOf(at);
    let goal: Goal | null = null;
    for (const b of this.bodies) {
      const far = Math.hypot(b.at.x - at.x, b.at.z - at.z);
      if (far > reach || b.climb) continue;
      const own = whereOf(b.at);
      const cover = own === where ? this.coverOf(own) : null;
      const walled = !cover || !isSeen(cover, b.at, at, false);
      const floors = own === where ? 0 : Math.abs((b.at.inside?.floor ?? 0) - (at.inside?.floor ?? 0)) + (b.at.inside && at.inside && b.at.inside.building !== at.inside.building ? 1 : 0);
      if (!isHeard(reach, far, walled, floors)) continue;
      // They know that this was somebody, and not only something.
      if (byPerson && far < Math.min(MIND.close, reach)) b.sure = this.time;
      if (b.state === 'hunting' || b.state === 'beating') continue;
      // One of their own on the same door calls others, and does not call away who is on it already.
      if (kind === 'beat' && b.state === 'drawn' && far < 3) continue;
      goal ??= this.goalAt(at, 'noise', Math.max(20, Math.min(kind === 'shot' ? WAY_TO_SHOT : 70, reach * 1.1 + 8)));
      if (b.goal === goal.id && b.state === 'drawn') continue;
      if (b.state === 'still' || b.state === 'wandering') this.tell('woken', b);
      this.send(b, goal, 'drawn');
      b.moves = this.time + this.luck.next() * MIND.wakes;
    }
  }

  /** A light that shines in the dark: whoever stands or wanders in the street and sees it goes to it. Nobody can see so far by day. */
  light(at: { x: number; z: number }, reach: number = LIGHTS): void {
    if (this.world.air().night < 0.5) return;
    let goal: Goal | null = null;
    for (const b of this.bodies) {
      if ((b.state !== 'still' && b.state !== 'wandering') || b.at.inside || b.climb) continue;
      const far = Math.hypot(b.at.x - at.x, b.at.z - at.z);
      if (far > reach || far < MIND.there * 2 || !isSeen(this.world.outside, b.at, at, false)) continue;
      goal ??= this.goalAt({ x: at.x, z: at.z, level: 0 }, 'noise', Math.max(20, reach * 1.2));
      this.send(b, goal, 'drawn');
    }
  }

  /** Counts further off than bodies go one stretch of street nearer to a loud noise. */
  private callFar(at: Spot, reach: number): void {
    const { spread } = this.world;
    const { stretches } = spread.streets;
    const houses = spread.place.buildings.length;
    const off = (s: { x: number; z: number }): number => Math.hypot(s.x - at.x, s.z - at.z);
    const moves: [from: string, to: string, count: number, off: number][] = [];
    for (const [i, s] of stretches.entries()) {
      const far = off(s);
      if (far > reach || Math.hypot(s.x - this.person.at.x, s.z - this.person.at.z) <= NEAR.within) continue;
      const name = stretchName(s);
      const count = this.count(houses + i, name);
      const come = Math.floor((count - this.dead.among(name, count)) * COMES + this.luck.next());
      const next = s.next.map(({ to }) => stretches[to] as (typeof stretches)[number]).filter((o) => off(o) < far - 4).sort((a, b) => off(a) - off(b))[0];
      if (come > 0 && next) moves.push([name, stretchName(next), come, this.lastOfCount(name, count, come)]);
    }
    for (const [from, to, count, off] of moves) {
      this.shifts.set(from, (this.shifts.get(from) ?? 0) - off);
      this.shifts.set(to, (this.shifts.get(to) ?? 0) + count);
    }
  }

  /** By how much a count goes down so that so many who live leave it: the dead among its last ones go with them. */
  private lastOfCount(from: string, count: number, living: number): number {
    let [off, left] = [0, living];
    while (left > 0 && off < count) if (!this.dead.isSlain({ from, nth: count - ++off })) left--;
    return off;
  }

  /** The person's own steps. */
  private footsteps(dt: number): void {
    const { speed, crouched, at } = this.person;
    if (speed < 0.1) return void (this.stepped = 0);
    this.stepped += dt;
    if (this.stepped < STEP_EVERY) return;
    this.stepped = 0;
    this.noise(crouched ? 'creep' : speed > 2.2 ? 'run' : 'walk', at, true);
  }

  // What they see and want.

  private shown(): Shown {
    const { at, speed, crouched } = this.person;
    return { x: at.x, z: at.z, speed, crouched, indoors: at.inside != null && !this.underOpen(at) };
  }

  private underOpen(at: Spot): boolean {
    return at.inside != null && at.inside.floor === 0 && !at.inside.stair && this.world.ways.under(at.x, at.z) === at.inside.building;
  }

  private sees(b: Body): boolean {
    const { at, crouched } = this.person;
    if (!notices({ x: b.at.x, z: b.at.z, hx: b.hx, hz: b.hz }, this.shown(), this.world.air())) return false;
    const [own, other] = [whereOf(b.at), whereOf(at)];
    // Somebody on a stair is seen from the floor that it leads up from.
    if (own === other) {
      const cover = this.coverOf(own);
      return cover !== null && isSeen(cover, b.at, at, crouched);
    }
    const [bOut, pOut] = [own === OUT || this.underOpen(b.at), other === OUT || this.underOpen(at)];
    if (bOut && pOut) return isSeen(this.world.outside, b.at, at, crouched);
    if (bOut === pOut) return false;
    return this.throughDoor(bOut ? b.at : at, bOut ? at : b.at, crouched);
  }

  /** From the street into a room or out of it: through a door that is open or has glass. */
  private throughDoor(street: Spot, room: Spot, crouched: boolean): boolean {
    if (!room.inside || room.inside.floor !== 0 || room.inside.stair || (street.level === 1 && heightAt(this.world.ways.outside, street) > OVER_DOORS)) return false;
    const known = this.floors.get(whereOf(room));
    const cover = known && this.coverOf(whereOf(room));
    if (!known || !cover) return false;
    for (const d of known.held.plan.doors) {
      if (d.outer === null) continue;
      const [a, b] = [(street.x - d.x) * d.nx + (street.z - d.z) * d.nz, (room.x - d.x) * d.nx + (room.z - d.z) * d.nz];
      if (a <= 0 || b >= 0) continue;
      const t = a / (a - b);
      const [x, z] = [street.x + (room.x - street.x) * t, street.z + (room.z - street.z) * t];
      if (Math.abs((x - d.x) * -d.nz + (z - d.z) * d.nx) > d.width / 2) continue;
      const hung = known.held.doors.find((o) => o.outer === d.outer);
      if (hung && !this.world.doors.isOpen(hung) && holdOf(hung.kind).glass !== true) continue;
      if (isSeen(this.world.outside, street, { x: x + d.nx * 0.6, z: z + d.nz * 0.6 }, crouched) && isSeen(cover, { x: x - d.nx * 0.5, z: z - d.nz * 0.5 }, room, crouched)) return true;
    }
    return false;
  }

  private tell(what: Happening['what'], body: Body, door?: HungDoor): void {
    this.happened.push({ what, at: body.at, body, ...(door === undefined ? {} : { door: door.name, holds: door.kind }) });
  }

  private send(b: Body, goal: Goal, state: 'drawn' | 'hunting'): void {
    [b.goal, b.state, b.gained, b.left, b.reaches] = [goal.id, state, this.time, Infinity, false];
  }

  /** They look about where they are. */
  private search(b: Body): void {
    [b.goal, b.state, b.reaches, b.until, b.turns, b.strolls] = [null, 'wandering', false, this.time + MIND.searches * (0.6 + 0.8 * this.luck.next()), this.time + 1 + 2 * this.luck.next(), false];
  }

  private think(b: Body): void {
    const { time, luck } = this;
    const near = Math.hypot(b.at.x - this.person.at.x, b.at.z - this.person.at.z) < NEAR_BY;
    b.thinks = time + (near ? THINKS : THINKS_FAR) * (0.8 + 0.4 * luck.next());
    if (near && this.sees(b)) {
      if (b.state === 'beating' && this.isShutBetween(whereOf(b.at), b.at, this.person.at)) {
        // Through the glass of the door that it beats on: it goes on with that.
        b.sure = time;
        return;
      }
      if (b.state !== 'hunting') {
        if (time - b.sure > MIND.beats || b.state !== 'beating') this.tell('noticed', b);
        this.send(b, this.personGoal, 'hunting');
      }
      b.sure = time;
      return;
    }
    if (b.state === 'hunting') {
      if (time - b.sure <= MIND.knows) return;
      // To where they were last seen. Whoever went that way behind a door is still known to be there.
      this.tell('lost', b);
      return this.send(b, this.goalAt(this.lastOf(b), 'last', 45), 'drawn');
    }
    if (b.state === 'beating' && time - b.sure > MIND.beats) return this.search(b);
    if (b.state === 'wandering' && time > b.until) {
      [b.state, b.speed] = ['still', 0];
      b.turns = time + this.between(MIND.stands);
    }
    if (b.state === 'still' && time > b.turns) {
      const { night } = this.world.air();
      const often = b.at.inside ? RESTLESS.room : RESTLESS.day + (RESTLESS.night - RESTLESS.day) * night;
      b.turns = time + this.between(MIND.stands);
      if (luck.next() < 0.12) this.tell('groan', b);
      if (luck.next() < often) [b.state, b.until, b.strolls, b.turns] = ['wandering', time + this.between(MIND.walks) * 2, false, time];
    }
  }

  private readonly last = new WeakMap<Body, Spot>();
  /** Where they last knew the person to be: a few steps further than they saw, because they saw which way. */
  private lastOf(b: Body): Spot {
    return this.last.get(b) ?? this.person.at;
  }

  private between([from, to]: readonly [number, number]): number {
    return from + (to - from) * this.luck.next();
  }

  // How they move.

  private go(b: Body): void {
    const { time, luck } = this;
    const where = whereOf(b.at);
    const map = this.mapOf(where);
    const near = Math.hypot(b.at.x - this.person.at.x, b.at.z - this.person.at.z) < NEAR_BY;
    let dt: number = near ? MOVES : MOVES_FAR;
    const shown = shownAt(b, time);
    [b.was, b.went] = [shown, time];
    if (!map) return void ([b.moves, b.comes] = [time + dt, time]);
    if (b.state === 'hunting') this.last.set(b, this.person.at);
    const from = { x: b.at.x, z: b.at.z };
    if (where === OUT && this.comesOut(b, map, PACE.drawn * b.pace * Math.min(dt, MOVES_FAR))) {
      // First of all out from under what was put down on it.
    } else if (b.state === 'still') {
      dt = 0.5;
      this.spread(b, where, map, dt * 0.3);
    } else if (b.state === 'wandering') this.wander(b, where, map, dt);
    else if (b.state === 'beating') {
      dt = 0.25;
      this.beat(b, where);
    } else this.follow(b, where, map, dt);
    // Not all at one time: whoever stands is looked at less often.
    b.comes = time + dt;
    b.moves = time + dt * (0.92 + 0.16 * luck.next());
    b.speed = Math.hypot(b.at.x - from.x, b.at.z - from.z) / dt;
  }

  /** Whoever a car was left on, or so near to that no step of theirs finds room, goes to where there is more. False for whoever stands free. */
  private comesOut(b: Body, map: WalkMap, by: number): boolean {
    const { at: { x, z, level } } = b;
    const here = room(map, x, z, level);
    if (here >= BODY.round - 0.01) return false;
    // In the middle of a car it is as far to all sides, and so one looks further.
    for (const far of [0.25, 0.7, 1.3]) {
      const [gx, gz] = [room(map, x + far, z, level) - room(map, x - far, z, level), room(map, x, z + far, level) - room(map, x, z - far, level)];
      const steep = Math.hypot(gx, gz);
      if (steep < 0.02) continue;
      const to = { x: x + (gx / steep) * by, z: z + (gz / steep) * by };
      const { shut, level: doorsOn } = this.hungOn(OUT);
      if (room(map, to.x, to.z, level) < here - 1e-6 || (shut && level === doorsOn && shut[indexAt(map, to.x, to.z)] === 1)) continue;
      b.at = { ...b.at, ...to };
      this.turn(b, gx, gz, Math.PI);
      return true;
    }
    return false;
  }

  private turn(b: Body, x: number, z: number, most: number): void {
    const long = Math.hypot(x, z);
    if (long < 1e-6) return;
    const [ux, uz] = [x / long, z / long];
    const off = Math.atan2(b.hx * uz - b.hz * ux, b.hx * ux + b.hz * uz);
    const by = Math.max(-most, Math.min(most, off));
    const [c, s] = [Math.cos(by), Math.sin(by)];
    [b.hx, b.hz] = [b.hx * c - b.hz * s, b.hx * s + b.hz * c];
  }

  /** Whether one may stand there who stands here now: not in a wall, not through a door that is shut, and in nobody. */
  private blocked(b: Body, where: Where, map: WalkMap, x: number, z: number, level: 0 | 1): 'wall' | 'door' | 'body' | null {
    if (!isFree(map, x, z, BODY.round, level)) return 'wall';
    const { shut, level: doorsOn } = this.hungOn(where);
    if (shut && level === doorsOn && shut[indexAt(map, x, z)] === 1 && shut[indexAt(map, b.at.x, b.at.z)] !== 1) return 'door';
    const [cx, cz] = [Math.floor(x), Math.floor(z)];
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      for (const o of this.grid.get(this.keyOf(where, i, j)) ?? []) {
        if (o === b || o.at.level !== level) continue;
        const far = Math.hypot(o.at.x - x, o.at.z - z);
        if (far < BODY.apart && far < Math.hypot(o.at.x - b.at.x, o.at.z - b.at.z)) return 'body';
      }
    }
    const { cabin } = this.person;
    if (cabin && whereOf(this.person.at) === where && this.person.at.level === level) {
      // Out of it, but not into it: it may have come to stand over one.
      const off = offBox(cabin, { x, z });
      if (off < BODY.round && off <= offBox(cabin, b.at)) return 'body';
    } else if (whereOf(this.person.at) === where && !this.person.at.inside?.stair && !isAloft(this.person.at)) {
      const far = Math.hypot(this.person.at.x - x, this.person.at.z - z);
      if (far < BODY.apart + 0.1 && far < Math.hypot(this.person.at.x - b.at.x, this.person.at.z - b.at.z)) return 'body';
    }
    return null;
  }

  /** The push away from those who stand too near. */
  private crowdedBy(b: Body, where: Where): { x: number; z: number } {
    let [x, z] = [0, 0];
    const [cx, cz] = [Math.floor(b.at.x), Math.floor(b.at.z)];
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      for (const o of this.grid.get(this.keyOf(where, i, j)) ?? []) {
        if (o === b) continue;
        const [dx, dz] = [b.at.x - o.at.x, b.at.z - o.at.z];
        const far = Math.hypot(dx, dz);
        if (far >= BODY.likes) continue;
        const by = (BODY.likes - far) / BODY.likes / Math.max(0.05, far);
        [x, z] = [x + dx * by, z + dz * by];
      }
    }
    return { x, z };
  }

  /** Steps that way, or a little aside when something is there. Says what was right ahead. */
  private stepTo(b: Body, where: Where, map: WalkMap, dx: number, dz: number, far: number, level: 0 | 1 = b.at.level, asides: readonly number[] = ASIDE): 'wall' | 'door' | 'body' | null {
    const angle = Math.atan2(dz, dx);
    // Each has a side they rather go to.
    const way = b.origin.nth % 2 === 0 ? 1 : -1;
    let first: 'wall' | 'door' | 'body' | null = null;
    for (const [n, off] of asides.entries()) {
      const a = angle + off * way;
      const size = far * (Math.abs(off) > 1.2 ? 0.6 : 1);
      const [x, z] = [b.at.x + Math.cos(a) * size, b.at.z + Math.sin(a) * size];
      const wrong = this.blocked(b, where, map, x, z, level);
      if (n === 0) first = wrong;
      if (wrong) {
        // Nobody goes along the wall beside a shut door that they want to go through.
        if (n === 0 && wrong === 'door') return 'door';
        continue;
      }
      b.at = { x, z, level, ...(b.at.inside ? { inside: b.at.inside } : {}) };
      return first;
    }
    return first;
  }

  private spread(b: Body, where: Where, map: WalkMap, most: number): void {
    const push = this.crowdedBy(b, where);
    const size = Math.hypot(push.x, push.z);
    if (size > 0.25) this.stepTo(b, where, map, push.x, push.z, Math.min(most, size * 0.2), b.at.level, [0, 0.7, -0.7]);
  }

  private wander(b: Body, where: Where, map: WalkMap, dt: number): void {
    const { time, luck } = this;
    if (time > b.turns) {
      b.strolls = !b.strolls;
      b.turns = time + (b.strolls ? this.between(MIND.walks) : 1 + 4 * luck.next());
      if (b.strolls) this.turn(b, Math.cos(luck.next() * Math.PI * 2), Math.sin(luck.next() * Math.PI * 2), Math.PI);
    }
    if (!b.strolls) return this.spread(b, where, map, dt * 0.3);
    const met = this.stepTo(b, where, map, b.hx, b.hz, PACE.wander * b.pace * dt, b.at.level, [0, 0.5, -0.5]);
    if (met) this.turn(b, -b.hz + (luck.next() - 0.5), b.hx + (luck.next() - 0.5), 0.6);
    this.changesMap(b, where, null);
  }

  private follow(b: Body, where: Where, map: WalkMap, dt: number): void {
    const { time } = this;
    const goal = b.goal === null ? undefined : this.goals.get(b.goal);
    if (!goal) return this.search(b);
    goal.used = time;
    const hunts = b.state === 'hunting';
    const [dx, dz] = [goal.spot.x - b.at.x, goal.spot.z - b.at.z];
    const far = Math.hypot(dx, dz);
    const same = whereOf(goal.spot) === where && goal.spot.level === b.at.level;
    const cover = same ? this.coverOf(where) : null;
    const reached = b.reaches;
    b.reaches = false;
    if (hunts && same && goal.kind === 'person' && far <= BELOW && isAloft(goal.spot)) return this.below(b, where, map, dx, dz, dt);
    const { cabin } = this.person;
    if (hunts && same && cabin && goal.id === this.personGoal.id && offBox(cabin, b.at) < AT_CAR) {
      this.turn(b, dx, dz, 1);
      if (cabin.shut) return this.beatsCar(b, cabin);
      if (this.isAtHand(b, LURCH.catches)) {
        this.atArm(b, reached);
        return;
      }
    } else if (hunts && same && !cabin && far <= LURCH.from && cover && isSeen(cover, b.at, goal.spot, false) && !this.isShutBetween(where, b.at, goal.spot)) {
      // At arm's length: they reach, and then they lurch.
      if (this.luck.next() < 0.08) this.tell('reach', b);
      this.turn(b, dx, dz, 1);
      this.atArm(b, reached);
      return b.act ? undefined : this.spread(b, where, map, dt * 0.3);
    }
    if (!hunts && same && far < MIND.there) return this.search(b);
    const pace = (hunts ? PACE.hunt : PACE.drawn) * b.pace;
    let to: { x: number; z: number; level: 0 | 1 } | null = null;
    const isWayFree = (): boolean => where === OUT ? !this.isShutBetween(where, b.at, goal.spot) : !this.floors.get(where)?.shut;
    if (same && far < 7 && cover && isSeen(cover, b.at, goal.spot, true) && isWayFree()) to = { x: goal.spot.x, z: goal.spot.z, level: goal.spot.level };
    const field = to ? null : this.wayTo(goal, where);
    if (to) [b.gained, b.left] = [time, Infinity];
    else {
      to = field?.ahead(b.at.x, b.at.z, b.at.level) ?? null;
      if (!to) {
        // It has not come so far yet, or there is no way at all.
        if (field?.done === true && time - b.gained > 1.5) this.search(b);
        return;
      }
      const cost = field?.cost(b.at.x, b.at.z, b.at.level) ?? Infinity;
      if (cost < b.left - 0.35) [b.left, b.gained] = [cost, time];
      else if (time - b.gained > MIND.stuck) {
        // Behind a wall of others there is nothing to be had. Whoever sees somebody keeps trying.
        if (!hunts) return this.search(b);
        [b.gained, b.left] = [time, Infinity];
      }
    }
    const push = this.crowdedBy(b, where);
    let [vx, vz] = [to.x - b.at.x, to.z - b.at.z];
    const long = Math.hypot(vx, vz) || 1;
    [vx, vz] = [vx / long + push.x * 0.35, vz / long + push.z * 0.35];
    this.turn(b, vx, vz, 5 * dt);
    // They sway as they go.
    const met = this.stepTo(b, where, map, vx, vz, pace * dt, to.level);
    if (met === 'door' || (met === 'wall' && where === OUT && this.isBesideTrain(b, goal.spot))) return this.atDoor(b, where);
    this.changesMap(b, where, goal);
  }

  /** At a car with somebody in it: they beat on its windows until one gives. */
  private beatsCar(b: Body, cabin: Cabin): void {
    const { time } = this;
    [b.sure, b.gained, b.left] = [time, time, Infinity];
    if (time < b.strikes) return;
    b.strikes = time + this.between(BEATS.every);
    this.happened.push({ what: 'beat', at: b.at, body: b, holds: 'slide' });
    this.noise('beat', { ...b.at }, false);
    cabin.struck?.();
  }

  /** Somebody is up a wall, a ladder or a rope over them: they stand there with their arms up and beat on what is before them. */
  private below(b: Body, where: Where, map: WalkMap, dx: number, dz: number, dt: number): void {
    this.turn(b, dx, dz, 1);
    b.reaches = true;
    [b.gained, b.left] = [this.time, Infinity];
    this.spread(b, where, map, dt * 0.3);
    if (this.time < b.strikes) return;
    b.strikes = this.time + this.between(BEATS.every);
    this.tell('beat', b);
    this.noise('beat', { ...b.at }, false);
  }

  /** Before a door that is shut: whoever knows that somebody is behind it beats on it, the others stand about. */
  private atDoor(b: Body, where: Where): void {
    const door = this.doorBefore(b, where);
    if (!door) return;
    if (this.time - b.sure > MIND.beats) {
      if (this.time - b.gained > 3) this.search(b);
      return;
    }
    [b.state, b.reaches, b.strikes] = ['beating', false, this.time + this.between(BEATS.every) * 0.5];
    this.doorsWhen.set(b, this.world.doors.version);
  }

  /** Whether one presses against a train beside a shut door, with its goal on the other side: out of doors squares are wide, and a doorway across them narrow. */
  private isBesideTrain(b: Body, to: Spot): boolean {
    const d = this.doorBefore(b, OUT);
    return d !== null && ((b.at.x - d.x) * d.nx + (b.at.z - d.z) * d.nz) * ((to.x - d.x) * d.nx + (to.z - d.z) * d.nz) < 0;
  }

  private doorBefore(b: Body, where: Where): HungDoor | null {
    const { doors } = this.world;
    let [best, near] = [null as HungDoor | null, BEATS.reach + 0.15];
    const { doors: hung, level } = this.hungOn(where);
    if (b.at.level !== level) return null;
    for (const d of hung) {
      if (doors.isOpen(d)) continue;
      const [ahead, aside] = [Math.abs((b.at.x - d.x) * d.nx + (b.at.z - d.z) * d.nz), Math.abs((b.at.z - d.z) * d.nx - (b.at.x - d.x) * d.nz)];
      const off = Math.hypot(ahead, Math.max(0, aside - d.width / 2));
      if (off < near) [best, near] = [d, off];
    }
    return best;
  }

  /** How all doors stood when somebody began to beat on one. */
  private readonly doorsWhen = new WeakMap<Body, number>();
  private beat(b: Body, where: Where): void {
    const { time, luck } = this;
    const door = this.doorBefore(b, where);
    const goal = b.goal === null ? undefined : this.goals.get(b.goal);
    if (goal) goal.used = time;
    if (goal && door?.kind === 'carriage' && this.doorsWhen.get(b) !== this.world.doors.version) {
      // A train has many doors beside each other: when another one opens, that may be the way, once it is worked out anew.
      this.wayTo(goal, where);
      if (goal.ways.get(where)?.work === null) return this.send(b, goal, goal.kind === 'person' ? 'hunting' : 'drawn');
    }
    if (!door) {
      const front = where === OUT && b.at.level === 0 ? this.frontOf(b.at) : undefined;
      if (front && !this.floors.has(whereIs(front.building, 0))) {
        // Nobody is near enough for the floor behind it to be there. It holds, and they go on.
        this.turn(b, front.x - b.at.x, front.z - b.at.z, 0.6);
        if (time < b.strikes) return;
        b.strikes = time + this.between(BEATS.every);
        this.tell('beat', b);
        return this.noise('beat', { ...b.at }, false);
      }
      // It stands open, or gave.
      if (goal) this.send(b, goal, goal.kind === 'person' ? 'hunting' : 'drawn');
      else this.search(b);
      return;
    }
    this.turn(b, door.x - b.at.x, door.z - b.at.z, 0.6);
    if (time < b.strikes) return;
    b.strikes = time + this.between(BEATS.every);
    this.tell('beat', b, door);
    const at: Spot = { x: b.at.x, z: b.at.z, level: b.at.level, ...(b.at.inside ? { inside: b.at.inside } : {}) };
    const gave = this.world.doors.hit(door);
    if (gave) this.tell('gave', b, door);
    this.noise(gave ? 'crash' : 'beat', at, false);
    // Those beside them who only came for the noise join in, and for less long.
    for (const o of this.bodies) {
      if (o === b || o.state === 'hunting' || whereOf(o.at) !== where || Math.hypot(o.at.x - b.at.x, o.at.z - b.at.z) > 1.6) continue;
      const left = MIND.beats - (time - b.sure);
      if (left > 10 && luck.next() < 0.3) o.sure = Math.max(o.sure, time - MIND.beats + left * MIND.joins);
      if (o.state === 'drawn' || o.state === 'wandering') {
        if (goal && goal.kind !== 'person' && o.goal !== goal.id && time - o.sure < MIND.beats) this.send(o, goal, 'drawn');
      }
    }
  }

  /** Over a threshold, or onto a stair. */
  private changesMap(b: Body, where: Where, goal: Goal | null): void {
    const { ways } = this.world;
    if (where === OUT) {
      const over = goal && this.overAt(b, goal);
      if (b.at.level === 1) return over ? this.goesDown(b, over) : undefined;
      const under = ways.under(b.at.x, b.at.z);
      const into = under ?? over?.building ?? goal?.spot.inside?.building;
      if (into === undefined) return;
      if (under === null && !over && this.floors.has(whereIs(into, 0))) for (const sill of this.sillsOf(into)) {
        const [foot] = sill.ends;
        if (foot && Math.hypot(foot.x - b.at.x, foot.z - b.at.z) < AT_SILL && !this.isByDoor(b, into)) return this.overSill(b, sill, true);
      }
      const inside = whereIs(into, 0);
      const map = this.floors.get(inside)?.map;
      if (!map || !isFree(map, b.at.x, b.at.z, BODY.round)) return;
      if (under === null && !ways.doorsNear(b.at.x, b.at.z, 1.25).some((d) => d.building === into)) return;
      b.at = { x: b.at.x, z: b.at.z, level: 0, inside: { building: into, floor: 0, stair: null } };
      b.left = Infinity;
      return;
    }
    const known = this.floors.get(where);
    if (!known || !b.at.inside) return;
    const { frame, building, floor, plan } = known.held;
    const wells = goal?.ways.get(where)?.wells ?? [];
    if (floor === 0 && goal && goal.spot.inside?.building !== building && wells.length === 0) for (const sill of this.sillsOf(building)) {
      const [, within] = sill.ends;
      if (within && Math.hypot(within.x - b.at.x, within.z - b.at.z) < AT_SILL) return this.overSill(b, sill, false);
    }
    if (floor === 0 && goal?.spot.inside?.building !== building && wells.length === 0) {
      const out = plan.doors.some((d) => d.outer !== null && Math.hypot(b.at.x - d.x, b.at.z - d.z) < d.width / 2 + 1 && (b.at.x - d.x) * d.nx + (b.at.z - d.z) * d.nz > THRESHOLD);
      if (out && isFree(ways.outside, b.at.x, b.at.z, BODY.round)) {
        b.at = { x: b.at.x, z: b.at.z, level: 0 };
        b.left = Infinity;
        return;
      }
    }
    if (!goal || (whereOf(goal.spot) === where && !goal.spot.inside?.stair) || (floor === 0 && goal.spot.inside?.building !== building && wells.length === 0)) return;
    const up = wells.filter((c) => c.from === floor);
    const next = up.length > 0 ? floor + 1 : this.nextFloor(goal.spot, building, floor, wells);
    for (const core of up.length > 0 ? up : frame.cores) {
      if (isWell(core) !== up.length > 0 || core.from > Math.min(floor, next) || core.to < Math.max(floor, next)) continue;
      const [x, z] = next > floor ? footOf(core) : headOf(core);
      if (Math.hypot(b.at.x - x, b.at.z - z) > FOOT) continue;
      return this.takes(b, known.house, core, floor, next);
    }
  }

  /** Down from a platform into the hall, when that is there. */
  private goesDown(b: Body, over: Over): void {
    const house = this.world.ways.house(over.building);
    const core = house && wellAt(house, over);
    if (house && core && this.floors.has(whereIs(over.building, core.from))) this.takes(b, house, core, core.from + 1, core.from);
  }

  /** Whether an open door is as near as a sill: nobody climbs then. */
  private isByDoor(b: Body, building: number): boolean {
    return this.world.ways.doorsNear(b.at.x, b.at.z, 1.25).some((d) => d.building === building) && !this.doorBefore(b, whereIs(building, 0));
  }

  /** Through a pane that is open or broken, one after the other, and slowly. */
  private overSill(b: Body, sill: Climb, up: boolean): void {
    if (this.bodies.some((o) => o.climb?.sill?.climb.name === sill.name)) return void (b.speed = 0);
    const [foot, within] = sill.ends;
    if (!foot || !within) return;
    b.climb = { core: null, sill: { climb: sill, up }, way: up ? [foot, within] : [within, foot], gone: 0, long: longOf(sill), to: 0 };
    this.tell('beat', b);
  }

  /** Onto a stair, one after the other. */
  private takes(b: Body, house: House, core: Core, from: number, to: number): void {
    if (this.bodies.some((o) => o.climb && o.climb.core === core && Math.min(o.climb.gone, o.climb.long - o.climb.gone) < ON_STAIR)) return;
    const way = climb(house, core, from, to);
    const long = way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - (way[i] as Spot).x, p.z - (way[i] as Spot).z), 0);
    b.climb = { core, way, gone: 0, long, to };
  }

  /** On a stair, slowly. They come off it on the next floor, when that is there. */
  private climbs(b: Body): void {
    const { time } = this;
    const c = b.climb;
    if (!c || time < b.moves) return;
    const shown = shownAt(b, time);
    [b.was, b.went, b.comes, b.moves] = [shown, time, time + MOVES, time + MOVES];
    if (time >= b.thinks) this.think(b);
    // A stair takes longer than anybody's goal is kept: they still know at its end where they wanted to go.
    const goal = b.goal === null ? undefined : this.goals.get(b.goal);
    if (goal) goal.used = time;
    if (c.sill) {
      const { climb: own, up } = c.sill;
      b.reaches = false;
      c.gone = Math.min(c.long, c.gone + (c.long / TURNED_CLIMB) * b.pace * MOVES);
      b.speed = (c.long / TURNED_CLIMB) * b.pace;
      b.at = onClimb(own, up ? c.gone : c.long - c.gone);
      this.turn(b, up ? -own.nx : own.nx, up ? -own.nz : own.nz, 1);
      if (c.gone >= c.long) this.offSill(b);
      return;
    }
    const { at } = this.person;
    const before = Math.hypot(at.x - b.at.x, at.z - b.at.z) < PRESS.reach && this.isBesideOnStair(b);
    const behind = this.bodies.some((o) => o !== b && o.climb?.core === c.core && o.climb.to === c.to && o.climb.gone > c.gone && o.climb.gone - c.gone < ON_STAIR);
    const reached = b.reaches;
    b.reaches = before;
    if (before) this.atArm(b, reached);
    if (before || behind) return void (b.speed = 0);
    if (!c.core) return;
    const pace = (isWell(c.core) ? ALONG : c.long / CLIMBS) * b.pace;
    c.gone = Math.min(c.long, c.gone + pace * MOVES);
    b.speed = pace;
    let left = c.gone;
    for (let i = 1; i < c.way.length; i++) {
      const [p, q] = [c.way[i - 1] as Spot, c.way[i] as Spot];
      const far = Math.hypot(q.x - p.x, q.z - p.z);
      if (left > far && i < c.way.length - 1) {
        left -= far;
        continue;
      }
      const t = far < 1e-6 ? 1 : Math.min(1, left / far);
      b.at = { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, level: 0, inside: q.inside ?? null };
      this.turn(b, q.x - p.x, q.z - p.z, 1);
      break;
    }
    if (c.gone < c.long) return;
    const building = b.at.inside?.building ?? c.way.find((s) => s.inside)?.inside?.building;
    const end = c.way.at(-1) as Spot;
    b.climb = null;
    b.at = { x: end.x, z: end.z, level: end.level, ...(end.inside ? { inside: { ...end.inside, stair: null } } : {}) };
    [b.gained, b.left] = [time, Infinity];
    if (b.at.inside && !this.floors.has(whereOf(b.at))) return this.fold(b);
    // Whoever only came for something on this stair has been past it.
    if (goal && goal.kind !== 'person' && goal.spot.inside?.stair?.core === c.core?.id && goal.spot.inside.building === building) this.search(b);
  }

  /** They come off a sill at the end that they were going to, when it is there, or back where they began. */
  private offSill(b: Body, back = false): void {
    const way = b.climb?.way ?? [];
    const end = (back ? way[0] : way.at(-1)) as Spot;
    b.climb = null;
    b.at = { x: end.x, z: end.z, level: end.level, ...(end.inside ? { inside: { ...end.inside } } : {}) };
    [b.gained, b.left] = [this.time, Infinity];
    if (b.at.inside && !this.floors.has(whereOf(b.at))) this.fold(b);
  }

  // In a fight.

  /** Somebody is at arm's length: after a moment they draw back to lurch. */
  private atArm(b: Body, reached: boolean): void {
    const { time, luck } = this;
    b.reaches = true;
    if (!reached) b.again = Math.max(b.again, time + LURCH.first * (0.3 + 1.4 * luck.next()));
    if (time < b.again) return;
    this.does(b, 'winds', this.between(LURCH.winds) * (this.isBehind(b) ? LURCH.behind : 1));
    this.tell('lurch', b);
  }

  /** Whether the person looks another way. */
  isBehind(b: Body): boolean {
    const { at, hx, hz } = this.person;
    return hx !== undefined && hz !== undefined && (b.at.x - at.x) * hx + (b.at.z - at.z) * hz < -0.17 * Math.hypot(b.at.x - at.x, b.at.z - at.z);
  }

  private does(b: Body, is: Act['is'], seconds: number, [hx, hz, up]: readonly [number, number, boolean] = [b.hx, b.hz, true]): void {
    b.act = { is, from: this.time, until: this.time + seconds, hx, hz, up };
    b.speed = 0;
    if (is !== 'winds' && is !== 'holds') b.reaches = false;
  }

  /** Whether the person is so near to one of them, with nothing between. */
  isAtHand(b: Body, within: number): boolean {
    const { at, cabin } = this.person;
    if (cabin) return !cabin.shut && !b.climb && whereOf(at) === whereOf(b.at) && at.level === b.at.level && offBox(cabin, b.at) < THROUGH_WINDOW + Math.max(0, within - LURCH.catches);
    if (Math.hypot(at.x - b.at.x, at.z - b.at.z) > within) return false;
    // One in a pane is in reach from the room behind it and from the street before it.
    if (b.climb?.sill) {
      const end = b.climb.sill.climb.ends[at.inside ? 1 : 0];
      if (!end || isAloft(at) || whereOf(at) !== whereOf(end) || at.level !== end.level) return false;
      const cover = this.coverOf(whereOf(at));
      return cover !== null && isSeen(cover, end, at, false) && !this.isShutBetween(whereOf(at), end, at);
    }
    if (b.climb) return this.isBesideOnStair(b);
    if (isAloft(at)) return false;
    if (whereOf(at) !== whereOf(b.at) || at.level !== b.at.level) return false;
    const cover = this.coverOf(whereOf(at));
    return cover !== null && isSeen(cover, b.at, at, false) && !this.isShutBetween(whereOf(at), b.at, at);
  }
  /** Whether the person is on the same stair as one that climbs, and not on the flight over or under it. */
  private isBesideOnStair(b: Body): boolean {
    const { at } = this.person;
    if (!b.climb || !b.climb.core || at.inside?.stair?.core !== b.climb.core.id || at.inside.building !== b.at.inside?.building) return false;
    const { ways } = this.world;
    return Math.abs(heightIn(ways, at) - heightIn(ways, b.at)) < LURCH.over;
  }
  /** Whether a spot of a map is in a train. */
  private isAboard(where: Where, { x, z, level }: Spot): boolean {
    if (where === OUT) return level === 1 && (this.world.inTrain?.({ x, z }) ?? false);
    const known = this.floors.get(where);
    return known?.house.trainsOn(known.held.floor).some((t) => carAt(t, x, z) !== null) ?? false;
  }
  /** Whether the side of a train stands between two spots, one of them in it: only a door of it that is open lets hands through. */
  private isSideBetween(where: Where, a: Spot, b: Spot): boolean {
    const isIn = this.isAboard(where, a);
    if (isIn === this.isAboard(where, b)) return false;
    // Where the straight line between them comes out of it.
    let [lo, hi] = [0, 1];
    for (let n = 0; n < 7; n++) {
      const mid = (lo + hi) / 2;
      if (this.isAboard(where, { ...a, x: a.x + (b.x - a.x) * mid, z: a.z + (b.z - a.z) * mid }) === isIn) lo = mid;
      else hi = mid;
    }
    const [x, z] = [a.x + (b.x - a.x) * lo, a.z + (b.z - a.z) * lo];
    return !this.hungOn(where).doors.some((d) => d.kind === 'carriage' && Math.abs((x - d.x) * d.nx + (z - d.z) * d.nz) < SIDE && Math.abs((z - d.z) * d.nx - (x - d.x) * d.nz) <= d.width / 2 && this.world.doors.isOpen(d));
  }
  /** Whether a door that is shut stands between two spots of a floor, or the side of a train: hands do not go through glass either, though eyes do. */
  private isShutBetween(where: Where, a: Spot, b: Spot): boolean {
    if (this.isSideBetween(where, a, b)) return true;
    const { doors, shut, level } = this.hungOn(where);
    if (!shut || a.level !== level || b.level !== level) return false;
    for (const d of doors) {
      const [from, to] = [(a.x - d.x) * d.nx + (a.z - d.z) * d.nz, (b.x - d.x) * d.nx + (b.z - d.z) * d.nz];
      if (from * to >= 0) continue;
      const t = from / (from - to);
      const [x, z] = [a.x + (b.x - a.x) * t - d.x, a.z + (b.z - a.z) * t - d.z];
      if (Math.abs(z * d.nx - x * d.nz) <= d.width / 2 + 0.1 && !this.world.doors.isOpen(d)) return true;
    }
    return false;
  }

  /** One of them goes on with what a fight does with it. */
  private acts(b: Body): void {
    const { time, person: { at } } = this;
    const act = b.act as Act;
    if (act.is === 'winds' || act.is === 'holds') this.turn(b, at.x - b.at.x, at.z - b.at.z, 0.12);
    if (act.is === 'holds') {
      if (!this.isAtHand(b, LURCH.catches + 0.3)) this.stops(b);
      return;
    }
    if (time < act.until) return;
    if (act.is === 'falls') return this.does(b, 'lies', this.between(FALLS.lies), [act.hx, act.hz, act.up]);
    if (act.is === 'lies') return this.does(b, 'rises', FALLS.rises, [act.hx, act.hz, act.up]);
    if (act.is !== 'winds' || !this.isAtHand(b, LURCH.catches)) return this.stops(b);
    // Close, with both hands on them.
    const [dx, dz] = [b.at.x - at.x, b.at.z - at.z];
    const far = Math.hypot(dx, dz) || 1;
    if (!b.climb && far > HOLD.near && !this.person.cabin) this.shove(b, -dx / far, -dz / far, far - HOLD.near, 0.12);
    this.does(b, 'holds', Infinity);
    this.holding.push(b);
    this.tell('grabbed', b);
  }

  /** What a fight did with it is over, and it goes on as before. */
  private stops(b: Body): void {
    // Whoever lurched at nothing, or was thrown off, takes a moment. One that was struck comes on at once.
    const lurched = b.act?.is === 'winds' || b.act?.is === 'holds';
    [b.act, b.reaches, b.thinks, b.moves] = [null, false, this.time, this.time];
    b.again = this.time + (lurched ? this.between(LURCH.again) : 0);
    if (b.state === 'hunting') [b.gained, b.left] = [this.time, Infinity];
  }

  /** Moves one of them so far that way within so many seconds, as far as there is room. */
  private shove(b: Body, ux: number, uz: number, by: number, seconds: number): void {
    const { time } = this;
    const from = shownAt(b, time);
    if (b.climb?.sill) {
      // Whoever is struck in a pane goes back the way they came.
      b.climb.gone -= by * 2;
      if (b.climb.gone <= 0) this.offSill(b, true);
      return;
    }
    if (b.climb) {
      // On a stair there is only up and down.
      b.climb.gone = Math.max(0, b.climb.gone - by);
      return;
    }
    const where = whereOf(b.at);
    const map = this.mapOf(where);
    const { shut, level } = this.hungOn(where);
    for (let gone = 0; map && gone < by - 1e-6; gone += 0.1) {
      const step = Math.min(0.1, by - gone);
      const [x, z] = [b.at.x + ux * step, b.at.z + uz * step];
      if (!isFree(map, x, z, BODY.round * 0.8, b.at.level) || (shut && b.at.level === level && shut[indexAt(map, x, z)] === 1)) break;
      b.at = { ...b.at, x, z };
    }
    [b.was, b.went, b.comes, b.moves] = [from, time, time + seconds, time + seconds];
  }

  /** The way that one falls who is pushed that way: where there is room for all of them on the floor. */
  private room(b: Body, ux: number, uz: number): readonly [number, number] {
    const map = this.mapOf(whereOf(b.at));
    const angle = Math.atan2(uz, ux);
    if (map && !b.climb) for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, 3.1]) {
      const [cx, cz] = [Math.cos(angle + off), Math.sin(angle + off)];
      if ([0.6, 1.1, 1.6].every((far) => isFree(map, b.at.x + cx * far, b.at.z + cz * far, 0.1, b.at.level))) return [cx, cz];
    }
    return [ux, uz];
  }

  /** A blow lands on one of them, from somebody at `from`. What becomes of it. */
  strike(b: Body, { harm, does }: Pick<Hit, 'harm' | 'does'>, from: { x: number; z: number }, shoved = false): 'nothing' | 'staggers' | 'falls' | 'dies' {
    if (this.gone.has(b)) return 'nothing';
    b.taken += harm;
    const [dx, dz] = [b.at.x - from.x, b.at.z - from.z];
    const far = Math.hypot(dx, dz) || 1;
    const [ux, uz] = [dx / far, dz / far];
    const up = b.hx * ux + b.hz * uz < 0;
    if (b.taken >= b.tough) {
      this.dies(b, ux, uz, up);
      return 'dies';
    }
    if (b.state !== 'hunting') this.send(b, this.personGoal, 'hunting');
    b.sure = this.time;
    this.tell('struck', b);
    if (does === 'nothing') return does;
    if (isDown(b.act)) {
      // One that was about to get up lies there for a little longer.
      if (b.act?.is === 'rises') this.does(b, 'lies', FALLS.lies[0] * 0.5, [b.act.hx, b.act.hz, b.act.up]);
      return 'nothing';
    }
    this.thrown(b, ux, uz, does, shoved, up);
    return does;
  }

  private thrown(b: Body, ux: number, uz: number, does: 'staggers' | 'falls', shoved: boolean, up = true): void {
    this.shove(b, ux, uz, does === 'falls' ? FALLS.back : shoved ? STAGGERS.shoved : STAGGERS.back, 0.22);
    if (does === 'staggers') return this.does(b, 'staggers', this.between(shoved ? STAGGERS.shoveLasts : STAGGERS.lasts));
    this.does(b, 'falls', FALLS.falls, [...this.room(b, ux, uz), up]);
    this.tell('fell', b);
    this.noise('fall', { ...b.at }, false);
  }

  private dies(b: Body, ux: number, uz: number, up: boolean): void {
    const act = isDown(b.act) ? b.act : null;
    const at = b.climb ? this.offStairs(b) : b.at;
    const [hx, hz] = act ? [act.hx, act.hz] : this.room(b, ux, uz);
    this.dead.add({ who: b.who, origin: b.origin, part: b.part, at: { x: at.x, z: at.z, level: at.level, ...(at.inside ? { inside: { ...at.inside, stair: null } } : {}) }, hx, hz, up: act?.up ?? up, since: act ? -Infinity : this.time }, this.person.at);
    this.tell('died', b);
    if (!act) this.noise('fall', { ...at }, false);
    // They stay out of the count that they came from.
    this.gone.add(b);
    this.holding = this.holding.filter((o) => o !== b);
    this.world.homes.left(b.origin.from, b.origin.nth);
  }

  /** The person is free of all who hold them. How many that were. */
  throwOff(): number {
    const all = this.holding;
    const { at } = this.person;
    this.holding = [];
    for (const b of all) {
      const [dx, dz] = [b.at.x - at.x, b.at.z - at.z];
      const far = Math.hypot(dx, dz) || 1;
      this.thrown(b, dx / far, dz / far, this.luck.next() < HOLD.falls ? 'falls' : 'staggers', true);
    }
    return all.length;
  }

  // What the person feels of it.

  /** How much of their speed somebody keeps who goes that way: less with every one that presses, and hardly anything where many stand right ahead. */
  slows(dx: number, dz: number): number {
    const long = Math.hypot(dx, dz);
    if (this.holding.length > 0) return 0;
    if (isAloft(this.person.at)) return 1;
    if (long < 1e-9 || this.pressing === 0) return 1;
    const { at } = this.person;
    const where = whereOf(at);
    let ahead = 0;
    for (const b of this.bodies) {
      if (whereOf(b.at) !== where || isDown(b.act)) continue;
      const [ox, oz] = [b.at.x - at.x, b.at.z - at.z];
      const far = Math.hypot(ox, oz);
      if (far < PRESS.reach + 0.15 && (ox * dx + oz * dz) / long / Math.max(far, 1e-6) > PRESS.ahead) ahead++;
    }
    if ((ahead > 0 && this.pressing >= PRESS.held + 2) || ahead >= PRESS.held) return PRESS.parts;
    return (PRESS.slows[Math.min(this.pressing, PRESS.slows.length - 1)] as number) * (ahead > 0 ? 0.55 : 1);
  }

  /** Whether a sleeper wakes: somebody who is after them is close, or beats on a door so near that it is heard. */
  wakes(): boolean {
    const { at } = this.person;
    return this.bodies.some((b) => (b.state === 'beating' || b.state === 'hunting') && Math.hypot(b.at.x - at.x, b.at.z - at.z) < NOISES.beat * MUFFLED.wall && (b.at.inside?.floor ?? 0) === (at.inside?.floor ?? 0));
  }

  /** Whether anybody within so many metres is after the person: then time cannot be hurried. */
  isHunted(within: number = NOISES.beat): boolean {
    return this.bodies.some((b) => (b.state === 'hunting' || b.state === 'beating') && Math.hypot(b.at.x - this.person.at.x, b.at.z - this.person.at.z) < within);
  }
}

export type { Body, Core };
