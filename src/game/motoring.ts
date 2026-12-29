import { CAR_COLOURS, hasLights } from '../content/props.ts';
import type { SoundId } from '../content/sounds.ts';
import { THING_WORDS } from '../content/strings/things.ts';
import { V } from '../content/strings/vehicles.ts';
import { S } from '../content/strings/zh.ts';
import { drivesLeft } from '../content/regions.ts';
import { type ThingId } from '../content/things.ts';
import { CANS, CAR_SEATS, CHAIN_CUTS, CRASH, FAST, GETTING_IN, RUNS_DOWN, THROWN, VEHICLES, WIRES } from '../content/vehicles.ts';
import { PICKS } from '../content/locks.ts';
import type { NoiseKind } from '../content/zombies.ts';
import { fill } from '../core/fill.ts';
import { createRng, type Rng } from '../core/rng.ts';
import type { GivenWound } from '../sim/body/wounds.ts';
import type { Place } from '../content/wounds.ts';
import { freeIn } from '../sim/building/floorWalk.ts';
import { heightIn } from '../sim/building/house.ts';
import { RAMP_FLOOR } from '../sim/building/ramp.ts';
import type { Inside, Spot } from '../sim/city/levels.ts';
import { isFree, type WalkMap } from '../sim/city/walk.ts';
import { weaponOf } from '../sim/fight/blow.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import { bulkOfAll, type Stack } from '../sim/things/stack.ts';
import { HOLDS, listIn } from '../sim/things/carry.ts';
import type { Moves, Ref } from '../sim/things/moves.ts';
import { intoBox, type Line } from '../sim/things/point.ts';
import { vehicleWays } from '../sim/vehicle/about.ts';
import { battered, burstsAt, dented, type Dents, dentsOf, isHitLeft, runsInto, thrown, topples, WINDOW_GIVES } from '../sim/vehicle/crash.ts';
import { able, drive, type Hands, isFast, type Motion, NO_HANDS, standingAt, STEP, type Ways } from '../sim/vehicle/drive.ts';
import { type Fleet, keyOfVehicle, type KeptVehicles, type Pose, type Vehicle } from '../sim/vehicle/fleet.ts';
import type { GoesAlong } from '../sim/vehicle/railway.ts';
import type { Condition } from '../sim/vehicle/found.ts';
import { isDown } from '../sim/zombie/body.ts';
import { type Body, type Cabin, type Crowd, offBox } from '../sim/zombie/crowd.ts';
import type { Insides } from './insides.ts';
import type { Living } from './living.ts';
import { DECK, type Things } from './things.ts';
import { STREET } from '../sim/things/contents.ts';
import type { Walk } from './walker.ts';

/** Something that can be done at a vehicle or in it, in words. */
export interface Way {
  key: string;
  label: string;
  primary?: boolean;
  can?: boolean;
  does(): void;
}
/** One that is drawn by whoever draws those that are not where the street has them. */
export interface Seen {
  v: Vehicle;
  at: Pose;
  high: number;
  climbs: number;
  leans: number;
  lit: boolean;
  /** What is left of its looks: how it is dented, whether on its left, and which panes are gone, as `Condition` says. */
  dents: Dents;
  hitLeft: boolean;
  glass: number;
  /** Somebody sits in it, and is seen. */
  aboard: boolean;
}
/** How whoever rides two wheels sits there. */
export interface Rides {
  at: { x: number; y: number; z: number };
  heading: { x: number; z: number };
  up: number;
  round: number | null;
  gone: number;
  moves: boolean;
}
/** What stands on the board before whoever drives. */
export interface Dash {
  kind: 'car' | 'two' | 'pedals';
  kmh: number;
  /** From 0 to 1, or null for what has no tank. */
  fuel: number | null;
  engine: number;
  runs: boolean;
  flat: boolean;
}

export interface MotoringOf {
  seed: number;
  place: PlaceFile;
  fleet: Fleet;
  insides: Insides;
  walk(): Walk;
  things(): Things;
  living(): Living;
  crowd(): Crowd | null;
  guard(place: Place): number;
  /** Where ladders and ropes that somebody set stand in the open. */
  feet?(): readonly { x: number; z: number }[];
  /** The one that the save says they are in. */
  aboard?: string | null;
  /** How loud it is where, for whoever hears it. */
  noise(kind: NoiseKind, at: Spot): void;
  on: {
    tell(text: string): void;
    hurt(wounds: readonly GivenWound[], health: number): void;
    /** They were thrown off, and lie there for so many seconds. */
    thrown(seconds: number): void;
    sounds(id: SoundId, pitch?: number, gain?: number): void;
    /** Glass of a window lies there. */
    shards(at: { x: number; z: number; turn: number }): void;
    /** They begin to ride, or are on their feet again. */
    mounts(): void;
  };
}

export interface Motoring {
  readonly fleet: Fleet;
  /** What they sit in or on, and what they push along. */
  aboard(): Vehicle | null;
  pushes(): Vehicle | null;
  /** What they stand before. */
  before(): Vehicle | null;
  motion(): Motion | null;
  /** Whether its engine is on. */
  runs(): boolean;
  /** The vehicle that a line meets before it has gone so far. */
  pointed(line: Line, before: number, floor: number | null): Vehicle | null;
  nearest(within: number): Vehicle | null;
  /** Where one would stand for it, from somewhere. */
  standFor(v: Vehicle, near: { x: number; z: number }): { x: number; z: number } | null;
  /** Goes up to one, and stands before it. */
  go(v: Vehicle, run: boolean): void;
  leave(): void;
  /** What they are in goes, and all that stands there: for a train. */
  carry(by: GoesAlong): void;
  /**
   * One frame, in place of walking for whoever is aboard. Of time that is hurried `hurried` seconds of play went by in it:
   * an engine that is on goes on for as long, and what still rolls comes to rest at its own pace.
   */
  step(dt: number, hands: Hands, hurried?: number): void;
  /** What can be done just now, and what one sees. Null when they are at none. */
  menu(all: boolean): { title: string; lines: string[]; ways: Way[] } | null;
  getOut(): boolean;
  /** Where they would stand if they got out of a car now. Null on two wheels and on foot, and where no door opens. */
  door(): Spot | null;
  engine(): void;
  horn(): void;
  dash(): Dash | null;
  cabin(): Cabin | undefined;
  /** What `Living` asks: what they do, and how they are shut in. */
  rides(): { doing: 'ride' | 'sit' | 'stand' | 'walk'; moves: boolean; cabin: 'open' | 'closed' | 'locked' | null } | null;
  /** What is drawn, for a floor that is looked at or the streets. */
  seen(at: Spot, floor: number | null): readonly Seen[];
  /** How they sit on two wheels. Null for whoever is on their feet, or in a car, where nobody sees them. */
  onWheels(): Rides | null;
  /** They press a car key, and somewhere lamps blink. */
  press(k: string | undefined): void;
  keyWords(k: string | undefined): string | null;
  kept(trains?: Readonly<Record<string, number>>): KeptVehicles;
  /** Puts them in one at once, for looking around by hand and for stills. */
  board(v: Vehicle, opts?: { runs?: boolean }): void;
}

