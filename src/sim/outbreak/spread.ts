import {
  AT_HOME_RULES, BEGINS_AT, COMES_HOME, CROWD, CROWDED, DAILY, DIES, FIRST, NEWS, ON_THE_WAY, PACKED, PULL, RATES, SPREAD_IN, STARTS, STEPS_OF, STREET, TRAIN, TURNS_IN, type KindRates,
} from '../../content/outbreak.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import { partOf, runAll, type Steps } from '../../core/steps.ts';
import type { PlaceFile } from '../place/shape.ts';
import { type Aboard, aboardOf, type Census, censusSteps } from './census.ts';
import { passersOn, type Streets, streetSteps } from './streets.ts';

/**
 * The outbreak in its coarse grain: how many people are alive, bitten and turned in every building and on every stretch
 * of street, moved on in steps of some minutes. It depends on the place and the seed alone and knows nothing of the
 * player, so it is never kept: whoever loads a game lets it run again up to that minute. What the player changed is held
 * beside it (`kept.ts`). Everybody is accounted for: whoever is not in a building or a street is gone or dead.
 */

/** A house, or a stretch of street behind all houses in the lists. */
export interface Counts {
  /** Grown people who are alive and unhurt, by building and then by stretch. Children never turn. */
  living: Int32Array;
  children: Int32Array;
  bitten: Int32Array;
  turned: Int32Array;
  /** Of each: how many went away from here, and how many died here. Trains come behind the stretches, by the second way. */
  left: Int32Array;
  died: Int32Array;
  /** Of a building the homes that hold or held somebody who turned there, and of a stretch of street how many were bitten on it. */
  hit: Int32Array;
}

export interface Spread extends Counts {
  /** The version of the rule and its tables that a save was begun with. */
  readonly rule: SpreadRule;
  readonly seed: number;
  readonly place: PlaceFile;
  readonly census: Census;
  readonly streets: Streets;
  /** The trains that stood at platforms, whose people are counted. None by the first way. */
  readonly trains: readonly Aboard[];
  /** The minute of the first day at which it begins, and the buildings it begins in. */
  readonly began: number;
  readonly starts: readonly number[];
  /** Minutes since midnight of the first day that it has been worked out up to. */
  minute: number;
  /** The number of steps so far. */
  step: number;
  /** Out of the place, alive or not. */
  gone: number;
  dead: number;
  /** Who lives there and was elsewhere: those that may still come home. */
  outside: number;
  /** Who lives there and was out in the place, and has not got home yet. */
  nearby: number;
}

/**
 * A change that games already begun would notice means a new number, and the old way has to stay for them. By the first
 * nobody is in a train; the second counts who was, and moves them like the people of a building.
 */
export const SPREAD_RULES = [1, 2] as const;
export type SpreadRule = (typeof SPREAD_RULES)[number];
export const SPREAD_RULE: SpreadRule = 2;

/** When it begins with this seed, as a minute of the first day. */
export const beginsAt = (seed: number): number => createRng(seed).fork('outbreak', 'begins').int(...BEGINS_AT);

/** Which crowded public places it begins in: the fuller and the more public, the sooner. */
function startsOf(place: PlaceFile, { lots }: Census, luck: Rng): number[] {
  const middle = (building: number): [number, number] => {
    const ring = place.buildings[building]?.rings[0] ?? [0, 0];
    let [x, z] = [0, 0];
    for (let i = 0; i < ring.length; i += 2) [x, z] = [x + (ring[i] as number), z + (ring[i + 1] as number)];
    return [(x * 2) / ring.length, (z * 2) / ring.length];
  };
  // Not in proportion: one vast mall is not certain to be where it begins. A shop with ten people in it is no crowd.
  const crowd = Math.min(STARTS.crowd, Math.max(...lots.map((l) => l.grown)) / 4);
  const worth = lots.map((l) => (l.grown < crowd ? 0 : CROWDED[place.buildings[l.building]?.kind ?? 'misc'] * l.grown ** 0.7));
  const people = lots.reduce((n, l) => n + l.grown, 0);
  const count = Math.min(STARTS.most, STARTS.least + Math.floor(people / STARTS.each));
  const out: number[] = [];
  while (out.length < count) {
    let left = luck.next() * worth.reduce((a, b) => a + b, 0);
    const next = worth.findIndex((w) => (left -= w) < 0 && w > 0);
    if (next < 0) break;
    out.push(next);
    const [x, z] = middle(next);
    for (const [i, w] of worth.entries()) {
      if (w === 0) continue;
      const [ox, oz] = middle(i);
      if (i === next || Math.hypot(ox - x, oz - z) < STARTS.apart) worth[i] = 0;
    }
  }
  return out;
}

