import type { NoiseKind } from '../content/zombies.ts';
import { MIND } from '../content/zombies.ts';
import { contains } from '../core/poly.ts';
import type { Steps } from '../core/steps.ts';
import type { Drawn, Placed } from '../render/turned.ts';
import { GLASS } from '../content/wounds.ts';
import { heightIn } from '../sim/building/house.ts';
import { inDoorway } from '../sim/building/passing.ts';
import { brokenOutside, DoorStates, type HungDoor, QUIET } from '../sim/building/shutting.ts';
import type { Climb } from '../sim/climb/climb.ts';
import type { Spot } from '../sim/city/levels.ts';
import { FLOOR } from '../sim/city/mesh.ts';
import type { Prop } from '../sim/city/props.ts';
import type { Train } from '../sim/city/trains.ts';
import type { WalkMap } from '../sim/city/walk.ts';
import { NOBODY_DEAD } from '../sim/outbreak/dead.ts';
import type { KnownHomes } from '../sim/outbreak/homes.ts';
import type { Remembered } from '../sim/outbreak/kept.ts';
import { brokenPanes, isOnGlass, leftInStreet, leftOn, shardsAt } from '../sim/outbreak/aftermath.ts';
import { beginSteps, beginsAt, SPREAD_RULE, type Spread, type SpreadRule, spreadTo } from '../sim/outbreak/spread.ts';
import { storiesOf } from '../sim/outbreak/story.ts';
import type { Look } from '../sim/person/look.ts';
import type { PlaceFile } from '../sim/place/shape.ts';
import type { Clock } from '../sim/world/clock.ts';
import type { Body } from '../sim/zombie/body.ts';
import { coverOutside } from '../sim/zombie/cover.ts';
import { Crowd, type Happening, type HeldFloor, type Someone } from '../sim/zombie/crowd.ts';
import { type Air, carries } from '../sim/zombie/senses.ts';
import { createDoorways, type Doorways } from './doorways.ts';
import type { Insides, LiveFloor, Meanwhile } from './insides.ts';
import type { Placed as Lying } from '../sim/building/furnish.ts';
import type { Fallen } from '../sim/outbreak/dead.ts';
import { lookFor } from '../sim/person/crowd.ts';

/** Minutes since the first day began. */
export const minutesOf = ({ day, minute }: Clock): number => (day - 1) * 1440 + minute;

/** The outbreak as it stands at an hour, worked out in steps: a new game and one that is opened again do the same. */
export function* outbreakSteps(place: PlaceFile, seed: number, clock: Clock, began = beginsAt(seed), rule: SpreadRule = SPREAD_RULE): Steps<Spread> {
  const spread = yield* beginSteps(place, seed, began, rule);
  yield* spreadTo(spread, minutesOf(clock));
  return spread;
}

/** What doors and rooms are told, before anybody is near them. */
export const meanwhileOf = (spread: () => Spread | null, { homes, power = () => true, minute, unlocked }: { homes?: () => KnownHomes; power?: () => boolean; /** The minute that it is, for what opens in the morning. Without it no door has a lock. */ minute?: () => number; /** Buildings that somebody was in before there were locks: nothing is found locked there, and it can be. */ unlocked?: () => ReadonlySet<string> } = {}): Meanwhile => ({
  stories(plan, frame) {
    const now = spread();
    return now ? storiesOf(now, plan, frame, homes?.()) : QUIET;
  },
  power,
  locks(frame) {
    const now = spread();
    return !now || !minute ? null : { minute: Math.min(minute(), now.began), none: unlocked?.().has(frame.id) ?? false };
  },
  left(plan, frame, map, stories) {
    const now = spread();
    return now ? leftOn(plan, frame, map, stories, now.seed) : [];
  },
});

