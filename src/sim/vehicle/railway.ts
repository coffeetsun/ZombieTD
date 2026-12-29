import { regionOf } from '../../content/regions.ts';
import { CAR } from '../../content/trains.ts';
import { TRAIN } from '../../content/vehicles.ts';
import { hash32 } from '../../core/rng.ts';
import { boardingOf, underTrains } from '../city/boarding.ts';
import { isFree, type WalkMap } from '../city/walk.ts';
import { carAt, carsGoing, inCar, liftOffDecks, ofCar, type Stamped, stampOnDecks, type Train, trainsAt } from '../city/trains.ts';
import { nearestOn, type Run, runsOf, spotOn } from '../city/runs.ts';
import type { PlaceFile } from '../place/shape.ts';
import type { Ground } from './ground.ts';

/** What a train comes to first on its way: a platform of the next station, another train, or the end of its rails. */
export interface Comes {
  /** Metres that it goes until it stands there. */
  metres: number;
  what: 'platform' | 'train' | 'blocked' | 'buffers' | 'edge' | 'tunnel' | 'joins';
  /** Which platform, and on which side of the train it is. */
  platform: number | null;
  side: 1 | -1;
}
/** What one step of a train that goes has changed. */
export interface Went {
  was: Train;
  now: Train;
  speed: number;
  /** It stands: at a platform, or wherever else it was going. */
  ends: Comes['what'] | 'halt' | null;
}

/** Less than this is no way at all, in metres, and so much further than where a train stands the next platform begins. */
const [NOWHERE, ON] = [6, 8];
/** Metres that stay free before a car on the rails, from its middle, and how high rails are that a car can stand on. */
const [CAR_LONG, LOW] = [5, 1];
/** Metres from the middle of one train to that of the next within which they would touch, and from which on one goes over the other. */
const [ABREAST, OVER] = [CAR.half * 2 + 0.15, 3];
/** Metres from the middle of somebody to their side. */
const ROOM = 0.3;

/**
 * The trains of a place in the open, wherever they are by now. Somebody in a cab starts one; it goes along its run at a set
 * pace to the next station, or as far as the rails go, and stops there. It chooses no way at a junction, and it stops behind
 * another train. The walk map has it where it is, with no way out of its doors while it goes. Those below ground stay where
 * they are: their tunnel is no run.
 */
export class Railway {
  /** Goes up with everything that moves. */
  version = 0;
  private readonly list: Train[];
  private readonly runs: readonly Run[];
  private readonly place: PlaceFile;
  private readonly ground: Ground;
  private readonly stamps: Map<string, Stamped>;
  private readonly moved = new Set<string>();
  private going: { id: string; way: 1 | -1; to: number; ends: Comes; speed: number; halts: boolean; top: number } | null = null;
  /** What else stands about, that may stand on rails: cars that somebody left there. */
  private readonly blocks: () => readonly { x: number; z: number; level: 0 | 1 }[];

  constructor(place: PlaceFile, ground: Ground, kept: Readonly<Record<string, number>> = {}, blocks: () => readonly { x: number; z: number; level: 0 | 1 }[] = () => []) {
    [this.place, this.ground, this.blocks] = [place, ground, blocks];
    this.list = [...trainsAt(place, boardingOf(place))];
    this.runs = this.list.length > 0 ? runsOf(place) : [];
    this.stamps = new Map(underTrains(place));
    // First all of them leave: one may stand where another one stood.
    const those = this.list.filter((t) => kept[t.id] !== undefined);
    if (those.length === 0) return;
    const map = ground.openDecks();
    for (const t of those) this.lifts(map, t);
    for (const t of those) this.stands(map, this.along(t, kept[t.id] as number, false), false);
    map.version++;
  }

  get trains(): readonly Train[] {
    return this.list;
  }
  train(id: string): Train | undefined {
    return this.list.find((t) => t.id === id);
  }
  /** The one that a spot of the upper level is in. */
  at({ x, z }: { x: number; z: number }): Train | undefined {
    return this.list.find((t) => carAt(t, x, z) !== null);
  }
  /**
   * Where somebody stands who was in a train when the game was kept: there, or as near to it in the same car as there is
   * room. A train that stopped or went on between two platforms lies across the squares of the walk map in its own way, and
   * the spot that somebody had in it may be in none that is free. Null for who was in no train.
   */
  within({ x, z }: { x: number; z: number }): { x: number; z: number; level: 1 } | null {
    const t = this.at({ x, z });
    const car = t?.cars[carAt(t, x, z) ?? -1];
    if (!car) return null;
    const { map } = this.ground;
    if (isFree(map, x, z, ROOM, 1)) return { x, z, level: 1 };
    let best: { x: number; z: number; level: 1 } = { x, z, level: 1 };
    let least = Infinity;
    for (let u = -CAR.long / 2; u <= CAR.long / 2; u += 0.2) for (let v = -CAR.half; v <= CAR.half; v += 0.2) {
      const [px, pz] = inCar(car, u, v);
      const far = Math.hypot(px - x, pz - z);
      if (far < least && isFree(map, px, pz, ROOM, 1)) [best, least] = [{ x: px, z: pz, level: 1 }, far];
    }
    return best;
  }
  /** Whether it has an engine of its own: then it goes when the power is gone. */
  hasEngine(t: Train): boolean {
    return regionOf(this.place.centre) === 'north-america' || hash32('own engine', t.id) % 1000 < TRAIN.own * 1000;
  }
  /** The one that goes just now, how fast, and which way. */
  moving(): { id: string; speed: number; way: 1 | -1; left: number } | null {
    const g = this.going;
    const t = g && this.train(g.id);
    return g && t ? { id: g.id, speed: g.speed, way: g.way, left: Math.abs(g.to - t.from) } : null;
  }

