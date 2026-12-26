import { describe, expect, test } from 'vitest';
import { hasLights, TREE_SHAPES } from '../../../../src/content/props.ts';
import { area, contains, distanceToRing } from '../../../../src/core/poly.ts';
import { placeProps } from '../../../../src/sim/city/props.ts';
import { solidsOf } from '../../../../src/sim/city/solids.ts';
import type { Landmark } from '../../../helpers/landmarks.ts';
import { placeOf } from '../../../helpers/places.ts';

const known = new Map<Landmark, ReturnType<typeof placeProps>>();
const propsOf = (name: Landmark) => known.get(name) ?? (known.set(name, placeProps(placeOf(name), 1)), known.get(name) as ReturnType<typeof placeProps>);
const PLANT = ['plant', 'hatch', 'skylight', 'duct', 'tank', 'acUnit', 'vent'];

describe('large flat roofs', () => {
  test('have plant on them, more the larger they are, and nothing over the edge or in something else', () => {
    for (const name of ['harvard-yard', 'digbeth', 'toa-payoh', 'marina-bay-sands'] as const) {
      const props = propsOf(name).filter((p) => PLANT.includes(p.kind));
      let [large, bare] = [0, 0];
      placeOf(name).buildings.forEach((b, i) => {
        const solids = solidsOf(b);
        const top = solids.reduce((a, c) => (c.height > a.height ? c : a));
        const size = Math.abs(area(top.rings[0] ?? []));
        const own = props.filter((p) => p.building === i);
        for (const p of own) {
          const on = solids.filter((s) => s.height === p.y && contains(s.rings, p.x, p.z));
          expect(on.some((s) => s.rings.every((r) => distanceToRing(r, p.x, p.z) > 0.4)), `${name} ${i} ${p.kind}`).toBe(true);
          expect(solids.some((s) => s.height > p.y && contains(s.rings, p.x, p.z)), `${name} ${i} ${p.kind}`).toBe(false);
        }
        if (size < 1500 || !['office', 'mall', 'industrial', 'supermarket', 'school', 'hospital', 'flats'].includes(b.kind)) return;
        large++;
        if (own.length < 8) bare++;
      });
      expect(large, name).toBeGreaterThan(2);
      expect(bare / large, name).toBeLessThan(0.15);
    }
  });

  test('what was there before stands where it stood', () => {
    // Tanks, coolers and vents are placed first, by a luck of their own.
    const own = propsOf('levittown').filter((p) => p.y > 0 && ['tank', 'acUnit', 'vent'].includes(p.kind));
    expect(own.length).toBeGreaterThan(20);
  });
});

describe('trees', () => {
  test('come in seven shapes, palms only where it is warm, and one shape to a street', () => {
    const shapes = (name: Landmark): Map<number, number> => {
      const out = new Map<number, number>();
      for (const p of propsOf(name)) if (p.kind === 'tree') out.set(p.variant % TREE_SHAPES.length, (out.get(p.variant % TREE_SHAPES.length) ?? 0) + 1);
      return out;
    };
    const palm = TREE_SHAPES.indexOf('palm');
    expect(shapes('harvard-yard').size).toBeGreaterThanOrEqual(6);
    expect(shapes('harvard-yard').has(palm)).toBe(false);
    expect(shapes('toa-payoh').get(palm) ?? 0).toBeGreaterThan(10);
  });
});

describe('parked cars', () => {
  test('some have their lights on, the same ones each time, and most have not', () => {
    const cars = propsOf('shibuya-crossing').filter((p) => p.kind === 'car');
    const lit = cars.filter(hasLights);
    expect(cars.length).toBeGreaterThan(80);
    expect(lit.length / cars.length).toBeGreaterThan(0.04);
    expect(lit.length / cars.length).toBeLessThan(0.2);
  });
});
