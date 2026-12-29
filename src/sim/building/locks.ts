import { BACK_LOCKED, BOLTED, KIND_OPENS_AT, LOCKED, LOCKED_ROOMS, lockFacts, type LockKind, DOOR_BREAKS, OPENS_ABOUT, OPENS_AT } from '../../content/locks.ts';
import { INNER_DOORS } from '../../content/innerDoors.ts';
import type { Story } from '../../content/outbreak.ts';
import { TRADE_FACTS } from '../../content/trades.ts';
import { contains } from '../../core/poly.ts';
import { createRng } from '../../core/rng.ts';
import { buildingKey, homeKey, unitKey } from '../things/keys.ts';
import { footOf } from './house.ts';
import type { Frame } from './frame.ts';
import { homesOf, homeOfRooms } from './home.ts';
import { hasHomes } from './household.ts';
import type { FloorPlan } from './plan.ts';
import { type Shop, shopsOn } from './shop.ts';
import type { HungDoor, Stories } from './shutting.ts';

/**
 * Which doors are locked before anybody of the game touches them. Like open and shut it follows from the story of the
 * building or the home and from the hour at which ordinary life stopped, and is never kept: a door knows its own state
 * only once somebody changed it (`DoorStates`). The rule has a version, because games know doors by it.
 */
export const LOCKS_RULE = 1;

/** Somebody with nothing but time and their hands gets through a door, locked or not. */
export const isForcedByHand = (d: Pick<HungDoor, 'kind'>): boolean => DOOR_BREAKS[d.kind].body !== null;

/** The hour at which a place opens for people, or null for one that has been open. */
function opensAt(frame: Frame, shop: Shop | undefined, luck: { next(): number }): number | null {
  const hour = shop ? OPENS_AT[shop.trade] : KIND_OPENS_AT[frame.kind];
  return hour === undefined ? null : hour + (luck.next() * 2 - 1) * OPENS_ABOUT;
}

/**
 * Hangs the locks into the doors of a floor. `minute` is that of the first day at which people stopped doing what they
 * do every day, or now when that is still to come. Changes the doors that it is given: what has not opened yet does not
 * stand open. With `none` they all have their locks and stand as they were found, and none is locked.
 */
export function lockUp(doors: readonly HungDoor[], plan: FloorPlan, frame: Frame, seed: number, stories: Stories, minute: number, none = false): void {
  const found = doors.map((d) => d.found);
  const luck = createRng(seed).fork('locks', frame.id);
  const own = luck.fork(plan.floor);
  const homes = hasHomes(plan, frame) ? homesOf(plan, frame) : [];
  const isHouse = homes.length === 1 && homes[0]?.number === null;
  const inHome = homes.length > 0 ? homeOfRooms(plan) : [];
  const homeAt = (room: number): number | undefined => (isHouse ? 0 : homes.find((h) => h.rooms.includes(room))?.id);
  const shops = shopsOn(plan, frame, seed);
  const shopOf = (room: number): Shop | undefined => shops.find((s) => s.rooms.has(room));
  const useOf = (room: number): string => shopOf(room)?.rooms.get(room) ?? plan.rooms[room]?.use ?? '';
  const often = (share: number, l: { next(): number }): boolean => l.next() < share;
  const building = buildingKey(frame.id);
  for (const d of doors) {
    const p = plan.doors[d.door];
    if (!p || d.kind === 'carriage') continue;
    if (d.outer !== null) {
      d.inside = -1;
      const room = p.a >= 0 ? p.a : p.b;
      const [shop, door, l] = [shopOf(room), frame.doors[d.outer], luck.fork('street', d.outer)];
      d.lock = d.kind === 'shutter' ? 'shutter' : isHouse ? 'home' : d.kind === 'shop' || d.kind === 'slide' ? 'shop' : 'street';
      d.owner = isHouse ? homeKey(frame.id, 0, 0) : shop ? unitKey(frame.id, plan.floor, shop.front) : building;
      const opens = opensAt(frame, shop, l.fork('opens'));
      const isClosed = opens !== null && minute < opens * 60;
      const isBlock = homes.length > 0 && !shop && !isHouse;
      const story: Story = isHouse ? stories.home(0) : stories.building;
      const share = isHouse ? LOCKED.home[story] : isBlock ? LOCKED.block[story] : isClosed ? 1 : d.kind === 'slide' && story === 'none' ? 0 : LOCKED.street[story];
      const isBack = door?.kind === 'back' && !isHouse && !isBlock;
      const locked = often(isClosed ? 1 : isBack ? Math.max(share, BACK_LOCKED) : share, l);
      // What has not opened yet does not slide.
      if (isClosed) d.found = false;
      d.locked = locked && !d.found;
      continue;
    }
    const [a, b, l] = [useOf(p.a), useOf(p.b), own.fork(d.door)];
    if (d.kind === 'front') {
      const [ha, hb] = [homeAt(p.a), homeAt(p.b)];
      const home = ha ?? hb;
      if (home === undefined) continue;
      [d.lock, d.inside, d.owner] = ['home', ha === undefined ? 1 : -1, homeKey(frame.id, plan.floor, home)];
      d.locked = !d.found && often(LOCKED.home[stories.home(home)], l);
      continue;
    }
    if (d.kind === 'slide') continue;
    // Of two rooms the one that is more its own thing has the lock.
    const inB = (INNER_DOORS[b]?.rank ?? 0) >= (INNER_DOORS[a]?.rank ?? 0);
    const [use, room] = inB ? [b, p.b] : [a, p.a];
    // Into a whole unit one comes from what is shared.
    const [sa, sb] = [shopOf(p.a), shopOf(p.b)];
    const into = sa !== sb && (sa === undefined || sb === undefined) ? (sa ?? sb) : undefined;
    const facts = LOCKED_ROOMS[use];
    const home = (inHome[room] ?? -1) >= 0 ? homeAt(room) : undefined;
    const shop = shopOf(room);
    d.owner = home !== undefined ? homeKey(frame.id, isHouse ? 0 : plan.floor, home) : shop ? unitKey(frame.id, plan.floor, shop.front) : building;
    if (into && (into.front === p.a || into.front === p.b)) {
      const opens = TRADE_FACTS[into.trade].does === 'works' ? opensAt(frame, into, l.fork('opens')) : (OPENS_AT[into.trade] ?? null);
      const isClosed = opens !== null && minute < opens * 60;
      [d.lock, d.inside] = [d.kind === 'inner-glass' ? 'shop' : 'room', into.front === p.b ? 1 : -1];
      if (isClosed) d.found = false;
      d.locked = !d.found && often(isClosed ? 0.9 : LOCKED.street[stories.building] * 0.5, l);
      continue;
    }
    if (!facts) continue;
    const [lock, share] = facts;
    const kind: LockKind = lock === 'shop' && d.kind !== 'inner-glass' ? 'room' : lock;
    [d.lock, d.inside] = [kind, inB ? 1 : -1];
    const story = home === undefined ? stories.building : stories.home(home);
    d.locked = !d.found && often(kind === 'privacy' ? (home === undefined ? 0 : (BOLTED[story] ?? 0)) : share * LOCKED.room[story], l);
  }
  if (none) for (const [i, d] of doors.entries()) [d.locked, d.found] = [false, found[i] as boolean];
  else spare(doors, plan, frame);
}