  /** What lies before a train that way. Null where it cannot go at all. */
  ahead(t: Train, way: 1 | -1): Comes | null {
    const run = t.run === null ? undefined : this.runs[t.run];
    if (!run) return null;
    const long = t.to - t.from;
    const room = way > 0 ? run.long - t.to : t.from;
    const end = run.ends[way > 0 ? 1 : 0].kind;
    let best: Comes = { metres: room - TRAIN.before, what: end, platform: null, side: t.side };
    for (const o of this.list) {
      if (o === t || o.run !== t.run) continue;
      const off = way > 0 ? o.from - t.to : t.from - o.to;
      if (off > -1 && off - TRAIN.before < best.metres) best = { metres: off - TRAIN.before, what: 'train', platform: null, side: t.side };
    }
    // Where rails come together one of another line may stand in the way as well.
    for (const o of this.list) {
      if (o.run === null || o.run === t.run) continue;
      const first = this.reaches(o, run, t, way);
      if (first - TRAIN.before < best.metres) best = { metres: first - TRAIN.before, what: 'train', platform: null, side: t.side };
    }
    for (const p of boardingOf(this.place).platforms) for (const e of p.edges) {
      if (e.run !== t.run) continue;
      // In the middle of it, or as far along it as a train that is longer than it reaches.
      const middle = (e.from + e.to) / 2;
      const metres = way > 0 ? middle + long / 2 - t.to : t.from - (middle - long / 2);
      const apart = way > 0 ? e.from > t.to - ON : e.to < t.from + ON;
      if (!apart || metres < NOWHERE || metres >= best.metres) continue;
      best = { metres, what: 'platform', platform: p.id, side: e.side };
    }
    // It stops before a car that somebody left on the rails, where they lie on the ground.
    for (const { x, z, level } of this.blocks()) {
      const { at, off } = nearestOn(run, x, z);
      const before = (way > 0 ? at - t.to : t.from - at) - CAR_LONG;
      if (level !== 0 || off > CAR.half + 1.2 || spotOn(run, at).y > LOW || before < -CAR_LONG || before >= best.metres) continue;
      best = { metres: before, what: 'blocked', platform: null, side: t.side };
    }
    return best.metres < NOWHERE ? null : best;
  }
  /** Metres from the nose of a train to where another one, that stands on other rails, reaches over its run. */
  private reaches(o: Train, run: Run, t: Train, way: 1 | -1): number {
    let first = Infinity;
    for (const c of o.cars) {
      if (nearestOn(run, c.x, c.z).off > CAR.long / 2 + ABREAST) continue;
      for (let u = -CAR.long / 2; u <= CAR.long / 2; u += CAR.long / 10) {
        const { at, off } = nearestOn(run, ...inCar(c, u, 0));
        const before = way > 0 ? at - t.to : t.from - at;
        if (off < ABREAST && before > 0 && before < first && Math.abs(spotOn(run, at).y + t.up - c.y) < OVER) first = before;
      }
    }
    return first;
  }
  /** Whether it can go on its battery alone: only where it stands at no platform, and only to one. */
  crawls(t: Train, way: 1 | -1): boolean {
    return t.platform === null && this.ahead(t, way)?.what === 'platform';
  }

  /** Somebody starts it, at full pace or on its battery. Null when nothing lies before it. */
  start(id: string, way: 1 | -1, crawls = false): Comes | null {
    const t = this.train(id);
    const comes = t && !this.going ? this.ahead(t, way) : null;
    if (!t || !comes) return null;
    this.going = { id, way, to: t.from + comes.metres * way, ends: comes, speed: 0, halts: false, top: crawls ? TRAIN.crawls : TRAIN.top };
    return comes;
  }
  /** Stops it where it is, as soon as its brakes can: somebody pulled the lever back, or the power is gone. */
  halt(): void {
    if (this.going) this.going.halts = true;
  }

