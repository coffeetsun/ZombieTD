import type { ThingId } from '../../src/content/things.ts';
import type { WoundKind } from '../../src/content/wounds.ts';
import { createRng } from '../../src/core/rng.ts';
import { createFighting } from '../../src/game/fighting.ts';
import { createWalk } from '../../src/game/walker.ts';
import { type Act, type Body, diedOf, effectsOf, freshBody, hurt, isDead, passed, spend } from '../../src/sim/body/body.ts';
import { gripOf, wounded } from '../../src/sim/body/wounds.ts';
import type { Spot } from '../../src/sim/city/levels.ts';
import { freshSkills, practised, type Skills } from '../../src/sim/fight/blow.ts';
import { gunOf, withRounds } from '../../src/sim/fight/shot.ts';
import type { Look } from '../../src/sim/person/look.ts';
import { defaultLook } from '../../src/sim/person/look.ts';
import type { Carry } from '../../src/sim/things/carry.ts';
import { costOf, guardOf } from '../../src/sim/things/guard.ts';
import type { Stack } from '../../src/sim/things/stack.ts';
import { Crowd } from '../../src/sim/zombie/crowd.ts';
import { sceneIn, type Scene, strayAt } from './crowd.ts';
import { solid, square, town } from './places.ts';

/**
 * A whole fight with no screen: somebody with what they hold on open ground, so many of the turned coming at them, and
 * the same rules, the same walking and the same body as in the game. They fight one after the other for as long as it is
 * wise, and then run. `scripts/fights.ts` makes a table of thousands.
 */
export interface BoutOf {
  held: ThingId | null;
  against: number;
  seed: number;
  /** They never run. */
  stays?: boolean;
  skills?: Partial<Skills>;
  wears?: { look?: Partial<Look>; worn?: Carry['worn'] };
  body?: Body;
  /** Metres off at which they come, in place of some four, and how many rounds are in a gun: all it holds. */
  from?: number;
  rounds?: number;
}
export interface Bout {
  /** Shots that went off. */
  shots: number;
  end: 'won' | 'away' | 'dead' | 'endless';
  seconds: number;
  /** What they have now, by kind. */
  wounds: WoundKind[];
  health: number;
  stamina: number;
  broke: boolean;
  grabs: number;
  downs: number;
  of: string | null;
}

const PLACE = town({ buildings: [solid('house', [square(-30, -6, 60, 6)], 6, { kind: 'house' })], radius: 160 });
const HERE: Spot = { x: 0, z: 70, level: 0 };
let ground: Scene | null = null;
const FRAME = 1 / 30;
/** Of these one does not run. */
const LIGHT: ReadonlySet<WoundKind> = new Set<WoundKind>(['bruise', 'scratch']);

