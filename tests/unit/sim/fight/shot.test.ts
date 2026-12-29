import { describe, expect, test } from 'vitest';
import type { ThingId } from '../../../../src/content/things.ts';
import { THINGS } from '../../../../src/content/things.ts';
import { GUNS, ROUNDS_IN, WEAPONS_BY_ID } from '../../../../src/content/weapons.ts';
import { TAKES_SO_MUCH } from '../../../../src/content/zombies.ts';
import { createRng } from '../../../../src/core/rng.ts';
import type { Spot } from '../../../../src/sim/city/levels.ts';
import { freshSkills, isWeapon } from '../../../../src/sim/fight/blow.ts';
import { Fight, type Me, type Told } from '../../../../src/sim/fight/fight.ts';
import { hits, isLoaded, roundsIn, shotOf, withRounds } from '../../../../src/sim/fight/shot.ts';
import { defaultLook } from '../../../../src/sim/person/look.ts';
import { NOTHING } from '../../../../src/sim/things/carry.ts';
import { createMoves } from '../../../../src/sim/things/moves.ts';
import type { Stack } from '../../../../src/sim/things/stack.ts';
import type { Stray } from '../../../../src/sim/zombie/crowd.ts';
import { type Scene, sceneIn, strayAt } from '../../../helpers/crowd.ts';
import { solid, square, town } from '../../../helpers/places.ts';

const IDS = Object.keys(GUNS) as ThingId[];
const striker = { blows: 1, stamina: 1, winded: false, skills: freshSkills(), beside: 0, handFull: false };
const stands = { walks: false, lies: false };
const full = (id: ThingId): Stack => withRounds({ id, n: 1 }, 99);

describe('what a gun does', () => {
  test('each takes rounds that there are, has a rank of its own, and is a poor club without one', () => {
    expect(IDS.sort()).toEqual(['hunting-rifle', 'pistol', 'revolver', 'shotgun']);
    for (const id of IDS) {
      const gun = GUNS[id];
      expect(THINGS[gun?.takes as ThingId].tags).toContain('ammo');
      expect(ROUNDS_IN[gun?.takes as ThingId]).toBeGreaterThan(gun?.holds ?? 99);
      expect(gun?.found).toBeLessThanOrEqual(gun?.holds ?? 0);
      expect(isWeapon(id)).toBe(true);
      expect(WEAPONS_BY_ID[id]?.rank).toBe('gun');
      const club = WEAPONS_BY_ID[id];
      const bat = WEAPONS_BY_ID['baseball-bat'];
      expect((club?.harm ?? 99) / (club?.takes ?? 1)).toBeLessThan(((bat?.harm ?? 0) / (bat?.takes ?? 1)) * 0.6);
    }
  });

  test('further off, out of breath, hurt, crowded, or at one that walks it is less sure, and with practice surer', () => {
    for (const id of IDS) {
      const gun = GUNS[id];
      const at = (gun?.near ?? 0) + 4;
      const sure = (more: Partial<typeof striker> = {}, aimed: Partial<{ far: number; walks: boolean; lies: boolean }> = {}): number => shotOf(full(id), { ...striker, ...more }, { ...stands, far: at, ...aimed }).sure;
      expect(sure({}, { far: at + 8 }), id).toBeLessThan(sure());
      expect(sure({ stamina: 0.05 }), id).toBeLessThan(sure());
      expect(sure({ blows: 0.4 }), id).toBeLessThan(sure());
      expect(sure({ beside: 2 }), id).toBeLessThan(sure());
      expect(sure({}, { walks: true }), id).toBeLessThan(sure());
      expect(sure({ skills: { ...freshSkills(), gun: 0.8 } }), id).toBeGreaterThan(sure());
      expect(sure({}, { far: 1, lies: true }), id).toBeGreaterThan(0.9);
      expect(shotOf(full(id), { ...striker, skills: { ...freshSkills(), gun: 0.8 } }, { ...stands, far: at }).aims, id).toBeLessThan(shotOf(full(id), striker, { ...stands, far: at }).aims);
    }
    expect(shotOf(full('hunting-rifle'), { ...striker, handFull: true }, { ...stands, far: 20 }).sure).toBeLessThan(shotOf(full('hunting-rifle'), striker, { ...stands, far: 20 }).sure);
  });

  test('a hit to the head puts anybody down, and anywhere else makes them stagger or fall', () => {
    const shot = shotOf(full('pistol'), striker, { ...stands, far: 3 });
    const all = Array.from({ length: 2000 }, (_, i) => hits(shot, createRng(i)));
    const landed = all.flatMap((h) => (h ? [h] : []));
    expect(landed.length / all.length).toBeCloseTo(shot.sure, 1);
    const heads = landed.filter((h) => h.where === 'head');
    expect(heads.length / landed.length).toBeCloseTo(shot.head, 1);
    for (const h of heads) expect(h.harm).toBeGreaterThan(TAKES_SO_MUCH[1]);
    for (const h of landed) if (h.where !== 'head') {
      expect(h.harm).toBeLessThan(TAKES_SO_MUCH[0]);
      expect(h.does).not.toBe('nothing');
    }
  });

  test('how many rounds are in a gun and in a box is known to the round, and comes back out of a save the same', () => {
    for (const id of [...IDS, ...(Object.keys(ROUNDS_IN) as ThingId[])]) {
      const most = GUNS[id]?.holds ?? ROUNDS_IN[id] ?? 0;
      for (let n = 0; n <= most; n++) {
        const s = withRounds({ id, n: 1 }, n);
        expect(roundsIn(s)).toBe(n);
        expect(Number.isInteger(s.q) && (s.q ?? -1) >= 0 && (s.q ?? 9999) <= 1000).toBe(true);
      }
    }
    expect(roundsIn({ id: 'pistol' })).toBe(GUNS.pistol?.found);
    expect(isLoaded({ id: 'shotgun', n: 1 })).toBe(false);
    expect(isLoaded({ id: 'baseball-bat', n: 1 })).toBe(false);
    expect(isLoaded(null)).toBe(false);
  });
});