/** Metres: how near one stands to be at it, and how far one may go from it. */
const [THERE, AWAY] = [0.75, 1.3];
/** Metres that one may stand higher than what they are at. */
const ARM = 1;
/** Metres from which on one drives toward a ramp. */
const RAMP_SEEN = 30;
/** Seconds between two times that an engine is heard. */
const HEARD = 0.8;
/** Kilometres a turn of the pedals... in metres: so far goes a bicycle while its pedals go round once. */
const ROUND = 4.2;
/** So many steps of a drive are gone in one frame at the most: a fifth of a second. */
const MOST_STEPS = 12;
/** Slower than this one may get out. */
const STANDS = 0.6;
/** Metres a second at which somebody who has no breath left still pedals. */
const SPENT = 3;

const wordOf = (v: Vehicle): string => (v.taxi ? V.taxi : V[v.kind]);
const colourWord = (v: Vehicle): string => V.colours.split(' ')[Math.floor(v.variant / 6) % CAR_COLOURS.length] ?? '';
export const nameOfVehicle = (v: Vehicle): string => (v.facts.is === 'car' && !v.taxi ? fill(V.colourOf, { colour: colourWord(v), name: wordOf(v) }) : wordOf(v));

type Seat = {
  v: Vehicle;
  now: Motion;
  was: Motion;
  /** Seconds of the next step that have gone by. */
  rest: number;
  engine: boolean;
  gone: number;
  leans: number;
  /** The share of a window that blows have taken. */
  blows: number;
  heard: number;
  scrapes: number;
};

