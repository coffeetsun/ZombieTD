import { alikeAs, chartSteps, isCharted } from '../city/chart.ts';
import { joins } from '../city/levels.ts';
import type { Steps } from '../../core/steps.ts';
import { netSteps } from '../city/path.ts';
import { type Beside, type Block, eachBeside, type WalkMap } from '../city/walk.ts';

/**
 * The walk map of a game: that of its place with other cars on it. A car that left has free ground under it, and one that
 * was put down stands in the way there. The place's own map never changes. As long as every car stands where it was,
 * both have the same squares and nothing is copied; with the first that moves this one gets its own.
 */
export class Ground {
  /** The same object for as long as the game is open: whoever walks holds on to it. */
  readonly map: WalkMap;
  private readonly base: WalkMap;
  /** What each car of the place stood on, by its name. */
  private readonly under: ReadonlyMap<string, { at: Block; beside: Beside }>;
  private readonly stands = new Map<string, { at: Block; level: 0 | 1 }>();
  private work: Steps<unknown> | null = null;

  constructor(base: WalkMap, under: ReadonlyMap<string, { at: Block; beside: Beside }>) {
    this.base = base;
    this.under = under;
    this.map = { ...base };
    alikeAs(this.map, base);
    for (const [id, { at }] of under) this.stands.set(id, { at, level: 0 });
  }

  isStanding(id: string): boolean {
    return this.stands.has(id);
  }

  /** It is gone from there. */
  lift(id: string): void {
    const own = this.stands.get(id);
    if (!own) return;
    this.stands.delete(id);
    this.own();
    const { map, base } = this;
    const { at } = own;
    /** Whether it was in the way on the deck there as well: only then is that another now, and not where a train stands since. */
    const isUp = (i: number): boolean => own.level === 1 || (base.decks?.high[i] ?? -1) < LOW;
    // What the ground is there with no car at all, and then every other car beside it again.
    const bare = this.bareAt(at);
    const mine = new Set<number>();
    eachBeside(map, at, (i) => {
      mine.add(i);
      const was = bare.get(i);
      map.clear[i] = was ? was.clear : (base.clear[i] as number);
      map.blocked[i] = was ? was.blocked : (base.blocked[i] as number);
      if (map.decks && base.decks && isUp(i)) map.decks.clear[i] = map.decks.high[i] === base.decks.high[i] ? (was ? was.deck : (base.decks.clear[i] as number)) : (map.decks.clear[i] as number);
    });
    for (const o of this.stands.values()) if (Math.hypot(o.at.x - at.x, o.at.z - at.z) < NEAR) this.stamp(o.at, o.level, mine);
    map.version++;
  }

  /** It stands there from now on. */
  put(id: string, at: Block, level: 0 | 1): void {
    this.lift(id);
    this.own();
    this.stands.set(id, { at, level });
    this.stamp(at, level);
    this.map.version++;
  }

  /** Works out again what hangs together, a little at a time. True once it is known, for whoever looks for a way. */
  settles(milliseconds: number, now: () => number): boolean {
    if (isCharted(this.map) && !this.work) return true;
    this.work ??= charted(this.map);
    const until = now() + milliseconds;
    do if (this.work.next().done) return (this.work = null), isCharted(this.map);
    while (now() < until);
    return false;
  }

  /** Whoever drives a train changes the decks as well: how high they are, and what it costs to walk there. */
  openDecks(): WalkMap {
    this.own();
    const { map, base } = this;
    if (map.decks && base.decks && map.decks.high === base.decks.high) map.decks = { high: base.decks.high.slice(), clear: map.decks.clear, cost: base.decks.cost.slice() };
    return map;
  }

  /** Squares of its own, from the first change on. */
  private own(): void {
    const { map, base } = this;
    if (map.clear !== base.clear) return;
    map.clear = base.clear.slice();
    map.blocked = base.blocked.slice();
    if (base.decks) map.decks = { ...base.decks, clear: base.decks.clear.slice() };
  }

  /** The squares that parked cars had to do with around there, as they would be without them. */
  private bareAt({ x, z }: Block): Map<number, { clear: number; blocked: number; deck: number }> {
    const out = new Map<number, { clear: number; blocked: number; deck: number }>();
    for (const { at, beside } of this.under.values()) {
      if (Math.hypot(at.x - x, at.z - z) > NEAR) continue;
      for (let n = 0; n < beside.at.length; n++) out.set(beside.at[n] as number, { clear: beside.clear[n] as number, blocked: beside.blocked[n] as number, deck: beside.deck[n] ?? 0 });
    }
    return out;
  }

  private stamp(at: Block, level: 0 | 1, only?: ReadonlySet<number>): void {
    const { map } = this;
    eachBeside(map, at, (i, off) => {
      if (only && !only.has(i)) return;
      const cm = Math.max(-100, Math.floor(off * 100));
      const high = map.decks?.high[i] ?? -1;
      // At the foot of a ramp the ground and the deck are one, and a car there is in the way on both.
      if (level === 0 || joins(map, i)) {
        if (cm < (map.clear[i] as number)) map.clear[i] = cm;
        if (off < 0 && map.blocked[i] === 0) map.blocked[i] = THING;
      }
      if (map.decks && high >= 0 && (level === 1 || high < LOW) && cm < (map.decks.clear[i] as number)) map.decks.clear[i] = cm;
    });
  }
}

function* charted(map: WalkMap): Steps<void> {
  const { version } = map;
  yield* chartSteps(map);
  if (map.version === version) yield* netSteps(map);
}

/** Two cars further apart than this, in metres, have no square together. */
const NEAR = 9;
/** Centimetres: on a deck lower than this a car in the street beside it is in the way too. */
const LOW = 100;
/** Something in the street, as the walk map has it. */
const THING = 5;

