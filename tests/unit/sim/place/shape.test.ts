import { expect, test } from 'vitest';
import { KIND_TABLE, KINDS } from '../../../../src/content/kinds.ts';
import { S } from '../../../../src/content/strings/zh.ts';
import { PlaceSchema } from '../../../../src/sim/place/shape.ts';
import { twoBuildings } from './twoBuildings.ts';

test('a hand-written place parses as itself', () => {
  expect(PlaceSchema.parse(twoBuildings())).toEqual(twoBuildings());
});

const refused = (change: (p: Record<string, never>) => void): boolean => {
  const place = structuredClone(twoBuildings()) as never;
  change(place);
  return !PlaceSchema.safeParse(place).success;
};

test('a building with no floors is refused', () => {
  expect(refused((p: any) => (p.buildings[0].floors = []))).toBe(true);
});

test('an unknown kind is refused', () => {
  expect(refused((p: any) => (p.buildings[0].kind = 'castle'))).toBe(true);
});

test('a ring with half a point, or too few, is refused', () => {
  expect(refused((p: any) => (p.buildings[0].rings[0] = [0, 0, 1, 0, 1, 1, 5]))).toBe(true);
  expect(refused((p: any) => (p.buildings[0].rings[0] = [0, 0, 1, 0]))).toBe(true);
});

test('every kind has its table and its Chinese name', () => {
  expect(KINDS).toHaveLength(16);
  expect(Object.keys(KIND_TABLE).sort()).toEqual([...KINDS].sort());
  for (const kind of KINDS) {
    expect(S[`kind_${kind}`].trim(), kind).not.toBe('');
    expect(KIND_TABLE[kind].storey, kind).toBeGreaterThanOrEqual(2.5);
    expect(KIND_TABLE[kind].colour, kind).toMatch(/^#[0-9a-f]{6}$/);
  }
  expect(KINDS.filter((k) => KIND_TABLE[k].tallRoom)).toEqual(['supermarket', 'industrial', 'station', 'public']);
});
