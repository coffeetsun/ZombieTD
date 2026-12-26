import { describe, expect, test } from 'vitest';
import { HABITS, habitsIn } from '../../../../src/content/district.ts';
import { FURNITURE, pieceOf } from '../../../../src/content/furniture.ts';
import { PATTERNS } from '../../../../src/content/patterns.ts';
import { REGIONS } from '../../../../src/content/regions.ts';
import { OTHERS, TRACES } from '../../../../src/content/traces.ts';
import { ageOf } from '../../../../src/sim/building/age.ts';
import { livingOn, looksOf } from '../../../../src/sim/building/household.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { placeOf } from '../../../helpers/places.ts';
import { furnishedIn } from '../../../helpers/furnished.ts';

const agesIn = (name: Parameters<typeof placeOf>[0], kind?: string): number[] => {
  const place = placeOf(name);
  return place.buildings.flatMap((b, i) => (kind && b.kind !== kind ? [] : [ageOf(place, i, 1).years]));
};

describe('the age of a building', () => {
  test('is the same whenever it is asked, and does not hang on the place it has in the list', () => {
    const place = placeOf('levittown');
    const turned = { ...place, buildings: [...place.buildings].reverse() };
    for (const i of [0, 7, 40]) expect(ageOf(turned, place.buildings.length - 1 - i, 1)).toEqual(ageOf(place, i, 1));
  });

  test('there are new ones and old ones in every town, and what stands side by side is often as old', () => {
    for (const name of ['levittown', 'digbeth', 'toa-payoh'] as const) {
      const years = agesIn(name);
      expect(years.filter((y) => y < 15).length / years.length, name).toBeGreaterThan(0.06);
      expect(years.filter((y) => y > 40).length / years.length, name).toBeGreaterThan(0.12);
    }
    let [near, far, n] = [0, 0, 0];
    for (const name of ['levittown', 'digbeth', 'toa-payoh', 'shibuya-crossing', 'harvard-yard'] as const) {
      const place = placeOf(name);
      const at = place.buildings.map((b) => [b.rings[0]?.[0] ?? 0, b.rings[0]?.[1] ?? 0] as const);
      for (let i = 0; i < place.buildings.length; i += 3) {
        const own = ageOf(place, i, 1).years;
        const [x, z] = at[i] as readonly [number, number];
        const beside = at.findIndex(([a, b], k) => k !== i && Math.hypot(a - x, b - z) < 40);
        const away = at.findIndex(([a, b]) => Math.hypot(a - x, b - z) > 420);
        if (beside < 0 || away < 0) continue;
        near += Math.abs(ageOf(place, beside, 1).years - own);
        far += Math.abs(ageOf(place, away, 1).years - own);
        n++;
      }
    }
    expect(near / n).toBeLessThan((far / n) * 0.9);
  });

  test('a new one is clean: nothing in it is worn, mended or stained', () => {
    const place = placeOf('levittown');
    let clean = 0;
    for (let i = 0; i < place.buildings.length && clean < 12; i++) {
      const age = ageOf(place, i, 1);
      if (age.years >= 10 || place.buildings[i]?.kind !== 'house') continue;
      expect(age.wear).toBe(0);
      const found = furnishedIn('levittown', i, 0);
      if (!found) continue;
      const { plan, frame, placed } = found;
      for (const look of looksOf(plan, frame, 1, frame.kind)) expect(look.wear ?? 0).toBe(0);
      expect(placed.filter((p) => p.piece === 'chair-mended')).toEqual([]);
      clean++;
    }
    expect(clean).toBeGreaterThan(3);
  });

  test('an old one shows it, and somebody who has done up their flat in it does not', () => {
    const wears: number[] = [];
    const place = placeOf('toa-payoh');
    place.buildings.forEach((b, i) => {
      if (b.kind !== 'flats' || wears.length > 60 || ageOf(place, i, 1).years < 40) return;
      const found = furnishedIn('toa-payoh', i, 1);
      if (found) wears.push(...livingOn(found.plan, found.frame, 1).map((l) => l.people.wear));
    });
    expect(wears.length).toBeGreaterThan(20);
    expect(wears.filter((w) => w > 0.35).length / wears.length).toBeGreaterThan(0.4);
    expect(wears.filter((w) => w < 0.2).length / wears.length).toBeGreaterThan(0.08);
  });
});

describe('what a part of the world does at home', () => {
  test('nowhere does everybody do the same, nor does anywhere have only one habit', () => {
    for (const region of REGIONS) {
      const shares = Object.values(HABITS[region]);
      for (const share of shares) {
        expect(share, region).toBeGreaterThanOrEqual(0);
        expect(share, region).toBeLessThanOrEqual(0.95);
      }
      expect(shares.filter((s) => s > 0.1).length, region).toBeGreaterThan(2);
      // No table makes a floor of cushions of a whole country.
      expect(HABITS[region].low, region).toBeLessThanOrEqual(0.4);
    }
  });

  test('a home has the same habits each time, and those of its region more often than others', () => {
    const count = (region: (typeof REGIONS)[number], habit: Parameters<ReturnType<typeof habitsIn>['has']>[0]): number => Array.from({ length: 400 }, (_, i) => habitsIn(region, (h) => ((i * 7919 + h.length * 104729 + h.charCodeAt(0) * 31) % 1000) / 1000)).filter((s) => s.has(habit)).length;
    expect(count('singapore', 'shoes')).toBeGreaterThan(count('latin-america', 'shoes') * 2);
    expect(count('europe', 'radiator')).toBeGreaterThan(count('singapore', 'radiator') + 200);
  });

  test('there are many ways to furnish a living room for somebody without any habit', () => {
    expect((PATTERNS.living ?? []).filter((p) => !p.habit).length).toBeGreaterThan(8);
  });
});

describe('what stands in for a thing', () => {
  test('takes just as much floor, is the same sort of thing and has its top as high', () => {
    for (const [id, others] of Object.entries(OTHERS)) for (const { piece } of others) {
      const [a, b] = [pieceOf(id), pieceOf(piece)];
      expect(b.size.slice(0, 2), `${id} and ${piece}`).toEqual(a.size.slice(0, 2));
      expect(b.size[2], `${id} and ${piece}`).toBe(a.size[2]);
      expect([b.is, b.top, b.hangs, b.stand], `${id} and ${piece}`).toEqual([a.is, a.top, a.hangs, a.stand]);
    }
  });

  test('all that is left somewhere is a piece, and what lies on tables is small', () => {
    for (const [role, list] of Object.entries(TRACES)) for (const t of list) {
      for (const id of [...(t.tops ?? []), ...(t.floor ?? []), ...(t.walls ?? []), ...(t.corners ?? []), ...(t.every ?? [])]) expect(id in FURNITURE, `${role}: ${id}`).toBe(true);
      for (const id of t.tops ?? []) expect(pieceOf(id).small, `${role}: ${id}`).toBe(true);
      for (const id of t.walls ?? []) expect(pieceOf(id).hangs, `${role}: ${id}`).toBeDefined();
    }
  });

  test('what lies on a floor lies there the same whenever it is furnished', () => {
    const [a, b] = [furnishedIn('levittown', 12, 0), furnishedIn('levittown', 12, 0)];
    expect(a?.placed).toEqual(b?.placed);
    expect((a?.plan as FloorPlan).rooms.length).toBeGreaterThan(1);
  });
});
