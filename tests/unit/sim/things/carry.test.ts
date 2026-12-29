import { describe, expect, test } from 'vitest';
import { LOADS } from '../../../../src/content/carry.ts';
import { CARRIED, CLOTH_COLOURS, MARKS, SHOES, TOPS } from '../../../../src/content/looks.ts';
import { THING_IDS, THINGS } from '../../../../src/content/things.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { defaultLook, type Look, randomLook } from '../../../../src/sim/person/look.ts';
import { allOf, canTake, type Carry, felt, HOLDS, litresIn, lookWith, paceOf, put, startingCarry, stow, strap, takeOff, takeOut, unstrap, usedIn, wear, weighs, wornIn } from '../../../../src/sim/things/carry.ts';
import { bulkOf, cut, type Stack, weightOf } from '../../../../src/sim/things/stack.ts';

const look = defaultLook();
const bare = startingCarry(look);
const some = (id: Stack['id'], n = 1, more: Partial<Stack> = {}): Stack => ({ id, n, ...more });
const count = (c: Carry, id: Stack['id']): number => allOf(c).reduce((s, o) => s + (o.id === id ? o.n : 0), 0);

describe('holds', () => {
  test('somebody new has empty hands, the pockets of what they wear and no bag', () => {
    expect(allOf(bare)).toEqual([]);
    expect(litresIn(bare, look, 'pockets')).toBe(3);
    expect(litresIn(bare, look, 'back')).toBe(0);
    expect(litresIn(bare, { ...look, top: TOPS.indexOf('tee') }, 'pockets')).toBe(1);
  });

  test('a look with a bag begins with that bag, empty', () => {
    const c = startingCarry({ ...look, carried: [CARRIED.indexOf('backpack'), CARRIED.indexOf('shoulderBag')] });
    expect(c.back).toEqual({ id: 'rucksack', n: 1, in: [] });
    expect(c.shoulder).toEqual({ id: 'messenger-bag', n: 1, in: [] });
    expect(litresIn(c, look, 'back')).toBe(28);
  });

  test('things go into the bag first, then into pockets, then into the hands, and what does not fit is left', () => {
    const packed = strap(bare, some('rucksack')).carry;
    const a = stow(packed, look, some('tin-beans', 10));
    expect(a.left).toBeNull();
    expect(a.carry.back?.in).toEqual([some('tin-beans', 10)]);
    const b = stow(bare, look, some('tin-beans', 60));
    expect(count(b.carry, 'tin-beans') + (b.left?.n ?? 0)).toBe(60);
    expect(b.left?.n).toBeGreaterThan(10);
    expect(b.carry.pockets.length).toBe(1);
    expect(b.carry.hands.length).toBe(1);
  });

  test('no hold has more in it than it has room for, whatever is put there', () => {
    const rng = createRng(7);
    let c = bare;
    for (let i = 0; i < 400; i++) {
      const id = rng.pick(THING_IDS);
      const s: Stack = some(id, rng.int(1, 5), THINGS[id].garment ? { v: 0 } : {});
      c = THINGS[id].bag && rng.next() < 0.3 ? strap(c, some(id)).carry : stow(c, look, s).carry;
      if (rng.next() < 0.2 && c.hands.length > 0) c = takeOut(c, 'hands', 0, 99).carry;
      for (const h of HOLDS) if (h !== 'hands') expect(usedIn(c, h), h).toBeLessThanOrEqual(litresIn(c, look, h) + 1e-6);
      expect(felt(c)).toBeLessThanOrEqual(LOADS.most + 1e-6);
    }
  });

  test('one large thing can be held in both hands, and nothing with it', () => {
    const { carry, left } = put(bare, look, 'hands', some('ladder'));
    expect(left).toBeNull();
    expect(carry.hands).toEqual([some('ladder')]);
    expect(canTake(carry, look, 'hands', some('pen'))).toBe(0);
    // With a bag in one hand there is only the other.
    const one = strap(bare, some('holdall')).carry;
    expect(canTake(one, look, 'hands', some('ladder'))).toBe(0);
    expect(canTake(one, look, 'hands', some('hammer'))).toBe(1);
  });

  test('taking out gives as many as were asked for or as there are', () => {
    const c = put(bare, look, 'pockets', some('energy-bar', 6)).carry;
    const { carry, out } = takeOut(c, 'pockets', 0, 4);
    expect(out).toEqual(some('energy-bar', 4));
    expect(carry.pockets).toEqual([some('energy-bar', 2)]);
    expect(takeOut(carry, 'pockets', 0, 9).out).toEqual(some('energy-bar', 2));
    expect(takeOut(carry, 'pockets', 5, 1).out).toBeNull();
  });
});

