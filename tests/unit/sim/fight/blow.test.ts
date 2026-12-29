import { describe, expect, test } from 'vitest';
import { FRESH } from '../../../../src/content/body.ts';
import { type ThingId, THING_IDS, THINGS } from '../../../../src/content/things.ts';
import { CLEANS } from '../../../../src/content/treating.ts';
import { TAKES_SO_MUCH } from '../../../../src/content/zombies.ts';
import { GUNS, HITS, KICK, SHOVE, WEAPONS_BY_ID } from '../../../../src/content/weapons.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { type Blow, blowOf, freshSkills, lands, practised, type Striker, weaponOf, worn } from '../../../../src/sim/fight/blow.ts';

import { mealOf, waterIn } from '../../../../src/sim/things/meal.ts';

const fresh = (id: ThingId | null = null, more: Partial<Striker> = {}): Striker => ({ held: id && { id, n: 1 }, blows: 1, stamina: FRESH.stamina, winded: false, skills: freshSkills(), beside: 0, handFull: false, ...more });
const STANDS = { away: false, lies: false };
/** Blows on one that only stands there, until it has had enough, as so many people would strike it. */
function finishes(striker: Striker, tough: number, seed: number): { blows: number; seconds: number } {
  const luck = createRng(seed).fork('one that stands there');
  let [taken, blows, seconds] = [0, 0, 0];
  let { held } = striker;
  while (taken < tough && blows < 400) {
    const blow = blowOf('blow', { ...striker, held });
    const hit = lands(blow, STANDS, luck);
    taken += hit?.harm ?? 0;
    if (hit && held) held = worn(held) ?? null;
    if (!held) return { blows: Infinity, seconds: Infinity };
    [blows, seconds] = [blows + 1, seconds + blow.takes];
  }
  return { blows, seconds };
}
const middle = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] as number;
const TOUGH = (TAKES_SO_MUCH[0] + TAKES_SO_MUCH[1]) / 2;
const blowsOf = (id: ThingId): number => middle(Array.from({ length: 301 }, (_, seed) => finishes(fresh(id), TOUGH, seed).blows));

describe('what somebody holds', () => {
  test('nothing in the hand is bare hands, and so is a thing that is no weapon', () => {
    expect([weaponOf(null), weaponOf('teddy-bear')]).toEqual([SHOVE, SHOVE]);
    expect(weaponOf('baseball-bat').rank).toBe('proper');
  });

  test('all that the things say one can hit or cut with is a weapon, but for what is too small, and nothing that stuns or shields is, and of what shoots only the guns', () => {
    const small: ThingId[] = ['wire-cutters'];
    const missing = THING_IDS.filter((id) => THINGS[id].tags.some((t) => t === 'hit' || t === 'cut') && !WEAPONS_BY_ID[id]);
    expect(missing).toEqual(small);
    expect(THING_IDS.filter((id) => WEAPONS_BY_ID[id] && THINGS[id].tags.some((t) => t === 'stun' || t === 'shield' || t === 'shoot' || t === 'ammo'))).toEqual(THING_IDS.filter((id) => GUNS[id]));
  });

  test('something proper finishes one in some three to six blows, and something grabbed takes about eight to twelve, by when it is mostly broken', () => {
    const [proper, grabbed] = (['proper', 'grabbed'] as const).map((rank) => THING_IDS.filter((id) => WEAPONS_BY_ID[id]?.rank === rank)) as [ThingId[], ThingId[]];
    for (const id of proper) expect([id, blowsOf(id) >= 2 && blowsOf(id) <= 6]).toEqual([id, true]);
    for (const id of grabbed) expect([id, blowsOf(id) >= 7]).toEqual([id, true]);
    expect(grabbed.filter((id) => blowsOf(id) === Infinity).length).toBeGreaterThan(grabbed.length * 0.4);
  });

  test('blades do more and stagger less than blunt things of the same rank', () => {
    const mean = (rank: 'proper' | 'grabbed', skill: 'blade' | 'blunt', of: 'harm' | 'staggers'): number => {
      const all = Object.values(WEAPONS_BY_ID).filter((v) => v.rank === rank && v.skill === skill);
      return all.reduce((s, v) => s + v[of] / v.takes, 0) / all.length;
    };
    expect(mean('proper', 'blade', 'harm')).toBeGreaterThan(mean('proper', 'blunt', 'harm') * 1.1);
    expect(mean('proper', 'blade', 'staggers')).toBeLessThan(mean('proper', 'blunt', 'staggers'));
    expect(mean('grabbed', 'blade', 'staggers')).toBeLessThan(mean('grabbed', 'blunt', 'staggers'));
  });
});

