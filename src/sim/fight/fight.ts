import { BLOWS, GOES, SHOTS } from '../../content/weapons.ts';
import { BITTEN, GOES_BADLY, type Place } from '../../content/wounds.ts';
import { BESIDE, HOLD, type NoiseKind, SPARE } from '../../content/zombies.ts';
import { createRng, type Rng } from '../../core/rng.ts';
import type { Spot } from '../city/levels.ts';
import type { GivenWound } from '../body/wounds.ts';
import type { Stack } from '../things/stack.ts';
import { isDown } from '../zombie/body.ts';
import type { Body, Crowd } from '../zombie/crowd.ts';
import { type Blow, blowOf, type Hit, type How, lands, type Skill, type Striker, tiredness, weaponOf, worn } from './blow.ts';
import { asBlow, gunOf, hits, isLoaded, roundsIn, type Shot, shotOf, withRounds } from './shot.ts';

/**
 * The person in a fight. They were sent at one of the turned and strike it by themselves, blow after blow, for as long
 * as it is in reach; with nobody chosen they shove the first one off that reaches for them, once. Whoever is held gets
 * free by themselves, at a cost of breath, and meanwhile may be bitten. Where they stand is not decided here, and what
 * comes of it for their body and for what they hold is told, not done. With rounds in a gun they shoot at whoever they were
 * sent at from where they see them, shot after shot, and with none left in it they let go of one that is still far off.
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

export type Told =
  | { what: 'swings'; how: How; takes: number; blow: Blow }
  | { what: 'lands'; how: How; hit: Hit; body: Body }
  | { what: 'misses'; body: Body }
  /** The one that they were sent at lies for good, or is not there any more. */
  | { what: 'done' | 'gone' }
  | { what: 'held'; by: number }
  | { what: 'freed'; from: number }
  /** By one of them, or by what they held themselves: it slipped, or broke in their hand. */
  | { what: 'wound'; wound: GivenWound; by: Body | 'slip' | 'broke'; /** It would have been worse without what they wear. */ turned: boolean }
  /** A share of all breath that it cost, and of health that is gone. */
  | { what: 'breath' | 'hurt'; by: number }
  /** It went off. What is in their hand now, with a round less in it. */
  | { what: 'fires'; held: Stack }
  /** Nothing is left in it. */
  | { what: 'empty' }
  /** What is in their hand now: a little more worn, or nothing any more. */
  | { what: 'worn'; held: Stack | null }
  | { what: 'learns'; skill: Skill; finishes: boolean }
  | { what: 'noise'; kind: NoiseKind };

/** Seconds that the fire of a shot is seen. */
const FLASH = 0.11;