describe('bags', () => {
  test('one goes where it is carried, and what was there comes off with all that is in it', () => {
    const first = stow(strap(bare, some('school-bag')).carry, look, some('book', 3)).carry;
    const { carry, off } = strap(first, some('hiking-rucksack'));
    expect(carry.back).toEqual({ id: 'hiking-rucksack', n: 1, in: [] });
    expect(off).toEqual({ id: 'school-bag', n: 1, in: [some('book', 3)] });
    const down = unstrap(first, 'back');
    expect(down.carry.back).toBeNull();
    expect(down.off?.in).toEqual([some('book', 3)]);
    // It is put on again as it was.
    expect(strap(down.carry, down.off as Stack).carry).toEqual(first);
  });

  test('a full bag is as heavy as what is in it, and larger than an empty one', () => {
    const full = { id: 'rucksack', n: 1, in: [some('water-bottle-large', 5)] } as const satisfies Stack;
    expect(weightOf(full)).toBe(900 + 5 * 2050);
    expect(bulkOf(full)).toBeGreaterThan(11);
    // A suitcase is as large empty as with a few things in it.
    expect(bulkOf({ id: 'suitcase', n: 1, in: [some('book', 5)] })).toBe(45);
  });

  test('what is on the back is felt less than in the hands, and least on wheels', () => {
    const load = some('water-bottle-large', 6);
    const on = (bag: Stack['id']): number => {
      const c = strap(bare, some(bag)).carry;
      return felt(put(c, look, THINGS[bag].bag?.on ?? 'back', load).carry);
    };
    const hands = felt(put(bare, look, 'hands', load).carry);
    expect(on('rucksack')).toBeLessThan(hands + 900);
    expect(on('suitcase')).toBeLessThan(on('hiking-rucksack'));
    expect(weighs(strap(bare, some('rucksack')).carry)).toBe(900);
  });

  test('the bags one has show on the person, and only those', () => {
    const c = strap(strap(bare, some('hiking-rucksack')).carry, some('plastic-bag')).carry;
    expect(lookWith({ ...look, carried: [0] }, c).carried).toEqual([CARRIED.indexOf('bigPack'), CARRIED.indexOf('carrier')]);
    expect(lookWith({ ...look, carried: [0] }, bare).carried).toEqual([]);
  });
});

describe('weight', () => {
  test('somebody who carries little walks and runs as ever, then slower, then runs no more', () => {
    expect(paceOf(0)).toEqual({ share: 1, runs: true });
    expect(paceOf(LOADS.easy)).toEqual({ share: 1, runs: true });
    expect(paceOf(LOADS.runs + 1).runs).toBe(false);
    expect(paceOf(LOADS.most).share).toBeCloseTo(LOADS.slowest);
    expect(paceOf((LOADS.easy + LOADS.most) / 2).share).toBeLessThan(1);
  });

  test('over the hard limit nothing more is taken, however much room there is', () => {
    const c = strap(bare, some('hiking-rucksack')).carry;
    const { carry, left } = put(c, look, 'back', some('nails-box', 200));
    expect(left?.n).toBeGreaterThan(0);
    expect(usedIn(carry, 'back')).toBeLessThan(litresIn(carry, look, 'back') - 5);
    expect(canTake(carry, look, 'back', some('nails-box'))).toBe(0);
  });
});

