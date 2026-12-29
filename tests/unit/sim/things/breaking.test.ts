import { describe, expect, test } from 'vitest';
import { BOX_BREAKS, DOOR_BREAKS, LOCKS, type LockKind, PICKS } from '../../../../src/content/locks.ts';
import { HOLDS } from '../../../../src/content/holds.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { goesAt, keyFor, pickChance, pickFrom, pickPractice, pickSeconds, secondsFor, tryPick, wornBy } from '../../../../src/sim/things/breaking.ts';
import { buildingKey, homeKey, readKey, turns, unitKey } from '../../../../src/sim/things/keys.ts';
import type { Stack } from '../../../../src/sim/things/stack.ts';

const own = (...ids: Stack['id'][]): Stack[] => ids.map((id) => ({ id, n: 1 }));

describe('keys', () => {
  const [home, other, shop, all] = [homeKey('b1', 3, 2), homeKey('b1', 3, 4), unitKey('b1', 0, 7), buildingKey('b1')];
  test('a key opens its own home and the way in that all share, and nobody else\'s', () => {
    const key = { id: 'house-key', k: home } as const;
    expect(turns(key, 'key', home)).toBe(true);
    expect(turns(key, 'key', other)).toBe(false);
    expect(turns(key, 'key', all, true)).toBe(true);
    expect(turns(key, 'key', all)).toBe(false);
    expect(turns(key, 'key', buildingKey('b2'), true)).toBe(false);
  });
  test('the bunch of a building opens its shops and stores but no home, with the small locks as well', () => {
    const bunch = { id: 'key-ring', k: all } as const;
    expect([turns(bunch, 'key', all), turns(bunch, 'key', shop), turns(bunch, 'small', shop), turns(bunch, 'key', home), turns(bunch, 'card', all)]).toEqual([true, true, true, false, false]);
  });
  test('one that nobody knows opens nothing', () => {
    expect(turns({ id: 'house-key' }, 'key', home)).toBe(false);
    expect(readKey(undefined)).toBeNull();
    expect(readKey(home)).toEqual({ of: 'home', building: 'b1', floor: 3, nth: 2 });
  });
  test('a card wants power', () => {
    const list: Stack[] = [{ id: 'key-card', n: 1, k: all }];
    expect([keyFor(list, 'card', all, false, true), keyFor(list, 'card', all, false, false)]).toEqual([0, -1]);
  });
});

describe('picking', () => {
  test('proper picks are found before a wire, and a bathroom takes a coin', () => {
    expect(pickFrom(own('apple', 'wire-coil', 'lock-picks'), 'home')?.at).toBe(2);
    expect(pickFrom(own('apple'), 'home')).toBeNull();
    expect(pickFrom([], 'privacy')).toMatchObject({ at: -1 });
    expect(pickFrom(own('lock-picks'), 'safe')).toBeNull();
    expect(pickFrom(own('lock-picks'), 'card')).toBeNull();
  });
  test('practice makes it surer and faster, and patience helps', () => {
    for (const lock of ['room', 'home', 'street', 'cell'] as const) {
      expect(pickChance(lock, 1, 1)).toBeGreaterThan(pickChance(lock, 1, 0) * 1.8);
      expect(pickChance(lock, 1, 0, 5)).toBeGreaterThan(pickChance(lock, 1, 0));
      expect(pickSeconds(lock, 1)).toBeLessThan(pickSeconds(lock, 0) * 0.7);
      expect(pickChance(lock, PICKS['wire-coil']?.good ?? 0, 0)).toBeLessThan(pickChance(lock, 1, 0) * 0.5);
    }
    let skill = 0;
    for (let n = 0; n < 30; n++) skill = pickPractice(skill, n % 4 === 0);
    expect(skill).toBeGreaterThan(0.3);
    expect(skill).toBeLessThan(0.8);
  });
  /** Seconds until a lock opens for somebody, with one tool after another when they break, in the middle of many. */
  const opened = (lock: LockKind, id: Stack['id'], skill: number): { seconds: number; broke: number } => {
    const tool = PICKS[id] as { good: number; breaks: number };
    const all = Array.from({ length: 400 }, (_, seed) => {
      const luck = createRng(seed).fork('pick');
      let [seconds, broke] = [0, 0];
      for (let n = 0; n < 200; n++) {
        seconds += pickSeconds(lock, skill);
        const { opens, breaks } = tryPick(lock, tool, skill, n, luck.fork(n));
        if (breaks) broke++;
        if (opens) break;
      }
      return { seconds, broke };
    });
    return { seconds: all.map((a) => a.seconds).sort((a, b) => a - b)[200] as number, broke: all.reduce((s, a) => s + a.broke, 0) / all.length };
  };
  test('the front door of a home takes a beginner half a minute with picks, and with a wire far longer, which breaks on the way', () => {
    const [picks, wire, skilled] = [opened('home', 'lock-picks', 0), opened('home', 'wire-coil', 0), opened('home', 'lock-picks', 0.8)];
    expect(picks.seconds).toBeGreaterThan(15);
    expect(picks.seconds).toBeLessThan(60);
    expect(wire.seconds).toBeGreaterThan(picks.seconds * 1.5);
    expect(wire.broke).toBeGreaterThan(0.4);
    expect(skilled.seconds).toBeLessThan(picks.seconds * 0.5);
  });
});

