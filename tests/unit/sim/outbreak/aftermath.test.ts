import { expect, test } from 'vitest';
import { LEFT_AT_HOME, LEFT_IN } from '../../../../src/content/aftermath.ts';
import type { Story } from '../../../../src/content/outbreak.ts';
import { pieceOf } from '../../../../src/content/furniture.ts';
import { area } from '../../../../src/core/poly.ts';
import { runAll } from '../../../../src/core/steps.ts';
import { House } from '../../../../src/sim/building/house.ts';
import { isFree } from '../../../../src/sim/city/walk.ts';
import { leftInStreet, leftOn } from '../../../../src/sim/outbreak/aftermath.ts';
import { beginSteps, spreadUntil } from '../../../../src/sim/outbreak/spread.ts';
import { cityOf, frameIn } from '../../../helpers/city.ts';
import { placeOf } from '../../../helpers/places.ts';

const place = placeOf('shibuya-crossing');
const { map } = cityOf('shibuya-crossing');
const floor = (building: number, n: number) => {
  const frame = frameIn('shibuya-crossing', building);
  if (!frame) throw new Error('no frame');
  const house = new House(frame, 1);
  const plan = house.floor(n);
  const walk = house.mapOf({ building, floor: n, stair: null });
  if (!plan || !walk) throw new Error('no floor');
  return { frame, plan, walk };
};
const told = (building: Story, home: Story = 'none') => ({ building, home: () => home });

test('where nothing happened nothing lies about, and where many died much does, on free ground', () => {
  const mall = place.buildings.findIndex((b) => b.kind === 'mall');
  const { frame, plan, walk } = floor(mall, 0);
  expect(leftOn(plan, frame, walk, told('none'), 1)).toEqual([]);
  const left = leftOn(plan, frame, walk, told('died'), 1);
  expect(left.length).toBeGreaterThan(20);
  expect(left).toEqual(leftOn(plan, frame, walk, told('died'), 1));
  for (const p of left) expect(isFree(walk, p.x, p.z, 0.1)).toBe(true);
  // Nobody has to walk around any of it.
  expect(left.every((p) => pieceOf(p.piece).flat)).toBe(true);
  expect(new Set(left.map((p) => p.piece)).size).toBeGreaterThan(6);
});

test('each home has what happened in it, and no stain is where nobody was hurt', () => {
  // The largest block of flats there is.
  const flats = place.buildings.map((b, i) => ({ i, size: b.kind === 'flats' ? Math.abs(area(b.rings[0] ?? [])) : 0 })).sort((a, b) => b.size - a.size)[0]?.i as number;
  const { frame, plan, walk } = floor(flats, 1);
  const only = leftOn(plan, frame, walk, { building: 'none', home: (h) => (h === 0 ? 'turned' : 'none') }, 1);
  const all = leftOn(plan, frame, walk, told('none', 'turned'), 1);
  expect(all.length).toBeGreaterThan(only.length * 2);
  expect(all.some((p) => p.piece.startsWith('stain'))).toBe(true);
  for (const story of ['none', 'early', 'shut', 'hurry'] as const) expect([...LEFT_IN[story], ...(LEFT_AT_HOME[story] ?? [])].some((l) => l.piece.startsWith('stain'))).toBe(false);
});

test('in the streets there is more the more happened there, and what lies there stays', () => {
  const spread = runAll(beginSteps(place, 1, 540));
  const all = () => spread.streets.stretches.flatMap((_, i) => leftInStreet(spread, i, map));
  expect(all()).toEqual([]);
  spreadUntil(spread, 540 + 60);
  const early = all();
  spreadUntil(spread, 540 + 6 * 60);
  const late = all();
  expect(early.length).toBeGreaterThan(20);
  expect(late.length).toBeGreaterThan(early.length * 1.5);
  const at = (l: typeof late) => new Set(l.map((p) => `${p.piece} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`));
  const later = at(late);
  // Hardly anything has moved: only where something new took its place.
  expect([...at(early)].filter((name) => later.has(name)).length).toBeGreaterThan(early.length * 0.9);
  for (const p of late) expect(isFree(map, p.x, p.z, 0.3)).toBe(true);
});