  /** So many seconds go by. */
  step(dt: number): Went | null {
    const g = this.going;
    const was = g && this.train(g.id);
    if (!g || !was || dt <= 0) return null;
    const left = Math.max(0, (g.to - was.from) * g.way);
    // As fast as it can still stop before where it goes to.
    const most = g.halts ? 0 : Math.min(g.top, Math.sqrt(2 * TRAIN.brakes * left) + 0.05);
    g.speed = g.speed < most ? Math.min(most, g.speed + TRAIN.gains * dt) : Math.max(most, g.speed - TRAIN.brakes * dt * (g.halts ? 1 : 3));
    const goes = Math.min(left, g.speed * dt);
    const ends = left - goes < 0.02 ? g.ends.what : g.halts && g.speed <= 0.01 ? 'halt' : null;
    const now = this.along(was, was.from + goes * g.way, ends === null, ends === g.ends.what ? g.ends : null);
    const map = this.ground.openDecks();
    this.lifts(map, was);
    this.stands(map, now, ends === null);
    if (ends) {
      // Now it is known again what hangs together: while it went nobody had to look for a way.
      this.going = null;
      map.version++;
    }
    return { was, now, speed: g.speed, ends };
  }

  /** Where every train is that was driven, for the save: metres along its run. One that goes is where it is. */
  kept(): Record<string, number> {
    return Object.fromEntries(this.list.filter((t) => this.moved.has(t.id)).map((t) => [t.id, Math.round(t.from * 100) / 100]));
  }

  /** The train so far along its run. Without a platform it keeps the side that it had. */
  private along(t: Train, from: number, goes: boolean, comes: Comes | null = null): Train {
    const run = this.runs[t.run as number] as Run;
    const long = t.to - t.from;
    const at = Math.max(0, Math.min(run.long - long, from));
    const own = goes ? null : comes && comes.platform !== null ? comes : this.platformAt(t.run as number, at, at + long);
    return { ...t, cars: carsGoing(run, at, t.cars.length, t.up), from: at, to: at + long, side: own?.side ?? t.side, platform: goes ? null : (own?.platform ?? null) };
  }
  private platformAt(run: number, from: number, to: number): { platform: number; side: 1 | -1 } | null {
    let best: { platform: number; side: 1 | -1; by: number } | null = null;
    for (const p of boardingOf(this.place).platforms) for (const e of p.edges) {
      const by = e.run === run ? Math.min(to, e.to) - Math.max(from, e.from) : 0;
      if (by > CAR.long / 2 && (!best || by > best.by)) best = { platform: p.id, side: e.side, by };
    }
    return best;
  }
  /**
   * Takes one off the decks. Two on tracks side by side have squares in common, and each remembers what was there before it:
   * so those that were put down after it are lifted first, and stand there again once it is gone. The one that goes was put down last.
   */
  private lifts(map: WalkMap, t: Train): void {
    const own = this.stamps.get(t.id);
    if (!own) return;
    const order = [...this.stamps.keys()];
    const later = order.slice(order.indexOf(t.id) + 1);
    for (const id of later.toReversed()) liftOffDecks(map, this.stamps.get(id) as Stamped);
    liftOffDecks(map, own);
    this.stamps.delete(t.id);
    for (const id of later) {
      const again = stampOnDecks(map, this.train(id) as Train, false);
      if (again) this.stamps.set(id, again);
    }
  }
  private stands(map: WalkMap, t: Train, goes: boolean): void {
    const own = stampOnDecks(map, t, goes);
    if (own) this.stamps.set(t.id, own);
    this.list[this.list.findIndex((o) => o.id === t.id)] = t;
    this.moved.add(t.id);
    this.version++;
  }
}

/** Where something of a name is after a step of a train, or null when it does not go along. */
export type GoesAlong = (at: { x: number; z: number }, name?: string) => { x: number; z: number; turn: number } | null;
/**
 * What goes along with a train on one journey: all that was in it. What it only goes over or under, on a bridge across its
 * rails, is on the upper level too and at the same spot of the map. That was not in it before it came there, and is known by its name in `past`.
 */
export const goesAlong = (was: Train, now: Train, past: Set<string>): GoesAlong => (at, name) => {
  const to = carriedBy(was, now, at);
  if (name === undefined) return to;
  if (!to && carriedBy(now, now, at)) past.add(name);
  return past.has(name) ? null : to;
};

/** Where something that was in a train is once the train has moved: in the same car, on the same spot of it. Null for what was not in it. */
export function carriedBy(was: Train, now: Train, at: { x: number; z: number }): { x: number; z: number; turn: number } | null {
  for (const [n, c] of was.cars.entries()) {
    const [u, v] = ofCar(c, at.x, at.z);
    if (Math.abs(u) > CAR.pitch / 2 + 0.05 || Math.abs(v) > CAR.half) continue;
    const to = now.cars[n] as (typeof now.cars)[number];
    const [x, z] = inCar(to, u, v);
    return { x, z, turn: Math.atan2(c.dx * to.dz - c.dz * to.dx, c.dx * to.dx + c.dz * to.dz) };
  }
  return null;
}
