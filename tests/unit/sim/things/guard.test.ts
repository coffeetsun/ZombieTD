import { expect, test } from 'vitest';
import { GUARDS } from '../../../../src/content/guards.ts';
import { BOTTOMS, SHOES, TOPS } from '../../../../src/content/looks.ts';
import { type ThingId, THINGS } from '../../../../src/content/things.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { defaultLook, randomLook } from '../../../../src/sim/person/look.ts';
import { COSTS, GEAR } from '../../../../src/content/gear.ts';
import { isWorn, startingCarry } from '../../../../src/sim/things/carry.ts';
import { costOf, guardOf } from '../../../../src/sim/things/guard.ts';

const look = { ...defaultLook(), top: TOPS.indexOf('tee'), shoes: SHOES.indexOf('trainers') };

test('what is thick turns teeth where it is worn, and nowhere else', () => {
  const [thin, thick] = [guardOf(look, { top: 't-shirt' }), guardOf({ ...look, top: TOPS.indexOf('jacket') }, { top: 'leather-jacket' })];
  expect(thin('arm-left')).toBe(0);
  expect(thick('arm-left')).toBeGreaterThan(0.7);
  expect(thick('hand-left')).toBe(0);
  expect(thick('leg-right')).toBe(thin('leg-right'));
});

test('a coat over trousers is more than either on a leg, and never all', () => {
  const coat = guardOf({ ...look, top: TOPS.indexOf('coat'), bottom: BOTTOMS.indexOf('jeans') }, { top: 'winter-coat', bottom: 'jeans' })('leg-left');
  expect(coat).toBeGreaterThan(GUARDS.jeans?.leg as number);
  expect(coat).toBeLessThan(1);
});

test('all that can be worn on the body is in the table, but for what covers nothing, and all in it can be worn', () => {
  expect((Object.keys(GUARDS) as ThingId[]).filter((id) => !isWorn(id))).toEqual([]);
  expect((Object.keys(COSTS) as ThingId[]).filter((id) => !isWorn(id))).toEqual([]);
  const none = (Object.keys(THINGS) as ThingId[]).filter((id) => isWorn(id) && !GUARDS[id]);
  expect(none).toEqual(['shorts', 'glasses', 'sunglasses', 'dust-mask']);
});

test('gloves, a helmet and pads turn teeth where they are, and all of it together costs breath and pace', () => {
  const worn = { hands: 'work-gloves', head: 'motorcycle-helmet', knees: 'knee-pads', top: 't-shirt' } as const;
  const [bare, clad] = [guardOf(look, { top: 't-shirt' }), guardOf(look, worn)];
  expect([bare('hand-left'), bare('head')]).toEqual([0, 0]);
  expect(clad('hand-right')).toBeGreaterThan(0.7);
  expect(clad('head')).toBeGreaterThan(0.9);
  expect(clad('leg-left')).toBeGreaterThan(bare('leg-left'));
  expect(costOf(look, { top: 't-shirt' })).toEqual({ pace: 1, breath: 1, hands: 1 });
  const cost = costOf(look, worn);
  expect(cost.pace).toBeLessThan(0.98);
  expect(cost.pace).toBeGreaterThan(0.9);
  expect(cost.breath).toBeGreaterThan(1.05);
  expect(cost.hands).toBeGreaterThan(1.1);
});

test('nothing of it is a garment to the rule for things, which would change what is in every cupboard', () => {
  expect((Object.keys(GEAR) as ThingId[]).filter((id) => THINGS[id].garment)).toEqual([]);
});

test('what somebody sets out in costs them nothing: every game walks as it did before clothes cost anything', () => {
  for (let seed = 0; seed < 60; seed++) {
    const look = randomLook(createRng(seed));
    expect([look.top, look.shoes, costOf(look, {})]).toEqual([look.top, look.shoes, { pace: 1, breath: 1, hands: 1 }]);
  }
  expect(costOf(defaultLook(), startingCarry(defaultLook()).worn)).toEqual({ pace: 1, breath: 1, hands: 1 });
});
