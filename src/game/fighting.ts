import { GOES } from '../content/weapons.ts';
import type { Place } from '../content/wounds.ts';
import type { Striker } from '../sim/fight/blow.ts';
import { weaponOf } from '../sim/fight/blow.ts';
import { Fight, type Told } from '../sim/fight/fight.ts';
import { isDown } from '../sim/zombie/body.ts';
import type { Body, Crowd } from '../sim/zombie/crowd.ts';
import type { Walk } from './walker.ts';

/**
 * Where the person goes in a fight. The player says whom; they go there by the way they would take, stay before the one
 * they fight as it staggers and comes on, and face it. The blows themselves are `src/sim/fight/fight.ts`.
 */
export interface Fighting {
  /** At another one, or at nobody. */
  send(target: Body | null, run?: boolean): void;
  target(): Body | null;
  /** One frame, after the crowd's. Whoever steers has broken off. */
  step(dt: number, steers: boolean): void;
  /** What they are doing just now, for whoever draws it: how far the blow is on, or how nearly they are free. */
  doing(): ReturnType<Fight['doing']>;
  /** They strike or struggle. */
  isBusy(): boolean;
}

export interface FightingOf {
  /** Null while there is none. */
  crowd(): Crowd | null;
  seed: number;
  walk(): Walk;
  striker(): Omit<Striker, 'beside'>;
  guard(place: Place): number;
  /** They stand on their feet: not in a lift that goes, not asleep. */
  free(): boolean;
  /** Whether the next steps of their way go through a door that is shut. */
  isShutAhead?(): boolean;
  on: {
    told(one: Told): void;
    /** They stopped on the way: a door is shut between them, or there is no way there. */
    stopped?(why: 'door' | 'way'): void;
  };
}

export function createFighting({ crowd, seed, walk, striker, guard, free, isShutAhead = () => false, on }: FightingOf): Fighting {
  let known: Crowd | null = null;
  let fight: Fight | null = null;
  let runs = false;
  /** Where they were sent last, and how long ago. */
  let sent: { x: number; z: number; ago: number } | null = null;
  let waited = 0;
  /** How many looks for a way to one near by found none. */
  let missed = 0;
  const own = (): Fight | null => {
    const now = crowd();
    if (now !== known) [known, fight, sent] = [now, now && new Fight(now, seed), null];
    return fight;
  };
  const halt = (): void => {
    if (walk().busy()) walk().put(walk().at());
    sent = null;
  };
  const breakOff = (why: 'door' | 'way'): void => {
    halt();
    fight?.send(null);
    on.stopped?.(why);
  };

  /** Goes on after the one that they fight. */
  const goes = (dt: number, now: Crowd, f: Fight, target: Body): void => {
    const at = walk().at();
    const [dx, dz] = [target.at.x - at.x, target.at.z - at.z];
    const far = Math.hypot(dx, dz);
    const { reach } = weaponOf(striker().held?.id ?? null);
    const looks = (): void => {
      halt();
      walk().face({ x: dx, z: dz });
    };
    // Whoever strikes stands.
    if (f.isBusy() || now.isAtHand(target, reach - 0.05)) {
      waited = 0;
      return looks();
    }
    const comes = target.state === 'hunting' && !target.act && far < GOES.waits && now.isAtHand(target, GOES.waits);
    if ((comes && waited < GOES.patient) || target.climb) {
      waited += dt;
      return looks();
    }
    if (sent) sent.ago += dt;
    if (walk().path() && isShutAhead()) return breakOff('door');
    const near = far < GOES.close && now.isAtHand(target, GOES.close);
    const by = near ? Math.max(0, far - reach * GOES.stands) / Math.max(far, 1e-6) : 1;
    const to = { x: at.x + dx * by, z: at.z + dz * by };
    if (sent && (sent.ago < GOES.again || (Math.hypot(sent.x - to.x, sent.z - to.z) < Math.max(0.3, far * 0.15) && walk().busy()))) return;
    sent = { ...to, ago: 0 };
    const spot = near ? { ...at, ...to } : { ...target.at, ...(target.at.inside ? { inside: { ...target.at.inside, stair: null } } : {}) };
    walk().send(spot, {
      run: runs && !isDown(target.act),
      face: { x: dx / Math.max(far, 1e-6), z: dz / Math.max(far, 1e-6) },
      found: ({ reached }) => {
        missed = reached ? 0 : missed + 1;
        if (!reached && (far > GOES.close || missed >= GOES.tries)) breakOff('way');
      },
    });
  };

  return {
    send(target, run = false) {
      own()?.send(target);
      [sent, waited, missed, runs] = [null, 0, 0, run];
    },
    target: () => fight?.target ?? null,
    step(dt, steers) {
      const f = own();
      if (!f || !known || dt <= 0) return;
      if (steers && known.holding.length === 0) f.send(null);
      const { target } = f;
      // Whoever was on their way out goes on once they are free.
      if (known.holding.length > 0) sent && halt();
      else if (target) goes(dt, known, f, target);
      for (const one of f.step(dt, { at: walk().at(), heading: walk().heading(), striker: striker(), guard, free: free() })) on.told(one);
      // It is over: they stand where they are.
      if (target && !f.target) halt();
    },
    doing: () => fight?.doing() ?? null,
    isBusy: () => fight?.isBusy() ?? false,
  };
}
