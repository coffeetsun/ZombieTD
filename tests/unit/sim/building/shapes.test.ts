import { describe, expect, test } from 'vitest';
import type { Building } from '../../../../src/sim/place/shape.ts';
import { shutOff } from '../../../helpers/floors.ts';
import { square } from '../../../helpers/places.ts';
import { beside, built, fullOn, planOn, RING } from '../../../helpers/work.ts';

/** Outlines of the kind the map is full of, that none of the rules was made for. */
const TEE = [0, 0, 60, 0, 60, 14, 37, 14, 37, 40, 23, 40, 23, 14, 0, 14];
const PLUS = [18, 0, 32, 0, 32, 18, 50, 18, 50, 32, 32, 32, 32, 50, 18, 50, 18, 32, 0, 32, 0, 18, 18, 18];
const ZIG = [0, 0, 30, 0, 30, 12, 60, 12, 60, 30, 20, 30, 20, 18, 0, 18];
const SHAPES: Record<string, number[] | number[][]> = { tee: TEE, plus: PLUS, zig: ZIG, ring: RING as number[][], tower: square(0, 0, 17.5, 17.5), deep: square(0, 0, 50, 40) };
const KINDS: Building['kind'][] = ['office', 'school', 'hotel', 'mall'];

describe('awkward buildings', () => {
  for (const kind of KINDS) test(`no room of a ${kind} has an end that nobody can walk to`, () => {
    const off = Object.entries(SHAPES).flatMap(([shape, ring]) => [1, 2].flatMap((seed) => {
      const f = built(kind, ring, 6, seed);
      return [0, 1, 2].flatMap((floor) => shutOff(planOn(f, floor, seed), f).map((o) => `${shape}, seed ${seed}, floor ${floor}: ${o}`));
    }));
    expect(off).toEqual([]);
  }, 60_000);

  test('no large room is left empty because of how it is shaped', () => {
    const empty = [1, 2].flatMap((seed) => {
      const f = built('office', RING as number[][], 7, seed);
      return [3, 6].flatMap((floor) => {
        const { plan, placed, patterns } = fullOn(f, floor, seed);
        return plan.rooms.filter((r) => r.area > 14 && patterns.has(r.id) && !placed.some((p) => p.room === r.id)).map((r) => `seed ${seed}, floor ${floor}: ${r.use} of ${r.area.toFixed(0)} m²`);
      });
    });
    expect(empty).toEqual([]);
  }, 60_000);

  const OPEN = new Set(['corridor', 'core', 'lift', 'food-court', 'school-hall', 'hall']);
  for (const kind of ['school', 'mall'] as const) test(`every stair of a ${kind} is found without going through a room`, () => {
    const apart = Object.entries({ tee: TEE, plus: PLUS, zig: ZIG }).flatMap(([shape, ring]) => [1, 2, 3].flatMap((seed) => {
      const f = built(kind, ring, 4, seed);
      return [1, 2, 3].flatMap((floor) => {
        const p = planOn(f, floor, seed);
        const stairs = p.rooms.filter((r) => r.use === 'core').map((r) => r.id);
        const seen = new Set(stairs.slice(0, 1));
        for (const id of seen) for (const o of beside(p, id)) if (OPEN.has(o.use)) seen.add(o.id);
        return stairs.every((id) => seen.has(id)) ? [] : [`${shape}, seed ${seed}, floor ${floor}`];
      });
    }));
    expect(apart).toEqual([]);
  }, 60_000);
});