describe('clothes', () => {
  test('what somebody wears is told by their look alone, and every look wears something', () => {
    const rng = createRng(3);
    for (let i = 0; i < 200; i++) {
      const l: Look = randomLook(rng);
      const worn = wornIn(l, {});
      for (const slot of ['top', 'bottom', 'shoes'] as const) expect(THINGS[(worn[slot] as Stack).id].garment?.slot).toBe(slot);
      expect(worn.head !== undefined).toBe(l.marks.includes(MARKS.indexOf('cap')));
      // Put on what they wear already, and nothing about them changes.
      for (const s of Object.values(worn)) expect(wear(startingCarry(l), l, s).look).toEqual(l);
    }
  });

  test('putting something on changes the look, and gives back what was worn', () => {
    const { carry, look: next, off } = wear(bare, look, { id: 'raincoat', n: 1, v: cut(TOPS.indexOf('coat'), 9) });
    expect(TOPS[next.top]).toBe('coat');
    expect(next.topColour).toBe(9);
    expect(off).toEqual({ id: 'jacket', n: 1, v: cut(TOPS.indexOf('jacket'), 0) });
    expect(wornIn(next, carry.worn).top?.id).toBe('raincoat');
    // Two garments that look alike stay what they are.
    const leather = wear(bare, look, { id: 'leather-jacket', n: 1, v: cut(TOPS.indexOf('jacket'), 6) });
    expect(wornIn(leather.look, leather.carry.worn).top?.id).toBe('leather-jacket');
    // Whoever is given another top on the screen for looks wears that.
    expect(wornIn({ ...leather.look, top: TOPS.indexOf('tee') }, leather.carry.worn).top?.id).toBe('t-shirt');
  });

  test('a cap, glasses and a mask come off; a shirt, trousers and shoes are only changed for others', () => {
    const { carry, look: capped } = wear(bare, look, { id: 'cap', n: 1, v: 0 });
    expect(capped.marks).toContain(MARKS.indexOf('cap'));
    const off = takeOff(carry, capped, 'head');
    expect(off?.look.marks).toEqual([]);
    expect(off?.off).toEqual({ id: 'cap', n: 1, v: 0 });
    expect(takeOff(bare, look, 'top')).toBeNull();
    expect(takeOff(bare, look, 'head')).toBeNull();
  });

  test('what does not fit into smaller pockets any more is handed back', () => {
    const c = put(bare, look, 'pockets', some('energy-drink', 10)).carry;
    const { carry, over } = wear(c, look, { id: 't-shirt', n: 1, v: cut(TOPS.indexOf('tee'), 2) });
    expect(usedIn(carry, 'pockets')).toBeLessThanOrEqual(1);
    expect(over.reduce((s, o) => s + o.n, 0) + count(carry, 'energy-drink')).toBe(10);
  });

  test('shoes keep their cut and have no colour', () => {
    expect(wornIn({ ...look, shoes: SHOES.indexOf('tallBoots') }, {}).shoes).toEqual({ id: 'boots', n: 1, v: cut(SHOES.indexOf('tallBoots'), 0) });
    expect(CLOTH_COLOURS.length).toBeLessThan(100);
  });

  test('gloves and a helmet go over what is worn, show on the person, and come off as they were', () => {
    const cap = wear(bare, look, { id: 'cap', n: 1, v: 0 });
    const helmet = wear(cap.carry, cap.look, { id: 'motorcycle-helmet', n: 1 });
    // No cap under it.
    expect([helmet.off, helmet.look.marks]).toEqual([{ id: 'cap', n: 1, v: 0 }, []]);
    const both = wear(helmet.carry, helmet.look, { id: 'work-gloves', n: 1 });
    expect(both.off).toBeNull();
    expect(lookWith(both.look, both.carry).gear?.sort()).toEqual(['fullHelmet', 'workGloves']);
    expect(wornIn(both.look, both.carry.worn).hands).toEqual({ id: 'work-gloves', n: 1 });
    const off = takeOff(both.carry, both.look, 'head');
    expect(off?.off).toEqual({ id: 'motorcycle-helmet', n: 1 });
    expect(lookWith(both.look, off?.carry as Carry).gear).toEqual(['workGloves']);
    const none = takeOff(off?.carry as Carry, both.look, 'hands');
    // Without any the look is what it was before there was gear.
    expect(lookWith(both.look, none?.carry as Carry)).toEqual(lookWith(look, bare));
    // And a cap in place of a helmet.
    expect(wear(helmet.carry, helmet.look, { id: 'cap', n: 1, v: 0 }).off).toEqual({ id: 'motorcycle-helmet', n: 1 });
  });

  test('a fire coat is worn as a top, and lies on one pile with others once it is off', () => {
    const on = wear(bare, look, { id: 'firefighter-jacket', n: 1 });
    expect(TOPS[on.look.top]).toBe('coat');
    expect(wornIn(on.look, on.carry.worn).top?.id).toBe('firefighter-jacket');
    expect(wear(on.carry, on.look, { id: 'jacket', n: 1, v: 0 }).off).toEqual({ id: 'firefighter-jacket', n: 1 });
  });
});