export interface Outbreak {
  /** Null where nothing ever happens: in still pictures that ask for no outbreak. */
  readonly spread: Spread | null;
  readonly crowd: Crowd | null;
  readonly doors: DoorStates;
  readonly doorways: Doorways;
  /** Whether it has begun. */
  begun(): boolean;
  /** One frame: the person is there, and goes that way. */
  step(dt: number, clock: Clock, person: Someone, heading: { x: number; z: number }, busy: boolean): void;
  /** Everybody who should be near is there at once, as when a game is opened. */
  settle(clock: Clock, person: Someone): void;
  /** Everybody who can be drawn, when that floor is looked at. */
  placed(person: Spot, floor: number | null, topOf: (building: number) => number): readonly (Placed & { fallen?: Fallen })[];
  /** What lies in the streets around somebody, within so many metres. The same list until something changes there. */
  lying(at: { x: number; z: number }, within: number): readonly Lying[];
  /** What is under the dead of a floor of a building, `base` metres high. The same list until something changes there. */
  pools(building: number, floor: number, base: number): readonly Lying[];
  /** Whether broken glass lies where somebody stands, and the doorway with a broken pane that they stand in, by its name. */
  isOnGlass(at: Spot): boolean;
  paneAt(at: Spot): string | null;
  /** Metres that the person can be heard just now. */
  loud(): number;
  /** Something that the person did is heard. */
  noise(kind: NoiseKind, at: Spot): void;
  /** Whether somebody strikes the door of that name just now, which one sees it do. */
  struck(door: string): boolean;
  /** The person strikes it, which shows as well. */
  strikes(door: string): void;
  /** What happened in the last step. */
  happened(): readonly Happening[];
  /** How much of their speed the person keeps who goes that way through those who press around them. */
  slows(dx: number, dz: number): number;
  // For what is built beside this. Time is not hurried while `isHunted`, a sleeper wakes when `wakes`, who looks
  // through a cupboard makes `noise('search', at)`, and a lamp that is lit in the dark is told with `light`.
  isHunted(): boolean;
  wakes(): boolean;
  light(at: { x: number; z: number }, reach?: number): void;
  kept(): Remembered;
}

export interface OutbreakOf {
  spread: Spread | null;
  /** The same that `meanwhileOf` asks. */
  homes: KnownHomes;
  insides: Insides;
  outside: WalkMap;
  props: readonly Prop[];
  seed: number;
  kept?: Remembered | undefined;
  air(): Air;
  look(): Look;
  /** Whether there is power, for panes that slide by themselves. */
  power?(): boolean;
  /** The doors of trains that somebody on a platform out of doors may come to. */
  platform?(at: Spot): readonly HungDoor[];
  /** Those of all trains in the open. */
  trainDoors?(): readonly HungDoor[];
  /** Whether a spot on the upper level out of doors is in one of them. */
  inTrain?(at: { x: number; z: number }): boolean;
  /** Where a train is by now, when somebody drove it. */
  trainNow?(id: string): Train | undefined;
  /** The panes of a building at street level that somebody could come in by. */
  sills?(building: number): readonly Climb[];
  /** They tried a door that is locked, and one that they opened. */
  locked?(door: HungDoor): void;
  opened?(door: HungDoor): void;
  /** Told when the player opens or shuts a door, for sound. */
  onDoor?(door: HungDoor, open: boolean, at: Spot): void;
  now?: () => number;
}

/** Milliseconds of a frame for moving the counts on. A step of the rule is a few minutes of the game, so there is time. */
const COUNTS = 1;
/** Metres a second that a noise fades from the meter, and seconds that somebody is marked who heard something. */
const [FADES, HEARD] = [14, 2.6];
/** Seconds that a door gives when it is struck. */
const GIVES = 0.1;
/** Minutes after it began from which on nothing more comes to lie in the streets. */
const LIES_UNTIL = 14 * 60;
/** Seconds in which one who dies falls, and metres from their feet to the middle of what is under them, and to its side. */
const [DROPS, CHEST, ASIDE] = [0.42, 1.25, 0.32];
/** Metres from which the dead are drawn. */
const SEEN_FROM = 120;
/** A building that is cut lower than this shows its ground floor. */
const LOW = 3;