describe('a blow', () => {
  const share = (striker: Striker, at = STANDS): number => blowOf('blow', striker).sureOn(at);

  test('the same luck gives the same blows', () => {
    const all = (seed: number) => Array.from({ length: 20 }, (_, n) => lands(blowOf('blow', fresh('crowbar')), STANDS, createRng(seed).fork(n)));
    expect(all(3)).toEqual(all(3));
    expect(all(3)).not.toEqual(all(4));
  });

  test('somebody out of breath swings slowly, softly and misses', () => {
    const [well, spent] = [blowOf('blow', fresh('axe')), blowOf('blow', fresh('axe', { stamina: 0, winded: true }))];
    expect(spent.takes).toBeGreaterThan(well.takes * 1.6);
    expect(spent.harm).toBeLessThan(well.harm * 0.8);
    expect(spent.sureOn(STANDS)).toBeLessThan(well.sureOn(STANDS) * 0.75);
    // Down to about half of their breath nobody is the worse for it.
    expect(blowOf('blow', fresh('axe', { stamina: 0.5 })).takes).toBe(well.takes);
  });

  test('a hurt arm makes it slower and less sure, and so does each other one that is in reach', () => {
    const well = blowOf('blow', fresh('hammer'));
    const hurt = blowOf('blow', fresh('hammer', { blows: 0.6 }));
    expect(hurt.takes).toBeGreaterThan(well.takes * 1.3);
    expect(hurt.sureOn(STANDS)).toBeLessThan(well.sureOn(STANDS));
    expect(share(fresh('hammer', { beside: 2 }))).toBeCloseTo(share(fresh('hammer')) - 0.2);
  });

  test('one that looks the other way or lies is hit nearly always, and harder', () => {
    const blow = blowOf('blow', fresh('baseball-bat'));
    const harm = (at: typeof STANDS): number => Array.from({ length: 400 }, (_, n) => lands(blow, at, createRng(n))?.harm ?? 0).reduce((a, b) => a + b) / 400;
    for (const at of [{ away: true, lies: false }, { away: false, lies: true }]) {
      expect(blow.sureOn(at)).toBeGreaterThan(0.95);
      expect(harm(at)).toBeGreaterThan(harm(STANDS) * 1.3);
    }
  });

  test('a shove always makes room and puts nobody down for good; a kick at one that lies is what does, slowly', () => {
    const shove: Blow = blowOf('shove', fresh('crowbar'));
    const all = Array.from({ length: 300 }, (_, n) => lands(shove, STANDS, createRng(n)));
    expect(all.filter((h) => h === null).length).toBeLessThan(20);
    expect(all.every((h) => h === null || h.does !== 'nothing')).toBe(true);
    expect(Math.max(...all.map((h) => h?.harm ?? 0))).toBeLessThan(3);
    // What is in the hand has nothing to do with it.
    expect(blowOf('shove', fresh()).takes).toBe(shove.takes);
    expect(TOUGH / (blowOf('kick', fresh()).harm * 1.35)).toBeGreaterThan(9);
    expect(KICK.harm).toBeLessThan(10);
  });

  test('where a blow goes adds up, and the head counts most', () => {
    expect(HITS.reduce((s, h) => s + h.often, 0)).toBeCloseTo(1);
    const mean = HITS.reduce((s, h) => s + h.often * h.harm, 0);
    expect(mean).toBeGreaterThan(0.95);
    expect(mean).toBeLessThan(1.1);
  });
});

describe('wear', () => {
  test('what breaks is gone after a few blows, and a bottle after the first: how worn it is would be how full it is', () => {
    const lasts = (id: ThingId, q?: number): number => {
      let held: ReturnType<typeof worn> = { id, n: 1, ...(q === undefined ? {} : { q }) };
      let blows = 0;
      while (held && blows < 50) [held, blows] = [worn(held), blows + 1];
      return blows;
    };
    expect(lasts('cooking-pot')).toBe(WEAPONS_BY_ID['cooking-pot']?.lasts);
    for (const id of Object.keys(WEAPONS_BY_ID) as ThingId[]) {
      const isUsedUp = mealOf({ id }) !== null || waterIn({ id }) !== null || (CLEANS[id]?.uses ?? 1) > 1;
      if (isUsedUp) expect([lasts(id), lasts(id, 300)], id).toEqual([1, 1]);
    }
  });

  test('a knife gets dull and does less, and is still a knife in the end', () => {
    let held: NonNullable<ReturnType<typeof worn>> = { id: 'kitchen-knife', n: 1 };
    const sharp = blowOf('blow', fresh('kitchen-knife')).harm;
    for (let i = 0; i < 500; i++) held = worn(held) as typeof held;
    expect(held.q).toBe(0);
    const dull = blowOf('blow', { ...fresh(), held }).harm;
    expect(dull).toBeLessThan(sharp * 0.5);
    expect(dull).toBeGreaterThan(sharp * 0.4);
  });

  test('how much a thing has taken is kept with it, in thousandths, and hands never wear', () => {
    expect(worn({ id: 'baseball-bat', n: 1 })).toEqual({ id: 'baseball-bat', n: 1, q: 991 });
    expect(worn({ id: 'crowbar', n: 1, q: 1 })).toBeNull();
  });
});

describe('practice', () => {
  test('it grows with every blow that lands, more slowly the more there is, and never past all of it', () => {
    let skills = freshSkills();
    const at: number[] = [];
    for (let n = 1; n <= 2000; n++) {
      skills = practised(skills, 'blunt', false);
      if (n === 100 || n === 200 || n === 2000) at.push(skills.blunt);
    }
    expect(at[0]).toBeGreaterThan(0.25);
    expect(at[0]).toBeLessThan(0.5);
    expect((at[1] as number) - (at[0] as number)).toBeLessThan(at[0] as number);
    expect(at[2]).toBeLessThanOrEqual(1);
    expect([skills.blade, skills.long, skills.hands, skills.treat]).toEqual([0, 0, 0, 0]);
    expect(practised(freshSkills(), 'blade', true).blade).toBeGreaterThan(practised(freshSkills(), 'blade', false).blade * 2);
  });

  test('it makes blows of that kind quicker, surer, harder and less tiring, and no others', () => {
    const skilled = { ...freshSkills(), blunt: 1 };
    const [was, is] = [blowOf('blow', fresh('baseball-bat')), blowOf('blow', fresh('baseball-bat', { skills: skilled }))];
    expect(is.takes).toBeLessThan(was.takes * 0.85);
    expect(is.tires).toBeLessThan(was.tires * 0.8);
    expect(is.harm).toBeGreaterThan(was.harm * 1.1);
    expect(is.sureOn(STANDS)).toBeGreaterThan(was.sureOn(STANDS));
    expect(blowOf('blow', fresh('machete', { skills: skilled })).takes).toBe(blowOf('blow', fresh('machete')).takes);
  });
});
