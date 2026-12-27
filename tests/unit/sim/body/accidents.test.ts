import { describe, expect, test } from 'vitest';
import { FALLS_ON_STAIRS, GLASS } from '../../../../src/content/wounds.ts';
import { type Accident, Accidents, type Going } from '../../../../src/sim/body/accidents.ts';

const GOES: Going = { metres: 0.1, how: 'walks', stair: null, breath: 1, winded: false, worn: false, limps: false, glass: () => false, pane: null, guard: () => 0 };
/** What comes of so many metres, each of so many people. */
const over = (metres: number, how: Partial<Going>, people = 300): Accident[] =>
  Array.from({ length: people }, (_, seed) => {
    const luck = new Accidents(seed);
    return Array.from({ length: Math.round(metres / 0.1) }, () => luck.step({ ...GOES, ...how })).filter((a) => a !== null);
  }).flat();

describe('glass underfoot', () => {
  const on = { glass: () => true };
  test('cuts whoever runs over it more than whoever walks, and hardly anybody who goes carefully', () => {
    const [runs, walks, creeps] = (['runs', 'walks', 'creeps'] as const).map((how) => over(7, { ...on, how }).length) as [number, number, number];
    expect(runs).toBeGreaterThan(walks * 2);
    expect(walks).toBeGreaterThan(creeps * 2);
    expect(over(7, {}).length).toBe(0);
  });

  test('it cuts feet, sometimes deep, and good boots turn nearly all of it', () => {
    const all = over(14, { ...on, how: 'runs' });
    expect(all.every((a) => a.what === 'glass' && a.wounds.length === 1)).toBe(true);
    const wounds = all.flatMap((a) => a.wounds);
    expect(new Set(wounds.map((w) => w.place))).toEqual(new Set(['foot-left', 'foot-right']));
    expect(new Set(wounds.map((w) => w.kind))).toEqual(new Set(['cut', 'deep']));
    expect(wounds.filter((w) => w.kind === 'deep').length).toBeLessThan(wounds.length / 3);
    expect(over(14, { ...on, how: 'runs', guard: () => 0.96 }).length).toBeLessThan(all.length * 0.12);
  });

  test('how many frames a way takes changes nothing', () => {
    const count = (metres: number): number => Array.from({ length: 200 }, (_, seed) => {
      const luck = new Accidents(seed);
      return Array.from({ length: Math.round(9 / metres) }, () => luck.step({ ...GOES, ...on, metres, how: 'runs' })).filter(Boolean).length;
    }).reduce((a, b) => a + b, 0);
    expect(count(0.03)).toBe(count(0.3));
    expect(new Accidents(3).step({ ...GOES, ...on, metres: 0 })).toBeNull();
  });
});

test('the edges of a broken pane cut whoever goes through it once for each time, on hands and arms more than elsewhere', () => {
  const through = (how: Going['how']): Accident[] => Array.from({ length: 2000 }, (_, seed) => {
    const luck = new Accidents(seed);
    // Many frames in one doorway are one time.
    return Array.from({ length: 20 }, () => luck.step({ ...GOES, metres: 0.02, how, pane: 'door' }));
  }).flat().filter((a) => a !== null);
  const [runs, walks] = [through('runs'), through('walks')];
  expect(runs.length / 2000).toBeGreaterThan(GLASS.pane.runs * 0.7);
  expect(runs.length / 2000).toBeLessThan(GLASS.pane.runs * 1.3);
  expect(walks.length).toBeLessThan(runs.length / 2);
  const arms = runs.flatMap((a) => a.wounds).filter((w) => w.place.startsWith('arm') || w.place.startsWith('hand'));
  expect(arms.length).toBeGreaterThan(runs.length / 2);
});

describe('on stairs', () => {
  const FLOOR = 8;
  const share = (how: Partial<Going>): number => over(FLOOR, { stair: 'up', ...how }, 3000).filter((a) => a.what === 'stairs').length / 3000;
  test('nobody falls who has breath and has slept, however they go', () => {
    for (const how of ['creeps', 'walks', 'runs'] as const) expect(share({ how, stair: 'down' })).toBe(0);
  });

  test('whoever runs with hardly any breath, is out of it, or has not slept for days may fall, and sooner on the way down', () => {
    const tired = { how: 'runs', breath: FALLS_ON_STAIRS.breath / 2 } as const;
    expect(share(tired)).toBeGreaterThan(0.05);
    expect(share(tired)).toBeLessThan(0.3);
    expect(share({ ...tired, stair: 'down' })).toBeGreaterThan(share(tired) * 1.2);
    expect(share({ winded: true, breath: 0.1 })).toBeGreaterThan(0.01);
    expect(share({ worn: true })).toBeGreaterThan(0.01);
    expect(share({ worn: true })).toBeLessThan(share(tired));
    // On the level nobody does.
    expect(over(40, { ...tired, worn: true, winded: true }).length).toBe(0);
  });

  test('a fall sprains more often than anything else, never breaks a bone, and one that is shoved about up there falls more often', () => {
    const falls = Array.from({ length: 3000 }, (_, seed) => new Accidents(seed).shaken()).filter((a) => a !== null);
    expect(falls.length / 3000).toBeCloseTo(FALLS_ON_STAIRS.shaken, 1);
    const kinds = Map.groupBy(falls.flatMap((a) => a.wounds), (w) => w.kind);
    expect(kinds.get('sprain')?.length).toBeGreaterThan(kinds.get('bruise')?.length ?? 0);
    expect(kinds.get('cut')?.length).toBeGreaterThan(0);
    expect(kinds.has('break')).toBe(false);
    expect(falls.every((a) => a.wounds.every((w) => w.deep >= 0 && w.deep <= 1 && w.luck.length === 2))).toBe(true);
  });
});