describe('loading', () => {
  const stuff = { lying: () => [], open: () => [], set: () => undefined, lift: () => null, drop: () => undefined, isOpen: () => false } as unknown as Parameters<typeof createMoves>[0];
  const movesWith = (pockets: Stack[], held: Stack | null) => createMoves(stuff, { carry: { ...NOTHING, pockets, held }, look: defaultLook() }, () => ({ place: 'street', x: 0, z: 0 }));

  test('rounds go one by one out of the box into the gun, out of the one that is begun first, and none is lost or made', () => {
    const begun = withRounds({ id: 'pistol-ammo', n: 1 }, 2);
    const moves = movesWith([{ id: 'pistol-ammo', n: 1 }, begun], withRounds({ id: 'revolver', n: 1 }, 1));
    const total = (): number => (moves.rounds()?.in ?? 0) + (moves.rounds()?.more ?? 0);
    const before = total();
    expect(moves.rounds()).toEqual({ in: 1, holds: 6, more: 26 });
    for (let n = 0; n < 5; n++) {
      expect(moves.load()).toBe(true);
      expect(total()).toBe(before);
    }
    expect(moves.load()).toBe(false);
    expect(moves.rounds()).toEqual({ in: 6, holds: 6, more: 21 });
    expect(moves.carry.pockets.filter((s) => s.id === 'pistol-ammo').length).toBe(1);
  });

  test('rounds come out of a gun again, into the box that is begun, so that two pistols make one full one', () => {
    const other = withRounds({ id: 'pistol', n: 1 }, 9);
    const moves = movesWith([other, withRounds({ id: 'pistol-ammo', n: 1 }, 20)], withRounds({ id: 'pistol', n: 1 }, 5));
    const total = (): number => [...moves.carry.pockets, moves.carry.held as Stack].reduce((n, s) => n + roundsIn(s) * s.n, 0);
    expect(total()).toBe(34);
    expect(moves.unload({ from: 'pockets', at: 0 })).toBe(9);
    expect(total()).toBe(34);
    expect(moves.carry.pockets.filter((s) => s.id === 'pistol-ammo').map((s) => roundsIn(s)).sort((a, b) => a - b)).toEqual([5, 24]);
    // Nothing is left in it to take out.
    expect(moves.unload({ from: 'pockets', at: moves.carry.pockets.findIndex((s) => s.id === 'pistol') })).toBe(0);
    while (moves.load());
    expect(moves.rounds()).toEqual({ in: 12, holds: 12, more: 22 });
    expect(total()).toBe(34);
    // The one in their hand as well, and what is no gun has none.
    expect(moves.unload({ from: 'held', at: 0 })).toBe(12);
    expect(total()).toBe(34);
    expect(movesWith([], { id: 'hammer', n: 1 }).unload({ from: 'held', at: 0 })).toBe(0);
  });

  test('other rounds do not fit, and somebody with none loads nothing', () => {
    const moves = movesWith([{ id: 'rifle-ammo', n: 1 }], withRounds({ id: 'shotgun', n: 1 }, 0));
    expect(moves.rounds()?.more).toBe(0);
    expect(moves.load()).toBe(false);
    expect(movesWith([], { id: 'hammer', n: 1 }).rounds()).toBeNull();
    expect(movesWith([], null).load()).toBe(false);
  });
});

