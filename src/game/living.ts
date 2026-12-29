import { FLICKERS } from '../content/utilities.ts';
import { HEALTH, NAP_TAKES, NIGHT_TAKES, REST, SLEEP, type Effect } from '../content/body.ts';
import { BLEACH, COOKING, GAS, LAMPS, VESSELS } from '../content/keeping.ts';
import { RATES } from '../content/time.ts';
import { LEARNS, SEWN, TREATS, WATER_CLEANS } from '../content/treating.ts';
import { pieceOf } from '../content/furniture.ts';
import { type Use, useOf } from '../content/uses.ts';
import { type ThingId, THINGS } from '../content/things.ts';
import { contains } from '../core/poly.ts';
import { closedAround } from '../sim/building/closed.ts';
import { footOf } from '../sim/building/house.ts';
import { hasHomes } from '../sim/building/household.ts';
import { homeOfRooms } from '../sim/building/home.ts';
import type { HungDoor } from '../sim/building/shutting.ts';
import { lightOf } from '../sim/building/roomLight.ts';
import { floorName } from '../sim/building/stored.ts';
import { windowsOf } from '../sim/building/windows.ts';
import { type Act, type Body, type Death, diedOf, effectsOf, hurt, isDead, isIll, passed, roomForWater, spend, stagesOf, swallow } from '../sim/body/body.ts';
import { bind, bleeding, clean, ease, medicate, painOf, sew, splint, type Wound, wounded } from '../sim/body/wounds.ts';
import { practised, type Skill, type Skills } from '../sim/fight/blow.ts';
import type { Cost } from '../content/gear.ts';
import type { Mishap } from '../sim/body/accidents.ts';
import type { GivenWound } from '../sim/body/wounds.ts';
import { createRng } from '../core/rng.ts';
import { bestFor, isBandage, pillOf, type Treating, usedOnce, wantsNow } from '../sim/things/treat.ts';
import { counts, isTired, type Sleep, softness, type Woken, wokenBy } from '../sim/body/sleep.ts';
import type { Spot } from '../sim/city/levels.ts';
import type { Living as Kept } from '../sim/save/living.ts';
import { changedTo } from '../sim/things/ageing.ts';
import { allOf, felt, HOLDS, listIn } from '../sim/things/carry.ts';
import { cookedOf, filled, type Helping, helpingOf, lightIn, type Refused, waterIn } from '../sim/things/meal.ts';
import type { Moves, Ref } from '../sim/things/moves.ts';
import { bare, same, type Stack } from '../sim/things/stack.ts';
import { coldOf } from '../content/cold.ts';
import { rainedBetween } from '../sim/world/rained.ts';
import { drawnFrom, POND, type Source, sourceOf } from '../sim/world/taps.ts';
import { hasPower, isFailing, tapAt, utilitiesOf, type Utilities } from '../sim/world/utilities.ts';
import type { Clock } from '../sim/world/clock.ts';
import type { Insides, LiveFloor } from './insides.ts';
import type { Said } from './climber.ts';
import type { Tried } from './locksmith.ts';
import { minutesOf } from './outbreak.ts';
import type { Found, Things } from './things.ts';
import type { Walk } from './walker.ts';

/** How somebody is when they do not stand: on a chair, on a bed, or on the floor in a sleeping bag. */
export interface Posture {
  how: 'sit' | 'lie';
  /** What they sit or lie on, or null on the bare floor. */
  found: Found | null;
  /** How well one sleeps there, or null where nobody does. */
  soft: number | null;
}
/** What hands do at a lock and with a gun, one go at a time. */
export type Work = 'unlock' | 'pick' | 'force' | 'cut' | 'load' | 'start' | 'wire' | 'pour' | 'siphon' | 'pump' | 'battery' | 'set' | 'tie';
/** Something that takes a little time: eating, cooking, filling a bottle, binding a wound. */
interface Doing {
  what: 'eat' | 'drink' | 'cook' | 'boil' | 'fill' | 'pill' | Work | Treating;
  seconds: number;
  share: number;
  /** How far all of it is, where this is only one go of many: from where it began to where this one brings it. */
  shown?: readonly [from: number, to: number];
  done(): void;
}
/** What stands on the screen of a thing that is used. */
export type Using = { kind: 'water'; found: Found | null; source: Source } | { kind: 'cook'; found: Found | null; works: boolean; boils: boolean };

/** Something that the player should be told. */
export type News =
  | { say: 'woke'; why: Woken | 'noise' | 'fell'; safe: boolean; /** It would have been kept, but they are close to death: the last good morning stays. */ weak: boolean; minutes: number }
  | { say: 'fell' | 'hunted' | 'moving' | 'power-warns' | 'power-off' | 'power-cut' | 'power-back' | 'water-brown' | 'water-off' | 'ill' | 'winded' | 'batteries' | 'torch-out' | 'not-tired' | 'kept' | 'bleeds' | 'fever' | 'fester' | 'sewn-badly' }
  /** What came of a fight: a wound, a thing that broke, how many hold them, and why they do not fight. */
  | { say: 'hurt'; kind: GivenWound['kind']; place: GivenWound['place']; turned: boolean; /** What it came of, when it was not one of them. */ by?: Mishap | 'slip' | 'broke' | 'shoulder' | 'fist' }
  | Tried
  /** Said by whoever knows the words: of what is ridden and driven. */
  | { say: 'words'; text: string }
  | Said
  | { say: 'broke' | 'dull'; id: ThingId }
  | { say: 'held' | 'freed' | 'behind-door' | 'no-way' | 'cannot-hold' | 'empty' | 'no-rounds' }
  | { say: 'refused'; why: Refused | 'no-water' | 'no-pot' | 'no-power' | 'no-gas' | 'no-fire' | 'nothing-to-boil' | 'nothing-to-fill' | 'dry' | 'no-remedy' };

