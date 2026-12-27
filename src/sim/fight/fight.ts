import { BITTEN, type Place, type WoundKind } from '../../content/wounds.ts';
import { BESIDE, HOLD, type NoiseKind, SPARE } from '../../content/zombies.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { Spot } from '../city/levels.ts';
import type { Stack } from '../things/stack.ts';
import { isDown } from '../zombie/body.ts';
import type { Body, Crowd } from '../zombie/crowd.ts';
import { type Blow, blowOf, type Hit, type How, lands, type Skill, type Striker, tiredness, weaponOf, worn } from './blow.ts';

/**
 * The person in a fight. They were sent at one of the turned and strike it by themselves, blow after blow, for as long
 * as it is in reach; with nobody chosen they shove the first one off that reaches for them, once. Whoever is held gets
 * free by themselves, at a cost of breath, and meanwhile may be bitten. Where they stand is not decided here, and what
 * comes of it for their body and for what they hold is told, not done.
 */

/** The person as a fight needs them. */
export interface Me {
  at: Spot;
  /** The way they look, one metre long. */
  heading: { x: number; z: number };
  striker: Omit<Striker, 'beside'>;
  /** The share of bites there that their clothes turn into a bruise. */
  guard(place: Place): number;
  /** They stand on their feet and have their hands free for it. */
  free: boolean;
}

/** A wound as it is given. What may come of it is drawn at once, and is not told. */
export interface GivenWound {
  kind: WoundKind;
  place: Place;
  /** From 0 to 1. */
  deep: number;
  /** Luck for whether it infects, and whether it festers. */
  luck: readonly [number, number];
}

export type Told =
  | { what: 'swings'; how: How; takes: number; blow: Blow }
  | { what: 'lands'; how: How; hit: Hit; body: Body }
  | { what: 'misses'; body: Body }
  /** The one that they were sent at lies for good, or is not there any more. */
  | { what: 'done' | 'gone' }
  | { what: 'held'; by: number }
  | { what: 'freed'; from: number }
  | { what: 'wound'; wound: GivenWound; by: Body; /** It would have been worse without what they wear. */ turned: boolean }
  /** A share of all breath that it cost, and of health that is gone. */
  | { what: 'breath' | 'hurt'; by: number }
  /** What is in their hand now: a little more worn, or nothing any more. */
  | { what: 'worn'; held: Stack | null }
  | { what: 'learns'; skill: Skill; finishes: boolean }
  | { what: 'noise'; kind: NoiseKind };

/** Seconds that somebody takes to see a lurch coming, and between two times that a struggle is heard. */
const [SEES, HEARD] = [0.18, 1.6];
/** Metres that a blow still reaches further than it is begun from. */
const LEANS = 0.16;

export class Fight {
  /** Whom they were sent at. */
  target: Body | null = null;
  private readonly crowd: Crowd;
  private readonly luck: Rng;
  /** How many draws were made: each has luck of its own. */
  private nth = 0;
  private time = 0;
  private blow: { how: How; blow: Blow; at: Body; since: number; landed: boolean } | null = null;
  /** Being held: since when, how far they are out of it, when the next bite is drawn, and when it is heard again. */
  private hold: { since: number; out: number; draws: number; heard: number } | null = null;
  /** They have a shove to spare, and when one of them was near last. */
  private spare = true;
  private near = -Infinity;
  private told: Told[] = [];

  constructor(crowd: Crowd, seed: number) {
    this.crowd = crowd;
    this.luck = createRng(seed).fork('fight');
  }

  /** At another one, or at nobody. */
  send(target: Body | null): void {
    this.target = target;
    // A blow that is on its way still lands, but at nobody they have let go of.
    if (this.blow && !this.blow.landed && this.blow.at !== target) this.blow = null;
  }

  /** Metres that they still have to go until the one that they were sent at is in reach. 0 when it is, or when there is none. */
  gap(from: Spot, held: Stack | null = null): number {
    const { target } = this;
    return target ? Math.max(0, Math.hypot(target.at.x - from.x, target.at.z - from.z) - weaponOf(held?.id ?? null).reach) : 0;
  }

  /** What they are doing just now, for whoever draws it. */
  doing(): { is: How | 'held'; share: number } | null {
    if (this.hold) return { is: 'held', share: Math.min(1, this.hold.out) };
    const { blow } = this;
    return blow && { is: blow.how, share: Math.min(1, (this.time - blow.since) / blow.blow.takes) };
  }

  /** Whether they have their hands full with it. */
  isBusy(): boolean {
    return this.hold !== null || this.blow !== null;
  }

  /** One frame, after the crowd's. What happened in it. */
  step(dt: number, me: Me): readonly Told[] {
    this.told = [];
    this.time += Math.max(0, dt);
    const { crowd } = this;
    if (this.target && !crowd.bodies.includes(this.target)) {
      this.target = null;
      this.tell({ what: 'gone' });
    }
    for (const b of crowd.bodies) if (b.state === 'hunting' && Math.hypot(b.at.x - me.at.x, b.at.z - me.at.z) < SPARE.near) this.near = this.time;
    if (this.time - this.near > SPARE.after) this.spare = true;
    if (crowd.holding.length > 0) this.struggles(dt, me);
    else {
      this.hold = null;
      this.strikes(me);
    }
    return this.told;
  }