/** Everybody where they are at the minute it begins. `began` is that minute, when a game says another than its seed. */
export function* beginSteps(place: PlaceFile, seed: number, began = beginsAt(seed), rule: SpreadRule = SPREAD_RULE): Steps<Spread> {
  const now = { done: 0, total: 1 };
  const census = yield* partOf(censusSteps(place, seed, began), now);
  const streets = yield* partOf(streetSteps(place), now);
  const trains = rule >= 2 ? aboardOf(place, seed, began, streets) : [];
  const [houses, stretches] = [place.buildings.length, streets.stretches.length];
  const all = houses + stretches + trains.length;
  const luck = createRng(seed).fork('outbreak');
  const list = (): Int32Array => new Int32Array(all);
  const spread: Spread = {
    rule, seed, place, census, streets, trains, began, starts: startsOf(place, census, luck.fork('starts')), minute: began, step: 0,
    living: list(), children: list(), bitten: list(), turned: list(), left: list(), died: list(), hit: list(),
    gone: census.away.grown + census.away.children, dead: 0, outside: Math.round(census.away.grown * COMES_HOME.share), nearby: census.nearby,
  };
  for (const [i, lot] of census.lots.entries()) [spread.living[i], spread.children[i]] = [lot.grown, lot.children];
  for (const [i, n] of passersOn(streets, census, seed).entries()) spread.living[houses + i] = n;
  for (const [i, t] of trains.entries()) {
    const own = luck.fork('on train', t.train.id);
    const bitten = own.next() < TRAIN.bitten.often ? Math.min(t.people, own.int(1, TRAIN.bitten.most)) : 0;
    [spread.living[houses + stretches + i], spread.bitten[houses + stretches + i]] = [t.people - bitten, bitten];
  }
  const first = luck.fork('first');
  for (const i of spread.starts) {
    const there = spread.living[i] as number;
    const turned = Math.min(there, Math.max(FIRST.least, Math.floor(there * FIRST.turned + first.next())));
    const bitten = Math.min(there - turned, Math.max(FIRST.least, Math.floor(there * FIRST.bitten + first.next())));
    [spread.living[i], spread.turned[i], spread.bitten[i]] = [there - turned - bitten, turned, bitten];
  }
  return spread;
}

/** Whoever is in the place now or belongs to it: always the same number. */
export function everybody({ living, children, bitten, turned, gone, dead }: Spread): number {
  let sum = gone + dead;
  for (let i = 0; i < living.length; i++) sum += (living[i] as number) + (children[i] as number) + (bitten[i] as number) + (turned[i] as number);
  return sum;
}

/** So many of `n` when each does it with chance `p`. */
function some(luck: Rng, n: number, p: number): number {
  if (n <= 0 || p <= 0) return 0;
  if (p >= 1) return n;
  if (n > 14) return Math.min(n, Math.floor(n * p + luck.next()));
  let count = 0;
  for (let k = 0; k < n; k++) if (luck.next() < p) count++;
  return count;
}
/** The chance to do within so many hours what is done so often in one. */
const within = (rate: number, hours: number): number => 1 - Math.exp(-rate * hours);

