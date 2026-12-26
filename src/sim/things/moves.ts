import { type Slot, THINGS } from '../../content/things.ts';
import type { Look } from '../person/look.ts';
import { canTake, type Carry, type Hold, listIn, lookWith, type Place, put, stow, strap, takeOff, takeOut, unstrap, wear } from './carry.ts';
import type { Container } from './contents.ts';
import { added, bulkOf, bulkOfAll, type Stack, without } from './stack.ts';
import type { Pile, Stuff } from './stuff.ts';

/** What lies before somebody: something they have opened, or the floor around their feet. */
export type Source = { kind: 'container'; container: Container } | { kind: 'ground' };

/** The spot of floor that somebody stands on, and where things may lie around it. */
export interface Ground {
  place: string;
  x: number;
  z: number;
  free?: ((x: number, z: number) => boolean) | undefined;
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
  /** Takes so many into a hold, or wherever there is room. How many went. */
  take(source: number, at: number, n: number, to?: Hold): number;
  takeAll(source: number): number;
  /** Puts so many of what they carry into a source. How many went. */
  give(hold: Hold, at: number, n: number, source: number): number;
  shift(hold: Hold, at: number, n: number, to: Hold): number;
  /** Puts on a garment or a bag, from wherever it is. What they wore goes where there is room. */
  putOn(ref: Ref): boolean;
  /** Takes a cap, glasses or a mask off. */
  bare(slot: Slot): boolean;
  /** Takes a bag off with all that is in it: into the arms when it goes there, else onto the floor. With `down` always onto the floor. */
  setDown(place: Place, down?: boolean): boolean;
  /** How many of these would go: into a hold, a source, or with `null` wherever they can carry them. */
  room(s: Stack, to: Hold | { source: number } | null): number;
  /** Gets something from nowhere on the map: into their bags and hands, or on their back when it is a bag and there is none. What has no room lies at their feet. */
  receive(s: Stack): void;
  /** Is told with every change. */
  onChange(act: () => void): void;
}

export function createMoves(stuff: Stuff, start: { carry: Carry; look: Look }, ground: () => Ground): Moves {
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
  const write = (source: number, list: Stack[]): void => {
    inside.set(source, list);
    stuff.set(containers[source] as Container, list);
  };
  const drop = (s: Stack | null): void => {
    if (!s) return;
    const { place, x, z, free } = ground();
    stuff.lay(place, { x, z }, s, free);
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
    if (!containers[ref.source]) return stuff.lift(ground().place, s as Pile, n);
    write(ref.source, without(listOf(ref.source), ref.at, n));
    return { ...s, n: Math.min(n, s.n) };
  };
  const plainOf = (s: Stack): Stack => ({ id: s.id, n: s.n, ...(s.v !== undefined ? { v: s.v } : {}), ...(s.in ? { in: s.in } : {}) });
  const stackAt = (ref: Ref): Stack | undefined => (ref.from === 'source' ? listOf(ref.source)[ref.at] : listIn(carry, ref.from)[ref.at]);
  /** How many of these somebody could carry, wherever they go. */
  const carried = (s: Stack): number => s.n - (stow(carry, look, plainOf(s)).left?.n ?? 0);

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
    take(source, at, n, to) {
      const s = listOf(source)[at];
      if (!s) return 0;
      const wanted = plainOf({ ...s, n: Math.min(n, s.n) });
      const fits = to ? canTake(carry, look, to, wanted) : carried(wanted);
      if (fits < 1) return 0;
      const got = lift({ from: 'source', source, at }, fits);
      if (!got) return 0;
      if (to) ({ carry } = put(carry, look, to, plainOf(got)));
      else keep(plainOf(got));
      done();
      return got.n;
    },
    takeAll(source) {
      let all = 0;
      for (let at = 0; at < listOf(source).length; ) {
        const s = listOf(source)[at] as Stack;
        const fits = carried(s);
        const got = fits > 0 ? lift({ from: 'source', source, at }, fits) : null;
        if (got) keep(plainOf(got));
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
      if (containers[source]) write(source, added(listOf(source), got));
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
      const { garment, bag } = THINGS[s.id];
      if (!garment && !bag) return false;
      const one = lift(ref, 1);
      if (!one) return false;
      if (bag) shoulder(plainOf(one));
      else {
        const changed = wear(carry, look, plainOf(one));
        ({ carry, look } = changed);
        for (const o of [...changed.over, changed.off]) keep(o);
      }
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
      return typeof to === 'string' ? canTake(carry, look, to, plainOf(s)) : roomIn(to.source, s);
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