export function createMotoring({ seed, place, fleet, insides, walk, things, living, crowd, guard, feet = () => [], aboard = null, noise, on }: MotoringOf): Motoring {
  let seat: Seat | null = null;
  let beside: Vehicle | null = null;
  let toward: { v: Vehicle; stand: { x: number; z: number } } | null = null;
  let pushing: Vehicle | null = null;
  let nth = 0;
  const luckOf = (what: string, v: Vehicle): Rng => createRng(seed).fork('driving', what, v.id, Math.round(living().minute() * 10), nth++);
  const left = drivesLeft(place.centre);
  const moves = (): Moves => things().moves;
  const say = (text: string, words: Record<string, string | number> = {}): void => on.tell(fill(text, words));
  const spotOf = (p: Pose): Spot => ({ x: p.x, z: p.z, level: p.level, ...(p.inside ? { inside: p.inside } : {}) });
  const headOf = (turn: number): { x: number; z: number } => ({ x: Math.cos(turn), z: Math.sin(turn) });
  const highAt = (p: Pose): number => heightIn(insides, spotOf(p));
  const mapAt = (inside: Inside | null | undefined): WalkMap | null => (inside ? (insides.house(inside.building)?.mapOf(inside) ?? null) : insides.outside);

  /** Under a block that stands open the street goes on, whichever of the two a spot there says. */
  const isUnder = ({ x, z, inside }: Pick<Pose, 'x' | 'z' | 'inside'>): boolean => inside != null && inside.floor === 0 && !inside.stair && insides.under(x, z) === inside.building;
  /** Whether two are on one ground: on one floor, or out of doors and not one over the other. */
  const isBy = (a: Spot, b: Spot): boolean => {
    const [f, g] = [a, b].map((s) => (s.inside && !isUnder(s) ? s.inside : null));
    return f && g ? f.building === g.building && f.floor === g.floor : !f && !g && Math.abs(heightIn(insides, a) - heightIn(insides, b)) < ARM;
  };
  /** Where one could ride from there: in the street, on a bridge, and in a car park that has a ramp. Null in a house, where one only pushes. */
  const ridesFrom = (at: Pose): Pose | null => {
    if (!at.inside) return at;
    if (at.inside.floor === RAMP_FLOOR && insides.house(at.inside.building)?.frame.ramp) return at;
    return isUnder(at) && isFree(insides.outside, at.x, at.z, 0.3) ? { x: at.x, z: at.z, turn: at.turn, level: 0 } : null;
  };

  const carried = (test: (s: Stack) => boolean): { ref: Ref; stack: Stack } | null => {
    for (const hold of HOLDS) for (const [at, stack] of listIn(moves().carry, hold).entries()) if (test(stack)) return { ref: { from: hold, at }, stack };
    return null;
  };
  const has = (ids: ReadonlySet<ThingId>): { ref: Ref; stack: Stack } | null => carried((s) => ids.has(s.id));
  const keyFor = (v: Vehicle): boolean => carried((s) => s.id === 'car-key' && fleet.ofKey(s.k) === v) !== null;
  const litresIn = (s: Stack): number => ((CANS[s.id]?.litres ?? 0) * (s.q ?? CANS[s.id]?.found ?? 0)) / 1000;

  /** Beside its doors, behind it and before it: the nearest spot that is free, from somewhere. `sides` only beside its doors, as one gets out. */
  const standBy = (v: Vehicle, near: { x: number; z: number }, sides = false): { x: number; z: number } | null => {
    const { x, z, turn, level, inside } = v.at;
    const map = mapAt(inside);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [hl, hw] = [v.facts.long / 2, v.facts.wide / 2];
    let [best, least]: [{ x: number; z: number } | null, number] = [null, Infinity];
    const spots: (readonly [number, number])[] = [];
    for (const off of [0.42, 0.7, 1]) for (const u of v.facts.is === 'car' ? [0.35, -0.5, 1.1, -1.4] : [0, -0.4]) spots.push([u, hw + off], [u, -hw - off]);
    for (const off of [0.42, 0.7]) spots.push([-hl - off, 0], [hl + off, 0]);
    for (const [n, [u, w]] of spots.entries()) {
      const at = { x: x + c * u - s * w, z: z + s * u + c * w };
      const far = sides ? n * 0.1 + (Math.sign(w) === (left ? 1 : -1) ? 0 : 0.04) : Math.hypot(at.x - near.x, at.z - near.z) + Math.max(0, Math.abs(u) - 1) * 0.4;
      if (far < least && map && isFree(map, at.x, at.z, 0.3, level)) [best, least] = [at, far];
    }
    return best;
  };

  const shut = (v: Vehicle): boolean => v.facts.is === 'car' && (fleet.stateOf(v).glass & 2) === 0;
  const stop = (): void => {
    if (seat) seat.engine = false;
  };

  /** They sit in it from now on, or on it. */
  const mount = (v: Vehicle, engine = false): void => {
    const at = v.at;
    if (fleet.stateOf(v).key === 'by') {
      // The key on the ground beside it stays there when it is driven off.
      const spot = standBy(v, walk().at());
      if (spot && !at.inside) {
        fleet.change(v, { key: 'away' });
        things().stuff.lay(at.level === 1 ? DECK : STREET, spot, { id: 'car-key', n: 1, k: keyOfVehicle(v) });
      }
    }
    if (v.at === v.home || fleet.ground.isStanding(v.id)) fleet.take(v);
    fleet.moves(v, { ...at });
    const m = standingAt({ ...at }, highAt(at));
    seat = { v, now: m, was: m, rest: 0, engine, gone: 0, leans: 0, blows: 0, heard: 0, scrapes: 0 };
    [beside, toward, pushing] = [null, null, null];
    things().stop();
    living().stop();
    walk().ride(spotOf(at), headOf(at.turn));
    on.mounts();
  };
  /** Whoever gets off under a block that stands open is on its ground floor, as if they had walked in: its stairs and lifts are there. */
  const onFeet = (at: Spot): Spot => {
    const building = at.inside || at.level === 1 ? null : insides.under(at.x, at.z);
    const inside = building === null ? null : { building, floor: 0, stair: null };
    const house = building === null ? undefined : insides.house(building);
    const [plan, map] = [house?.known(0), inside && house?.mapOf(inside)];
    return plan && map && inside ? { ...freeIn(plan, map, at), level: 0, inside } : at;
  };
  /** Where it stands from now on. */
  const parks = (v: Vehicle, at: Pose): void => fleet.put(v, at);
  const getOut = (forced = false): boolean => {
    if (!seat) return false;
    const { v, now } = seat;
    if (!forced && Math.abs(now.speed) > STANDS) return say(V.sayMoving), false;
    parks(v, now.at);
    const spot = standBy(v, now.at, true) ?? standBy(v, now.at);
    // On two wheels one only has to stand up.
    if (!spot && !forced && v.facts.is === 'car') {
      // Nothing opens there: they stay in it, and it stays where it is.
      fleet.take(v);
      fleet.moves(v, now.at);
      say(V.sayNoOut);
      return false;
    }
    seat = null;
    living().stop();
    walk().ride(onFeet({ ...spotOf(v.at), ...(spot ?? {}) }), headOf(v.at.turn));
    if (v.facts.is === 'car') on.sounds('car-door', 0.94);
    on.mounts();
    return true;
  };

  /** Hands at work, one go at a time. */
  const work = (what: Parameters<Living['work']>[0], seconds: number, done: () => void): void => living().work(what, seconds * living().hindered(), done);

  const starts = (v: Vehicle, s: Seat): void => {
    const state = fleet.stateOf(v);
    if (state.engine <= 0) return say(V.engineGone);
    if (!state.battery) return on.sounds('switch-click', 0.7), say(V.sayFlatBattery);
    on.sounds('engine-crank');
    noise('idles', spotOf(s.now.at));
    if (state.fuel <= 0) return say(V.sayDry);
    if (state.engine < CRASH.hurt && luckOf('starts', v).next() < GETTING_IN.start.coughs) return say(V.sayCoughs);
    s.engine = true;
    living().stop();
  };
  const engine = (): void => {
    const s = seat;
    if (!s || s.v.facts.is === 'bicycle') return;
    if (s.engine) {
      s.engine = false;
      return on.sounds('engine-off');
    }
    const state = fleet.stateOf(s.v);
    if (state.key !== 'in' && !state.wired && !keyFor(s.v)) return say(V.sayNoKey);
    work('start', GETTING_IN.start.seconds, () => {
      if (seat !== s) return;
      // Whoever has the key puts it where it belongs. It stays with them: they take it along when they go.
      starts(s.v, s);
    });
  };
  const wire = (): void => {
    const s = seat;
    if (!s) return;
    const { wire: w } = GETTING_IN;
    work('wire', w.seconds * (1 - 0.35 * living().skills.wire), () => {
      if (seat !== s) return;
      const state = fleet.stateOf(s.v);
      if (state.engine <= 0) return say(V.engineGone);
      if (!state.battery) return say(V.sayFlatBattery);
      const luck = luckOf('wires', s.v);
      const [does, shorts] = [luck.next(), luck.next()];
      const opens = does < wireChance();
      living().practises('wire', Math.min(1, living().skills.wire + (1 - living().skills.wire) * w.learns[opens ? 1 : 0]));
      noise('creep', spotOf(s.now.at));
      if (opens) {
        fleet.change(s.v, { wired: true });
        starts(s.v, s);
        if (s.engine) say(V.sayWired);
      } else if (shorts < w.shorts) {
        fleet.change(s.v, { battery: false });
        on.sounds('lock-snap', 0.8);
        say(V.sayShorted);
      } else {
        say(V.sayNotYet);
        wire();
      }
    });
  };
  const wireChance = (): number => {
    const { wire: w } = GETTING_IN;
    return Math.min(0.96, w.sure + (w.skilled - w.sure) * living().skills.wire + (has(WIRES) ? w.tool : 0));
  };

  const smash = (v: Vehicle): void => {
    const held = moves().carry.held;
    const weapon = held && weaponOf(held.id);
    const bare = !weapon || weapon.rank === 'hands' || weapon.rank === 'gun';
    work('force', bare ? GETTING_IN.window.bare : GETTING_IN.window.seconds, () => {
      const at = walk().at();
      const luck = luckOf('smashes', v);
      fleet.change(v, { glass: fleet.stateOf(v).glass | 2, locked: false });
      noise('glass', at);
      on.sounds('glass-break');
      const { x, z } = v.at;
      const long = Math.hypot(at.x - x, at.z - z) || 1;
      on.shards({ x: x + ((at.x - x) / long) * (v.facts.wide / 2 + 0.25), z: z + ((at.z - z) / long) * (v.facts.wide / 2 + 0.25), turn: v.at.turn });
      if (!bare) return;
      const where: Place = luck.next() < 0.5 ? 'arm-right' : 'hand-right';
      const [cuts, turned, deep, a, b] = [luck.next(), luck.next(), luck.next(), luck.next(), luck.next()];
      if (cuts < GETTING_IN.window.cuts && turned >= guard(where)) on.hurt([{ kind: 'cut', place: where, deep: deep * 0.7, luck: [a, b] }], 0);
    });
  };
  const pick = (v: Vehicle): void => {
    const tool = pickTool();
    if (!tool) return;
    work('pick', GETTING_IN.pick.seconds * (1 - 0.4 * living().skills.pick), () => {
      const luck = luckOf('picks', v);
      const opens = luck.next() < pickChance(tool.good);
      living().practises('pick', Math.min(1, living().skills.pick + (1 - living().skills.pick) * (opens ? 0.05 : 0.02)));
      noise('creep', walk().at());
      if (!opens) {
        if (luck.next() < tool.breaks) {
          const own = carried((s) => s.id === tool.id);
          if (own) moves().turn(own.ref, 1, []);
          return on.sounds('lock-snap', 1.3);
        }
        return pick(v);
      }
      fleet.change(v, { locked: false });
      on.sounds('lock-turn');
      say(S.say_unlocked);
    });
  };
  const pickTool = (): { id: ThingId; good: number; breaks: number } | null => {
    let best: { id: ThingId; good: number; breaks: number } | null = null;
    for (const hold of HOLDS) for (const s of listIn(moves().carry, hold)) {
      const own = PICKS[s.id];
      if (own && (!best || own.good > best.good)) best = { id: s.id, good: own.good, breaks: own.breaks };
    }
    return best;
  };
  const pickChance = (good: number): number => Math.min(0.95, GETTING_IN.pick.sure * good + (0.95 - GETTING_IN.pick.sure * good) * living().skills.pick * 0.7);
  const chanceWord = (chance: number): string => (chance >= 0.6 ? S.chance_good : chance >= 0.3 ? S.chance_fair : chance >= 0.1 ? S.chance_hard : S.chance_none);

  const nameOfThing = (id: ThingId): string => THING_WORDS[id][0];
  /** What can be done from beside it with what they have: fuel in and out, air, a battery. */
  const repairs = (v: Vehicle): Way[] => {
    const state = fleet.stateOf(v);
    const { facts } = v;
    const out: Way[] = [];
    const can = facts.tank > 0 ? carried((s) => litresIn(s) > 0.05) : null;
    if (can && state.fuel < facts.tank - 0.5) out.push({
      key: 'pour', label: fill(V.pour, { name: nameOfThing(can.stack.id) }), does: () => work('pour', GETTING_IN.pour.seconds, () => {
        const own = carried((s) => litresIn(s) > 0.05);
        const now = fleet.stateOf(v);
        if (!own) return;
        const whole = CANS[own.stack.id]?.litres ?? 1;
        const goes = Math.min(litresIn(own.stack), facts.tank - now.fuel);
        moves().turn(own.ref, 1, [{ id: own.stack.id, n: 1, q: Math.max(0, Math.round(((litresIn(own.stack) - goes) / whole) * 1000)) }]);
        fleet.change(v, { fuel: now.fuel + goes });
        say(V.sayPoured, { l: goes.toFixed(1) });
      }),
    });
    const hose = has(HOSE);
    const empty = facts.tank > 0 ? carried((s) => CANS[s.id] !== undefined && litresIn(s) < (CANS[s.id]?.litres ?? 0) - 0.2) : null;
    if (hose && empty && state.fuel > 0.2) out.push({
      key: 'siphon', label: fill(V.siphon, { name: nameOfThing(empty.stack.id) }), does: () => work('siphon', GETTING_IN.siphon.seconds, () => {
        const own = carried((s) => CANS[s.id] !== undefined && litresIn(s) < (CANS[s.id]?.litres ?? 0) - 0.2);
        const now = fleet.stateOf(v);
        if (!own || !has(HOSE)) return;
        const whole = CANS[own.stack.id]?.litres ?? 1;
        const goes = Math.min(whole - litresIn(own.stack), now.fuel);
        moves().turn(own.ref, 1, [{ id: own.stack.id, n: 1, q: Math.round(((litresIn(own.stack) + goes) / whole) * 1000) }]);
        fleet.change(v, { fuel: Math.max(0, now.fuel - goes) });
        say(V.sayDrawn, { l: goes.toFixed(1) });
      }),
    });
    // A bicycle pump does for whatever has two wheels, and for a car with patience.
    if (state.flat > 0 && has(PUMP)) out.push({
      key: 'pump', label: V.pumpUp, primary: facts.is === 'bicycle', does: () => work('pump', GETTING_IN.pump.seconds * (facts.is === 'car' ? 2.2 : 1), () => {
        const now = fleet.stateOf(v);
        fleet.change(v, { flat: Math.max(0, now.flat - 1) });
        say(V.sayPumped);
      }),
    });
    if (!state.battery && facts.is === 'car' && has(BATTERY)) out.push({
      key: 'battery', label: V.newBattery, does: () => work('battery', GETTING_IN.battery.seconds, () => {
        const own = has(BATTERY);
        if (!own) return;
        moves().turn(own.ref, 1, []);
        fleet.change(v, { battery: true });
        say(V.sayBattery);
      }),
    });
    return out;
  };

  /** What one sees of it. */
  const looks = (v: Vehicle, state: Condition, within: boolean): string[] => {
    const out: string[] = [];
    const { is, tank } = v.facts;
    if (!within) {
      if (state.locked) out.push(is === 'car' ? V.isLocked : is === 'bicycle' ? V.isChained : V.isLockedBars);
      if ((state.glass & 2) !== 0) out.push(V.windowGone);
      if (state.key === 'by') out.push(V.keyBy);
    }
    if (state.key === 'in') out.push(V.keyIn);
    if (state.flat > 0) out.push(V.tyreFlat);
    if (is !== 'bicycle' && state.engine <= 0) out.push(V.engineGone);
    else if (state.engine < CRASH.hurt) out.push(V.engineHurt);
    if (within && !state.battery) out.push(V.noBattery);
    if (tank > 0 && (within || (!state.locked && is !== 'car'))) out.push(state.fuel < 0.05 ? V.tankDry : fill(V.tankLeft, { l: Math.max(1, Math.round(state.fuel)) }));
    return out;
  };
  /** Both hands are at the bars. */
  const handsFull = (): boolean => {
    const { hand, hands } = moves().carry;
    return hand !== null || bulkOfAll(hands) > 6;
  };
  const takesKey = (v: Vehicle): void => {
    fleet.change(v, { key: 'away' });
    moves().receive({ id: 'car-key', n: 1, k: keyOfVehicle(v) });
    on.sounds('lock-turn', 1.2);
  };
  const ridesOff = (v: Vehicle): void => {
    if (handsFull()) return say(V.sayHandsFull);
    const from = ridesFrom(v.at);
    if (!from) return say(V.sayIndoors);
    if (from !== v.at) fleet.moves(v, from);
    mount(v);
  };

  const outside = (v: Vehicle): Way[] => {
    const state = fleet.stateOf(v);
    const { is } = v.facts;
    const out: Way[] = [];
    if (state.key === 'by') out.push({ key: 'key', label: V.takeKey, primary: true, does: () => takesKey(v) });
    if (state.locked) {
      if (is === 'bicycle') {
        const cutter = has(CHAIN_CUTS);
        if (cutter) out.push({ key: 'cut', label: fill(V.cutChain, { name: nameOfThing(cutter.stack.id) }), primary: true, does: () => work('cut', GETTING_IN.chain.seconds, () => {
          fleet.change(v, { locked: false });
          noise('search', walk().at());
          on.sounds('lock-snap');
          say(V.sayUnchained);
        }) });
        return [...out, ...repairs(v)];
      }
      if (keyFor(v)) out.push({ key: 'unlock', label: V.byKey, primary: true, does: () => work('unlock', 0.9, () => {
        fleet.change(v, { locked: false });
        on.sounds('lock-turn');
        say(S.say_unlocked);
      }) });
      const tool = pickTool();
      if (tool) out.push({ key: 'pick', label: fill(V.byPick, { name: nameOfThing(tool.id), chance: chanceWord(pickChance(tool.good)) }), does: () => pick(v) });
      if (is === 'car') {
        const held = moves().carry.held;
        const weapon = held && weaponOf(held.id);
        const bare = !weapon || weapon.rank === 'hands' || weapon.rank === 'gun';
        out.push({ key: 'smash', label: bare ? V.smashBare : fill(V.smashWith, { name: nameOfThing((held as Stack).id) }), does: () => smash(v) });
      }
      return [...out, ...repairs(v)];
    }
    if (is === 'car' || ridesFrom(v.at)) out.push({ key: 'on', label: is === 'car' ? V.getIn : V.getOn, primary: state.key !== 'by', does: () => {
      if (is === 'car') on.sounds('car-door');
      if (is === 'car') mount(v);
      else ridesOff(v);
    } });
    if (is === 'car') {
      out.push({ key: 'boot', label: V.boot, does: () => looksInto(v, 'boot') }, { key: 'cabin', label: V.cabin, does: () => looksInto(v, 'cabin') });
      if (state.key === 'in') out.push({ key: 'key', label: V.takeKey, does: () => takesKey(v) });
    } else out.push({ key: 'push', label: V.push, primary: !ridesFrom(v.at), does: () => pushes(v) });
    return [...out, ...repairs(v)];
  };
  const looksInto = (v: Vehicle, part: 'boot' | 'cabin'): void => things().lookInto({ id: v.id, ...v.at, variant: v.variant, home: v.home, seats: v.facts.seats }, part);
  const within = (s: Seat): Way[] => {
    const { v } = s;
    const state = fleet.stateOf(v);
    const { is } = v.facts;
    const out: Way[] = [];
    const stands = Math.abs(s.now.speed) < STANDS;
    if (is !== 'bicycle') {
      const starts = state.key === 'in' || state.wired;
      if (s.engine) out.push({ key: 'engine', label: V.engineOff, does: engine });
      else if (starts || keyFor(v)) out.push({ key: 'engine', label: starts ? V.start : V.startKey, primary: true, can: state.engine > 0, does: engine });
      else out.push({ key: 'wire', label: fill(V.wire, { chance: chanceWord(wireChance()) }), primary: true, can: state.engine > 0, does: wire });
    }
    out.push({ key: 'out', label: V.getOut, can: stands, does: () => void getOut() });
    if (is === 'car') {
      out.push({ key: 'cabin', label: V.cabin, can: stands, does: () => looksInto(v, 'cabin') }, { key: 'boot', label: V.boot, can: stands, does: () => looksInto(v, 'boot') });
      if (stands && !s.engine) out.push({ key: 'rest', label: V.rest, does: () => living().leanBack(CAR_SEATS) });
      if (state.battery) out.push({ key: 'horn', label: V.horn, does: horn });
    }
    if (state.key === 'in' && !s.engine) out.push({ key: 'key', label: V.takeKey, does: () => takesKey(v) });
    return out;
  };
  const horn = (): void => {
    if (!seat || seat.v.facts.is === 'bicycle' || !fleet.stateOf(seat.v).battery) return;
    noise('horn', spotOf(seat.now.at));
    on.sounds('horn', seat.v.kind === 'van' ? 0.86 : seat.v.facts.is === 'car' ? 1 : 1.3);
  };

  /** Along beside them, at a walk. */
  const pushes = (v: Vehicle): void => {
    if (handsFull()) return say(V.sayHandsFull);
    fleet.take(v);
    [pushing, beside, toward] = [v, null, null];
    drags();
  };
  const drags = (): void => {
    const v = pushing;
    if (!v) return;
    const [at, way] = [walk().at(), walk().heading()];
    if (at.inside?.stair) return letGo();
    const was = v.at.turn;
    const to = Math.atan2(way.z, way.x);
    const turn = was + Math.atan2(Math.sin(to - was), Math.cos(to - was)) * 0.25;
    const side = 0.52;
    fleet.moves(v, { x: at.x - Math.sin(turn) * side, z: at.z + Math.cos(turn) * side, turn, level: at.level, inside: at.inside && !isUnder(at) ? { ...at.inside, stair: null } : null });
  };
  const letGo = (): void => {
    const v = pushing;
    pushing = null;
    if (!v) return;
    const { inside, ...at } = v.at;
    fleet.put(v, inside ? { ...at, inside } : at);
  };

  /** What it runs into, and what comes of it. */
  const hits = (s: Seat, speed: number, ahead: number): void => {
    const { v } = s;
    const at = spotOf(s.now.at);
    if (speed < CRASH.from) return;
    const luck = luckOf('crashes', v);
    const was = fleet.stateOf(v);
    const now = battered(v.facts, was, speed, ahead, luck);
    fleet.change(v, now);
    on.sounds(speed > 6 ? 'crash' : 'bump', 1, Math.min(1.3, 0.4 + speed / 12));
    noise(speed > 6 ? 'wreck' : 'clang', at);
    if (now.glass !== was.glass) on.sounds('glass-break');
    if (now.engine <= 0 && was.engine > 0) say(V.sayWrecked);
    if (now.engine <= 0 || (speed > 9 && luck.next() < 0.5)) {
      if (s.engine) on.sounds('engine-off');
      s.engine = false;
    }
    suffers(s, speed, luck);
  };
  const suffers = (s: Seat, speed: number, luck: Rng): void => {
    const { wounds, health, off } = thrown(s.v.facts, speed, luck, guard);
    if (health > 0) on.hurt(wounds, health);
    if (!off || seat !== s) return;
    stop();
    const from = s.now;
    s.now = { ...from, speed: 0, slide: 0 };
    getOut(true);
    on.thrown(THROWN.down);
    say(V.sayThrown);
  };

  /** When each of them was hit last. */
  const struck = new WeakMap<Body, number>();
  /** Those who stand where it goes. */
  const runsDown = (s: Seat, real: number): void => {
    const now = crowd();
    if (!now) return;
    const { v } = s;
    const m = s.now;
    const pace = Math.abs(m.speed);
    if (pace < RUNS_DOWN.pushes) return;
    const { x, z, turn } = m.at;
    const [c, sn] = [Math.cos(turn), Math.sin(turn)];
    const box = { x, z, turn, halfLong: v.facts.long / 2, halfWide: v.facts.wide / 2 };
    for (const b of [...now.bodies]) {
      const far = Math.hypot(b.at.x - x, b.at.z - z);
      if (far > 4 || b.climb || (b.at.inside?.building ?? null) !== (m.at.inside?.building ?? null) || (b.at.inside?.floor ?? 0) !== (m.at.inside?.floor ?? 0) || b.at.level !== m.at.level) continue;
      if (offBox(box, now.where(b)) > 0.22 || real - (struck.get(b) ?? -Infinity) < RUNS_DOWN.again) continue;
      const u = (b.at.x - x) * c + (b.at.z - z) * sn;
      // Those at its sides are brushed aside, and only what is before it is hit. Whoever lies there it goes over.
      const isBefore = u * Math.sign(m.speed) > box.halfLong * 0.55;
      const lies = isDown(b.act);
      if (!isBefore && !lies) continue;
      struck.set(b, real);
      const { harm, does, keeps } = runsInto(v.facts, m.speed);
      if (does === 'nothing') continue;
      const from = { x: b.at.x - c * Math.sign(m.speed) - (b.at.z - z) * 0.05, z: b.at.z - sn * Math.sign(m.speed) + (b.at.x - x) * 0.05 };
      now.strike(b, { harm: lies ? harm * 0.6 : harm, does }, from, does === 'staggers');
      const luck = luckOf('runs down', v);
      if (lies) {
        s.now = { ...s.now, speed: s.now.speed * (1 - (1 - keeps) * 0.4) };
        continue;
      }
      on.sounds('hit-blunt', 0.8, Math.min(1.4, 0.6 + pace / 14));
      noise(pace > 6 ? 'crash' : 'blow', spotOf(m.at));
      const was = fleet.stateOf(v);
      const after = dented(v.facts, was, pace, luck);
      if (after !== was) fleet.change(v, after);
      if (after.engine <= 0 && was.engine > 0) {
        s.engine = false;
        say(V.sayWrecked);
      }
      s.now = { ...s.now, speed: s.now.speed * keeps };
      if (topples(v.facts, pace)) return suffers(s, Math.max(pace, THROWN.rider + 1), luck);
    }
  };

  /** The building whose ramp somebody drives toward, forwards or backwards. */
  const rampAhead = ({ at: { x, z, turn }, speed }: Motion): number | null => {
    if (Math.abs(speed) < 1) return null;
    const [hx, hz] = [Math.cos(turn) * Math.sign(speed), Math.sin(turn) * Math.sign(speed)];
    const door = insides.doorsNear(x, z, RAMP_SEEN).find((d) => d.kind === 'ramp' && (d.x - x) * hx + (d.z - z) * hz > 0.5 * Math.hypot(d.x - x, d.z - z));
    return door?.building ?? null;
  };
  let real = 0;
  /** So much of what is in the tank goes. Without any the engine is off. */
  const burns = (s: Seat, litres: number): boolean => {
    const fuel = Math.max(0, fleet.stateOf(s.v).fuel - litres);
    fleet.change(s.v, { fuel });
    if (fuel > 0) return true;
    s.engine = false;
    on.sounds('engine-off');
    say(V.sayDry);
    return false;
  };
  const idling = (s: Seat, seconds: number): number => ((seconds * 0.6) / 60) * s.v.facts.idles;
  const step = (dt: number, given: Hands, hurried = 0): void => {
    real += dt;
    const at = walk().at();
    // Nobody takes a bicycle along up a ladder.
    if (pushing && at.air) letGo();
    if (pushing) {
      drags();
      if (crowd()?.holding.length) letGo();
    }
    if (toward && !walk().busy()) {
      const { v, stand } = toward;
      toward = null;
      if (Math.hypot(at.x - stand.x, at.z - stand.z) < THERE && isBy(at, spotOf(v.at))) {
        beside = v;
        // What is not locked and has no key to turn is simply taken.
        if (v.facts.is === 'bicycle' && !fleet.stateOf(v).locked && fleet.stateOf(v).flat === 0 && ridesFrom(v.at)) ridesOff(v);
      }
    }
    if (beside && at.air) beside = null;
    if (beside && !seat) {
      const box = { ...beside.at, halfLong: beside.facts.long / 2, halfWide: beside.facts.wide / 2 };
      if (offBox(box, at) > AWAY || !isBy(at, spotOf(beside.at))) beside = null;
    }
    const s = seat;
    insides.drivesTo(s && !s.now.at.inside ? rampAhead(s.now) : null);
    if (!s || dt <= 0) return;
    if (hurried > 0) {
      // Whoever takes the wheel has time go at its own pace again.
      if (given.pedal !== 0 || given.wheel !== 0) living().hurry(1);
      if (s.engine && burns(s, idling(s, hurried)) && (s.heard -= hurried) <= 0) {
        s.heard = HEARD;
        noise('idles', spotOf(s.now.at));
      }
      // Somebody who fell asleep at the wheel rolls on until the car stands.
      if (Math.abs(s.now.speed) < 0.05) return;
    }
    const { v } = s;
    const { facts } = v;
    const held = (crowd()?.holding.length ?? 0) > 0;
    if (held && facts.is !== 'car') {
      stop();
      s.now = { ...s.now, speed: 0 };
      getOut(true);
      return say(V.sayPulled);
    }
    const asleep = living().sleeping() !== null || living().posture() !== null;
    const hands = asleep ? NO_HANDS : given;
    if ((given.pedal !== 0 || given.wheel !== 0) && !living().sleeping()?.fell) {
      // Whoever drives has shut their bag and sits up.
      if (s.engine || facts.is === 'bicycle') things().stop();
      if (living().posture() && !living().sleeping()) living().stop();
    }
    const state = fleet.stateOf(v);
    const body = living().body;
    const tired = facts.is === 'bicycle' && (body.winded || body.stamina <= 0.01);
    const can = able(facts, state, s.engine);
    if (tired) can.top = Math.min(can.top, SPENT);
    if (facts.is === 'bicycle') can.top *= Math.min(1, living().effect().pace * 1.05);
    const ways: Ways = vehicleWays(insides, s.now.at, feet());
    // A frame longer than that was a stop, for a car like for whoever walks: what was missed is not made up for.
    s.rest = Math.min(s.rest + dt, MOST_STEPS * STEP);
    let metres = 0;
    const before = s.now;
    while (s.rest >= STEP) {
      s.rest -= STEP;
      s.was = s.now;
      const { motion, met } = drive(s.now, hands, facts, can, ways);
      metres += Math.hypot(motion.at.x - s.now.at.x, motion.at.z - s.now.at.z);
      s.now = motion;
      if (met?.what === 'hits') {
        if (met.speed > CRASH.from) hits(s, met.speed, met.ahead);
        else if (Math.abs(motion.speed) > 2 && real - s.scrapes > 0.5) {
          s.scrapes = real;
          on.sounds('bump', 1.3, 0.35);
        }
      } else if (met?.what === 'kerb' && burstsAt(met.speed, luckOf('kerb', v).next())) {
        fleet.change(v, { flat: Math.min(facts.is === 'car' ? 4 : 2, fleet.stateOf(v).flat + 1) });
        on.sounds('tyre-burst');
        noise('clang', spotOf(motion.at));
        say(V.sayTyre);
      }
      if (seat !== s) return;
    }
    runsDown(s, real);
    if (seat !== s) return;
    s.gone += metres * Math.sign(s.now.speed || 1);
    // How far it leans: into the bend, by how hard it goes round.
    const turned = Math.atan2(Math.sin(s.now.at.turn - before.at.turn), Math.cos(s.now.at.turn - before.at.turn)) / dt;
    const wants = facts.is === 'car' ? -Math.max(-0.05, Math.min(0.05, turned * s.now.speed * 0.007)) : Math.max(-0.5, Math.min(0.5, (turned * s.now.speed) / 9.8));
    s.leans += (wants - s.leans) * Math.min(1, dt * 7);
    if (s.engine) {
      const now = fleet.stateOf(v);
      if (burns(s, (metres / 1000) * facts.each + idling(s, dt)) && now.engine < CRASH.hurt && luckOf('stalls', v).next() < dt * 0.02 * (1 + (CRASH.hurt - now.engine) * 6)) {
        s.engine = false;
        on.sounds('engine-off');
        say(V.sayStalls);
      }
    }
    // Slower than one can stand on two wheels a foot goes down: nothing falls over.
    s.heard -= dt;
    const pace = Math.abs(s.now.speed);
    if (s.heard <= 0 && (s.engine || pace > 1)) {
      s.heard = HEARD;
      const kind: NoiseKind = facts.is === 'bicycle' ? 'bicycle' : !s.engine ? 'walk' : pace < 1 ? 'idles' : v.kind === 'scooter' ? 'scooter' : isFast(pace) ? 'fast' : facts.is === 'motorbike' ? 'motorbike' : 'car';
      noise(kind, spotOf(s.now.at));
    }
    const shown = between(s);
    fleet.moves(v, shown.at);
    walk().ride(spotOf(shown.at), headOf(shown.at.turn));
  };
  /** Where it is between two steps, for whoever looks: screens do not go at the pace of steps. */
  const between = (s: Seat): Motion => {
    const t = Math.max(0, Math.min(1, s.rest / STEP));
    const [a, b] = [s.was, s.now];
    const mix = (p: number, q: number): number => p + (q - p) * t;
    return { ...b, at: { ...b.at, x: mix(a.at.x, b.at.x), z: mix(a.at.z, b.at.z), turn: a.at.turn + Math.atan2(Math.sin(b.at.turn - a.at.turn), Math.cos(b.at.turn - a.at.turn)) * t }, high: mix(a.high, b.high), climbs: mix(a.climbs, b.climbs) };
  };

  const isSeen = (v: Vehicle, floor: number | null, building: number | null): boolean => {
    const { inside } = v.at;
    if (inside && !isUnder(v.at)) return building === inside.building && floor === inside.floor;
    return (floor ?? 0) >= 0;
  };

  /** What shows of what a car went through. Two wheels show nothing. */
  const marks = (v: Vehicle): Pick<Seen, 'dents' | 'hitLeft' | 'glass'> => {
    const { engine, glass } = fleet.shows(v);
    return v.facts.is === 'car' ? { dents: dentsOf({ engine }), hitLeft: isHitLeft(v.id), glass } : { dents: 0, hitLeft: false, glass: 0 };
  };

  const first = fleet.get(aboard);
  const self: Motoring = {
    fleet,
    aboard: () => seat?.v ?? null,
    pushes: () => pushing,
    before: () => beside,
    motion: () => seat && between(seat),
    runs: () => seat?.engine ?? false,
    pointed(line, before, floor) {
      const here = walk().at();
      let [best, least]: [Vehicle | null, number] = [null, before + 1e-6];
      for (const v of fleet.all) {
        if (Math.abs(v.at.x - here.x) > 90 || Math.abs(v.at.z - here.z) > 90 || !isSeen(v, floor, here.inside?.building ?? null)) continue;
        const { long, wide, high, is } = v.facts;
        const foot = highAt(v.at);
        // Fingers are thicker than a bicycle.
        const more = is === 'car' ? 0 : 0.12;
        const t = intoBox(line, { x: v.at.x, z: v.at.z, turn: v.at.turn, halfDeep: long / 2 + more, halfWide: wide / 2 + more, foot, top: foot + high });
        if (t !== null && t < least) [best, least] = [v, t];
      }
      return best;
    },
    nearest(within_) {
      const at = walk().at();
      const { x, z } = at;
      if (at.air) return null;
      return fleet.around(x, z, within_ + 2.4).find((v) => v !== seat?.v && isBy(at, spotOf(v.at)) && offBox({ ...v.at, halfLong: v.facts.long / 2, halfWide: v.facts.wide / 2 }, { x, z }) < within_) ?? null;
    },
    standFor: (v, near) => standBy(v, near),
    go(v, run) {
      const at = walk().at();
      // Not from a ladder, a rope or a roof.
      if (seat || at.air) return;
      if (pushing) letGo();
      const stand = standBy(v, at);
      if (!stand) return say(S.cannotReach);
      const [dx, dz] = [v.at.x - stand.x, v.at.z - stand.z];
      const far = Math.hypot(dx, dz) || 1;
      [toward, beside] = [{ v, stand }, null];
      if (Math.hypot(at.x - stand.x, at.z - stand.z) < 0.15) return walk().put(at);
      walk().send(onFeet({ ...spotOf(v.at), ...stand, inside: v.at.inside ?? null }), { run, face: { x: dx / far, z: dz / far }, found: ({ reached }) => void (!reached && on.tell(S.cannotReach)) });
    },
    carry(by) {
      fleet.carry(by);
      if (!seat || seat.v.at.level !== 1 || seat.v.at.inside) return;
      const along = (m: Motion): Motion => {
        const to = by(m.at);
        return to ? { ...m, at: { ...m.at, x: to.x, z: to.z, turn: m.at.turn + to.turn } } : m;
      };
      [seat.now, seat.was] = [along(seat.now), along(seat.was)];
    },
    leave: () => void ([beside, toward] = [null, null]),
    step,
    menu(all) {
      if (pushing) return { title: wordOf(pushing), lines: [], ways: [{ key: 'let-go', label: V.letGo, primary: true, does: letGo }] };
      const v = seat?.v ?? beside;
      if (!v) return null;
      const state = fleet.stateOf(v);
      if (seat) return !all && (seat.engine || v.facts.is === 'bicycle' || Math.abs(seat.now.speed) > STANDS) ? null : { title: fill(v.facts.is === 'car' ? V.inCar : V.onBike, { name: nameOfVehicle(v) }), lines: looks(v, state, true), ways: within(seat) };
      return { title: nameOfVehicle(v), lines: looks(v, state, false), ways: outside(v) };
    },
    getOut: () => getOut(),
    door() {
      if (!seat || seat.v.facts.is !== 'car') return null;
      const spot = standBy(seat.v, seat.v.at, true);
      return spot && { ...spotOf(seat.v.at), ...spot };
    },
    engine,
    horn,
    dash() {
      if (!seat) return null;
      const { v, now, engine: runs } = seat;
      const state = fleet.stateOf(v);
      return { kind: v.facts.is === 'car' ? 'car' : v.facts.is === 'bicycle' ? 'pedals' : 'two', kmh: Math.round(Math.abs(now.speed) * 3.6), fuel: v.facts.tank === 0 ? null : state.fuel / v.facts.tank, engine: state.engine, runs, flat: state.flat > 0 };
    },
    cabin() {
      if (!seat || seat.v.facts.is !== 'car') return undefined;
      const s = seat;
      const { at } = s.now;
      return {
        x: at.x, z: at.z, turn: at.turn, halfLong: s.v.facts.long / 2, halfWide: s.v.facts.wide / 2, shut: shut(s.v),
        struck() {
          s.blows += WINDOW_GIVES;
          if (s.blows < 1) return;
          s.blows = 0;
          fleet.change(s.v, { glass: fleet.stateOf(s.v).glass | 2, locked: false });
          on.sounds('glass-break');
          noise('glass', spotOf(s.now.at));
          say(V.sayWindow);
        },
      };
    },
    rides() {
      if (pushing) return { doing: walk().speed() > 0.1 ? 'walk' : 'stand', moves: false, cabin: null };
      if (!seat) return null;
      const pace = Math.abs(seat.now.speed);
      const { is } = seat.v.facts;
      if (is === 'car') return { doing: 'sit', moves: pace > 0.05, cabin: !shut(seat.v) ? 'open' : 'closed' };
      return { doing: is === 'bicycle' ? (pace > SPENT + 0.6 ? 'ride' : pace > 0.5 ? 'walk' : 'stand') : 'stand', moves: pace > 0.05, cabin: null };
    },
    seen(at, floor) {
      const out: Seen[] = [];
      const building = at.inside?.building ?? null;
      for (const v of fleet.around(at.x, at.z, 300)) {
        // Somebody left the lights of a few of them on, and they burn as they do in the street.
        // Cars that stand as and where they stood on the first morning are things of the street.
        if (v === seat?.v || (v.prop && !fleet.apart.has(v.prop)) || !isSeen(v, floor, building)) continue;
        out.push({ v, at: v.at, high: highAt(v.at), climbs: 0, leans: v.facts.is === 'car' || v === pushing ? 0 : -0.1, lit: v.at === v.home && v.prop !== null && living().power() && hasLights(v.prop), ...marks(v), aboard: false });
      }
      if (seat) {
        const m = between(seat);
        out.push({ v: seat.v, at: m.at, high: m.high, climbs: m.climbs, leans: seat.leans, lit: seat.engine, ...marks(seat.v), aboard: seat.v.facts.is === 'car' });
      }
      return out;
    },
    onWheels() {
      if (!seat || seat.v.facts.is === 'car') return null;
      const m = between(seat);
      const heading = headOf(m.at.turn);
      const pedals = seat.v.facts.is === 'bicycle';
      // On the saddle, a little behind its middle.
      const back = pedals ? 0.2 : seat.v.kind === 'scooter' ? 0.42 : 0.34;
      return { at: { x: m.at.x - heading.x * back, y: m.high, z: m.at.z - heading.z * back }, heading, up: pedals ? 0.36 : seat.v.kind === 'scooter' ? 0.24 : 0.26, round: pedals ? ROUND : null, gone: seat.gone, moves: Math.abs(m.speed) > 0.3 };
    },
    press(k) {
      const v = fleet.ofKey(k);
      const at = walk().at();
      const far = v ? Math.hypot(v.at.x - at.x, v.at.z - at.z) : Infinity;
      if (!v || far > 120 || !fleet.stateOf(v).battery) return say(V.sayNoChime);
      on.sounds('car-chirp', 1, Math.max(0.2, 1 - far / 130));
      noise('search', spotOf(v.at));
      say(V.sayChimes, { way: wayOf(at, v.at), m: Math.max(1, Math.round(far)) });
    },
    keyWords(k) {
      const v = fleet.ofKey(k);
      if (!v) return null;
      const at = walk().at();
      return `${wayOf(at, v.at)} ${Math.max(5, Math.round(Math.hypot(v.at.x - at.x, v.at.z - at.z) / 5) * 5)}|${nameOfVehicle(v)}`;
    },
    kept(trains) {
      const id = seat?.v.id ?? null;
      if (seat) fleet.moves(seat.v, seat.now.at);
      return fleet.kept(id, trains);
    },
    board(v, { runs = false } = {}) {
      mount(v, runs && v.facts.is !== 'bicycle');
    },
  };
  if (first && (first.facts.is === 'car' || ridesFrom(first.at))) {
    // They sat in it when the game was kept, and sit in it now. Its engine is off.
    const at = first.at;
    fleet.take(first);
    const m = standingAt({ ...at }, highAt(at));
    seat = { v: first, now: m, was: m, rest: 0, engine: false, gone: 0, leans: 0, blows: 0, heard: 0, scrapes: 0 };
    fleet.moves(first, { ...at });
    walk().ride(spotOf(at), headOf(at.turn));
  }
  return self;
}

/** Which way something is from somebody, as an eighth of a turn from the north. */
const wayOf = (from: { x: number; z: number }, to: { x: number; z: number }): string => S.ways.split(' ')[(Math.round((Math.atan2(to.x - from.x, from.z - to.z) / Math.PI) * 4) + 8) % 8] as string;
const HOSE: ReadonlySet<ThingId> = new Set<ThingId>(['siphon-hose']);
const PUMP: ReadonlySet<ThingId> = new Set<ThingId>(['bicycle-pump']);
const BATTERY: ReadonlySet<ThingId> = new Set<ThingId>(['car-battery']);
export { FAST, VEHICLES };
