import { type Breaks, BOX_BREAKS, DOOR_BREAKS, type LockKind, lockFacts, RUINS, SHOVES } from '../content/locks.ts';
import type { SoundId } from '../content/sounds.ts';
import type { ThingId } from '../content/things.ts';
import type { NoiseKind } from '../content/zombies.ts';
import { createRng } from '../core/rng.ts';
import type { GivenWound } from '../sim/body/wounds.ts';
import { isInside, isSharedWay, opensByHand } from '../sim/building/locks.ts';
import { toDoor } from '../sim/building/passing.ts';
import type { DoorStates, HungDoor } from '../sim/building/shutting.ts';
import type { Spot } from '../sim/city/levels.ts';
import { boxLock } from '../sim/things/boxes.ts';
import { type Force, type Go, goesAt, keyFor, pickChance, pickFrom, pickPractice, pickSeconds, secondsFor, tryPick, wornBy } from '../sim/things/breaking.ts';
import { listIn, HOLDS } from '../sim/things/carry.ts';
import { bare, same, type Stack } from '../sim/things/stack.ts';
import type { Moves, Ref } from '../sim/things/moves.ts';
import type { Living } from './living.ts';
import type { Found } from './things.ts';

/** What stands locked before somebody: a door, or something with things in it. */
export type Locked = { door: HungDoor } | { box: Found };

/** One thing that can be done about it. */
export interface Offer {
  how: 'key' | 'pick' | Force | 'knock';
  /** With what, or null for bare hands. */
  with: ThingId | null;
  /** How long it takes, about, and how often a try at the lock opens it. */
  seconds: number;
  chance?: number;
  /** It breaks glass. */
  glass?: boolean;
}

/** Something to tell. */
export type Tried = { say: 'locked' | 'unlocked' | 'relocked' | 'forced' | 'shattered' | 'no-pick' | 'breathless' | 'no-key' } | { say: 'pick-broke' | 'tool-broke'; id: ThingId };

export interface LocksmithOf {
  seed: number;
  doors: () => DoorStates;
  at(): Spot;
  moves(): Moves;
  living(): Living;
  /** Whether what is in cupboards is locked at all where they are: not in a house that they were in before there were locks. */
  hasLocks(place: string): boolean;
  isOpened(box: Found): boolean;
  /** Something is heard where they are, or behind a door. */
  noise(kind: NoiseKind, at: Spot): void;
  /** The door gives under a blow, for whoever sees it. */
  shakes?(door: HungDoor): void;
  guard(place: 'arm-left' | 'arm-right' | 'hand-left' | 'hand-right'): number;
  isFree(door: HungDoor): boolean;
  on: {
    tell(one: Tried): void;
    hurt(wound: GivenWound, by: 'shoulder' | 'fist'): void;
    /** A cupboard gave: it is looked into now. */
    opened(box: Found): void;
    /** What it sounds like close by. */
    sounds?(id: SoundId, pitch?: number): void;
    /** A door stands open now. */
    through(door: HungDoor): void;
  };
}

export interface Locksmith {
  /** What they stand before, or null. */
  before(): Locked | null;
  /** They came to something that is locked. */
  face(what: Locked): void;
  leave(): void;
  /** Everything that can be done about it with what they have, the quietest first. */
  offers(): Offer[];
  does(how: Offer['how']): void;
  /** Whether something that holds things is locked, and how. */
  lockOn(box: Found): LockKind | null;
  /** How they could lock the door beside them that is shut: by its bolt, by its key, or not at all. */
  locks(door: HungDoor): 'bolt' | 'key' | null;
  lock(door: HungDoor): boolean;
  /** One frame: whoever goes away has let go of it. */
  step(): void;
}

/** Metres from what is locked at which somebody has gone away from it. */
const AWAY = 1.9;
/** So many tries at a lock are remembered as long as somebody stands before it. */
type Known = { failed: number; done: number };

