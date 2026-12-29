import { coldOf } from '../../content/cold.ts';
import { VESSELS } from '../../content/keeping.ts';
import type { WornSlot } from '../../content/gear.ts';
import { THINGS } from '../../content/things.ts';
import { ROUNDS_IN } from '../../content/weapons.ts';
import { isWeapon } from '../fight/blow.ts';
import { gunOf, roundsIn, withRounds } from '../fight/shot.ts';
import type { Look } from '../person/look.ts';
import { type Ages, type Freshness, freshnessOf, hoursLeft, moved, NO_AGES } from './ageing.ts';
import { canTake, type Carry, type Hold, HOLDS, isWorn, listIn, lookWith, type Place, put, stow, strap, swap, takeOff, takeOut, unstrap, wear } from './carry.ts';
import type { Container } from './contents.ts';
import { isKey, lockOfKey, NONE } from './keys.ts';
import { added, bare, bulkOf, bulkOfAll, type Stack, swapped, without } from './stack.ts';
import type { Pile, Stuff } from './stuff.ts';

/** What lies before somebody: something they have opened, or the floor around their feet. */
export type Source = { kind: 'container'; container: Container } | { kind: 'ground' };

/** The spot of floor that somebody stands on, and where things may lie around it. */
export interface Ground {
  place: string;
  x: number;
  z: number;
  free?: ((x: number, z: number) => boolean) | undefined;
  /** Rain falls there. */
  open?: boolean | undefined;
}

/** What time does to things: how old they are, and how many hours of full rain fell since a minute. */
export interface Weather extends Ages {
  rained?(since: number): number;
}

/** One thing among those that they carry or that lie before them. */
export type Ref = { from: 'source'; source: number; at: number } | { from: Hold; at: number };

/** Metres around somebody within which they pick things up. */
export const IN_REACH = 1.5;

/**
 * Everything that hands do: taking out and putting in, moving from bag to bag, putting on and taking off, putting down.
 * Nothing is ever lost: what finds no room goes to the next place, and in the end onto the floor.
 */
export interface Moves {
  readonly carry: Carry;
  readonly look: Look;
  readonly sources: readonly Source[];
  /** They look otherwise from now on. What they carry stays. */
  setLook(look: Look): void;
  /** What somebody has before them now. The floor comes last by itself. */
  face(containers: readonly Container[]): void;
  /** What is in a source. */
  inSource(source: number): readonly Stack[];
  stackAt(ref: Ref): Stack | undefined;
  /** Which lock the key is for that is there, as it would say once it is taken. */
  keyAt(ref: Ref): string | undefined;
  /** Takes so many into a hold, or wherever there is room. How many went. */
  take(source: number, at: number, n: number, to?: Hold): number;
  takeAll(source: number): number;
  /** Puts so many of what they carry into a source. How many went. */
  give(hold: Hold, at: number, n: number, source: number): number;
  shift(hold: Hold, at: number, n: number, to: Hold): number;
  /** Puts on a garment or a bag, from wherever it is. What they wore goes where there is room. */
  putOn(ref: Ref): boolean;
  /** Takes one of these in their hand to fight with, from wherever it is. What they held goes where there is room. */
  hold(ref: Ref): boolean;
  /** The gun in their hand: how many rounds are in it, how many it has room for, and how many more they carry. Null without one. */
  rounds(): { in: number; holds: number; more: number } | null;
  /** One round out of what they carry into the gun in their hand. False when there is none, or no room for it. */
  load(): boolean;
  /** Every round out of a gun, into a box that is begun or one of its own. How many came out. */
  unload(ref: Ref): number;
  /** Puts away what they hold. */
  unhold(): boolean;
  /** Takes a cap, glasses or a mask off. */
  bare(slot: WornSlot): boolean;
  /** Takes a bag off with all that is in it: into the arms when it goes there, else onto the floor. With `down` always onto the floor. */
  setDown(place: Place, down?: boolean): boolean;
  /** How many of these would go: into a hold, a source, or with `null` wherever they can carry them. */
  room(s: Stack, to: Hold | { source: number } | null): number;
  /**
   * Uses so many of a thing up, or makes something else of them: what is given comes in their place, or where there is
   * room. When none of them is left, the first of it lies on the very same spot, so that nothing behind it moves: a torch
   * that burns must not make another thing of what somebody has their finger on. How many went.
   */
  turn(ref: Ref, n: number, into: readonly Stack[]): number;
  /** How a food is just now where it lies, and how many hours it still keeps there. */
  freshness(ref: Ref): { is: Freshness; hours: number } | null;
  /** Gets something from nowhere on the map: into their bags and hands, or on their back when it is a bag and there is none. What has no room lies at their feet. */
  receive(s: Stack): void;
  /** Is told with every change. */
  onChange(act: () => void): void;
}

