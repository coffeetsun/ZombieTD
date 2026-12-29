import { describe, expect, test } from 'vitest';
import type { Landmark } from './landmarks.ts';
import { SAMPLES, sweep, type Swept } from './sweep.ts';

/** At a crossroads in the fields, and between hotels and gardens, hardly anybody lives. */
const FEW_HOMES: ReadonlySet<Landmark> = new Set<Landmark>(['kansas-crossroads', 'marina-bay-sands']);
/** Outlines are what they are: a few houses are too narrow or too crooked for all of it. In the middle of Boston most are. */
const AWKWARD: Partial<Record<Landmark, number>> = { levittown: 0.03, 'marina-bay-sands': 0.2, 'sapporo-station': 0.2 };

/** The door of one shop at Jurong East is at the tip of an outline that ends in a point: half a metre behind it the building is over. */
const KNOWN: readonly string[] = ['69/0: door 4 opens nowhere'];

/** What must be so of every floor in one part of a landmark: see `sweep`. A file for each part, so that they run side by side. */
export function sweepTests(name: Landmark, group: 'homes' | 'others' | 'rest', part = 0, parts = 1): void {
  describe(`${name}, ${group} ${part + 1} of ${parts}`, () => {
    let swept: Swept | null = null;
    const all = (): Swept => (swept ??= sweep(name, group, part, parts));

    test('every floor can be walked', () => {
      const { floors, fell, wrong } = all().walked;
      expect(floors).toBeGreaterThan(0);
      expect(wrong.filter((w) => name !== 'jurong-east' || !KNOWN.includes(w))).toEqual([]);
      expect(fell).toBeLessThanOrEqual(Math.max(2, floors * 0.02));
      // An outline may be so crooked that an end of a room touches nothing it could have a door to, on each of its floors.
      expect(new Set(all().halves.map((h) => h.split('/')[0])).size, all().halves.join()).toBeLessThanOrEqual(1);
    }, 240_000);

    test('the stairs of a school are found without going through a classroom', () => {
      expect(all().schools.length, all().schools.join()).toBeLessThanOrEqual(2);
    }, 240_000);

    test('under a block that stands open one gets from every side to every stair, and nobody lives there', () => {
      expect(all().open.shut).toEqual([]);
      expect(all().open.lived).toEqual([]);
    }, 240_000);

    test('cars get to every deck right below ground, and nothing is in their way', () => {
      expect(all().decks).toEqual([]);
    }, 240_000);

    test('no floor is stored in where people work, learn, sleep or are ill', () => {
      expect(all().stores).toEqual([]);
    }, 240_000);

    test('every shop of a mall is on a concourse, and concourses lead to its stairs', () => {
      const { shops, away, floors: of, apart } = all().malls;
      if (of > 0) expect(shops / of).toBeGreaterThan(5);
      // Only on a ground floor, where it has the street before it.
      expect(away.every((a) => a.split(':')[0]?.endsWith('/0')), away.join('\n')).toBe(true);
      expect(away.length).toBeLessThanOrEqual(Math.max(1, shops * 0.005));
      // A ring that bends, or a building two streets long, is too much for straight ones.
      expect(new Set(apart.map((a) => a.split('/')[0])).size, apart.join()).toBeLessThanOrEqual(3);
    }, 240_000);

    test('with every door locked that may be, the street, every stair and every home are still open to bare hands and time', () => {
      expect(all().locks).toEqual([]);
    }, 240_000);

    if (group !== 'rest' && SAMPLES[name][group]) test('its rooms are furnished, and one can walk in them', () => {
      const { wrong, lack, rooms, floors } = all().furnished;
      expect(floors).toBeGreaterThan(name === 'kansas-crossroads' || (group === 'homes' && FEW_HOMES.has(name)) ? 0 : 5);
      expect(wrong).toEqual([]);
      expect(all().empty).toEqual([]);
      expect(all().alike).toEqual([]);
      // A few rooms are too narrow for what belongs in them. The same room on every floor of a tower is one.
      expect(new Set(lack.map((l) => l.replace(/floor -?\d+, /, ''))).size, lack.join('\n')).toBeLessThan(Math.max(2, rooms * 0.025));
    }, 240_000);

    if (group !== 'rest' && SAMPLES[name][group]) test('everything that holds something can be searched', () => {
      const { containers, wrong, shut } = all().contents;
      expect(containers).toBeGreaterThan(0);
      expect(wrong).toEqual([]);
      // A coat behind a door that has no floor before it, a shelf over a bed in a corner.
      expect(shut.length, shut.join('\n')).toBeLessThanOrEqual(Math.max(2, containers * 0.003));
    }, 240_000);

    const most = AWKWARD[name];
    if (group === 'homes' && part === 0 && most !== undefined) test('its houses are houses', () => {
      const { count, awkward } = all().houses;
      expect(count).toBeGreaterThan(0);
      expect(awkward.length / count, awkward.join('\n')).toBeLessThan(most);
    }, 240_000);

    if (group === 'homes' && SAMPLES[name].blocks) test('its blocks of flats are lived in, not stored in', () => {
      const b = all().blocks;
      expect(b.cutOff).toEqual([]);
      expect(b.lack).toEqual([]);
      expect(b.share.get('store') ?? 0).toBeLessThan(0.1);
      expect(b.largest.size, b.largest.where).toBeLessThanOrEqual(40);
      // On a wall against another building windows come by chance, floor by floor.
      expect(b.dark.length / b.homes, b.dark.join()).toBeLessThan(0.04);
      expect(b.fell).toBeLessThanOrEqual(Math.max(1, b.floors * 0.02));
    }, 240_000);
  });
}