/** The person before what is locked: keys, picks, levers and shoulders, for doors and for what holds things. */
export function createLocksmith({ seed, doors, at, moves, living, hasLocks, isOpened, noise, shakes, guard, isFree, on }: LocksmithOf): Locksmith {
  let now: Locked | null = null;
  let from: { x: number; z: number } | null = null;
  const known = new Map<string, Known>();
  let nth = 0;
  const luckOf = (what: string) => createRng(seed).fork('at a lock', what, Math.round(living().minute() * 10), nth++);

  const nameOf = (l: Locked): string => ('door' in l ? l.door.name : (l.box.containers[0]?.key ?? l.box.piece));
  const facts = (l: Locked): Known => {
    const own = known.get(nameOf(l)) ?? { failed: 0, done: 0 };
    known.set(nameOf(l), own);
    return own;
  };
  const lockOn = (box: Found): LockKind | null => {
    const [c] = box.containers;
    return !c || isOpened(box) || !hasLocks(c.place) ? null : boxLock(c, seed);
  };
  const lockOf = (l: Locked): LockKind | null => ('door' in l ? (doors().isLocked(l.door) ? (l.door.lock ?? null) : null) : lockOn(l.box));
  const breaksOf = (l: Locked): Breaks | null => {
    if ('door' in l) return DOOR_BREAKS[l.door.kind];
    const kind = lockOn(l.box);
    return kind && kind in BOX_BREAKS ? BOX_BREAKS[kind as keyof typeof BOX_BREAKS] : null;
  };
  const ownerOf = (l: Locked): string | undefined => ('door' in l ? l.door.owner : l.box.containers[0]?.keys);

  /** All that they have with them, and where each is. */
  const carried = (): { refs: Ref[]; list: Stack[]; held: number } => {
    const [refs, list]: [Ref[], Stack[]] = [[], []];
    let held = -1;
    for (const hold of HOLDS) for (const [i, s] of listIn(moves().carry, hold).entries()) {
      if (hold === 'held') held = list.length;
      refs.push({ from: hold, at: i });
      list.push(s);
    }
    return { refs, list, held };
  };
  /** Where a thing is by now that they had with them: the bag can be open while hands work. Null when they have it no more. */
  const again = (was: Stack): Ref | null => {
    const { refs, list } = carried();
    return refs[list.findIndex((s) => same(bare(s), bare(was)))] ?? null;
  };
  /** Somebody else has opened or broken it meanwhile. */
  const isOver = (l: Locked): boolean => {
    if (lockOf(l)) return false;
    now = null;
    return true;
  };
  const arms = (): number => living().effect().blows;
  const goes = (l: Locked, lock: LockKind): Go[] => {
    const breaks = breaksOf(l);
    const { list, held } = carried();
    // Bars hold, and glass in no frame has nothing to heave at.
    if (lock === 'grille') return [];
    return breaks ? goesAt(breaks, lock, list, held, arms()).filter((g) => lock !== 'fixed' || g.how !== 'pry') : [];
  };
  const doneOf = (l: Locked): number => ('door' in l ? doors().wear(l.door) : facts(l).done);

  const free = (l: Locked, unlocks: boolean): void => {
    if ('door' in l) {
      doors().unlock(l.door);
      if (unlocks) doors().set(l.door, true);
      noise('door', at());
      now = null;
      return on.through(l.door);
    }
    now = null;
    on.opened(l.box);
  };

  /** One go after the other, until it gives, they are out of breath, or they do something else. */
  const force = (l: Locked, how: Force): void => {
    const lock = lockOf(l);
    const go = lock && goes(l, lock).find((g) => g.how === how);
    if (!lock || !go) return;
    const { body, winded } = { body: living().body, winded: living().body.winded };
    if (how !== 'cut' && (winded || body.stamina < SHOVES.stops)) return on.tell({ say: 'breathless' });
    const before = doneOf(l);
    const tool = go.at >= 0 ? carried().list[go.at] : undefined;
    living().work(how === 'cut' ? 'cut' : 'force', go.seconds, () => {
      if (isOver(l)) return;
      const ref = tool && again(tool);
      if (tool && !ref) return;
      const luck = luckOf(`${nameOf(l)} ${how}`);
      living().spends(go.breath * living().effect().breath);
      if (tool && ref) {
        const left = wornBy(bare({ ...tool, n: 1 }), go.lasts);
        if (go.lasts !== Infinity) moves().turn(ref, 1, left ? [left] : []);
        if (!left) on.tell({ say: 'tool-broke', id: tool.id });
      }
      if (how === 'body') hurts(l, luck);
      // A latch gives without the glass.
      const isLatch = how === 'pry' && 'door' in l && l.door.kind === 'pane';
      const glass = breaksOf(l)?.glass === true && how !== 'cut' && !isLatch;
      if ('door' in l) shakes?.(l.door);
      const isDone = before + go.does >= 1 - 1e-6;
      on.sounds?.(isDone && how !== 'cut' ? (glass ? 'glass-break' : 'door-crash') : how === 'pry' ? 'lock-pry' : how === 'cut' ? 'lock-snap' : glass ? 'door-beat-glass' : 'door-beat');
      noise(isDone && how !== 'cut' ? (glass ? 'glass' : 'force') : go.loud, at());
      if (!isDone) {
        if ('door' in l) doors().hit(l.door, go.does * doors().holds(l.door));
        else facts(l).done = before + go.does;
        return force(l, how);
      }
      if ('door' in l) {
        if (how === 'cut') doors().force(l.door, false);
        else doors().force(l.door, glass || (!isLatch && luck.next() < RUINS[how]));
      }
      on.tell({ say: glass ? 'shattered' : 'forced' });
      free(l, false);
    }, [before, Math.min(1, before + go.does)]);
  };
  /** What a shoulder, or a bare hand at glass, costs whoever throws it in. */
  const hurts = (l: Locked, luck: ReturnType<typeof luckOf>): void => {
    const glass = breaksOf(l)?.glass === true;
    const [comes, side, deep, stops, ...rest] = [luck.next(), luck.next(), luck.next(), luck.next(), luck.next(), luck.next()] as const;
    if (comes >= (glass ? SHOVES.cuts : SHOVES.bruises)) return;
    const place = `${glass ? 'hand' : 'arm'}-${side < 0.5 ? 'left' : 'right'}` as const;
    if (stops < guard(place)) return;
    on.hurt({ kind: glass ? 'cut' : 'bruise', place, deep: glass ? deep : 0.15 + deep * 0.35, luck: rest }, glass ? 'fist' : 'shoulder');
  };

  const pick = (l: Locked): void => {
    const lock = lockOf(l);
    if (!lock) return;
    const { list } = carried();
    const tool = pickFrom(list, lock);
    if (!tool) return on.tell({ say: 'no-pick' });
    living().work('pick', pickSeconds(lock, living().skills.pick) * living().hindered(), () => {
      if (isOver(l)) return;
      const s = tool.at >= 0 ? list[tool.at] : undefined;
      const ref = s && again(s);
      if (s && !ref) return;
      const own = facts(l);
      const { opens, breaks } = tryPick(lock, tool, living().skills.pick, own.failed, luckOf(nameOf(l)));
      living().practises('pick', pickPractice(living().skills.pick, opens));
      noise('creep', at());
      if (breaks && s && ref) {
        moves().turn(ref, 1, []);
        on.sounds?.('lock-snap', 1.3);
        on.tell({ say: 'pick-broke', id: s.id });
      }
      if (opens) {
        on.sounds?.('lock-turn');
        on.tell({ say: 'unlocked' });
        return free(l, true);
      }
      own.failed++;
      // What broke in it was the last of them, or they go on with the next.
      pick(l);
    });
  };

  const key = (l: Locked): void => {
    const lock = lockOf(l);
    if (!lock || keyFor(carried().list, lock, ownerOf(l), 'door' in l && isSharedWay(l.door), living().power()) < 0) return on.tell({ say: 'no-key' });
    living().work('unlock', 0.9, () => {
      if (isOver(l)) return;
      on.sounds?.('lock-turn');
      on.tell({ say: 'unlocked' });
      free(l, true);
    });
  };

  const locks = (d: HungDoor): 'bolt' | 'key' | null => {
    if (!d.lock || doors().isOpen(d) || doors().isLocked(d) || doors().isRuined(d) || !isFree(d)) return null;
    if (lockFacts(d.lock).bolt && isInside(d, at())) return 'bolt';
    return keyFor(carried().list, d.lock, d.owner, isSharedWay(d), living().power()) >= 0 ? 'key' : null;
  };

  return {
    before: () => now,
    face(what) {
      const lock = lockOf(what);
      if (!lock) return;
      if (!now || nameOf(now) !== nameOf(what)) {
        on.sounds?.('lock-rattle');
        on.tell({ say: 'locked' });
      }
      now = what;
      const { x, z } = at();
      from = { x, z };
    },
    leave: () => void (now = null),
    offers() {
      const l = now;
      const lock = l && lockOf(l);
      if (!l || !lock) return [];
      const out: Offer[] = [];
      const { list } = carried();
      const own = keyFor(list, lock, ownerOf(l), 'door' in l && isSharedWay(l.door), living().power());
      if (own >= 0) out.push({ how: 'key', with: (list[own] as Stack).id, seconds: 0.9 });
      const tool = pickFrom(list, lock);
      if (tool) {
        const skill = living().skills.pick;
        const chance = pickChance(lock, tool.good, skill, facts(l).failed);
        out.push({ how: 'pick', with: list[tool.at]?.id ?? null, chance, seconds: pickSeconds(lock, skill) / Math.max(0.02, chance) });
      }
      const glass = breaksOf(l)?.glass === true;
      const left = 1 - doneOf(l);
      for (const g of goes(l, lock)) out.push({ how: g.how, with: list[g.at]?.id ?? null, seconds: secondsFor(g) * left, ...(glass && g.how !== 'cut' ? { glass } : {}) });
      if ('door' in l && l.door.kind !== 'pane') out.push({ how: 'knock', with: null, seconds: 0 });
      return out;
    },
    does(how) {
      if (!now || !lockOf(now)) return;
      if (how === 'key') key(now);
      else if (how === 'pick') pick(now);
      else if (how === 'knock' && 'door' in now) {
        // Whoever is behind it hears it as well as they do.
        const { door: d } = now;
        const here = at();
        const side = (here.x - d.x) * d.nx + (here.z - d.z) * d.nz < 0 ? 1 : -1;
        on.sounds?.('lock-knock');
        noise('door', here);
        noise('door', { ...here, x: d.x + d.nx * side * 0.6, z: d.z + d.nz * side * 0.6 });
      } else if (how !== 'knock') force(now, how);
    },
    lockOn,
    locks,
    lock(d) {
      const by = locks(d);
      if (!by || !doors().lock(d)) return false;
      noise('creep', at());
      on.sounds?.('lock-turn', 0.85);
      on.tell({ say: 'relocked' });
      return true;
    },
    step() {
      if (!now) return;
      const here = at();
      const far = 'door' in now ? toDoor(now.door, here.x, here.z) : Math.hypot(here.x - (from?.x ?? 0), here.z - (from?.z ?? 0));
      if (far > AWAY || !lockOf(now) || ('door' in now && opensByHand(now.door, here))) now = null;
    },
  };
}