// Shooting at them.

const at = (x: number, z: number): Spot => ({ x, z, level: 0 });
const PLACE = town({ buildings: [solid('house', [square(20, 50, 6, 20)], 6, { kind: 'house' })], radius: 120 });
interface Range { scene: Scene; fight: Fight; me: Me; told: Told[]; play(seconds: number, until?: () => boolean): void }
function range(strays: readonly Stray[], held: Stack, seed = 1): Range {
  const scene = sceneIn(PLACE, at(0, 60), { strays, empty: true });
  const me: Me = { at: at(0, 60), heading: { x: 1, z: 0 }, striker: { held, blows: 1, stamina: 1, winded: false, skills: freshSkills(), handFull: false }, guard: () => 0, free: true };
  scene.person = { ...scene.person, at: me.at, hx: 1, hz: 0 };
  const fight = new Fight(scene.crowd, seed);
  const told: Told[] = [];
  return {
    scene, fight, me, told,
    play(seconds, until) {
      for (let t = 0; t < seconds && !until?.(); t += 1 / 60) {
        scene.crowd.step(1 / 60, scene.person);
        for (const one of fight.step(1 / 60, me)) {
          told.push(one);
          if (one.what === 'fires') me.striker = { ...me.striker, held: one.held };
        }
      }
    },
  };
}
const kinds = (told: readonly Told[]): string[] => told.map((o) => o.what);