  private tell(one: Told): void {
    this.told.push(one);
  }
  private draw(): Rng {
    return this.luck.fork(this.nth++);
  }

  // Striking.

  private strikes(me: Me): void {
    const { blow, crowd, time } = this;
    if (blow) {
      if (!blow.landed && time - blow.since >= blow.blow.lands) {
        blow.landed = true;
        this.comesDown(blow.how, blow.blow, blow.at, me);
      }
      if (time - blow.since < blow.blow.takes) return;
      this.blow = null;
    }
    if (!me.free) return;
    const { target } = this;
    if (target) {
      const { reach } = weaponOf(me.striker.held?.id ?? null);
      // One that comes nearer is in reach by the time that it lands.
      const comes = target.state === 'hunting' && !target.act ? target.speed * 0.4 : 0;
      if (crowd.isAtHand(target, reach + comes)) this.begin(me.striker.held ? 'blow' : isDown(target.act) ? 'kick' : 'shove', target, me);
      return;
    }
    if (!this.spare) return;
    const reaches = crowd.bodies.find((b) => b.act?.is === 'winds' && crowd.time - b.act.from > SEES && !crowd.isBehind(b));
    if (!reaches) return;
    this.spare = false;
    this.begin('shove', reaches, me);
  }

  private begin(how: How, at: Body, me: Me): void {
    const beside = this.crowd.bodies.filter((b) => b !== at && !isDown(b.act) && this.crowd.isAtHand(b, BESIDE)).length;
    const blow = blowOf(how, { ...me.striker, beside });
    this.blow = { how, blow, at, since: this.time, landed: false };
    this.tell({ what: 'swings', how, takes: blow.takes, blow });
    this.tell({ what: 'breath', by: blow.tires });
  }

  private comesDown(how: How, blow: Blow, at: Body, me: Me): void {
    const { crowd } = this;
    const there = crowd.bodies.includes(at) && crowd.isAtHand(at, blow.weapon.reach + LEANS);
    const [dx, dz] = [me.at.x - at.at.x, me.at.z - at.at.z];
    const away = at.state !== 'hunting' && at.hx * dx + at.hz * dz < 0;
    const hit = there ? lands(blow, { away, lies: isDown(at.act) }, this.draw()) : null;
    if (!hit) {
      this.tell({ what: 'misses', body: at });
      return this.tell({ what: 'noise', kind: 'scuffle' });
    }
    const became = crowd.strike(at, hit, me.at, how === 'shove');
    this.tell({ what: 'lands', how, hit, body: at });
    this.tell({ what: 'noise', kind: blow.weapon.loud });
    this.tell({ what: 'learns', skill: blow.weapon.skill, finishes: became === 'dies' });
    const { held } = me.striker;
    if (how === 'blow' && held && blow.weapon.lasts !== Infinity) this.tell({ what: 'worn', held: worn(held) });
    if (became === 'dies' && this.target === at) {
      this.target = null;
      this.tell({ what: 'done' });
    }
  }

  // Being held.

  private struggles(dt: number, me: Me): void {
    const { crowd, time } = this;
    const { holding } = crowd;
    if (!this.hold) {
      this.hold = { since: time, out: 0, draws: time + HOLD.first, heard: -Infinity };
      this.blow = null;
      this.tell({ what: 'held', by: holding.length });
    }
    const { hold } = this;
    if (time - hold.heard > HEARD) {
      hold.heard = time;
      this.tell({ what: 'noise', kind: 'struggle' });
    }
    const tired = tiredness(me.striker);
    const strong = (HOLD.weak + (1 - HOLD.weak) * (1 - tired)) * (0.6 + 0.4 * me.striker.blows);
    const behind = holding.some((b) => crowd.isBehind(b));
    hold.out += (dt * strong) / (HOLD.free * (1 + HOLD.each * (holding.length - 1)) * (behind ? HOLD.behind : 1));
    this.tell({ what: 'breath', by: HOLD.breath * dt });
    if (holding.length >= HOLD.overrun.by && me.striker.winded) this.tell({ what: 'hurt', by: HOLD.overrun.takes * holding.length * dt });
    while (time >= hold.draws) {
      hold.draws += HOLD.draws;
      for (const b of holding) this.bites(b, me);
    }
    if (hold.out < 1) return;
    const from = crowd.throwOff();
    this.hold = null;
    // They had both hands free for a moment: the next one that comes is shoved off as well.
    this.spare = true;
    this.tell({ what: 'freed', from });
  }

  private bites(b: Body, me: Me): void {
    const luck = this.draw();
    const [does, where, deep, stops, ...rest] = Array.from({ length: 6 }, () => luck.next()) as [number, number, number, number, number, number];
    const bites = does < HOLD.bites;
    if (!bites && does >= HOLD.bites + HOLD.scratches) return;
    const places = BITTEN[this.crowd.isBehind(b) ? 'behind' : 'before'];
    let left = where * places.reduce((s, [, often]) => s + often, 0);
    const place = (places.find(([, often]) => (left -= often) < 0) ?? places[0])?.[0] as Place;
    const turned = stops < me.guard(place);
    // A scratch that does not go through a sleeve is nothing.
    if (turned && !bites) return;
    this.tell({ what: 'wound', wound: { kind: turned ? 'bruise' : bites ? 'bite' : 'scratch', place, deep: turned ? 0.2 + 0.4 * deep : deep, luck: rest }, by: b, turned });
  }
}