/** Whether it is dark enough for them to walk. */
export const isNight = (minute: number): boolean => {
  const hour = (((minute / 60) % 24) + 24) % 24;
  return hour >= DAILY.nightFrom || hour < DAILY.nightTo;
};

const lengthOfStep = (hours: number): number => STEPS_OF.find(([until]) => hours < until)?.[1] ?? 60;

/** Moves it on as far as whole steps go before that minute. Each stop is after a whole step, so what is read in between is sound. */
export function* spreadTo(spread: Spread, minute: number): Steps<void> {
  const from = spread.minute;
  const mover = moverOf(spread);
  for (let n = 0; ; n++) {
    const hours = (spread.minute - spread.began) / 60;
    const long = lengthOfStep(hours);
    if (spread.minute + long > minute) return;
    mover.step(long / 60, hours);
    spread.minute += long;
    spread.step++;
    yield { done: spread.minute - from, total: Math.max(1, minute - from) };
  }
}
/** The same at once. */
export const spreadUntil = (spread: Spread, minute: number): void => runAll(spreadTo(spread, minute));

const movers = new WeakMap<Spread, Mover>();
function moverOf(spread: Spread): Mover {
  const known = movers.get(spread) ?? new Mover(spread);
  movers.set(spread, known);
  return known;
}

class Mover {
  private readonly s: Spread;
  private readonly houses: number;
  private luck: Rng = createRng(0);
  /** Buildings where people live, and the others that anybody is in. */
  private readonly homes: number[] = [];
  private readonly busy: number[] = [];
  /** For drawing a home to come back to: how many live in all of them up to this one. */
  private readonly upTo: number[] = [];
  /** The first of the trains in the lists. */
  private readonly trains: number;
  /** Of each stretch how much each of its buildings draws them in, and how much a street with such buildings keeps them. */
  private readonly draws: number[][];
  private readonly keeps: number[];

  constructor(s: Spread) {
    this.s = s;
    this.houses = s.place.buildings.length;
    this.trains = this.houses + s.streets.stretches.length;
    let sum = 0;
    for (const lot of s.census.lots) {
      if (lot.homes > 0) {
        this.homes.push(lot.building);
        sum += lot.live.grown;
        this.upTo.push(sum);
      } else if (lot.floors.length > 0) this.busy.push(lot.building);
    }
    const kindOf = (i: number) => RATES[s.place.buildings[i]?.kind ?? 'misc'];
    const size = (i: number): number => Math.sqrt(s.census.lots[i]?.floors.find((f) => f.floor === 0)?.area ?? 0);
    this.draws = s.streets.stretches.map((st) => st.buildings.map((i) => kindOf(i).enters * size(i)));
    this.keeps = this.draws.map((own) => 1 + Math.min(PULL.most, own.reduce((a, b) => a + b, 0) * PULL.each));
  }

  private rates(i: number): KindRates {
    return i >= this.trains ? TRAIN : RATES[this.s.place.buildings[i]?.kind ?? 'misc'];
  }

  step(hours: number, since: number): void {
    // Each step has its own luck, so that it does not matter in how many goes it is worked out.
    this.luck = createRng(this.s.seed).fork('outbreak', this.s.step);
    if (since < SPREAD_IN) {
      this.inHouses(hours, since);
      this.inHomes(hours, since);
      this.onStreets(hours, since);
      this.homeward(hours);
    }
    this.about(hours, since);
    if (this.s.trains.length === 0) return;
    // Trains have luck of their own: whether one stands somewhere changes nothing for a house at the other end of the place.
    this.luck = createRng(this.s.seed).fork('outbreak', 'trains', this.s.step);
    const aboard = this.s.trains.map((_, i) => this.trains + i);
    if (since < SPREAD_IN) this.inside(aboard, hours, since);
    this.getOut(aboard, hours, since);
  }

  /** How dangerous a way over this stretch is. */
  private risk(stretch: number): number {
    const { stretches } = this.s.streets;
    const area = Math.max(60, stretches[stretch]?.area ?? 0);
    return Math.min(ON_THE_WAY.most, ON_THE_WAY.least + (((this.s.turned[this.houses + stretch] ?? 0) * 100) / area) * ON_THE_WAY.each);
  }