export class Fight {
  /** Whom they were sent at. */
  target: Body | null = null;
  private readonly crowd: Crowd;
  private readonly luck: Rng;
  /** How many draws were made: each has luck of its own. */
  private nth = 0;
  private time = 0;
  private blow: { how: How; blow: Blow; at: Body; since: number; landed: boolean; /** With a gun. */ with?: { held: Stack; shot: Shot } } | null = null;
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
    // A blow that is on its way at the one that they let go of is called off. The shove that they gave by themselves is not.
    if (this.blow && !this.blow.landed && this.blow.at === this.target && this.blow.at !== target) this.blow = null;
    this.target = target;
  }

  /** How far they reach with what they hold: with a round in a gun as far as one shoots with it. */
  static reachOf(held: Stack | null): number {
    return held && isLoaded(held) ? (gunOf(held.id)?.far ?? 0) : weaponOf(held?.id ?? null).reach;
  }

  /** Metres that they still have to go until the one that they were sent at is in reach. 0 when it is, or when there is none. */
  gap(from: Spot, held: Stack | null = null): number {
    const { target } = this;
    return target ? Math.max(0, Math.hypot(target.at.x - from.x, target.at.z - from.z) - Fight.reachOf(held)) : 0;
  }

  /** What they are doing just now, for whoever draws it. */
  doing(): { is: How | 'held'; share: number; fires?: boolean } | null {
    if (this.hold) return { is: 'held', share: Math.min(1, this.hold.out) };
    const { blow } = this;
    if (!blow) return null;
    const since = this.time - blow.since;
    return { is: blow.how, share: Math.min(1, since / blow.blow.takes), ...(blow.with ? { fires: blow.landed && since < blow.blow.lands + FLASH } : {}) };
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
        if (blow.with) this.goesOff(blow.with.held, blow.with.shot, blow.at, me);
        else this.comesDown(blow.how, blow.blow, blow.at, me);
      }
      if (time - blow.since < blow.blow.takes) return;
      this.blow = null;
    }
    if (!me.free) return;
    const { target } = this;
    const { held } = me.striker;
    if (target && held && isLoaded(held)) {
      if (crowd.isAtHand(target, Fight.reachOf(held))) this.aims(held, target, me);
      return;
    }
    if (target) {
      const { reach } = weaponOf(held?.id ?? null);
      // One that comes nearer is in reach by the time that it lands.
      const comes = target.state === 'hunting' && !target.act ? target.speed * BLOWS.comes : 0;
      if (crowd.isAtHand(target, reach + comes)) this.begin(held ? 'blow' : isDown(target.act) ? 'kick' : 'shove', target, me);
      return;
    }
    if (!this.spare) return;
    const reaches = crowd.bodies.find((b) => b.act?.is === 'winds' && crowd.time - b.act.from > BLOWS.sees && !crowd.isBehind(b));
    if (!reaches) return;
    this.spare = false;
    this.begin('shove', reaches, me);
  }

  private beside(at: Body): number {
    return this.crowd.bodies.filter((b) => b !== at && !isDown(b.act) && this.crowd.isAtHand(b, BESIDE)).length;
  }

  private aims(held: Stack, at: Body, me: Me): void {
    const shot = this.shotAt(held, at, me);
    const blow = asBlow(held, shot);
    this.blow = { how: 'shoot', blow, at, since: this.time, landed: false, with: { held, shot } };
    this.tell({ what: 'swings', how: 'shoot', takes: blow.takes, blow });
    this.tell({ what: 'breath', by: blow.tires });
  }
  private shotAt(held: Stack, at: Body, me: Me): Shot {
    return shotOf(held, { ...me.striker, beside: this.beside(at) }, { far: Math.hypot(at.at.x - me.at.x, at.at.z - me.at.z), walks: at.speed > 0.1, lies: isDown(at.act) });
  }

  /** The shot falls, with what is in their hand and at where they are by then. It is heard whatever it hits. */
  private goesOff(aimed: Stack, { gun }: Shot, at: Body, me: Me): void {
    const { crowd } = this;
    const { held } = me.striker;
    // What is in their hand by now: they may have put it away meanwhile, or taken something else, or loaded one more.
    if (!held || held.id !== aimed.id || !isLoaded(held)) return void (this.blow = null);
    const [left, luck] = [withRounds(held, roundsIn(held) - 1), this.draw()];
    this.tell({ what: 'fires', held: left });
    this.tell({ what: 'noise', kind: 'shot' });
    const there = crowd.bodies.includes(at) && crowd.isAtHand(at, gun.far + 1);
    const shot = this.shotAt(held, at, me);
    const hit = there ? hits(shot, luck) : null;
    const { before, wide } = there ? this.inLine(at, me, gun.spreads?.wide ?? 0) : { before: null, wide: [] };
    const body = before ?? at;
    if (hit) {
      const became = crowd.strike(body, hit, me.at);
      this.tell({ what: 'lands', how: 'shoot', hit, body });
      this.tell({ what: 'learns', skill: 'gun', finishes: became === 'dies' });
      if (became === 'dies' && this.target === body) {
        this.target = null;
        this.tell({ what: 'done' });
      }
    } else this.tell({ what: 'misses', body: at });
    for (const o of wide) {
      const some = o === body ? null : hits({ ...shot, head: 0, harm: shot.harm * (gun.spreads?.harm ?? 0) }, luck);
      if (some && crowd.bodies.includes(o)) {
        const part: Hit = { ...some, does: 'staggers' };
        crowd.strike(o, part, me.at);
        this.tell({ what: 'lands', how: 'shoot', hit: part, body: o });
      }
    }
    if (roundsIn(left) > 0) return;
    this.tell({ what: 'empty' });
    const { target } = this;
    // It is a club now. Nobody runs at one far off with that who meant to shoot.
    if (target && !crowd.isAtHand(target, GOES.waits)) this.target = null;
  }
  /** Who stands before the one that is meant, and gets it instead; and who is so near to the side of them that shot spreads to them. */
  private inLine(at: Body, me: Me, side: number): { before: Body | null; wide: Body[] } {
    const [dx, dz] = [at.at.x - me.at.x, at.at.z - me.at.z];
    const far = Math.hypot(dx, dz) || 1;
    let [before, least]: [Body | null, number] = [null, far - 0.3];
    const wide: Body[] = [];
    for (const b of this.crowd.bodies) {
      if (b === at || isDown(b.act)) continue;
      const [bx, bz] = [b.at.x - me.at.x, b.at.z - me.at.z];
      const along = (bx * dx + bz * dz) / far;
      const off = Math.abs(bx * dz - bz * dx) / far;
      if (along < 0.2 || off > Math.max(side, SHOTS.line) || along > far + 2 || !this.crowd.isAtHand(b, far + 3)) continue;
      if (off < SHOTS.line && along < least && !isDown(at.act)) [before, least] = [b, along];
      if (off < side && Math.abs(along - far) < 2) wide.push(b);
    }
    return { before, wide };
  }

  private begin(how: How, at: Body, me: Me): void {
    const blow = blowOf(how, { ...me.striker, beside: this.beside(at) });
    this.blow = { how, blow, at, since: this.time, landed: false };
    this.tell({ what: 'swings', how, takes: blow.takes, blow });
    this.tell({ what: 'breath', by: blow.tires });
  }

  private comesDown(how: How, blow: Blow, at: Body, me: Me): void {
    const { crowd } = this;
    const there = crowd.bodies.includes(at) && crowd.isAtHand(at, blow.weapon.reach + BLOWS.leans);
    const [dx, dz] = [me.at.x - at.at.x, me.at.z - at.at.z];
    const away = at.state !== 'hunting' && at.hx * dx + at.hz * dz < 0;
    const hit = there ? lands(blow, { away, lies: isDown(at.act) }, this.draw()) : null;
    if (!hit) {
      this.tell({ what: 'misses', body: at });
      this.tell({ what: 'noise', kind: 'scuffle' });
      const { slips } = GOES_BADLY;
      if (how === 'blow' && blow.weapon.skill === 'blade' && tiredness(me.striker) > slips.tired) this.cutsHand('slip', slips.often, slips.deep);
      return;
    }
    const became = crowd.strike(at, hit, me.at, how === 'shove');
    this.tell({ what: 'lands', how, hit, body: at });
    this.tell({ what: 'noise', kind: blow.weapon.loud });
    this.tell({ what: 'learns', skill: blow.weapon.skill, finishes: became === 'dies' });
    const { held } = me.striker;
    if (how === 'blow' && held && blow.weapon.lasts !== Infinity) {
      const left = worn(held);
      this.tell({ what: 'worn', held: left });
      if (!left) this.cutsHand('broke', GOES_BADLY.breaks[blow.weapon.shape === 'bottle' ? 'bottle' : 'other'], 0);
    }
    if (became === 'dies' && this.target === at) {
      this.target = null;
      this.tell({ what: 'done' });
    }
  }

  /** What they hold themselves cuts the hand that holds it. Its luck is apart from that of the blows. */
  private cutsHand(by: 'slip' | 'broke', often: number, deep: number): void {
    const luck = this.luck.fork(by, this.nth);
    const [comes, goes, side, how, ...rest] = [luck.next(), luck.next(), luck.next(), luck.next(), luck.next(), luck.next()] as const;
    if (comes < often) this.tell({ what: 'wound', wound: { kind: goes < deep ? 'deep' : 'cut', place: side < 0.65 ? 'hand-right' : 'hand-left', deep: how, luck: rest }, by, turned: false });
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
    if (time - hold.heard > HOLD.heard) {
      hold.heard = time;
      this.tell({ what: 'noise', kind: 'struggle' });
    }
    const tired = tiredness(me.striker);
    const strong = (HOLD.weak + (1 - HOLD.weak) * (1 - tired)) * (HOLD.hurt + (1 - HOLD.hurt) * me.striker.blows);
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
    // Nails go deeper into somebody who cannot turn away any more.
    const { cut, deep: tears } = GOES_BADLY[me.striker.winded || this.crowd.holding.length > 1 ? 'badly' : 'held'];
    const torn = bites || turned ? 1 : luck.next();
    this.tell({ what: 'wound', wound: { kind: turned ? 'bruise' : bites ? 'bite' : torn < tears ? 'deep' : torn < tears + cut ? 'cut' : 'scratch', place, deep: turned ? HOLD.turned[0] + (HOLD.turned[1] - HOLD.turned[0]) * deep : deep, luck: rest }, by: b, turned });
  }
}