describe('sent at one of them with a round in the gun', () => {
  test('they shoot from where they stand until it lies, each shot takes a round and is heard as one', () => {
    const { scene, fight, told, play } = range([strayAt(0, at(9, 60), -1, 0)], full('pistol'));
    play(0.1);
    fight.send(scene.crowd.bodies[0] ?? null);
    play(20, () => kinds(told).includes('done') || kinds(told).includes('empty'));
    const shots = told.filter((o) => o.what === 'fires');
    expect(shots.length).toBeGreaterThan(0);
    expect(told.filter((o) => o.what === 'noise' && o.kind === 'shot').length).toBe(shots.length);
    expect(told.every((o) => o.what !== 'swings' || o.how === 'shoot')).toBe(true);
    const [last] = shots.slice(-1);
    expect(last?.what === 'fires' && roundsIn(last.held)).toBe((GUNS.pistol?.holds ?? 0) - shots.length);
    expect(scene.crowd.dead.lying.length).toBe(1);
  });

  test('not through a house, and not further than one shoots with it', () => {
    for (const where of [at(40, 60), at(0, 60 + (GUNS.pistol?.far ?? 0) + 6)]) {
      const { scene, fight, told, play } = range([strayAt(0, where, 1, 0)], full(where.x > 0 ? 'hunting-rifle' : 'pistol'));
      play(0.1);
      fight.send(scene.crowd.bodies[0] ?? null);
      play(1.5);
      expect(kinds(told)).not.toContain('fires');
    }
  });

  test('with the last round gone they let go of one that is far off, and strike one that is near with the gun', () => {
    const far = range([strayAt(0, at(-22, 60), -1, 0)], withRounds({ id: 'pistol', n: 1 }, 1), 5);
    far.play(0.1);
    far.fight.send(far.scene.crowd.bodies[0] ?? null);
    far.play(4, () => kinds(far.told).includes('empty'));
    expect(kinds(far.told)).toContain('empty');
    expect(far.fight.target).toBeNull();
    const close = range([strayAt(0, at(0.8, 60), -1, 0)], withRounds({ id: 'pistol', n: 1 }, 0));
    close.play(0.1);
    close.fight.send(close.scene.crowd.bodies[0] ?? null);
    close.play(2, () => kinds(close.told).includes('swings'));
    expect(close.told.find((o) => o.what === 'swings')).toMatchObject({ how: 'blow' });
  });

  test('what they take in hand while they aim is not shot with, and a round that went in meanwhile stays in', () => {
    const one = range([strayAt(0, at(9, 60), -1, 0)], withRounds({ id: 'pistol', n: 1 }, 8));
    one.play(0.1);
    one.fight.send(one.scene.crowd.bodies[0] ?? null);
    one.play(3, () => kinds(one.told).includes('swings'));
    one.me.striker = { ...one.me.striker, held: { id: 'crowbar', n: 1 } };
    one.play(1.2);
    expect(kinds(one.told)).not.toContain('fires');
    const other = range([strayAt(0, at(9, 60), -1, 0)], withRounds({ id: 'pistol', n: 1 }, 8));
    other.play(0.1);
    other.fight.send(other.scene.crowd.bodies[0] ?? null);
    other.play(3, () => kinds(other.told).includes('swings'));
    other.me.striker = { ...other.me.striker, held: withRounds({ id: 'pistol', n: 1 }, 10) };
    other.play(2, () => kinds(other.told).includes('fires'));
    const fired = other.told.find((o) => o.what === 'fires');
    expect(fired?.what === 'fires' && roundsIn(fired.held)).toBe(9);
  });

  test('who stands in the line is hit in place of the one behind', () => {
    let hit = 0;
    for (let seed = 0; seed < 12; seed++) {
      const { scene, fight, told, play } = range([strayAt(0, at(12, 60), 1, 0), strayAt(1, at(6, 60), 1, 0)], full('hunting-rifle'), seed);
      play(0.05);
      const [back, front] = [...scene.crowd.bodies].sort((a, b) => b.at.x - a.at.x);
      fight.send(back ?? null);
      play(4, () => kinds(told).includes('fires'));
      const lands = told.find((o) => o.what === 'lands');
      if (lands?.what === 'lands') {
        expect(lands.body).toBe(front);
        hit++;
      }
    }
    expect(hit).toBeGreaterThan(4);
  });

  test('shot spreads to those beside, and one bullet does not', () => {
    const struck = (id: ThingId): number => {
      let most = 0;
      for (let seed = 0; seed < 8; seed++) {
        const { scene, fight, told, play } = range([strayAt(0, at(7, 60), 1, 0), strayAt(1, at(7, 60.55), 1, 0), strayAt(2, at(7, 59.45), 1, 0)], full(id), seed);
        play(0.05);
        fight.send(scene.crowd.bodies.find((b) => Math.abs(b.at.z - 60) < 0.2) ?? null);
        play(4, () => kinds(told).includes('fires'));
        most = Math.max(most, new Set(told.flatMap((o) => (o.what === 'lands' ? [o.body] : []))).size);
      }
      return most;
    };
    expect(struck('shotgun')).toBeGreaterThan(1);
    expect(struck('pistol')).toBe(1);
  });
});