  private streetOf(building: number): number {
    const own = (building >= this.trains ? this.s.trains[building - this.trains]?.beside : this.s.streets.beside[building]) ?? [];
    return own.length === 0 ? -1 : (own[Math.floor(this.luck.next() * own.length)] as number);
  }

  /** So many unhurt people run from a spot on a street: some home, most away, and some are bitten. */
  private flee(count: number, from: number, street: number, localShare = this.localShare, care = 1): void {
    const { s, luck } = this;
    s.left[from] = (s.left[from] as number) + count;
    // The share of those who live here among all who are out.
    const local = some(luck, count, localShare);
    const risk = care * (street < 0 ? ON_THE_WAY.least : this.risk(street));
    for (let k = 0; k < local; k++) {
      s.nearby--;
      this.goHome(risk, street);
    }
    const hurt = some(luck, count - local, risk);
    const [dead, falls] = [some(luck, hurt, ON_THE_WAY.dies), some(luck, hurt, ON_THE_WAY.falls)];
    s.dead += dead;
    if (street >= 0) s.died[this.houses + street] = (s.died[this.houses + street] as number) + dead;
    const fallen = Math.min(hurt - dead, falls);
    if (street >= 0) {
      for (let k = 0; k < fallen; k++) {
        const node = this.houses + this.onward(street);
        s.bitten[node] = (s.bitten[node] as number) + 1;
        s.hit[node] = (s.hit[node] as number) + 1;
      }
      s.gone += count - local - dead - fallen;
    } else s.gone += count - local - dead;
  }

  private localShare = 0;

  /** One comes home, bitten or not. */
  private goHome(risk: number, street: number): void {
    const { s, luck } = this;
    const all = this.upTo.at(-1) ?? 0;
    const draw = luck.next() * all;
    let [low, high] = [0, this.upTo.length - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((this.upTo[middle] as number) > draw) high = middle;
      else low = middle + 1;
    }
    const home = this.homes[low];
    if (luck.next() >= risk) {
      if (home === undefined) s.gone++;
      else s.living[home] = (s.living[home] as number) + 1;
      return;
    }
    if (street >= 0 && luck.next() < ON_THE_WAY.falls) {
      const node = this.houses + this.onward(street);
      s.bitten[node] = (s.bitten[node] as number) + 1;
      s.hit[node] = (s.hit[node] as number) + 1;
    } else if (home === undefined) s.gone++;
    else {
      s.bitten[home] = (s.bitten[home] as number) + 1;
      // They shut their door behind them, and turn there.
      s.hit[home] = (s.hit[home] as number) + 1;
    }
  }

  /** This stretch or one after it. */
  private onward(stretch: number): number {
    const { next } = this.s.streets.stretches[stretch] as Spread['streets']['stretches'][number];
    const at = Math.floor(this.luck.next() * (next.length + 1));
    return next[at]?.to ?? stretch;
  }

  private turnThose(i: number, hours: number): number {
    const { s } = this;
    const now = some(this.luck, s.bitten[i] as number, within(1 / TURNS_IN, hours));
    s.bitten[i] = (s.bitten[i] as number) - now;
    s.turned[i] = (s.turned[i] as number) + now;
    return now;
  }

  private bite(i: number, rate: number, hours: number): void {
    const { s, luck } = this;
    const [turned, living] = [s.turned[i] as number, s.living[i] as number];
    if (turned === 0 || living === 0) return;
    const caught = Math.min(living, Math.floor(turned * rate * hours * (living / (living + CROWD)) + luck.next()));
    if (caught === 0) return;
    const dead = some(luck, caught, DIES);
    s.living[i] = living - caught;
    s.bitten[i] = (s.bitten[i] as number) + caught - dead;
    if (i >= this.houses) s.hit[i] = (s.hit[i] as number) + caught - dead;
    s.died[i] = (s.died[i] as number) + dead;
    s.dead += dead;
  }

