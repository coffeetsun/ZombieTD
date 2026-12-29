import type { Page } from '@playwright/test';
import type { VehicleKind } from '../../src/content/vehicles.ts';
import { VEHICLES } from '../../src/content/vehicles.ts';
import { wayFor } from '../helpers/chauffeur.ts';
import { cityOf } from '../helpers/city.ts';
import type { Landmark } from '../helpers/landmarks.ts';

/** What a player's eyes and thumbs do, put into the page, so that a long way is one call and not a thousand. */

export interface Goal {
  x: number;
  z: number;
  /** A building by its id, and its floor; without one it is out of doors. */
  building?: string | undefined;
  floor?: number | undefined;
  /** Out of doors: 1 for a platform, a train or a bridge. */
  level?: 0 | 1 | undefined;
  /** Metres from it that are near enough, and seconds of play at most. */
  near?: number | undefined;
  most?: number | undefined;
  /** Doors that are locked are opened with what they have, by the first way that is offered. */
  forces?: boolean | undefined;
}
export interface Went {
  ok: boolean;
  seconds: number;
  /** What stopped them: a lock before them, or nothing that is known. */
  lock: string | null;
  at: unknown;
  /** How often they were taken hold of on the way, and who is near them now, by what they are about. */
  fights: number;
  near: object;
  /** Milliseconds of script in a frame on the way, with nothing painted: the mean of every half second, of which a quarter were quicker; and the worst frame. On a machine that is busy with other things the slower ones say how busy it is. */
  frame: number;
  worst: number;
}
export interface Hands {
  /** Plays on until something is so, for so many seconds at most. Whether it came to be so. */
  until(done: () => boolean, most?: number, step?: number): boolean;
  /** Goes there on foot. Whoever takes hold of them on the way is fought off first. */
  go(goal: Goal): Went;
  /** Keeps what they ride on a way: points one after the other, a metre apart. */
  drive(way: readonly number[], circle: number, pace: number): { seconds: number; left: number; stuck: number };
  /** Brakes until it stands, and gets out or off. Whether they did. */
  getOut(): boolean;
}
declare global {
  interface Window {
    __hands?: Hands;
  }
}

/** To be called before the page is opened. */
export async function withHands(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const debug = (): NonNullable<Window['__debug']> => {
      if (!window.__debug) throw new Error('no debug');
      return window.__debug;
    };
    const until: Hands['until'] = (done, most = 60, step = 0.25) => {
      for (let t = 0; t < most && !done(); t += step) debug().walkOn(step);
      return done();
    };
    /** The way from one bearing to another, the shorter way round. */
    const between = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));
    window.__hands = {
      until,
      go({ x, z, building, floor = 0, level = 0, near = 1, most = 300, forces = false }) {
        const d = debug();
        const send = (): void => {
          if (building) d.walkInto(building, floor, x, z);
          else d.walkTo(x, z, level, true);
          d.walkOn(0.2);
        };
        const there = (): boolean => {
          const at = d.person();
          return !!at && (building ? at.inside?.floor === floor && !at.inside.stair : !at.inside && at.level === level) && Math.hypot(at.x - x, at.z - z) < near;
        };
        send();
        let [seconds, still, sent, fights, worst] = [0, 0, 1, 0, 0];
        const means: number[] = [];
        for (; seconds < most && !there(); seconds += 0.5) {
          const { stood, ...took } = d.walkOn(0.5);
          means.push(took.mean);
          worst = Math.max(worst, took.worst);
          if ((d.fight()?.held ?? 0) > 0) {
            // It is about the way here: who comes out of such a fight is what `scripts/fights.ts` is for.
            if (fights++ > 12 || d.days()?.body.health === 0) break;
            d.setBody({ stamina: 1, winded: false, health: 1 });
            d.attack();
            d.fightOut(15);
            send();
          }
          if (d.lock().lock) {
            if (!forces) break;
            for (let i = 0; i < 60 && d.lock().lock; i++) {
              d.setBody({ stamina: 1, winded: false });
              d.atLock(d.lock().offers.find((o) => o.how !== 'knock')?.how ?? '');
              until(() => !d.days()?.doing, 40);
            }
            if (d.lock().lock) break;
            send();
          }
          // Whoever stands and is still on their way waits for it to be found: after a train or a car has moved that takes some seconds.
          still = d.path() === null && stood === 0 ? still + 0.5 : 0;
          if (still <= 2) continue;
          // They are not there, and go nowhere, as after a fight: they set off again, a few times.
          if (sent++ > 5) break;
          still = 0;
          send();
        }
        return { ok: there(), seconds, lock: d.lock().lock, at: d.person(), fights, near: d.outbreak()?.near ?? {}, frame: means.toSorted((a, b) => a - b)[Math.floor(means.length / 4)] ?? 0, worst };
      },
      drive(way, circle, pace) {
        const d = debug();
        const n = way.length / 2;
        const at = (i: number): [number, number] => [way[2 * Math.min(n - 1, i)] as number, way[2 * Math.min(n - 1, i) + 1] as number];
        let [nth, stood, backs, stuck, seconds] = [0, 0, 0, 0, 0];
        for (; seconds < 400; seconds += 0.1) {
          const now = d.vehicles();
          const own = now?.near.find((v) => v.id === now.aboard);
          if (!now || !own) break;
          let [least, from] = [Infinity, nth];
          for (let i = from; i < Math.min(n, from + 14); i++) {
            const [x, z] = at(i);
            const far = Math.hypot(x - own.x, z - own.z);
            if (far < least) [least, nth] = [far, i];
          }
          if (n - 1 - nth < 4) break;
          const speed = Math.abs(now.speed);
          const [ax, az] = at(nth + Math.round(3 + speed * 0.5));
          const off = between(Math.atan2(az - own.z, ax - own.x), own.turn);
          let wheel = Math.max(-1, Math.min(1, ((2 * Math.sin(off) * circle) / Math.max(1, Math.hypot(ax - own.x, az - own.z))) * (Math.abs(off) > 1.5 ? 3 : 1)));
          const [bx, bz] = at(nth + Math.round(6 + speed * 1.6));
          const bend = Math.abs(between(Math.atan2(bz - own.z, bx - own.x), own.turn));
          const wants = nth < 9 || bend > 0.6 ? 2.5 : bend > 0.25 ? Math.min(pace, 5) : pace;
          let pedal = now.speed < wants - 0.2 ? 1 : now.speed > wants + 0.8 ? -0.8 : 0.15;
          stood = speed < 0.35 ? stood + 0.1 : 0;
          if (stood > 1.6) [stood, backs, stuck] = [0, 1.6, stuck + 1];
          // Whoever stands before something backs out of it.
          if (backs > 0) [backs, wheel, pedal] = [backs - 0.1, -Math.sign(wheel || 1), -0.7];
          d.drive(wheel, pedal, 0.1, false);
        }
        // It stands before the hands are taken off: the game goes on meanwhile, and nobody would steer.
        for (let i = 0; i < 80 && Math.abs(d.vehicles()?.speed ?? 0) > 0.3; i++) d.drive(0, (d.vehicles()?.speed ?? 0) > 0 ? -0.8 : 0.5, 0.1, false);
        return { seconds, left: n - 1 - nth, stuck };
      },
      getOut() {
        const d = debug();
        for (let i = 0; i < 100 && d.vehicles()?.aboard; i++) {
          const { speed = 0 } = d.vehicles() ?? {};
          d.drive(0, Math.abs(speed) < 0.3 ? 0 : speed > 0 ? -0.8 : 0.5, 0.1, false);
          if (Math.abs(speed) < 0.1) d.atVehicle('out');
        }
        return d.vehicles()?.aboard === null;
      },
    };
  });
}