export function createMoves(stuff: Stuff, start: { carry: Carry; look: Look }, ground: () => Ground, ages: () => Weather = () => NO_AGES): Moves {
  let { carry } = start;
  let look = lookWith(start.look, carry);
  let containers: readonly Container[] = [];
  let told: () => void = () => undefined;
  const inside = new Map<number, Stack[]>();

  const piles = (): Pile[] => {
    const { place, x, z } = ground();
    return stuff.lying(place).filter((p) => Math.hypot(p.x - x, p.z - z) <= IN_REACH).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  };
  const listOf = (source: number): readonly Stack[] => {
    const c = containers[source];
    if (!c) return piles();
    const list = inside.get(source) ?? stuff.open(c);
    inside.set(source, list);
    return list;
  };
  const coldIn = (source: number) => coldOf(containers[source]?.piece ?? '');
  const write = (source: number, list: Stack[]): void => {
    inside.set(source, list);
    stuff.set(containers[source] as Container, list);
  };
  const drop = (s: Stack | null): void => {
    if (!s) return;
    const { place, x, z, free, open } = ground();
    // A bucket in the open remembers since when it stands there.
    stuff.lay(place, { x, z }, open && VESSELS[s.id]?.rain ? { ...s, b: Math.round(ages().now) } : s, free);
  };
  /** Into their bags, pockets and hands, and what is left onto the floor. */
  const keep = (s: Stack | null): void => {
    if (!s) return;
    const { carry: next, left } = stow(carry, look, s);
    carry = next;
    drop(left);
  };
  /** Puts a bag on. What it took the place of, and what the arms cannot hold beside it, goes where there is room. */
  const shoulder = (bag: Stack): void => {
    const { carry: next, off } = strap(carry, bag);
    const inArms = next.hands;
    carry = { ...next, hands: [] };
    const over: Stack[] = [];
    for (const s of inArms) {
      const { carry: now, left } = put(carry, look, 'hands', s);
      carry = now;
      if (left) over.push(left);
    }
    for (const s of [off, ...over]) keep(s);
  };
  /** With one hand less there may be no room in them for all that was there. */
  const rearm = (): void => {
    const inArms = carry.hands;
    carry = { ...carry, hands: [] };
    for (const s of inArms) {
      const { carry: next, left } = put(carry, look, 'hands', s);
      carry = next;
      keep(left);
    }
  };
  const done = (): void => {
    look = lookWith(look, carry);
    told();
  };
  /** How many go into a source: a cupboard has only so many litres. */
  const roomIn = (source: number, s: Stack): number => {
    const c = containers[source];
    return !c ? s.n : Math.max(0, Math.min(s.n, Math.floor((c.litres - bulkOfAll(listOf(source))) / bulkOf({ ...s, n: 1 }) + 1e-9)));
  };
  /** Takes them away from where they are. */
  const lift = (ref: Ref, n: number): Stack | null => {
    if (ref.from !== 'source') {
      const { carry: next, out } = takeOut(carry, ref.from, ref.at, n);
      carry = next;
      return out;
    }
    const s = listOf(ref.source)[ref.at];
    if (!s) return null;
    if (!containers[ref.source]) {
      const up = stuff.lift(ground().place, s as Pile, n);
      return up && rainedOn(up, ages());
    }
    write(ref.source, without(listOf(ref.source), ref.at, n));
    return moved(named({ ...s, n: Math.min(n, s.n) }, containers[ref.source]), coldIn(ref.source), null, ages());
  };
  /** A key is known by where it lay, and says so from then on. */
  const named = (s: Stack, c: Container | undefined): Stack => {
    const k = c && s.k === undefined ? lockOfKey(s.id, c) : undefined;
    return k ? { ...s, k } : s;
  };
  /** One that nobody knows stays so, also when it lies in a cupboard for a while. */
  const unknown = (s: Stack): Stack => (isKey(s.id) && s.k === undefined ? { ...s, k: NONE } : s);
  const stackAt = (ref: Ref): Stack | undefined => (ref.from === 'source' ? listOf(ref.source)[ref.at] : listIn(carry, ref.from)[ref.at]);
  /** How many of these somebody could carry, wherever they go. */
  const carried = (s: Stack): number => s.n - (stow(carry, look, bare(s)).left?.n ?? 0);

  const moves: Moves = {
    get carry() {
      return carry;
    },
    get look() {
      return look;
    },
    get sources() {
      return [...containers.map((container): Source => ({ kind: 'container', container })), { kind: 'ground' as const }];
    },
    setLook(next) {
      look = lookWith(next, carry);
    },
    face(next) {
      containers = next;
      inside.clear();
    },
    inSource: listOf,
    stackAt,
    keyAt(ref) {
      const s = stackAt(ref);
      return s && named(s, ref.from === 'source' ? containers[ref.source] : undefined).k;
    },
    take(source, at, n, to) {
      const s = listOf(source)[at];
      if (!s) return 0;
      const wanted = bare({ ...s, n: Math.min(n, s.n) });
      const fits = to ? canTake(carry, look, to, wanted) : carried(wanted);
      if (fits < 1) return 0;
      const got = lift({ from: 'source', source, at }, fits);
      if (!got) return 0;
      if (to) ({ carry } = put(carry, look, to, bare(got)));
      else keep(bare(got));
      done();
      return got.n;
    },
    takeAll(source) {
      let all = 0;
      for (let at = 0; at < listOf(source).length; ) {
        const s = listOf(source)[at] as Stack;
        const fits = carried(s);
        const got = fits > 0 ? lift({ from: 'source', source, at }, fits) : null;
        if (got) keep(bare(got));
        all += got?.n ?? 0;
        if (!got || got.n < s.n) at++;
      }
      if (all > 0) done();
      return all;
    },
    give(hold, at, n, source) {
      const s = listIn(carry, hold)[at];
      if (!s) return 0;
      const fits = roomIn(source, { ...s, n: Math.min(n, s.n) });
      if (fits < 1) return 0;
      const got = lift({ from: hold, at }, fits) as Stack;
      if (containers[source]) write(source, added(listOf(source), moved(unknown(got), null, coldIn(source), ages())));
      else drop(got);
      done();
      return got.n;
    },
    shift(hold, at, n, to) {
      const s = listIn(carry, hold)[at];
      if (!s || hold === to) return 0;
      // Only as many are lifted as go: where they were there may be no room for them any more, and a rucksack bears what hands cannot.
      for (let many = Math.min(n, s.n); many > 0; many--) {
        const { carry: without, out } = takeOut(carry, hold, at, many);
        const { carry: next, left } = put(without, look, to, out as Stack);
        if (left) continue;
        carry = next;
        done();
        return many;
      }
      return 0;
    },
    putOn(ref) {
      const s = stackAt(ref);
      if (!s) return false;
      const { bag } = THINGS[s.id];
      if (!isWorn(s.id) && !bag) return false;
      const one = lift(ref, 1);
      if (!one) return false;
      if (bag) shoulder(bare(one));
      else {
        const changed = wear(carry, look, bare(one));
        ({ carry, look } = changed);
        for (const o of [...changed.over, changed.off]) keep(o);
      }
      done();
      return true;
    },
    hold(ref) {
      const s = stackAt(ref);
      if (!s || ref.from === 'held' || !isWeapon(s.id)) return false;
      const one = lift(ref, 1);
      if (!one) return false;
      const was = carry.held;
      carry = { ...carry, held: bare(one) };
      rearm();
      keep(was);
      done();
      return true;
    },
    rounds() {
      const { held } = carry;
      const gun = held && gunOf(held.id);
      if (!held || !gun) return null;
      return { in: roundsIn(held), holds: gun.holds, more: HOLDS.flatMap((from) => listIn(carry, from)).reduce((n, s) => n + (s.id === gun.takes ? s.n * roundsIn(s) : 0), 0) };
    },
    load() {
      const { held } = carry;
      const gun = held && gunOf(held.id);
      if (!held || !gun || roundsIn(held) >= gun.holds) return false;
      // Out of a box that is begun already, if there is one.
      const boxes = HOLDS.flatMap((from) => listIn(carry, from).map((s, at) => ({ s, from, at }))).filter(({ s }) => s.id === gun.takes && roundsIn(s) > 0).sort((a, b) => roundsIn(a.s) - roundsIn(b.s));
      const [box] = boxes;
      if (!box) return false;
      const left = roundsIn(box.s) - 1;
      moves.turn({ from: 'held', at: 0 }, 1, [withRounds(held, roundsIn(held) + 1)]);
      moves.turn({ from: box.from, at: box.at }, 1, left > 0 ? [withRounds({ ...box.s, n: 1 }, left)] : []);
      return true;
    },
    unload(ref) {
      const s = stackAt(ref);
      const gun = s && gunOf(s.id);
      const n = gun ? roundsIn(s) : 0;
      if (!gun || n === 0) return 0;
      moves.turn(ref, 1, [withRounds({ ...bare(s), n: 1 }, 0)]);
      let left = n;
      for (const from of HOLDS) for (let at = 0; at < listIn(carry, from).length && left > 0; at++) {
        const box = listIn(carry, from)[at] as Stack;
        const goes = box.id === gun.takes && box.n === 1 ? Math.min(left, (ROUNDS_IN[box.id] ?? 0) - roundsIn(box)) : 0;
        if (goes <= 0) continue;
        const now = roundsIn(box) + goes;
        // A full one is again what it was in the shop, and goes on the pile.
        moves.turn({ from, at }, 1, [now === ROUNDS_IN[box.id] ? { id: box.id, n: 1 } : withRounds(box, now)]);
        left -= goes;
      }
      if (left > 0) moves.receive(withRounds({ id: gun.takes, n: 1 }, left));
      return n;
    },
    unhold() {
      const was = carry.held;
      if (!was) return false;
      carry = { ...carry, held: null };
      keep(was);
      done();
      return true;
    },
    bare(slot) {
      const changed = takeOff(carry, look, slot);
      if (!changed) return false;
      ({ carry, look } = changed);
      keep(changed.off);
      done();
      return true;
    },
    setDown(place, down = false) {
      const { carry: next, off } = unstrap(carry, place);
      if (!off) return false;
      carry = next;
      if (down) drop(off);
      else keep(off);
      done();
      return true;
    },
    room(s, to) {
      if (to === null) return carried(s);
      return typeof to === 'string' ? canTake(carry, look, to, bare(s)) : roomIn(to.source, s);
    },
    turn(ref, n, into) {
      const s = stackAt(ref);
      if (!s) return 0;
      const gone = Math.min(n, s.n);
      const [first, ...others] = into;
      const whole = gone === s.n && first !== undefined;
      if (ref.from === 'source' && containers[ref.source]) {
        // It stays in there, on the clock of that place.
        const { litres } = containers[ref.source] as Container;
        const same = whole ? swapped(listOf(ref.source), ref.at, first) : null;
        const fits = same !== null && bulkOfAll(same) <= litres + 1e-9;
        let list = fits ? same : without(listOf(ref.source), ref.at, gone);
        const over: Stack[] = [];
        for (const o of fits ? others : into) {
          if (bulkOfAll(list) + bulkOf(o) <= litres + 1e-9) list = added(list, o);
          else over.push(moved(o, coldIn(ref.source), null, ages()));
        }
        write(ref.source, list);
        for (const o of over) keep(o);
      } else if (ref.from === 'source') {
        lift(ref, gone);
        for (const o of into) drop(o);
      } else {
        const same = whole ? swap(carry, look, ref.from, ref.at, first) : null;
        if (same) carry = same;
        else lift(ref, gone);
        for (const o of same ? others : into) {
          const { carry: next, left } = put(carry, look, ref.from, o);
          carry = next;
          keep(left);
        }
      }
      done();
      return gone;
    },
    freshness(ref) {
      const s = stackAt(ref);
      if (!s) return null;
      const cold = ref.from === 'source' ? coldIn(ref.source) : null;
      const is = freshnessOf(s, cold, ages());
      return is && { is, hours: hoursLeft(s, cold, ages()) ?? Infinity };
    },
    receive(s) {
      const { bag } = THINGS[s.id];
      if (bag && !carry[bag.on]) shoulder({ ...s, n: 1 });
      else keep(s);
      done();
    },
    onChange(act) {
      told = act;
    },
  };
  return moves;
}

/** A vessel that stood in the rain, with what fell into it. */
export function rainedOn(s: Stack, { rained }: Weather): Stack {
  const vessel = VESSELS[s.id];
  if (!vessel?.rain || s.b === undefined) return s;
  const { b, q = 0, ...rest } = s;
  const full = Math.min(1000, Math.round(q + ((rained?.(b) ?? 0) * vessel.rain * 1e6) / vessel.ml));
  return full > 0 ? { ...rest, q: full } : bare(rest);
}
