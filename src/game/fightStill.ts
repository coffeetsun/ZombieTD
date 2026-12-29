import { isThing } from '../content/things.ts';
import { INFECTION } from '../content/wounds.ts';
import { bind, clean } from '../sim/body/wounds.ts';
import { isWeapon } from '../sim/fight/blow.ts';
import { withRounds } from '../sim/fight/shot.ts';
import { someOf } from '../sim/things/stack.ts';
import type { Body, Stray } from '../sim/zombie/crowd.ts';
import type { World } from './play.ts';
import type { Shot } from './shotMode.ts';

/** Fights to look at: some of the turned put before the person, a moment of a blow, and wounds, for stills and for whoever tries it by hand. */

/** What so many of them wear, by turns. */
const WEAR = ['street', 'desk', 'shop', 'home', 'street', 'kitchen', 'works', 'student'] as const;
let brought = 0;

/** Puts so many before the person, in an arc on the side they look to, who know that they are there. */
export function putFoes(world: World, count: number, far: number, spread = 0.7): Body[] {
  const { crowd } = world.outbreak();
  if (!crowd) return [];
  const [at, { x: hx, z: hz }] = [world.walk.at(), world.walk.heading()];
  const strays = Array.from({ length: count }, (_, i): Stray => {
    const a = Math.atan2(hz, hx) + (i - (count - 1) / 2) * spread;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    const nth = brought++;
    return { who: { id: `foe ${nth}`, wardrobe: WEAR[nth % WEAR.length] as (typeof WEAR)[number], old: nth % 6 === 5 }, origin: { from: 'put there', nth }, part: null, at: { ...at, x: at.x + x * far, z: at.z + z * far }, hx: -x, hz: -z, state: 'hunting', after: { ...at }, knew: 0 };
  });
  return crowd.bring(strays);
}

/** Takes something in their hand out of nowhere, or puts away what is there. */
export function putInHand(world: World, id: string | null): void {
  const { moves } = world.things;
  if (id === null) return void moves.unhold();
  if (!isThing(id) || !isWeapon(id)) return;
  moves.receive(someOf(id, 1));
  for (const from of ['back', 'shoulder', 'hand', 'pockets', 'hands'] as const) {
    const { carry } = moves;
    const list = from === 'pockets' || from === 'hands' ? carry[from] : (carry[from]?.in ?? []);
    const at = list.findIndex((s) => s.id === id);
    if (at >= 0) return void moves.hold({ from, at });
  }
  for (let at = 0; at < moves.inSource(moves.sources.length - 1).length; at++) if (moves.stackAt({ from: 'source', source: moves.sources.length - 1, at })?.id === id) return void moves.hold({ from: 'source', source: moves.sources.length - 1, at });
}

/** So many rounds into the gun in their hand, out of nowhere. */
export function putRounds(world: World, n: number): void {
  const { moves } = world.things;
  const { held } = moves.carry;
  if (held && moves.rounds()) moves.turn({ from: 'held', at: 0 }, 1, [withRounds(held, n)]);
}

/** Goes on in small steps until it is so far, or for so many seconds at most. */
function until(world: World, seconds: number, is: () => boolean): void {
  for (let i = 0; i < seconds * 30 && !is(); i++) world.frame(1 / 30, { dx: 0, dz: 0 }, true);
}

/** What the address of a still asks for of a fight. */
export function showFight(world: World, shot: Shot): void {
  const { living, fighting, walk } = world;
  if (shot.hold) putInHand(world, shot.hold);
  if (shot.rounds !== null) putRounds(world, shot.rounds);
  for (const w of shot.wounds) living.wound({ ...w, luck: [0.99, 0.99] });
  if (shot.treated) {
    let { body } = living;
    const minute = living.minute();
    // The second is only bound with a rag, so that both are seen.
    for (const nth of body.wounds.keys()) body = bind(clean(body, nth, 1, minute), nth, nth === 1 ? 'rag' : 'bandage', minute);
    living.setBody(body);
  }
  if (shot.fever > 0) {
    const minute = living.minute();
    living.setBody({ ill: [{ kind: 'fever', from: minute - shot.fever * 6 * 60, until: minute + INFECTION.lasts[0] * 60 }] });
  }
  if (shot.treats) {
    living.treat(0, shot.treats);
    until(world, 20, () => (living.doing()?.share ?? 1) > 0.6);
  }
  const { crowd } = world.outbreak();
  if (crowd && shot.dead > 0) {
    const at = walk.at();
    for (let i = 0; i < shot.dead; i++) {
      const [a, far] = [i * 2.4, 1.7 + 0.62 * Math.sqrt(i) * 1.6];
      const [b] = putFoes(world, 1, 0);
      if (!b) continue;
      b.at = { ...at, x: at.x + Math.cos(a) * far, z: at.z + Math.sin(a) * far };
      [b.hx, b.hz] = i % 3 === 2 ? [Math.cos(a), Math.sin(a)] : [-Math.cos(a), -Math.sin(a)];
      crowd.strike(b, { harm: 999, does: 'nothing' }, at);
    }
    until(world, 0.7, () => false);
  }
  const { fight } = shot;
  if (fight === 'loads') {
    world.loadGun();
    until(world, 0.8, () => false);
    return;
  }
  if (shot.foes === 0) return void world.frame(0, { dx: 0, dz: 0 }, true);
  const foes = putFoes(world, shot.foes, shot.far ?? (fight === 'held' || fight === 'winds' ? 0.8 : shot.foes > 3 ? 1.9 : 1.05), shot.foes > 6 ? (Math.PI * 2) / shot.foes : shot.far === null ? 0.8 : 1.6 / shot.far);
  const [foe] = foes;
  if (!foe) return;
  // Nothing of it is left to luck that would make another still.
  const doing = (): ReturnType<typeof fighting.doing> => fighting.doing();
  if (fight === 'winds') until(world, 6, () => foe.act?.is === 'winds' && crowd !== null && crowd.time - foe.act.from > 0.25);
  else if (fight === 'held') {
    // Out of breath they are not free again before all have come.
    living.setBody({ stamina: 0.02 });
    until(world, 8, () => (crowd?.holding.length ?? 0) >= shot.foes);
  }
  else if (fight !== null) {
    if (fight === 'kick') crowd?.strike(foe, { harm: 0, does: 'falls' }, walk.at());
    fighting.send(foe);
    if (fight === 'aims') until(world, 6, () => doing()?.is === 'shoot' && (doing()?.share ?? 0) > 0.3);
    else if (fight === 'shoots') until(world, 6, () => doing()?.fires === true);
    else if (fight === 'ready') until(world, 0.1, () => false);
    else if (fight === 'back') until(world, 6, () => doing()?.is === 'blow');
    else if (fight === 'hits') until(world, 12, () => (doing()?.is === 'blow' && (doing()?.share ?? 0) > 0.42 && foe.taken > 0 && foe.act !== null));
    else if (fight === 'shove') until(world, 6, () => doing()?.is === 'shove' && (doing()?.share ?? 0) > 0.42);
    else if (fight === 'kick') until(world, 8, () => doing()?.is === 'kick' && (doing()?.share ?? 0) > 0.4);
    else if (fight === 'falls') {
      crowd?.strike(foe, { harm: 20, does: 'falls' }, walk.at());
      until(world, 2, () => foe.act?.is === 'falls' && crowd !== null && crowd.time - foe.act.from > 0.28);
    }
  }
}
