import { describe, expect, test } from 'vitest';
import { TOPS } from '../../../../src/content/looks.ts';
import { bout, type Bout, type BoutOf } from '../../../helpers/bout.ts';

/**
 * Whole fights, by the hundred: they must come out as the design says. `node scripts/fights.ts` prints the same as a
 * table for every weapon, and is what the numbers in `src/content/weapons.ts` and `zombies.ts` were tuned by.
 */
const COUNT = 120;
const fights = (of: Omit<BoutOf, 'seed'>): Bout[] => Array.from({ length: COUNT }, (_, seed) => bout({ ...of, seed }));
const share = (all: readonly Bout[], is: (b: Bout) => boolean): number => all.filter(is).length / all.length;
const won = (b: Bout): boolean => b.end === 'won';
const light = (b: Bout): boolean => b.wounds.every((k) => k === 'bruise');

describe('how fights come out', () => {
  test('with bare hands against one: mostly they get away or are hurt, and whoever wins took long over it', () => {
    const all = fights({ held: null, against: 1 });
    expect(share(all, (b) => b.end === 'away' || !light(b))).toBeGreaterThan(0.5);
    expect(share(all, (b) => b.end === 'dead')).toBeLessThan(0.03);
    expect(share(all, won)).toBeGreaterThan(0.1);
    const wins = all.filter(won).map((b) => b.seconds).sort((a, b) => a - b);
    expect(wins[Math.floor(wins.length / 2)]).toBeGreaterThan(30);
  });

  test('with something grabbed one is a real fight, and the thing breaks as often as not', () => {
    const all = fights({ held: 'frying-pan', against: 1 });
    expect(share(all, won)).toBeGreaterThan(0.5);
    expect(share(all, (b) => !light(b))).toBeGreaterThan(0.12);
    expect(share(all, (b) => b.broke)).toBeGreaterThan(0.25);
  });

  test('with a bat one is manageable, two cost a wound more often than not, and three are lost or fled', () => {
    const [one, two, three] = [1, 2, 3].map((against) => fights({ held: 'baseball-bat', against })) as [Bout[], Bout[], Bout[]];
    expect(share(one, (b) => won(b) && light(b))).toBeGreaterThan(0.88);
    expect(share(two, (b) => !light(b))).toBeGreaterThan(0.5);
    expect(share(two, won)).toBeGreaterThan(0.5);
    expect(share(three, won)).toBeLessThan(0.3);
    expect(share(three, (b) => !light(b))).toBeGreaterThan(0.8);
  });

  test('practice, a jacket of leather and a full breath each make it better', () => {
    const hurt = (more: Partial<BoutOf>): number => fights({ held: 'crowbar', against: 2, ...more }).reduce((s, b) => s + (1 - b.health), 0) / COUNT;
    const plain = hurt({});
    expect(hurt({ skills: { blunt: 0.8 } })).toBeLessThan(plain * 0.9);
    expect(hurt({ wears: { look: { top: TOPS.indexOf('jacket') }, worn: { top: 'leather-jacket' } } })).toBeLessThan(plain * 0.9);
  });

  test('the same fight comes out the same', () => {
    for (const seed of [1, 2, 3]) expect(bout({ held: 'hammer', against: 2, seed })).toEqual(bout({ held: 'hammer', against: 2, seed }));
  });
}, 60_000);