  /** Shops, offices, stations: they bite, and people get out as well as they can. */
  private inHouses(hours: number, since: number): void {
    const { s } = this;
    let out = 0;
    for (const i of this.busy) out += s.living[i] as number;
    for (let i = this.houses; i < this.trains; i++) out += s.living[i] as number;
    this.localShare = out > 0 ? Math.min(1, s.nearby / out) : 0;
    this.inside(this.busy, hours, since);
  }

  private inside(list: readonly number[], hours: number, since: number): void {
    const { s, luck } = this;
    const heard = Math.min(1, since / NEWS.hours) * NEWS.share;
    for (const i of list) {
      const { bites, flees } = this.rates(i);
      const [living, children] = [s.living[i] as number, s.children[i] as number];
      if (living + children + (s.bitten[i] as number) + (s.turned[i] as number) === 0) continue;
      this.turnThose(i, hours);
      this.bite(i, bites, hours);
      const alarm = (s.turned[i] as number) > 0 ? 1 : heard;
      if (children > 0) {
        // They are fetched, or led away, before anybody else.
        const away = some(luck, children, within(flees * 2.2 * Math.max(alarm, 0.1), hours));
        s.children[i] = children - away;
        s.gone += away;
      }
      const go = some(luck, s.living[i] as number, within(flees * alarm, hours));
      if (go > 0) {
        s.living[i] = (s.living[i] as number) - go;
        this.flee(go, i, this.streetOf(i));
      }
      // Some of the bitten get out as well, and turn in the street or on their way home.
      const hurt = some(luck, s.bitten[i] as number, within(flees * alarm * 0.45, hours));
      for (let k = 0; k < hurt; k++) {
        s.bitten[i] = (s.bitten[i] as number) - 1;
        s.left[i] = (s.left[i] as number) + 1;
        const street = this.streetOf(i);
        if (s.nearby > 0 && luck.next() < this.localShare) {
          s.nearby--;
          this.goHome(1, street);
        } else if (street >= 0 && luck.next() < 0.5) {
          const node = this.houses + this.onward(street);
          s.bitten[node] = (s.bitten[node] as number) + 1;
        } else s.gone++;
      }
    }
  }

  /** Homes: whoever came back bitten turns behind their own door, and may get one of the family. */
  private inHomes(hours: number, since: number): void {
    const { s, luck } = this;
    for (const i of this.homes) {
      const now = this.turnThose(i, hours);
      for (let k = 0; k < now; k++) {
        if ((s.living[i] as number) === 0 || luck.next() >= AT_HOME_RULES.bites) continue;
        s.living[i] = (s.living[i] as number) - 1;
        if (luck.next() < DIES) {
          s.dead++;
          s.died[i] = (s.died[i] as number) + 1;
        } else s.bitten[i] = (s.bitten[i] as number) + 1;
      }
      const leaves = within(AT_HOME_RULES.leaves * Math.min(1, since / 6), hours);
      const go = some(luck, s.living[i] as number, leaves);
      if (go > 0) {
        s.living[i] = (s.living[i] as number) - go;
        // Whoever looks out for a good moment first gets through more often.
        this.flee(go, i, this.streetOf(i), 0, AT_HOME_RULES.risk);
      }
      // Children are the first to be taken out of it, and by the second night there are none left.
      const away = some(luck, s.children[i] as number, within(0.09 * Math.min(1, since / 3), hours));
      s.children[i] = (s.children[i] as number) - away;
      s.gone += away;
    }
  }

  private onStreets(hours: number, since: number): void {
    const { s, luck } = this;
    const heard = Math.min(1, since / NEWS.hours);
    for (let i = this.houses; i < this.trains; i++) {
      if ((s.living[i] as number) + (s.bitten[i] as number) === 0) continue;
      this.turnThose(i, hours);
      this.bite(i, STREET.bites, hours);
      const go = some(luck, s.living[i] as number, within(STREET.flees * Math.max(0.4 + heard, (s.turned[i] as number) > 0 ? 2 : 0), hours));
      if (go === 0) continue;
      s.living[i] = (s.living[i] as number) - go;
      this.flee(go, i, i - this.houses);
    }
  }

