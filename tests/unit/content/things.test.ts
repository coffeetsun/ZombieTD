import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { BOTTOMS, CARRIED, CLOTH_COLOURS, MARKS, SHOES, TOPS } from '../../../src/content/looks.ts';
import { GOODS } from '../../../src/content/goods.ts';
import { THING_WORDS } from '../../../src/content/strings/things.ts';
import { isThing, type Subject, SUBJECTS, subjectOf, THING_IDS, THINGS } from '../../../src/content/things.ts';
import { PICTURES } from '../../../src/content/thingPictures.ts';
import { TAGS } from '../../../src/content/things/kit.ts';

/** The owner's image agent draws by this list, and saves name things by it. */
const brief = readFileSync('docs/art/things-brief.md', 'utf8').split('## The lists')[1] as string;
const listed = [...brief.matchAll(/^- ([a-z0-9-]+):/gm)].map((m) => m[1] as string);
const HEADS: Record<string, Subject> = { 'Food that keeps': 'food', 'Fresh food': 'fresh', Drink: 'drink', 'Medicine and washing': 'medicine', Tools: 'tools', Weapons: 'weapons', Clothes: 'clothes', Bags: 'bags', 'Light and power': 'power', Fuel: 'fuel', 'Things to trade': 'trade', Keys: 'keys', 'Things with a story': 'stories', 'About the home': 'household' };

describe('things', () => {
  test('are those of the brief for their pictures, no more and no fewer', () => {
    expect(listed).toHaveLength(349);
    expect([...THING_IDS].sort()).toEqual([...listed].sort());
  });

  test('each is under the subject that the brief has it under', () => {
    for (const part of brief.split('\n### ').slice(1)) {
      const subject = HEADS[part.split('\n')[0] as string] as Subject;
      expect(subject, part.slice(0, 30)).toBeDefined();
      const ids = [...part.matchAll(/^- ([a-z0-9-]+):/gm)].map((m) => m[1] as string);
      expect(Object.keys(SUBJECTS[subject]).sort()).toEqual(ids.sort());
      for (const id of ids) if (isThing(id)) expect(subjectOf(id)).toBe(subject);
    }
  });

  test.each(THING_IDS)('%s has a weight, a bulk, a pile, a name, a line and a picture', (id) => {
    const t = THINGS[id];
    expect(t.weight).toBeGreaterThan(0);
    expect(t.weight).toBeLessThan(30_000);
    expect(t.bulk).toBeGreaterThan(0);
    // Nothing is lighter than cork or heavier than lead.
    expect(t.weight / 1000 / t.bulk, 'kilograms a litre').toBeGreaterThan(0.03);
    expect(t.weight / 1000 / t.bulk, 'kilograms a litre').toBeLessThan(6);
    expect(Number.isInteger(t.pile) && t.pile >= 1).toBe(true);
    expect(GOODS).toContain(t.goods);
    for (const tag of t.tags) expect(TAGS).toContain(tag);
    if (t.keeps !== null) expect(t.keeps).toBeGreaterThan(0);
    const [name, line] = THING_WORDS[id];
    expect(name.trim().length).toBeGreaterThan(0);
    expect(line.trim().length).toBeGreaterThan(3);
    expect(PICTURES[id]).toBeDefined();
  });

  test('no two have the same name', () => {
    const names = THING_IDS.map((id) => THING_WORDS[id][0]);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  test('garments are ones that the drawn person has, and bags show something they can carry', () => {
    const lists = { top: TOPS, bottom: BOTTOMS, shoes: SHOES, head: MARKS, eyes: MARKS, mouth: MARKS } as const;
    for (const id of THING_IDS) {
      const { garment, bag, tags } = THINGS[id];
      expect(garment !== undefined, id).toBe(tags.includes('wear'));
      for (const style of garment?.styles ?? []) expect(lists[garment?.slot ?? 'top'], id).toContain(style);
      for (const colour of garment?.colours ?? []) expect(CLOTH_COLOURS[colour], id).toBeDefined();
      if (bag) {
        expect(CARRIED, id).toContain(bag.shows);
        expect(bag.holds).toBeGreaterThan(0);
      }
    }
  });

  test('whatever somebody can look like is some garment', () => {
    const styles = THING_IDS.flatMap((id) => THINGS[id].garment?.styles ?? []);
    for (const style of [...TOPS, ...BOTTOMS, ...SHOES, 'cap', 'glasses', 'mask']) expect(styles).toContain(style);
  });

  test('none was taken out since saves have named them', () => {
    // A copy of the list as it was first shipped. Things may be added here, never removed.
    const shipped = readFileSync('tests/unit/content/shipped-things.txt', 'utf8').trim().split(/\s+/);
    expect(shipped.length).toBeGreaterThanOrEqual(349);
    for (const id of shipped) expect(isThing(id), id).toBe(true);
  });
});