/** A floor as the crowd knows it. */
export const heldFloor = (f: LiveFloor): HeldFloor => ({ building: f.building, floor: f.floor, plan: f.mesh.plan, frame: f.frame, things: f.things, doors: f.doors, stories: f.stories });

export function createOutbreak({ spread, homes, insides, outside, props, seed, kept, air, look, power, platform, trainDoors, inTrain, trainNow, sills, locked, opened, onDoor, now = () => performance.now() }: OutbreakOf): Outbreak {
  const doors = new DoorStates(kept?.doors);
  const floors = new WeakMap<LiveFloor, HeldFloor>();
  let [seen, held]: [readonly LiveFloor[] | null, HeldFloor[]] = [null, []];
  /** The same objects as long as a floor is the same: the crowd knows them by that. */
  const floorsHeld = (): readonly HeldFloor[] => {
    const live = insides.floors();
    if (live === seen) return held;
    seen = live;
    held = live.map((f) => {
      const had = floors.get(f) ?? heldFloor(f);
      floors.set(f, had);
      return had;
    });
    return held;
  };
  const crowd = spread && new Crowd({ ways: insides, spread, doors, homes, outside: coverOutside(outside, props), floors: floorsHeld, air, player: look, ...(trainDoors ? { trainDoors } : {}), ...(inTrain ? { inTrain } : {}), ...(trainNow ? { trainNow } : {}), ...(sills ? { sills } : {}) }, seed, kept);
  let begun = false;
  let work: Steps<void> | null = null;
  let loud = 0;
  const noise = (kind: NoiseKind, at: Spot): void => {
    loud = Math.max(loud, carries(kind, air(), at.inside != null));
    if (begun) crowd?.noise(kind, at, true);
  };
  const doorways = createDoorways({ floors: insides.floors, states: doors, noise, others: () => (begun && crowd ? crowd.bodies : []), ...(power ? { power } : {}), ...(platform ? { platform } : {}), ...(locked ? { locked } : {}), ...(opened ? { opened } : {}), ...(onDoor ? { onDoor } : {}) });
  /** What each of them is marked with, and since when. */
  const marks = new WeakMap<Body, { mark: Placed['mark']; since: number }>();
  const markOf = (b: Body, time: number): { mark: Placed['mark']; marked: number } => {
    const after = b.state === 'hunting' || (b.state === 'beating' && time - b.sure < MIND.beats);
    const now = after ? 'noticed' : b.state === 'drawn' ? 'heard' : null;
    let m = marks.get(b);
    if (!m || m.mark !== now) marks.set(b, (m = { mark: now, since: time }));
    const marked = time - m.since;
    return { mark: m.mark === 'heard' && marked > HEARD ? null : m.mark, marked };
  };
  /** When each door was struck last. */
  const blows = new Map<string, number>();
  /** The same for what the person did, by the clock on the wall. */
  const struckByHand = new Map<string, number>();
  const isBegun = (clock: Clock): boolean => spread !== null && minutesOf(clock) >= spread.began;
  const countOn = (clock: Clock): void => {
    if (!spread) return;
    const until = now() + COUNTS;
    do {
      work ??= spreadTo(spread, minutesOf(clock));
      if (work.next().done) return void (work = null);
    } while (now() < until);
  };
  /** What lies on each stretch, as of the step of the counts at which it was asked for. */
  const lies = new Map<number, { minute: number; list: readonly Lying[] }>();
  let around: { name: string; list: readonly Lying[] } = { name: '', list: [] };
  /** The dark stain under one of the dead, and where one lay. */
  const poolAt = ({ x, z }: { x: number; z: number }, nth: number, y = 0): Lying => ({ piece: 'stain-pool', x, z, y, turn: (nth * 2.4) % (Math.PI * 2), room: 0, finish: 0 });
  const poolsOf = (isThere: (at: Spot) => boolean, y = 0): Lying[] => {
    if (!crowd) return [];
    const { lying: fallen, stains } = crowd.dead;
    return [
      ...fallen.flatMap(({ at, hx, hz, origin }) => (isThere(at) ? [poolAt({ x: at.x + hx * CHEST - hz * ASIDE, z: at.z + hz * CHEST + hx * ASIDE }, origin.nth, y)] : [])),
      ...stains.flatMap((at, nth) => (isThere(at) ? [poolAt(at, nth, y)] : [])),
    ];
  };
  /** The doors to the street that somebody broke, near or not: glass lies before a shop also while nobody is near enough for the floor behind it. */
  let broken: { version: number; doors: readonly HungDoor[] } = { version: -1, doors: [] };
  const streetDoors = (): readonly HungDoor[] => {
    if (spread && broken.version !== doors.version) broken = { version: doors.version, doors: brokenOutside(spread.place, insides.doors, doors) };
    return broken.doors;
  };
  /** The panes of the street that gave, with what lies before them: of all buildings, and of trains, where it lies on both sides. */
  const shardsOutside = (): { name: string; list(): Lying[] } => {
    const street = [...brokenPanes(streetDoors(), doors), ...brokenPanes(panesOf(), doors)];
    const carriages = brokenPanes(trainDoors?.() ?? [], doors);
    return {
      name: [...street, ...carriages].map((d) => d.name).join(),
      list: () => [...street.flatMap((d) => shardsAt(d, 1)), ...carriages.flatMap((d) => ([1, -1] as const).flatMap((side) => shardsAt(d, side, heightIn(insides, { x: d.x + d.nx * 0.5, z: d.z + d.nz * 0.5, level: 1 }))))],
    };
  };
  const panesOf = (building?: number): readonly HungDoor[] => insides.floors().flatMap((f) => (f.floor === 0 && (building === undefined || f.building === building) ? f.panes : []));
  const doorsHere = (at: Spot): readonly HungDoor[] =>
    at.air ? [] : at.inside ? (at.inside.stair ? [] : (insides.floors().find((f) => f.building === at.inside?.building && f.floor === at.inside.floor)?.doors ?? [])) : at.level === 1 ? (platform?.(at) ?? []) : insides.floors().flatMap((f) => (f.floor === 0 ? f.doors.filter((d) => d.outer !== null) : []));
  let pooled: { name: string; list: readonly Lying[] } = { name: '', list: [] };
  /** The dead as they are drawn, the same for as long as they lie there. */
  const corpses = new WeakMap<Fallen, Drawn>();
  const corpseOf = (f: Fallen): Drawn => {
    let own = corpses.get(f);
    if (!own) {
      const seen = lookFor(seed, f.who.id, f.who.wardrobe, { avoid: look(), old: f.who.old });
      corpses.set(f, (own = { seen, who: f.who, origin: f.origin, hx: f.hx, hz: f.hz, speed: 0, state: 'still', reaches: false, act: null, taken: 1, tough: 1 }));
    }
    return own;
  };
  /** How far one of them is down: it falls, lies there, and gets up again. */
  const downOf = ({ act }: Body, time: number): Placed['down'] => {
    if (!act || (act.is !== 'falls' && act.is !== 'lies' && act.is !== 'rises')) return null;
    const share = Math.max(0, Math.min(1, (time - act.from) / Math.max(1e-6, act.until - act.from)));
    return { by: act.is === 'falls' ? share * share : act.is === 'lies' ? 1 : 1 - Math.max(0, share * 2 - 1), hx: act.hx, hz: act.hz, up: act.up };
  };
  const lying = (at: { x: number; z: number }, within: number): readonly Lying[] => {
    if (!spread || !begun) return around.list.length === 0 ? around.list : (around = { name: '', list: [] }).list;
    const near = spread.streets.stretches.flatMap((s, i) => (Math.hypot(s.x - at.x, s.z - at.z) < within ? [i] : []));
    // What lies somewhere changes with the first hours, and then no more.
    const minute = Math.min(spread.minute, spread.began + LIES_UNTIL);
    const shards = shardsOutside();
    const name = `${minute} ${near.join()} ${crowd?.dead.version ?? 0} ${shards.name}`;
    if (name === around.name) return around.list;
    const list = near.flatMap((i) => {
      let own = lies.get(i);
      if (!own || own.minute !== minute) lies.set(i, (own = { minute, list: leftInStreet(spread, i, outside) }));
      return own.list;
    });
    list.push(...poolsOf((o) => !o.inside && o.level === 0 && Math.hypot(o.x - at.x, o.z - at.z) < within + 20));
    list.push(...shards.list().filter((o) => Math.hypot(o.x - at.x, o.z - at.z) < within + 20));
    around = { name, list };
    return list;
  };
  const pools = (building: number, floor: number, base: number): readonly Lying[] => {
    const live = insides.floors().find((f) => f.building === building && f.floor === floor);
    const panes = brokenPanes([...(live?.doors ?? []), ...(live?.panes ?? [])], doors);
    const name = `${building} ${floor} ${crowd?.dead.version ?? 0} ${begun} ${panes.map((d) => d.name).join()}`;
    // What was beaten in from the street lies inside, and of a door between two rooms on both sides.
    if (name !== pooled.name) pooled = { name, list: begun ? [...poolsOf((o) => o.inside?.building === building && o.inside.floor === floor, base), ...panes.flatMap((d) => [...shardsAt(d, -1, base), ...(d.outer === null && d.kind !== 'pane' ? shardsAt(d, 1, base) : [])])] : [] };
    return pooled.list;
  };
  return {
    spread, doors, doorways, crowd, noise, lying, pools,
    isOnGlass(at) {
      const { inside } = at;
      if (at.air) return false;
      if (inside?.stair) return false;
      if (!inside) return isOnGlass(around.list.filter((p) => Math.abs(p.y - (at.level === 1 ? heightIn(insides, at) : 0)) < 0.6), at);
      const live = insides.floors().find((f) => f.building === inside.building && f.floor === inside.floor);
      return live !== undefined && (isOnGlass(live.left, at) || isOnGlass(pools(inside.building, inside.floor, live.base + FLOOR), at));
    },
    paneAt: (at) => brokenPanes(doorsHere(at), doors).find((d) => d.width <= GLASS.narrow && inDoorway(d, at.x, at.z))?.name ?? null,
    begun: () => begun,
    step(dt, clock, person, heading, busy) {
      doorways.step(person.at, heading, person.speed, busy, dt);
      loud = Math.max(person.speed < 0.1 ? 0 : carries(person.crouched ? 'creep' : person.speed > 2.2 ? 'run' : 'walk', air(), person.at.inside != null), loud - FADES * dt);
      begun = isBegun(clock);
      if (!begun) return crowd?.waits(dt, person);
      countOn(clock);
      if (!crowd) return;
      crowd.step(dt, person);
      for (const { what, door } of crowd.happened) if (what === 'beat' && door !== undefined) blows.set(door, crowd.time);
    },
    settle(clock, person) {
      begun = isBegun(clock);
      if (begun) crowd?.settle(person);
    },
    placed(person, floor, topOf) {
      const out: (Placed & { fallen?: Fallen })[] = [];
      if (!begun || !crowd) return out;
      const own = person.inside?.building;
      const isOver = ({ x, z }: Spot): boolean => own !== undefined && contains(spread?.place.buildings[own]?.rings ?? [], x, z);
      /** Whether somebody there is behind a roof. Null when they are not seen at all. */
      const isHidden = (at: Spot): boolean | null => {
        const { inside } = at;
        // Whoever is in a hall sees nothing of the platforms over it.
        if (!inside) return (floor ?? 0) < 0 || (floor !== null && at.level === 1 && isOver(at)) ? null : false;
        // From the platform whoever is far enough up its stairs is seen through their hole.
        if (floor === null && insides.house(inside.building)?.leadsOut(at)) return false;
        // Whoever comes up a stair is seen through its hole.
        if (inside.building === own && floor !== null) return inside.floor === floor || (inside.stair && inside.floor === floor - 1) ? false : null;
        return inside.floor !== 0 || (floor ?? 0) < 0 ? null : topOf(inside.building) >= LOW;
      };
      const isIndoors = ({ inside }: Spot, x: number, z: number): boolean => inside != null && !(inside.floor === 0 && !inside.stair && insides.under(x, z) === inside.building);
      for (const b of crowd.bodies) {
        const hidden = isHidden(b.at);
        if (hidden === null) continue;
        const { x, z } = crowd.where(b);
        const down = downOf(b, crowd.time);
        out.push({ body: b, x, z, y: heightIn(insides, { ...b.at, x, z }), indoors: isIndoors(b.at, x, z), hidden, down, ...(down ? { mark: null, marked: 0 } : markOf(b, crowd.time)) });
      }
      for (const f of crowd.dead.lying) {
        const { x, z } = f.at;
        if (Math.hypot(x - person.x, z - person.z) > SEEN_FROM) continue;
        const hidden = isHidden(f.at);
        if (hidden === null) continue;
        const share = Math.max(0, Math.min(1, (crowd.time - f.since) / DROPS));
        out.push({ body: corpseOf(f), x, z, y: heightIn(insides, f.at), indoors: isIndoors(f.at, x, z), hidden, mark: null, marked: 0, down: { by: share * share, hx: f.hx, hz: f.hz, up: f.up }, dead: true, fallen: f });
      }
      return out;
    },
    loud: () => loud,
    struck: (door) => (crowd !== null && crowd.time - (blows.get(door) ?? -Infinity) < GIVES) || now() - (struckByHand.get(door) ?? -Infinity) < GIVES * 1000,
    strikes: (door) => void struckByHand.set(door, now()),
    happened: () => (begun && crowd ? crowd.happened : []),
    slows: (dx, dz) => (begun && crowd ? crowd.slows(dx, dz) : 1),
    isHunted: () => begun && (crowd?.isHunted() ?? false),
    wakes: () => begun && (crowd?.wakes() ?? false),
    light(at, reach) {
      if (begun) crowd?.light(at, reach);
    },
    kept: () => ({ rule: spread?.rule ?? kept?.rule ?? SPREAD_RULE, began: spread?.began ?? 0, strays: begun && crowd ? crowd.kept() : (kept?.strays ?? []), shifts: crowd?.shifts ?? new Map(), doors: doors.kept(), homes: homes.kept(), waiting: begun && crowd ? crowd.waiting() : (kept?.waiting ?? {}), dead: crowd?.dead.kept() ?? kept?.dead ?? NOBODY_DEAD }),
  };
}

/** Which way it began from somebody, as an eighth of a turn from the north round to the east: the nearest of the places. Null where nothing begins. */
export function wayTo(spread: Spread | null, { x, z }: { x: number; z: number }): number | null {
  const far = (i: number): number => {
    const { rings } = spread?.place.buildings[i] ?? {};
    return Math.hypot((rings?.[0]?.[0] ?? 0) - x, (rings?.[0]?.[1] ?? 0) - z);
  };
  const first = spread?.starts.toSorted((a, b) => far(a) - far(b))[0];
  const ring = first === undefined ? undefined : spread?.place.buildings[first]?.rings[0];
  if (!ring) return null;
  const n = ring.length / 2;
  let [mx, mz] = [0, 0];
  for (let i = 0; i < ring.length; i += 2) [mx, mz] = [mx + (ring[i] as number) / n, mz + (ring[i + 1] as number) / n];
  return (Math.round((Math.atan2(mx - x, z - mz) / Math.PI) * 4) + 8) % 8;
}