  /** Those who were elsewhere and get through. */
  private homeward(hours: number): void {
    const { s, luck } = this;
    const come = some(luck, s.outside, within(COMES_HOME.rate, hours));
    s.outside -= come;
    s.gone -= come;
    for (let k = 0; k < come; k++) this.goHome(COMES_HOME.bitten, -1);
  }

  /** How day and night move them, once it has spread. */
  private dayOf(since: number): { leaks: number; enters: number; moves: number } {
    return since < SPREAD_IN ? { leaks: 1, enters: 1, moves: 1 } : isNight(this.s.minute) ? DAILY.night : DAILY.day;
  }

  /** Those who find a way out into the street. */
  private getOut(list: readonly number[], hours: number, since: number): void {
    const { s, luck } = this;
    const day = this.dayOf(since);
    for (const i of list) {
      const turned = s.turned[i] as number;
      if (turned === 0) continue;
      const out = some(luck, turned, within(this.rates(i).leaks * day.leaks, hours));
      for (let k = 0; k < out; k++) {
        const street = this.streetOf(i);
        if (street < 0 || this.isPacked(street)) continue;
        s.turned[i] = (s.turned[i] as number) - 1;
        s.turned[this.houses + street] = (s.turned[this.houses + street] as number) + 1;
      }
    }
  }

  /** The turned go about: out of buildings, along streets, into others. */
  private about(hours: number, since: number): void {
    const { s, luck } = this;
    const { stretches } = s.streets;
    const day = this.dayOf(since);
    for (const list of [this.busy, this.homes]) this.getOut(list, hours, since);
    // They follow whoever runs, and later only drift. By turns from either end, so that no side of the place is first.
    const count = stretches.length;
    for (let n = 0; n < count; n++) {
      const k = s.step % 2 === 0 ? n : count - 1 - n;
      const node = this.houses + k;
      const turned = s.turned[node] as number;
      if (turned === 0) continue;
      const st = stretches[k] as (typeof stretches)[number];
      const draws = this.draws[k] as number[];
      const into = draws.reduce((a, b) => a + b, 0);
      const enters = into > 0 ? some(luck, turned, within(PULL.enters * day.enters * Math.min(1, into / 6), hours)) : 0;
      for (let j = 0; j < enters; j++) {
        let left = luck.next() * into;
        const at = draws.findIndex((d) => (left -= d) < 0);
        const house = st.buildings[at < 0 ? 0 : at] as number;
        s.turned[node] = (s.turned[node] as number) - 1;
        s.turned[house] = (s.turned[house] as number) + 1;
      }
      const rate = (since < 8 ? STREET.moves : STREET.wanders) * day.moves;
      const go = some(luck, s.turned[node] as number, within(rate / (since < 8 ? 1 : (this.keeps[k] as number)), hours));
      for (let j = 0; j < go && st.next.length > 0; j++) {
        // To where there are fewer of them, the wider way sooner.
        let [best, most] = [-1, 0];
        for (const { to, wide } of st.next) {
          if (this.isPacked(to)) continue;
          const worth = (luck.next() * (this.keeps[to] as number) * (4 + Math.min(20, wide))) / (1 + ((s.turned[this.houses + to] as number) * 60) / Math.max(60, stretches[to]?.area ?? 0));
          if (worth > most) [best, most] = [to, worth];
        }
        if (best < 0) break;
        s.turned[node] = (s.turned[node] as number) - 1;
        s.turned[this.houses + best] = (s.turned[this.houses + best] as number) + 1;
      }
    }
  }

  private isPacked(stretch: number): boolean {
    return (this.s.turned[this.houses + stretch] as number) >= (this.s.streets.stretches[stretch]?.area ?? 0) / PACKED;
  }
}