export interface LivingOf {
  seed: number;
  start: Kept;
  clock(): Clock;
  walk(): Walk;
  things(): Things;
  insides: Insides;
  floorOf(s: Spot): number | null;
  /** From 0 to 1 how far it is night, and the share of the city's windows that are lit by the hour. */
  night(): number;
  lit(): number;
  isHunted(): boolean;
  wakes(): boolean;
  /** Whether they strike or struggle just now, and how many hold them. */
  fights?(): boolean;
  heldBy?(): number;
  /** Whether a door that can be shut stands open. */
  isOpen(door: HungDoor): boolean;
  /** And whether one that is shut is locked. */
  isLocked?(door: HungDoor): boolean;
  /** What the clothes that they wear cost them. */
  wears?(): Cost;
  /** What somebody does who is in a vehicle or on one, or null for whoever is on their feet; whether it moves; and how well it is shut. */
  rides?(): { doing: 'ride' | 'sit' | 'stand' | 'walk'; moves: boolean; cabin: 'open' | 'closed' | 'locked' | null } | null;
  on: {
    news(news: News): void;
    /** Behind a closed door for an hour or more: from here on the game can go back to this moment. */
    safe(): void;
    died(of: Death): void;
    /** The mains failed for good, or are back in an older game. */
    power?(on: boolean): void;
    /** They turned a switch, on or off. */
    clicked?(on: boolean): void;
  };
}

/** The days of the person: their body, sleep, time that is hurried, their lamp, and what taps, stoves and switches do. */
export interface Living {
  readonly body: Body;
  readonly utilities: Utilities;
  minute(): number;
  /** How many times as fast as usual time goes just now. 0 while it stands still. */
  speed(): number;
  pause(on: boolean): void;
  isPaused(): boolean;
  /** Which of `RATES` was chosen, and choosing one. */
  rate(): number;
  hurry(rate: number): void;
  /** So many seconds of play go by at the usual pace. A hurried frame calls it many times. */
  pass(seconds: number): void;
  /** One frame, after the person walked: what they are at goes on. */
  step(dt: number, steers: boolean): void;
  effect(): Effect;
  /** How much longer hands take: by the dark, and by how they are. */
  hindered(): number;
  /** Light where they are: whether a lamp burns there, and how dark it is from 0 to 1. */
  here(): { lamp: boolean; dark: number };
  power(): boolean;
  /** From 0 to 1, how bright what runs on the mains is at this very moment. */
  glow(): number;
  switchedOn(floor: Pick<LiveFloor, 'frame' | 'floor'>): Readonly<Record<string, 0 | 1>> | undefined;
  /** The lamp switch of the room that they are in, on its wall, and whether it is in reach. Null for none. */
  lampSwitch(): (Switch & { on: boolean; near: boolean }) | null;
  turnLamp(): void;
  /** Their own lamp: what it is, whether it is on, and the hours that are left in it. Null when they carry none. */
  torch(): { id: ThingId; on: boolean; hours: number } | null;
  turnTorch(): void;
  posture(): Posture | null;
  sleeping(): Sleep | null;
  doing(): Pick<Doing, 'what' | 'share'> | null;
  using(): Using | null;
  /** They stand before something: a seat is sat on, a bed lain on, a tap and a stove open their choices. */
  use(found: Found): void;
  /** Water of the open country, at their feet. */
  usePond(): void;
  /** Lets go of what they are at, and gets up. */
  stop(): void;
  /** Lies down where they stand, on a sleeping bag that they carry or on the bare floor. */
  lieDown(): void;
  /** Leans back where they sit: on the seats of a car. */
  leanBack(soft: number): void;
  /** Whether what they are in is shut off, for whoever wants to sleep. Null outside. */
  closed(): boolean | null;
  /** The same, and whether every door of it is locked. */
  shutIn(): 'open' | 'closed' | 'locked' | null;
  sleep(nap: boolean): void;
  /** Eats or drinks of a thing. */
  consume(ref: Ref, many: number): void;
  /** Whether the light of the room that they are in is seen from the street. */
  isSeen(): boolean;
  /** What one helping of it would be, or what stands in its way. */
  helping(ref: Ref, many: number): Helping | Refused;
  drinkHere(): void;
  fillHere(): void;
  cook(ref: Ref, many: number): void;
  boil(): void;
  /** What they carry that this stove could cook. */
  cookable(): { ref: Ref; stack: Stack }[];
  /** Makes the bad water in a vessel safe with what they carry. */
  purify(ref: Ref): void;
  canPurify(): boolean;
  /** Puts up a small stove that they carry. */
  camp(): void;
  // Wounds.
  readonly skills: Skills;
  /** A blow landed, or a wound was seen to. */
  learn(skill: Skill, finishes: boolean): void;
  /** Breath and health that a fight takes at once, and a wound that it gives. They stop whatever they were at. */
  spends(by: number): void;
  hurts(by: number): void;
  wound(given: GivenWound): void;
  /** Somebody has their hands on them: nobody goes on eating, sitting or sleeping. */
  startled(): void;
  /** They do something with their hands for so many seconds, and then this. With `shown` it is one go of many, and the ring shows how far all of it is. */
  work(what: Work, seconds: number, done: () => void, shown?: readonly [from: number, to: number]): void;
  /** They are so good at it now. */
  practises(skill: Skill, now: number): void;
  /** What would do a wound good, by its place in the body's list, and with what of the things at hand. */
  remedies(nth: number): { does: Treating; /** Null when there is nothing for it. */ with: ThingId | 'water' | null }[];
  treat(nth: number, does: Treating): void;
  /** Whether a thing is taken against something, and taking one. */
  isPill(id: ThingId): boolean;
  takePill(ref: Ref): void;
  /** What the clock says of food. */
  ages(): { now: number; fails: number; rained(since: number): number };
  /** Another body at once: for looking around by hand. */
  setBody(change: Partial<Body>): void;
  kept(): Kept;
}