export interface Drive {
  /** Metres of the way, and those that were left at its end. */
  long: number;
  left: number;
  seconds: number;
  /** How often they came to stand before something and backed out. */
  stuck: number;
  /** How often they were pulled off or thrown, and got on again. */
  falls: number;
}
/** Whoever sits in something drives it there by the roads, and gets on again when somebody pulls them off. Throws when there is no way. */
export async function driveTo(page: Page, name: Landmark, id: string, to: { x: number; z: number }, pace: number): Promise<Drive> {
  const all: Drive = { long: 0, left: Infinity, seconds: 0, stuck: 0, falls: -1 };
  while (all.left > 12 && all.falls < 4) {
    all.falls++;
    const own = await page.evaluate((what) => {
      const d = window.__debug;
      const hands = window.__hands;
      if (!d || !hands) return null;
      for (let i = 0; i < 8 && d.vehicles()?.aboard !== what; i++) {
        d.setBody({ stamina: 1, winded: false, health: 1 });
        if (d.fight()?.held || d.outbreak()?.near.hunting) {
          d.attack();
          d.fightOut(20);
        }
        d.goTo(what);
        hands.until(() => (d.vehicles()?.before ?? d.vehicles()?.aboard ?? null) !== null, 40);
        if (d.vehicles()?.before) d.atVehicle('on');
        hands.until(() => d.vehicles()?.aboard === what, 5);
      }
      if (d.vehicles()?.offers.includes('engine') && !d.vehicles()?.runs) d.atVehicle('engine');
      hands.until(() => !d.days()?.doing, 20);
      const now = d.vehicles();
      return now?.near.find((v) => v.id === now.aboard) ?? null;
    }, id);
    if (!own) throw new Error('they sit in nothing');
    const facts = VEHICLES[own.kind as VehicleKind];
    const way = wayFor(cityOf(name).map, own, to, facts, 30);
    if (!way) throw new Error(`no way to ${to.x}, ${to.z}`);
    const went = await page.evaluate(([w, circle, p]) => window.__hands?.drive(w, circle, p) ?? null, [way, facts.circle, pace] as const);
    if (!went) throw new Error('no hands');
    all.long ||= way.length / 2;
    [all.left, all.seconds, all.stuck] = [went.left, all.seconds + went.seconds, all.stuck + went.stuck];
  }
  return all;
}