export function bout({ held, against, seed, stays = false, skills: known, wears, body: start = freshBody(), from = 4, rounds }: BoutOf): Bout {
  ground ??= sceneIn(PLACE, HERE, { empty: true });
  const luck = createRng(seed).fork('bout');
  const strays = Array.from({ length: against }, (_, i) => {
    // From one side, some metres apart, as they come down a street.
    const a = (luck.next() - 0.5) * 1.2 + (i - (against - 1) / 2) * 0.5;
    const far = from + luck.next() * 1.5 + i * 0.6;
    const stray = strayAt(seed * 16 + i, { x: HERE.x + Math.cos(a) * far, z: HERE.z + Math.sin(a) * far, level: 0 }, -Math.cos(a), -Math.sin(a));
    return stray;
  });
  const crowd = new Crowd(ground.world, seed, { strays });
  let body = start;
  let skills: Skills = { ...freshSkills(), ...known };
  const gun = held && gunOf(held);
  let hand: Stack | null = held && (gun ? withRounds({ id: held, n: 1 }, rounds ?? gun.holds) : { id: held, n: 1 });
  let shots = 0;
  const look = { ...defaultLook(), ...wears?.look };
  let [broke, grabs, minute, seconds] = [false, 0, 600, 0];
  const cost = costOf(look, wears?.worn ?? {});
  const effect = () => {
    const e = effectsOf(body, minute);
    return { ...e, pace: e.pace * cost.pace, breath: e.breath * cost.breath };
  };
  const walk = createWalk(ground.world.ways.outside, HERE, () => 0, ground.world.ways, () => ({ share: crowd.slows(toward.x, toward.z) * effect().pace, runs: effect().runs && crowd.slows(toward.x, toward.z) > 0.5 }));
  let toward = { x: 1, z: 0 };
  walk.face({ x: 1, z: 0 });
  const fighting = createFighting({
    crowd: () => crowd, seed, walk: () => walk, guard: guardOf(look, wears?.worn ?? {}), free: () => true,
    striker: () => ({ held: gripOf(body).any ? hand : null, blows: effect().blows, stamina: body.stamina, winded: body.winded, skills, handFull: false }),
    on: {
      told(one) {
        if (one.what === 'breath') body = spend(body, one.by * effect().breath);
        else if (one.what === 'hurt') body = hurt(body, one.by);
        else if (one.what === 'wound') body = wounded(body, one.wound, minute);
        else if (one.what === 'learns') skills = practised(skills, one.skill, one.finishes);
        else if (one.what === 'held') grabs++;
        else if (one.what === 'fires') [hand, shots] = [one.held, shots + 1];
        else if (one.what === 'worn') [hand, broke] = [one.held, broke || one.held === null];
      },
    },
  });
  const end = (of: Bout['end'], why: string | null = null): Bout => ({ end: of, seconds, shots, wounds: body.wounds.map((w) => w.kind), health: body.health, stamina: body.stamina, broke, grabs, downs: crowd.dead.lying.length, of: why });
  let leaves = false;
  crowd.step(0, { at: HERE, speed: 0, crouched: false });
  while (seconds < 240) {
    if (crowd.bodies.length === 0) return end('won');
    if (!leaves && !stays) leaves = body.health < 0.62 || body.stamina < 0.14 || body.wounds.filter((w) => !LIGHT.has(w.kind)).length >= 2;
    const near = crowd.bodies.map((b) => ({ b, far: Math.hypot(b.at.x - walk.at().x, b.at.z - walk.at().z) })).sort((a, b) => a.far - b.far);
    if (leaves) {
      if (fighting.target()) fighting.send(null);
      if (crowd.holding.length === 0 && !walk.busy()) {
        const [mx, mz] = near.reduce(([x, z], { b }) => [x + b.at.x / near.length, z + b.at.z / near.length], [0, 0]);
        const [dx, dz] = [walk.at().x - mx, walk.at().z - mz];
        const long = Math.hypot(dx, dz) || 1;
        walk.send({ x: walk.at().x + (dx / long) * 25, z: walk.at().z + (dz / long) * 25, level: 0 }, { run: true });
        walk.find();
      }
      if ((near[0]?.far ?? 99) > 7) return end('away');
    } else if (!fighting.target()) fighting.send(near[0]?.b ?? null);
    toward = walk.heading();
    walk.step(FRAME, { dx: 0, dz: 0 });
    crowd.step(FRAME, { at: walk.at(), speed: walk.speed(), crouched: false, hx: walk.heading().x, hz: walk.heading().z });
    fighting.step(FRAME, false);
    const doing: Act['doing'] = fighting.isBusy() ? 'fight' : walk.speed() < 0.1 ? 'stand' : walk.speed() > 2.2 ? 'run' : 'walk';
    body = passed(body, FRAME * 0.6, { doing, stifles: cost.breath }, minute);
    if (isDead(body)) return end('dead', diedOf(body, crowd.holding.length > 0, minute));
    [seconds, minute] = [seconds + FRAME, minute + FRAME * 0.6];
  }
  return end('endless');
}
