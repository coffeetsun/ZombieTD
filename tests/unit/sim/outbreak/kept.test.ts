import { expect, test } from 'vitest';
import { Dead } from '../../../../src/sim/outbreak/dead.ts';
import { KnownHomes } from '../../../../src/sim/outbreak/homes.ts';
import { packOutbreak, type Remembered, unpackOutbreak } from '../../../../src/sim/outbreak/kept.ts';
import { ok } from '../../../../src/core/result.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { newSave } from '../../../../src/sim/save/shape.ts';

const kept: Remembered = {
  rule: 1,
  began: 571,
  strays: [
    { who: { id: 's3,-4/12', wardrobe: 'street', old: false }, origin: { from: 's3,-4', nth: 12 }, part: 'passer', at: { x: 10.123, z: -4.567, level: 1 }, hx: 0, hz: -1, state: 'still', after: null, knew: null },
    { who: { id: 'b/2/3/0', wardrobe: 'home', old: true }, origin: { from: 'bb/2', nth: 0 }, part: null, at: { x: 1, z: 2, level: 0, inside: { building: 7, floor: -1, stair: null } }, hx: 1, hz: 0, state: 'beating', after: { x: 3, z: 4, level: 0, inside: { building: 7, floor: 0, stair: null } }, knew: 12.4 },
  ],
  shifts: new Map([['s1,1', 3], ['s2,2', 0], ['s1,2', -3]]),
  doors: { 'b:0:3': [2, 46], 'b:out:0': [0, 12] },
  homes: { 'bb/2/0': [[0, 3], 3], 'bb/-1/0': [[], 0] },
  waiting: { 'bb/2': [4, 5] },
  dead: {
    lying: [{ who: { id: 's3,-4/2', wardrobe: 'street', old: false }, origin: { from: 's3,-4', nth: 2 }, part: 'passer', at: { x: 7.777, z: 1, level: 0, inside: { building: 7, floor: 2, stair: null } }, hx: 0, hz: 1, up: true, since: 40 }],
    stains: [{ x: 1, z: 1, level: 0 }],
    slain: { 's3,-4': [2, 9], 'bb/2': [1] },
  },
};

test('a save says by which way its outbreak goes on: old ones by the first, new games by the second', () => {
  expect(newSave('a', 'x', 5).outbreak.rule).toBe(2);
  expect(unpackOutbreak(packOutbreak(kept), {}).rule).toBe(1);
  expect(unpackOutbreak(packOutbreak({ ...kept, rule: 2 }), {}).rule).toBe(2);
});

test('what is kept of the outbreak goes into a save and comes back, to the centimetre', () => {
  const save = { ...newSave('a', 'x', 5), outbreak: packOutbreak(kept), doors: kept.doors };
  const back = parseSave(JSON.parse(JSON.stringify(save)));
  expect(back).toEqual(ok(save));
  if (!back.ok) return;
  const again = unpackOutbreak(back.value.outbreak, back.value.doors);
  expect(again.strays.map(({ hx, hz, ...rest }) => ({ ...rest, way: [Math.round(hx * 100), Math.round(hz * 100)] }))).toEqual([
    { ...rest(kept.strays[0]), at: { x: 10.12, z: -4.57, level: 1 }, way: [0, -100] },
    { ...rest(kept.strays[1]), knew: 12, way: [100, 0] },
  ]);
  expect([...again.shifts]).toEqual([['s1,1', 3], ['s1,2', -3]]);
  expect([again.began, again.doors, again.homes, again.waiting]).toEqual([571, kept.doors, kept.homes, kept.waiting]);
  // The dead lie where they lay, and of the others it is still known who they were.
  const [fallen] = again.dead.lying;
  expect(fallen).toMatchObject({ who: { id: 's3,-4/2' }, origin: { from: 's3,-4', nth: 2 }, part: 'passer', at: { x: 7.78, z: 1, inside: { building: 7, floor: 2 } }, up: true });
  expect([Math.round((fallen?.hx ?? 9) * 100), Math.round((fallen?.hz ?? 9) * 100)]).toEqual([0, 100]);
  expect(back.value.outbreak.slain).toEqual({ 's3,-4': [9], 'bb/2': [1] });
  const dead = new Dead(again.dead);
  expect([dead.among('s3,-4', 10), dead.among('bb/2', 10), dead.stains.length]).toEqual([2, 1, 1]);
  // Every home that was gone into is known again.
  expect(new KnownHomes(again.homes).kept()).toEqual(kept.homes);
});
const rest = (s: Remembered['strays'][number] | undefined) => {
  const { hx: _, hz: __, ...more } = s as Remembered['strays'][number];
  return more;
};

test('one of them costs a save about a hundred letters, and nonsense is no save', () => {
  expect(JSON.stringify(packOutbreak(kept)).length).toBeLessThan(600);
  const bad = { ...newSave('a', 'x', 5), doors: { 'b:0:3': [4, 0] } };
  expect(parseSave(bad).ok).toBe(false);
  // 3 is locked, since step 5 of part 2.
  expect(parseSave({ ...newSave('a', 'x', 5), doors: { 'b:0:3': [3, 0] } }).ok).toBe(true);
  expect(parseSave({ ...newSave('a', 'x', 5), outbreak: { ...packOutbreak(kept), rule: 99 } }).ok).toBe(false);
});