describe('forcing', () => {
  const how = (list: Stack[], held = -1, kind: keyof typeof DOOR_BREAKS = 'house', lock: LockKind = 'home') => Object.fromEntries(goesAt(DOOR_BREAKS[kind], lock, list, held, 1).map((g) => [g.how, Math.round(secondsFor(g))]));
  test('a crowbar is quicker than a bat, and a bat than a shoulder', () => {
    const ways = how([...own('crowbar'), ...own('baseball-bat')], 1);
    expect(ways.pry).toBeLessThan(ways.blow as number);
    expect(ways.blow).toBeLessThan(ways.body as number);
    expect(how([]).body).toBeGreaterThan(15);
    expect(how([]).body).toBeLessThan(60);
  });
  test('steel, bars and shutters take tools, and a padlock is cut', () => {
    expect(how([], -1, 'steel', 'steel')).toEqual({});
    expect(how([], -1, 'bars', 'cell')).toEqual({});
    expect(how(own('crowbar'), -1, 'bars', 'cell').pry).toBeGreaterThan(20);
    expect(how(own('bolt-cutters'), -1, 'shutter', 'shutter').cut).toBeLessThan(10);
    expect(goesAt(BOX_BREAKS.safe, 'safe', own('baseball-bat'), 0, 1)).toEqual([]);
    const safe = goesAt(BOX_BREAKS.safe, 'safe', own('crowbar'), 0, 1);
    expect(secondsFor(safe[0] as (typeof safe)[number])).toBeGreaterThan(80);
  });
  test('whoever is hurt takes longer', () => {
    const [well, hurt] = [1, 0.3].map((arms) => secondsFor(goesAt(DOOR_BREAKS.house, 'home', [], -1, arms)[0] as { does: number; seconds: number }));
    expect(hurt).toBeGreaterThan((well as number) * 1.4);
  });
  test('a lever wears, and one that is no lever breaks', () => {
    let s: Stack | null = { id: 'screwdriver', n: 1 };
    let goes = 0;
    while (s) [s, goes] = [wornBy(s, 24), goes + 1];
    expect(goes).toBe(24);
  });
  test('every kind of door and of lock has its line', () => {
    expect(Object.keys(DOOR_BREAKS).sort()).toEqual(Object.keys(HOLDS).sort());
    // Whatever nobody opens by hand or with a pick has something that breaks it.
    for (const [kind, b] of Object.entries({ ...DOOR_BREAKS, ...BOX_BREAKS })) expect(b.pry ?? 0, kind).toBeGreaterThan(0);
    expect(Object.entries(LOCKS).filter(([, l]) => l.pick === null).map(([kind]) => kind).sort()).toEqual(['card', 'fixed', 'grille', 'latch', 'safe']);
  });
});
