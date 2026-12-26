import { describe, expect, test } from 'vitest';
import { contains } from '../../../../src/core/poly.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { planFloor } from '../../../../src/sim/building/rules/index.ts';
import type { FloorPlan } from '../../../../src/sim/building/plan.ts';
import { horizonOf, sunOn, sunspotSteps } from '../../../../src/sim/building/sunspots.ts';
import { windowsOf } from '../../../../src/sim/building/windows.ts';
import { frameIn } from '../../../helpers/city.ts';
import { placeOf } from '../../../helpers/places.ts';

/** A window two metres wide in a wall along x, with the room south of it (z grows that way), from 1 to 2 m over the floor. */
const PANE = { ax: 0, az: 0, bx: 2, bz: 0, low: 1, high: 2, horizon: 0 };
const sun = (azimuth: number, elevation: number): [number, number, number] => {
  const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180];
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
};

describe('the sun on a floor', () => {
  test('falls through a window, as far in as the sun is low, and never through the wall beside it', () => {
    // From the north at 45 degrees: a pane from 1 to 2 m up lights the floor from 1 to 2 m in.
    expect(sunOn(PANE, 1, 1.5, sun(0, 45))).toBe(true);
    expect(sunOn(PANE, 1, 0.8, sun(0, 45))).toBe(false);
    expect(sunOn(PANE, 1, 2.2, sun(0, 45))).toBe(false);
    expect(sunOn(PANE, 2.5, 1.5, sun(0, 45))).toBe(false);
    expect(sunOn(PANE, 1, 3, sun(0, 27))).toBe(true);
  });

  test('is not there when the sun is on the other side of the house, down, or behind what stands across the street', () => {
    expect(sunOn(PANE, 1, 1.5, sun(180, 45))).toBe(false);
    expect(sunOn(PANE, 1, 1.5, sun(0, -10))).toBe(false);
    expect(sunOn({ ...PANE, horizon: 1.2 }, 1, 1.5, sun(0, 45))).toBe(false);
    expect(sunOn({ ...PANE, horizon: 0.8 }, 1, 1.5, sun(0, 45))).toBe(true);
  });

  test('moves over the floor from morning to evening', () => {
    expect(sunOn(PANE, 2.4, 1.2, sun(-45, 45))).toBe(true);
    expect(sunOn(PANE, -0.4, 1.2, sun(45, 45))).toBe(true);
  });

  test('a house across the street hides the sun until it stands higher', () => {
    const place = placeOf('shibuya-crossing');
    const all = place.buildings.map((_, i) => i).slice(0, 60).flatMap((i) => {
      const frame = frameIn('shibuya-crossing', i);
      const plan = frame && planFloor(frame, 0, 1);
      return frame && plan ? windowsOf(frame, plan).slice(0, 4).map((g) => horizonOf(place, i, g, 0)) : [];
    });
    expect(all.filter((h) => h > 0.5).length).toBeGreaterThan(all.length * 0.3);
    expect(all.every((h) => h >= 0 && Number.isFinite(h))).toBe(true);
  });

  test('is laid out only on the floor of the room behind the window', () => {
    for (const [name, i] of [['levittown', 12], ['harvard-yard', 5], ['toa-payoh', 32]] as const) {
      const frame = frameIn(name, i);
      const plan = frame && (planFloor(frame, 1, 1) ?? planFloor(frame, 0, 1));
      if (!frame || !plan) throw new Error(name);
      const glass = windowsOf(frame, plan);
      const { at, room, indexes } = runAll(sunspotSteps(placeOf(name), frame, plan as FloorPlan, glass));
      expect(indexes.length, name).toBeGreaterThan(0);
      for (let t = 0; t < indexes.length; t += 3) {
        const [a, b, c] = [indexes[t], indexes[t + 1], indexes[t + 2]] as [number, number, number];
        const mid = (k: 0 | 1): number => ((at[a * 2 + k] as number) + (at[b * 2 + k] as number) + (at[c * 2 + k] as number)) / 3;
        const r = plan.rooms[room[a] as number];
        expect(contains([r?.ring ?? []], mid(0), mid(1)), `${name} room ${room[a]}`).toBe(true);
      }
    }
  });
});