/** Metres from a switch within which a hand reaches it. */
const SWITCH = 1.35;
/** Minutes of the game between two looks at the batteries. */
const DRAINS = 6;
/** Minutes of the game until somebody is told again that they are out of breath. */
const BREATHLESS = 12 * 60;
/** From so dark on somebody needs a lamp. */
export const DARK = 0.5;

export function createLiving({ seed, start, clock, walk, things, insides, floorOf, night, lit, isHunted, wakes, isOpen, isLocked = () => false, wears = () => ({ pace: 1, breath: 1, hands: 1 }), rides = () => null, fights = () => false, heldBy = () => 0, on }: LivingOf): Living {
  const utilities = utilitiesOf(seed);
  let { body, skills } = start;
  let torchOn = start.torch;
  let switched: Kept['switched'] = { ...start.switched };
  let { drawn } = start;
  let [paused, rate] = [false, 1];
  let posture: Posture | null = null;
  let sleep: Sleep | null = null;
  let doing: Doing | null = null;
  let using: Using | null = null;
  /** Real seconds, for flickering, and the minute at which the batteries were looked at last. */
  let real = 0;
  let drained = minutesOf(clock());
  const minute = (): number => minutesOf(clock());
  const moves = (): Moves => things().moves;
  const powered = (at = minute()): boolean => hasPower(utilities, at);
  /** What was so when somebody was told last. */
  let told = { power: powered(), failing: isFailing(utilities, minute()), tap: tapAt(utilities, minute()), ill: false, fever: isIll(start.body, minute(), 'fever'), fester: isIll(start.body, minute(), 'fester'), winded: false };
  /** They know that they bleed: time that is hurried stops for it once. */
  let bled = bleeding(start.body, minute()) > 0;
  let dead = false;
  let breathless = -Infinity;

  const liveHere = (): { live: LiveFloor; room: number } | null => {
    const at = walk().at();
    const floor = floorOf(at);
    const live = at.inside ? insides.floors().find((f) => f.building === at.inside?.building && f.floor === floor) : undefined;
    const room = live?.mesh.plan.rooms.find((r) => contains([r.ring, ...r.holes], at.x, at.z));
    return live && room ? { live, room: room.id } : null;
  };
  const switchedOn: Living['switchedOn'] = ({ frame, floor }) => switched[floorName(frame.id, floor)];
  /** The light of each room of a floor, remembered while nothing about it changes. */
  let shone: { name: string; live: LiveFloor; light: ReturnType<typeof lightOf> } | null = null;
  const lightIn_ = (live: LiveFloor): ReturnType<typeof lightOf> => {
    const now = { power: powered(), lit: lit(), night: night(), switched: switchedOn(live) };
    const name = `${now.power} ${now.lit.toFixed(2)} ${now.night < 0.5} ${JSON.stringify(now.switched ?? 0)}`;
    if (shone?.live !== live || shone.name !== name) shone = { name, live, light: lightOf(live.mesh.plan, live.lamps, windowsOf(live.frame, live.mesh.plan), now) };
    return shone.light;
  };
  const here = (): { lamp: boolean; dark: number } => {
    const own = liveHere();
    if (!own) return { lamp: false, dark: powered() ? night() * 0.45 : night() };
    const light = lightIn_(own.live)[own.room];
    if (!light || light.on) return { lamp: light?.on ?? false, dark: 0 };
    return { lamp: false, dark: Math.max(night(), 1 - light.day) * (powered() && light.day > 0.5 ? 0.75 : 1) };
  };

  /** The lamps among what they carry that still shine, the brightest first. */
  const lamps = (): { ref: Ref; stack: Stack }[] =>
    HOLDS.flatMap((hold) => listIn(moves().carry, hold).map((stack, at) => ({ ref: { from: hold, at } as Ref, stack })))
      .filter(({ stack }) => LAMPS[stack.id])
      .sort((a, b) => Number(lightIn(b.stack) > 0) - Number(lightIn(a.stack) > 0) || (LAMPS[b.stack.id]?.bright ?? 0) - (LAMPS[a.stack.id]?.bright ?? 0));
  const carried = (id: ThingId): Ref | null => {
    for (const hold of HOLDS) {
      const at = listIn(moves().carry, hold).findIndex((s) => s.id === id);
      if (at >= 0) return { from: hold, at };
    }
    return null;
  };
  /** What needs and wounds do to them, and what they wear. */
  const effect = (): Effect => {
    const [e, w] = [effectsOf(body, minute()), wears()];
    return { ...e, pace: e.pace * w.pace, breath: e.breath * w.breath, hands: e.hands * w.hands };
  };
  /** Among what they carry and what stands open before them. */
  const within = (test: (id: ThingId) => boolean): boolean => allOf(moves().carry).some((s) => test(s.id)) || moves().sources.some((_, i) => moves().inSource(i).some((s) => test(s.id)));

  /** Takes so many minutes of light out of the lamp that shines, and puts new batteries in when it is empty. */
  const drain = (minutes: number): void => {
    const [best] = lamps();
    const lamp = best && LAMPS[best.stack.id];
    if (!best || !lamp) return void (torchOn = false);
    const one: Stack = { ...bare(best.stack), n: 1 };
    const left = Math.max(0, Math.round((one.q ?? lamp.found) - (minutes * 1000) / (lamp.hours * 60)));
    if (left > 0) return void moves().turn(best.ref, 1, [{ ...one, q: left }]);
    const fresh = lamp.takes && carried(lamp.takes);
    if (fresh) {
      moves().turn(fresh, 1, []);
      const again = lamps().find((l) => l.stack.id === one.id);
      if (again) moves().turn(again.ref, 1, [{ ...one, q: 1000 }]);
      return on.news({ say: 'batteries' });
    }
    moves().turn(best.ref, 1, [{ ...one, q: 0 }]);
    if (lightIn(lamps()[0]?.stack ?? { id: 'pen' }) > 0) return;
    torchOn = false;
    on.news({ say: 'torch-out' });
  };

  const wake = (why: Woken | 'noise' | 'fell'): void => {
    if (!sleep) return;
    const [was, at] = [sleep, minute()];
    sleep = null;
    const good = why !== 'noise' && counts(was, at);
    // Going back to a morning on which nobody can be saved any more would be no way back.
    const weak = good && (body.health < HEALTH.bad || stagesOf(body).food === 'dying' || stagesOf(body).water === 'dying');
    const safe = good && !weak;
    on.news({ say: 'woke', why, safe, weak, minutes: Math.round(at - was.from) });
    if (safe) on.safe();
  };
  const stop = (): void => {
    if (sleep?.fell) return;
    wake('nap');
    [doing, using, posture] = [null, null, null];
    if (rate !== 1) rate = 1;
  };
  const begin = (what: Doing['what'], seconds: number, done: () => void): void => {
    if (heldBy() > 0) return;
    doing = { what, seconds: seconds * effect().hands, share: 0, done };
  };
  const refuse = (why: Extract<News, { say: 'refused' }>['why']): void => on.news({ say: 'refused', why });

  /** What they do, as the body counts it. */
  const act = (): Act => {
    const [load, stifles] = [felt(moves().carry), wears().breath];
    if (fights()) return { doing: 'fight', load, stifles };
    if (sleep) return { doing: 'sleep', soft: sleep.soft };
    if (posture) return { doing: posture.how };
    const own = rides();
    if (own) return { doing: own.doing, load, stifles };
    const speed = walk().speed();
    return { doing: speed < 0.1 ? 'stand' : speed > 2.2 ? 'run' : 'walk', load, stifles };
  };

  /** A pane at street level that somebody could come in by. */
  const isGap = (p: LiveFloor['panes'][number]): boolean => !p.barred && isOpen(p);
  /** Whether the rooms around them are shut off, by doors that are so. Null outside. */
  const shutBy = (is: (d: HungDoor) => boolean): boolean | null => {
    const own = liveHere();
    if (!own) return null;
    const { live, room } = own;
    const { plan } = live.mesh;
    // In a house the stair stands in a room, and leads to nobody else once the doors to the street are shut.
    const isHouse = live.frame.kind === 'house';
    const ground = isHouse ? insides.floors().find((f) => f.building === live.building && f.floor === 0) : undefined;
    const isShut = ground !== undefined && ground.doors.every((d) => d.outer === null || is(d)) && !ground.panes.some(isGap);
    const stairs = new Set(isShut ? [] : live.frame.cores.filter((c) => plan.stairs.some((s) => s.core === c.id) && !plan.rooms.some((r) => r.core === c.id)).flatMap((c) => plan.rooms.find((r) => contains([r.ring, ...r.holes], ...footOf(c)))?.id ?? []));
    const homes = hasHomes(plan, live.frame) ? homeOfRooms(plan) : null;
    return closedAround(plan, room, (door) => {
      const d = live.doors.find((o) => o.door === door);
      return d !== undefined && is(d);
    }, (r) => plan.rooms[r]?.use === 'corridor' || stairs.has(r) || (homes !== null && homes[r] === -1), (r) => live.floor === 0 && live.panes.some((p) => p.room === r && isGap(p))).closed;
  };
  const closed = (): boolean | null => {
    // A car is shut like a room, but for its glass.
    const cabin = rides()?.cabin;
    return cabin ? cabin !== 'open' : shutBy((d) => !isOpen(d));
  };
  /** Shut off by doors that are locked, whatever stands open or ajar between those. */
  const shutIn = (): 'open' | 'closed' | 'locked' | null => {
    const cabin = rides()?.cabin;
    if (cabin) return cabin;
    const now = closed();
    return now === null ? null : !now ? 'open' : shutBy(isLocked) ? 'locked' : 'closed';
  };
  const opens = (): 'opener' | 'knife' | null => (within((id) => id === 'tin-opener') ? 'opener' : within((id) => THINGS[id].tags.includes('cut') || THINGS[id].tags.includes('pry')) ? 'knife' : null);
  const coldAt = (ref: Ref) => {
    const source = ref.from === 'source' ? moves().sources[ref.source] : undefined;
    return source?.kind === 'container' ? coldOf(source.container.piece) : null;
  };
  const ages = () => ({ now: minute(), fails: utilities.power.fails, rained: (since: number) => rainedBetween(seed, since, minute()) });
  const helping = (ref: Ref, many: number): Helping | Refused => {
    const s = moves().stackAt(ref);
    return s ? helpingOf(s, many, body, opens(), coldAt(ref), ages()) : 'nothing';
  };
  /** Every vessel that they carry. */
  const vessels = (): { ref: Ref; stack: Stack; ml: number }[] =>
    HOLDS.flatMap((hold) => listIn(moves().carry, hold).flatMap((stack, at) => {
      const ml = waterIn(stack);
      return ml === null ? [] : [{ ref: { from: hold, at } as Ref, stack, ml }];
    }));
  /** One of these, first of what they carry and then of what stands open before them. */
  const nearest = (id: ThingId): Ref | null => {
    const own = carried(id);
    if (own) return own;
    for (let source = 0; source < moves().sources.length; source++) {
      const at = moves().inSource(source).findIndex((s) => s.id === id);
      if (at >= 0) return { from: 'source', source, at };
    }
    return null;
  };
  const canPurify = (): boolean => nearest('water-filter') !== null || nearest('bleach') !== null;
  /** Where a thing lies now that lay at `ref`: its place may have moved while hands were busy. Null when it is gone, or is not what it was. */
  const again = (ref: Ref, was: Stack): { ref: Ref; stack: Stack } | null => {
    const all: Ref[] = [ref, ...HOLDS.flatMap((from) => listIn(moves().carry, from).map((_, at): Ref => ({ from, at }))), ...moves().sources.flatMap((_, source) => moves().inSource(source).map((_, at): Ref => ({ from: 'source', source, at })))];
    for (const o of all) {
      const stack = moves().stackAt(o);
      if (stack && same(bare(stack), bare(was))) return { ref: o, stack };
    }
    return null;
  };
  const cooker = (): { boils: boolean } | null => {
    if (using?.kind !== 'cook') return null;
    if (using.works) return { boils: using.boils };
    refuse('no-power');
    return null;
  };
  /** A small stove burns gas of a canister, and wants a pot. */
  const burnsOwn = (): boolean => using?.kind === 'cook' && using.found === null;
  const hasGas = (): boolean => !burnsOwn() || nearest('gas-canister') !== null;
  const takeGas = (): void => {
    const ref = burnsOwn() ? nearest('gas-canister') : null;
    const s = ref && moves().stackAt(ref);
    if (!ref || !s) return;
    const left = (s.q ?? 1000) - GAS;
    moves().turn(ref, 1, left > 0 ? [{ ...bare(s), n: 1, q: left }] : []);
  };
  const hasPot = (): boolean => !burnsOwn() || within((id) => id === 'cooking-pot' || id === 'frying-pan' || id === 'kettle');
  /** Water for the pot: out of a tap in the same room, or of what they carry. Bad water is good enough, because it boils. */
  const tapHere = (): boolean => {
    const own = liveHere();
    return own !== null && tapAt(utilities, minute()) !== 'dry' && own.live.things.some((p) => p.room === own.room && isTap(useOf(p.piece)));
  };
  const hasWater = (ml: number): boolean => ml === 0 || tapHere() || vessels().reduce((sum, v) => sum + v.ml * v.stack.n, 0) >= ml;
  /** Out of a tap, or of what they carry: the bad first, or none of it where only clean water will do. */
  const takeWater = (ml: number, isClean = false): void => {
    if (tapHere()) return;
    let wants = ml;
    while (wants > 0) {
      const v = vessels().filter((o) => o.ml > 0 && !(isClean && o.stack.w === 1)).sort((a, b) => Number(b.stack.w ?? 0) - Number(a.stack.w ?? 0))[0];
      if (!v) break;
      const takes = Math.min(wants, v.ml);
      moves().turn(v.ref, 1, [filled({ ...bare(v.stack), n: 1 }, v.ml - takes, v.stack.w === 1)]);
      wants -= takes;
    }
  };
  const isTap = (use: Use | null): boolean => use?.does === 'water' && use.mains && !use.dirty;

  const sourceNow = (): Source => {
    const own = using?.kind === 'water' ? using.found?.use : null;
    return own && own.use.does === 'water' ? sourceOf(own.use, own, drawn, utilities, minute()) : POND;
  };
  const takeFrom = (ml: number): void => {
    const own = using?.kind === 'water' ? using.found?.use : null;
    if (own) drawn = drawnFrom(drawn, own, ml, utilities, minute());
    if (using?.kind === 'water') using = { ...using, source: sourceNow() };
  };

  /** Where the lamp of a room is switched: beside the door that one comes in by, on the inside. */
  const switchOf = ({ live, room }: { live: LiveFloor; room: number }): Switch | null => switchIn(live.mesh.plan, room);

  /** What changed since they were told last. */
  const tell = (): void => {
    const at = minute();
    const now = { power: powered(at), failing: isFailing(utilities, at), tap: tapAt(utilities, at), ill: isIll(body, at), fever: isIll(body, at, 'fever'), fester: isIll(body, at, 'fester'), winded: body.winded };
    if (now.failing && !told.failing) on.news({ say: 'power-warns' });
    if (now.power !== told.power) {
      on.news({ say: now.power ? 'power-back' : at >= utilities.power.fails ? 'power-off' : 'power-cut' });
      if (at >= utilities.power.fails) on.power?.(false);
    }
    if (now.tap !== told.tap) on.news({ say: now.tap === 'brown' ? 'water-brown' : 'water-off' });
    for (const say of ['ill', 'fever', 'fester'] as const) if (now[say] && !told[say]) on.news({ say });
    // The bar says it each time. In words it is enough now and then.
    if (now.winded && !told.winded && at - breathless > BREATHLESS) {
      breathless = at;
      on.news({ say: 'winded' });
    }
    told = now;
  };

  /** All that is at hand, with where it is. */
  const atHand = (): { ref: Ref; stack: Stack }[] => [
    ...HOLDS.flatMap((from) => listIn(moves().carry, from).map((stack, at) => ({ ref: { from, at } as Ref, stack }))),
    ...moves().sources.flatMap((_, source) => moves().inSource(source).map((stack, at) => ({ ref: { from: 'source', source, at } as Ref, stack }))),
  ];
  const cleanWater = (): boolean => (tapHere() && tapAt(utilities, minute()) === 'clean') || vessels().some((v) => v.ml >= WATER_CLEANS.ml && !v.stack.w);
  /** With what a wound would be treated, or null when there is nothing. */
  const remedyOf = (does: Treating, w: Wound): { ref: Ref | null; stack: Stack | null; good: number; uses: number } | null => {
    const all = atHand();
    const wet = cleanWater();
    const best = bestFor(does, w, all.map((o) => o.stack), wet);
    if (best) return { ...(all[best.at] as (typeof all)[number]), good: best.remedy.good, uses: best.remedy.uses };
    return does === 'clean' && wet ? { ref: null, stack: null, good: WATER_CLEANS.good, uses: 0 } : null;
  };
  const dies = (): void => {
    dead = true;
    sleep = null;
    on.died(diedOf(body, heldBy() > 0, minute()));
  };

  return {
    get body() {
      return body;
    },
    get skills() {
      return skills;
    },
    learn: (skill, finishes) => void (skills = practised(skills, skill, finishes)),
    spends: (by) => void (body = spend(body, by)),
    hurts(by) {
      if (dead) return;
      body = hurt(body, by);
      if (isDead(body)) dies();
    },
    wound(given) {
      if (dead) return;
      body = wounded(body, given, minute());
      bled = false;
      if (isDead(body)) dies();
    },
    startled() {
      if (sleep) wake('noise');
      [doing, using, posture, paused] = [null, null, null, false];
      rate = 1;
    },
    remedies(nth) {
      const w = body.wounds[nth];
      if (!w) return [];
      return wantsNow(w, minute()).flatMap((does) => {
        const own = remedyOf(does, w);
        // A rag over a rag is no better.
        if (does === 'bind' && w.bound && own && !isBandage(own.good) && !wantsNow({ ...w, bound: { ...w.bound, with: 'bandage' } }, minute()).includes('bind')) return [];
        return [{ does, with: own ? (own.stack?.id ?? 'water') : null }];
      });
    },
    treat(nth, does) {
      const w = body.wounds[nth];
      const first = w && remedyOf(does, w);
      if (!w) return;
      if (!first) return refuse('no-remedy');
      begin(does, TREATS[does] * (1 - TREATS.skilled * skills.treat), () => {
        // The wound may be another one by now, and the thing somewhere else.
        const at = body.wounds.findIndex((o) => o.at === w.at && o.place === w.place && o.luck[0] === w.luck[0] && o.luck[1] === w.luck[1]);
        const now = at < 0 ? null : remedyOf(does, body.wounds[at] as Wound);
        if (!now) return;
        if (now.ref && now.stack) moves().turn(now.ref, 1, usedOnce(now.stack, now.uses));
        if (does === 'clean' && (!now.stack || now.stack.id === 'soap')) takeWater(WATER_CLEANS.ml, true);
        const when = minute();
        if (does === 'clean') body = clean(body, at, now.good, when);
        else if (does === 'bind') body = bind(body, at, isBandage(now.good) ? 'bandage' : 'rag', when);
        else if (does === 'splint') body = splint(body, at, when);
        else {
          const steady = (now.good + SEWN.skill * skills.treat) * (painOf(body, when) > SEWN.pain ? SEWN.inPain : 1);
          const good = createRng(seed).fork('sews', Math.round(when), at).next() < steady;
          body = sew(body, at, good, when);
          if (!good) on.news({ say: 'sewn-badly' });
        }
        skills = { ...skills, treat: skills.treat + (1 - skills.treat) * LEARNS.each * (does === 'sew' ? LEARNS.sew : 1) };
        if (isDead(body)) dies();
      });
    },
    isPill: (id) => pillOf(id) !== null,
    takePill(ref) {
      const s = moves().stackAt(ref);
      if (!s || !pillOf(s.id)) return;
      begin('pill', TREATS.pill, () => {
        const now = again(ref, s);
        const pill = now && pillOf(now.stack.id);
        if (!now || !pill) return;
        moves().turn(now.ref, 1, usedOnce(now.stack, pill.uses));
        const against = (what: 'pain' | 'fever'): boolean => pill.against.includes(what);
        if (against('pain') || against('fever')) body = ease(body, { pain: against('pain'), fever: against('fever') }, minute());
        if (pill.against.includes('medicine')) body = medicate(body, minute());
      });
    },
    utilities,
    minute,
    speed() {
      if (paused || dead) return 0;
      if (sleep) return sleep.until === null || sleep.until - sleep.from > 120 ? (8 * 100) / NIGHT_TAKES : 100 / NAP_TAKES;
      return rate;
    },
    isPaused: () => paused,
    pause: (stands) => void (paused = stands),
    rate: () => rate,
    hurry(next) {
      if (sleep) return;
      paused = false;
      const wanted = RATES.find((r) => r === next) ?? 1;
      if (wanted > 1 && isHunted()) return on.news({ say: 'hunted' });
      if (wanted > 1 && !posture && (walk().busy() || walk().speed() > 0.05 || rides()?.moves)) return on.news({ say: 'moving' });
      rate = wanted;
    },
    pass(seconds) {
      if (dead) return;
      const minutes = seconds * 0.6;
      const at = minute();
      body = passed(body, minutes, act(), at - minutes);
      if (isDead(body)) return dies();
      tell();
      if (torchOn && at - drained >= DRAINS) drain(at - drained);
      if (at - drained >= DRAINS) drained = at;
      if (rate > 1 && isHunted()) {
        rate = 1;
        on.news({ say: 'hunted' });
      }
      const bleeds = bleeding(body, at) > 0;
      if (bleeds && !bled && !sleep) {
        // Once: whoever wants to go on after that may.
        if (rate > 1) {
          rate = 1;
          on.news({ say: 'bleeds' });
        }
        bled = true;
      }
      if (!bleeds) bled = false;
      if (sleep) {
        if (wakes()) return wake('noise');
        const why = wokenBy(body, sleep, at);
        if (why) wake(sleep.fell ? 'fell' : why);
      } else if (body.rest <= REST.least + 0.01 && !isHunted()) {
        // Nobody stays awake for ever.
        walk().put(walk().at());
        posture ??= { how: 'lie', found: null, soft: SLEEP.floor };
        sleep = { from: at, until: at + SLEEP.falls * 60, soft: SLEEP.floor * SLEEP.open, closed: closed() === true, fell: true };
        on.news({ say: 'fell' });
      }
    },
    step(dt, steers) {
      if (paused || dead) return;
      real += dt;
      const moving = steers || walk().busy() || walk().speed() > 0.05;
      if (moving && !sleep?.fell) {
        if (rate > 1) rate = 1;
        [doing, using, posture] = [null, null, null];
        if (sleep) wake('nap');
        return;
      }
      if (using?.kind === 'cook' && using.found) using.works = cookerWorks(using.found.use?.use ?? null);
      if (!doing) return;
      doing.share = Math.min(1, doing.share + dt / doing.seconds);
      if (doing.share < 1) return;
      const { done } = doing;
      doing = null;
      done();
    },
    effect,
    hindered() {
      const { dark } = here();
      return effect().hands * (dark > DARK && !torchOn ? 1.7 : 1);
    },
    here,
    power: powered,
    glow() {
      if (!powered()) return 0;
      if (!isFailing(utilities, minute())) return 1;
      // Every few seconds the lamps give way for a moment, one time deeper than another.
      const [nth, into] = [Math.floor(real / FLICKERS.every), real % FLICKERS.every];
      const deep = 0.25 + (((nth * 2654435761) >>> 0) % 100) / 180;
      return into < FLICKERS.lasts ? deep : into < FLICKERS.lasts * 1.6 ? 1 : into < FLICKERS.lasts * 2.2 ? (1 + deep) / 2 : 1;
    },
    switchedOn,
    lampSwitch() {
      const own = liveHere();
      const at = own && switchOf(own);
      const { x, z } = walk().at();
      return own && at ? { ...at, on: lightIn_(own.live)[own.room]?.on ?? false, near: Math.hypot(at.x - x, at.z - z) < SWITCH } : null;
    },
    turnLamp() {
      const own = liveHere();
      if (!own) return;
      if (!powered()) return refuse('no-power');
      const [name, was] = [floorName(own.live.frame.id, own.live.floor), lightIn_(own.live)[own.room]?.on ?? false];
      switched = { ...switched, [name]: { ...switched[name], [own.room]: was ? 0 : 1 } };
      on.clicked?.(!was);
    },
    torch() {
      const [best] = lamps();
      return best ? { id: best.stack.id, on: torchOn, hours: lightIn(best.stack) } : null;
    },
    turnTorch() {
      const [best] = lamps();
      const was = torchOn;
      torchOn = !torchOn && best !== undefined;
      if (torchOn !== was) on.clicked?.(torchOn);
      if (torchOn && best && lightIn(best.stack) <= 0) drain(0);
    },
    posture: () => posture,
    sleeping: () => sleep,
    doing: () => doing && { what: doing.what, share: doing.shown ? doing.shown[0] + (doing.shown[1] - doing.shown[0]) * doing.share : doing.share },
    work(what, seconds, act, shown) {
      if (heldBy() > 0 || dead) return;
      doing = { what, seconds, share: 0, done: act, ...(shown ? { shown } : {}) };
    },
    practises: (skill, now) => void (skills = { ...skills, [skill]: now }),
    using: () => using,
    use(found) {
      const use = found.use?.use;
      if (!use || heldBy() > 0) return;
      stop();
      if (use.does === 'sit') posture = { how: 'sit', found, soft: use.soft };
      else if (use.does === 'sleep') posture = { how: 'lie', found, soft: use.soft };
      else if (use.does === 'water') {
        using = { kind: 'water', found, source: POND };
        using.source = sourceNow();
      } else using = { kind: 'cook', found, works: cookerWorks(use), boils: use.boils };
    },
    usePond() {
      if (heldBy() > 0) return;
      stop();
      using = { kind: 'water', found: null, source: POND };
    },
    stop,
    lieDown() {
      if (heldBy() > 0) return;
      stop();
      posture = { how: 'lie', found: null, soft: within((id) => id === 'sleeping-bag') ? SLEEP.bag : SLEEP.floor };
    },
    leanBack(soft) {
      if (heldBy() > 0) return;
      stop();
      posture = { how: 'sit', found: null, soft };
    },
    closed,
    shutIn,
    isSeen() {
      const own = liveHere();
      return own !== null && night() > 0.5 && here().lamp && windowsOf(own.live.frame, own.live.mesh.plan).some((g) => g.room === own.room);
    },
    sleep(nap) {
      if (!posture || posture.soft === null) return;
      if (isHunted()) return on.news({ say: 'hunted' });
      if (!nap && !isTired(body)) return on.news({ say: 'not-tired' });
      const at = minute();
      const isClosed = closed() === true;
      const extras = Number(within((id) => id === 'pillow')) + Number(within((id) => id === 'blanket'));
      [rate, doing, paused] = [1, null, false];
      sleep = { from: at, until: nap ? at + SLEEP.nap * 60 : null, soft: softness(posture.soft, body, { closed: isClosed, locked: shutIn() === 'locked', lit: here().lamp, extras }, at), closed: isClosed };
    },
    helping,
    consume(ref, many) {
      const first = helping(ref, many);
      if (typeof first === 'string') return refuse(first);
      const was = moves().stackAt(ref) as Stack;
      begin(first.does, first.seconds, () => {
        const found = again(ref, was);
        const now = found && helping(found.ref, many);
        if (!now || typeof now === 'string') return;
        moves().turn(found.ref, now.n, now.left);
        body = swallow(body, now, minute(), seed);
      });
    },
    drinkHere() {
      const { ml, bad } = sourceNow();
      if (ml <= 0) return refuse('dry');
      const wants = Math.min(roomForWater(body), ml);
      if (wants < 120) return refuse('full');
      begin('drink', 2, () => {
        takeFrom(wants);
        body = swallow(body, { kcal: 0, ml: wants, bad: bad ? 'water' : null }, minute(), seed);
      });
    },
    fillHere() {
      const source = sourceNow();
      if (source.ml <= 0) return refuse('dry');
      const all = vessels().filter((v) => v.ml < (VESSELS[v.stack.id]?.ml ?? 0) - 1);
      if (all.length === 0) return refuse('nothing-to-fill');
      begin('fill', Math.min(8, 1.5 + all.length), () => {
        let left = source.ml;
        for (;;) {
          const v = vessels().find((o) => o.ml < (VESSELS[o.stack.id]?.ml ?? 0) - 1);
          if (!v || left < 50) break;
          const most = VESSELS[v.stack.id]?.ml ?? 0;
          const adds = Math.min(left, most - v.ml);
          // Good water that some bad runs into is bad.
          moves().turn(v.ref, 1, [filled({ ...bare(v.stack), n: 1 }, v.ml + adds, source.bad || v.stack.w === 1)]);
          left -= adds;
          if (adds < most - v.ml) break;
        }
        takeFrom(source.ml === Infinity ? 0 : source.ml - left);
      });
    },
    cookable: () => HOLDS.flatMap((hold) => listIn(moves().carry, hold).flatMap((stack, at) => (cookedOf(stack, 1, null, ages()) ? [{ ref: { from: hold, at } as Ref, stack }] : []))),
    cook(ref, many) {
      const s = moves().stackAt(ref);
      const at = cooker();
      if (!s || !at) return;
      const made = cookedOf(s, many, coldAt(ref), ages());
      if (!made) return;
      if (!hasPot()) return refuse('no-pot');
      if (made.ml > 0 && !at.boils) return refuse('no-fire');
      if (!hasGas()) return refuse('no-gas');
      if (!hasWater(made.ml)) return refuse('no-water');
      begin('cook', COOKING.cook * (burnsOwn() ? COOKING.small : 1), () => {
        // Nothing is spent before it is known that there is something to cook.
        const now = again(ref, s);
        const done = now && cookedOf(now.stack, many, coldAt(now.ref), ages());
        if (!done || !hasGas() || !hasWater(done.ml)) return;
        moves().turn(now.ref, done.n, done.into);
        takeWater(done.ml);
        takeGas();
      });
    },
    boil() {
      const at = cooker();
      if (!at) return;
      if (!at.boils) return refuse('no-fire');
      if (!hasPot()) return refuse('no-pot');
      if (!hasGas()) return refuse('no-gas');
      if (!vessels().some((v) => v.stack.w)) return refuse('nothing-to-boil');
      begin('boil', COOKING.boil * (burnsOwn() ? COOKING.small : 1), () => {
        if (!hasGas()) return;
        takeGas();
        for (let v = vessels().find((o) => o.stack.w); v; v = vessels().find((o) => o.stack.w)) moves().turn(v.ref, v.stack.n, [filled(bare(v.stack), v.ml, false)]);
      });
    },
    canPurify,
    purify(ref) {
      const s = moves().stackAt(ref);
      const ml = s && waterIn(s);
      if (!s?.w || !ml) return;
      begin('boil', 3, () => {
        const now = again(ref, s);
        if (!now || !canPurify()) return;
        moves().turn(now.ref, now.stack.n, [filled(bare(now.stack), ml, false)]);
        if (within((id) => id === 'water-filter')) return;
        const bleach = nearest('bleach');
        const b = bleach && moves().stackAt(bleach);
        if (bleach && b) moves().turn(bleach, 1, (b.q ?? 1000) > BLEACH ? [changedTo(b, { ...bare(b), n: 1, q: (b.q ?? 1000) - BLEACH }, null, ages())] : []);
      });
    },
    camp() {
      stop();
      if (!within((id) => id === 'gas-canister')) return refuse('no-gas');
      using = { kind: 'cook', found: null, works: true, boils: true };
    },
    ages,
    setBody: (change) => void (body = { ...body, ...change }),
    kept: () => ({ body, skills, torch: torchOn, switched, drawn }),
  };

  function cookerWorks(use: Use | null): boolean {
    return use?.does === 'cook' && (use.needs === 'gas' || powered());
  }
}

