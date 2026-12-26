import { describe, expect, test } from 'vitest';
import { runAll } from '../../../../src/core/steps.ts';
import { furnish } from '../../../../src/sim/building/furnish.ts';
import { House } from '../../../../src/sim/building/house.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { frameIn } from '../../../helpers/city.ts';
import { placeOf } from '../../../helpers/places.ts';
import { columnFlaws } from '../../../helpers/furniture.ts';

const frame = frameIn('marina-bay-sands', placeOf('marina-bay-sands').buildings.findIndex((b) => b.kind === 'parking')) as NonNullable<ReturnType<typeof frameIn>>;
const plan = new House(frame, 1).floor(1) as FloorPlan;
const deck = (version: number) => runAll(furnish({ ...plan, version }, frame, 1));

describe('columns of a parking deck', () => {
  test('stand between two bays in a gap of their own, clear of every car', () => {
    const things = deck(plan.version);
    expect(things.filter((t) => t.piece === 'column-deck').length).toBeGreaterThan(20);
    expect(columnFlaws(things)).toEqual([]);
  });

  test('but a deck that somebody stood on before stays as it was, with bay beside bay', () => {
    const bays = deck(1).filter((t) => t.piece === 'bay-lines');
    expect(bays.length).toBeGreaterThan(deck(plan.version).filter((t) => t.piece === 'bay-lines').length);
    const apart = bays.map((a) => Math.min(...bays.filter((b) => b !== a && Math.abs(b.turn - a.turn) < 0.01).map((b) => Math.hypot(a.x - b.x, a.z - b.z))));
    expect(apart.filter((d) => Math.abs(d - 2.5) < 0.02).length).toBeGreaterThan(bays.length * 0.95);
  });
});