/** Every stair of a floor can be got to by hand, from the street and from every other: what is too strong for hands and stands between them is not locked. */
function spare(doors: readonly HungDoor[], plan: FloorPlan, frame: Frame): void {
  const byDoor = new Map(doors.map((d) => [d.door, d]));
  const street = doors.filter((d) => d.outer !== null);
  // Whatever has only shutters has one that nobody rolled down for good.
  if (street.length > 0 && !street.some(isForcedByHand)) (street[0] as HungDoor).locked = false;
  const roomOf = (x: number, z: number): number => plan.rooms.findIndex((r) => contains([r.ring, ...r.holes], x, z));
  const wanted = new Set([...frame.cores.filter((c) => c.from <= plan.floor && c.to >= plan.floor).map((c) => roomOf(...footOf(c))), ...plan.rooms.filter((r) => r.core !== null && r.use !== 'lift').map((r) => r.id)].filter((r) => r >= 0));
  if (wanted.size === 0) return;
  const start = plan.doors.find((d, i) => d.outer !== null && (byDoor.get(i) === undefined || isForcedByHand(byDoor.get(i) as HungDoor)));
  const first = start ? (start.a >= 0 ? start.a : start.b) : ([...wanted][0] as number);
  const isHard = (i: number): boolean => {
    const d = byDoor.get(i);
    return d?.locked === true && !isForcedByHand(d);
  };
  const seen = new Set([first]);
  const flood = (): void => {
    for (const id of seen) for (const [i, d] of plan.doors.entries()) if (d.outer === null && (d.a === id || d.b === id) && !isHard(i)) seen.add(d.a === id ? d.b : d.a);
  };
  for (;;) {
    flood();
    if ([...wanted].every((r) => seen.has(r))) return;
    // One more step out of what is reached.
    const next = plan.doors.findIndex((d, i) => isHard(i) && seen.has(d.a) !== seen.has(d.b));
    if (next < 0) return;
    (byDoor.get(next) as HungDoor).locked = false;
  }
}

/** Whether somebody at a spot turns it by hand: they stand inside, before a knob or a bolt. */
export const isInside = (d: Pick<HungDoor, 'x' | 'z' | 'nx' | 'nz' | 'inside'>, { x, z }: { x: number; z: number }): boolean => d.inside !== undefined && ((x - d.x) * d.nx + (z - d.z) * d.nz) * d.inside > 0;
export const opensByHand = (d: HungDoor, at: { x: number; z: number }): boolean => d.lock !== undefined && lockFacts(d.lock).bolt && isInside(d, at);
/** The door that everybody of a building goes in by. */
export const isSharedWay = (d: Pick<HungDoor, 'outer' | 'owner'>): boolean => d.outer !== null && (d.owner?.startsWith('b/') ?? false);