/** On which spot of its wall a switch is, and which way it looks. */
export interface Switch {
  x: number;
  z: number;
  nx: number;
  nz: number;
}
const known = new WeakMap<object, Map<number, Switch | null>>();
/** Beside the first door of a room, a hand's width from its frame, on the inside. The door is known by the plan, so the switch never moves. */
export function switchIn(plan: LiveFloor['mesh']['plan'], room: number): Switch | null {
  const had = known.get(plan) ?? new Map<number, Switch | null>();
  known.set(plan, had);
  const own = had.get(room);
  if (own !== undefined) return own;
  const all = plan.doors.filter((d) => d.a === room || d.b === room);
  const d = all.find((o) => o.outer !== null) ?? all[0];
  let at: Switch | null = null;
  if (d) {
    const into = d.b === room ? 1 : -1;
    const side = d.width / 2 + 0.22;
    at = { x: d.x + d.nx * into * 0.09 - d.nz * side, z: d.z + d.nz * into * 0.09 + d.nx * side, nx: d.nx * into, nz: d.nz * into };
  }
  had.set(room, at);
  return at;
}

/** Where somebody lies or sits on a piece: the middle of them, how high, and which way their head or their face is. */
export function placeOn({ found, how }: Posture, stands: { x: number; y: number; z: number }, heading: { x: number; z: number }): { x: number; y: number; z: number; wx: number; wz: number; tucked: boolean } {
  const own = found?.use;
  if (!own) return { ...stands, y: stands.y + 0.06, wx: heading.x, wz: heading.z, tucked: false };
  const { placed: p, base } = own;
  const { size: [wide, deep, high], is } = pieceOf(p.piece);
  // The way it looks: from its back to its front.
  const [fx, fz] = [Math.cos(p.turn), Math.sin(p.turn)];
  if (how === 'sit') return { x: p.x + fx * deep * 0.24, y: base + p.y, z: p.z + fz * deep * 0.24, wx: fx, wz: fz, tucked: false };
  const lies = is === 'bed' ? (high < 0.3 ? high : Math.min(0.64, high * 0.62)) : Math.min(0.46, high);
  // In a bed the head is at its back, on a sofa at one of its arms.
  const [wx, wz] = is === 'bed' || deep > wide ? [-fx, -fz] : [-fz, fx];
  return { x: p.x, y: base + p.y + lies + 0.05, z: p.z, wx, wz, tucked: is === 'bed' };
}
