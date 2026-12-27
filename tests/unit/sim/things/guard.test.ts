import { expect, test } from 'vitest';
import { GUARDS } from '../../../../src/content/guards.ts';
import { BOTTOMS, SHOES, TOPS } from '../../../../src/content/looks.ts';
import { type ThingId, THINGS } from '../../../../src/content/things.ts';
import { defaultLook } from '../../../../src/sim/person/look.ts';
import { guardOf } from '../../../../src/sim/things/guard.ts';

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
  expect((Object.keys(GUARDS) as ThingId[]).filter((id) => !THINGS[id].garment)).toEqual([]);
  const none = (Object.keys(THINGS) as ThingId[]).filter((id) => THINGS[id].garment && !GUARDS[id]);
  expect(none).toEqual(['shorts', 'glasses', 'sunglasses', 'dust-mask']);
});
