import { describe, expect, test } from 'vitest';
import { createRng } from '../../../../src/core/rng.ts';
import { costOf, fallFrom, slipsOf } from '../../../../src/sim/climb/cost.ts';

const WELL = { load: 0, arms: 0, stamina: 1, winded: false };
const falls = (metres: number) => Array.from({ length: 400 }, (_, i) => fallFrom(metres, createRng(i)));
const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / list.length;

describe('what climbing costs', () => {
  test('up a rope is slow and takes breath, down it is quick', () => {
    const [up, down] = [costOf('rope', true, WELL), costOf('rope', false, WELL)];
    expect(down.pace).toBeGreaterThan(up.pace * 2);
    expect(up.takes).toBeGreaterThan(down.takes * 4);
    // Rested and with nothing on them somebody gets up three floors, and not five.
    expect(up.takes * 9).toBeLessThan(0.7);
    expect(up.takes * 17).toBeGreaterThan(1);
  });

  test('a load and hurt arms make it slower and dearer, on a rope more than on a ladder', () => {
    for (const kind of ['rope', 'ladder'] as const) for (const more of [{ load: 15_000 }, { arms: 0.8 }]) {
      const [light, hard] = [costOf(kind, true, WELL), costOf(kind, true, { ...WELL, ...more })];
      expect(hard.pace).toBeLessThan(light.pace);
      expect(hard.takes).toBeGreaterThan(light.takes * 1.2);
    }
    expect(costOf('rope', true, { load: 0, arms: 0.8 }).takes / costOf('rope', true, WELL).takes).toBeGreaterThan(costOf('ladder', true, { load: 0, arms: 0.8 }).takes / costOf('ladder', true, WELL).takes);
  });

  test('nobody slips who has breath and whole arms, and soon whoever has none left on a rope', () => {
    for (const kind of ['sill', 'ladder', 'rope', 'over'] as const) expect(slipsOf(kind, WELL)).toBe(0);
    const spent = { ...WELL, stamina: 0, winded: true };
    expect(slipsOf('rope', spent)).toBeGreaterThan(slipsOf('ladder', spent) * 5);
    expect(slipsOf('over', spent)).toBe(0);
  });
});

describe('a fall', () => {
  test('from a sill it is nothing, from the first floor it hurts, and from the third nobody gets up', () => {
    expect(falls(1.2).every((f) => f.takes === 0 && f.wounds.length === 0)).toBe(true);
    expect(mean(falls(3.4).map((f) => f.wounds.length))).toBeGreaterThan(1);
    expect(mean(falls(3.4).map((f) => f.takes))).toBeLessThan(0.2);
    expect(mean(falls(6).map((f) => f.takes))).toBeGreaterThan(0.35);
    expect(falls(12).every((f) => f.takes > 0.9)).toBe(true);
  });

  test('bones break from higher up, and no place is hurt twice by one fall', () => {
    const broken = (m: number): number => mean(falls(m).map((f) => (f.wounds.some((w) => w.kind === 'break') ? 1 : 0)));
    expect(broken(3)).toBe(0);
    expect(broken(7)).toBeGreaterThan(broken(4.5));
    for (const { wounds } of falls(8)) expect(new Set(wounds.map((w) => w.place)).size).toBe(wounds.length);
  });

  test('the same luck gives the same fall', () => expect(fallFrom(5, createRng(3))).toEqual(fallFrom(5, createRng(3))));
});
