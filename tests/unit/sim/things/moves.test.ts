import { describe, expect, test } from 'vitest';
import { LOADS } from '../../../../src/content/carry.ts';
import { THINGS } from '../../../../src/content/things.ts';
import { TOPS } from '../../../../src/content/looks.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { defaultLook } from '../../../../src/sim/person/look.ts';
import { allOf, type Carry, felt, HOLDS, listIn, PLACES, startingCarry, wornIn } from '../../../../src/sim/things/carry.ts';
import type { Container } from '../../../../src/sim/things/contents.ts';
import { createMoves, type Moves } from '../../../../src/sim/things/moves.ts';
import { cut, type Stack } from '../../../../src/sim/things/stack.ts';
import { createStuff, type Stuff } from '../../../../src/sim/things/stuff.ts';

const box = (key: string, litres = 200): Container => ({ place: 'b:0', key, piece: 'cabinet', goods: 'home', litres, fill: null, whose: null, region: 'europe' });
const set = (litres?: number, list: Stack[] = []): { stuff: Stuff; moves: Moves; c: Container; at: { place: string; x: number; z: number } } => {
  const stuff = createStuff(1);
  const c = box('a', litres);
  stuff.set(c, list);
  const at = { place: 'b:0', x: 0, z: 0 };
  const moves = createMoves(stuff, { carry: startingCarry(defaultLook()), look: defaultLook() }, () => at);
  moves.face([c]);
  return { stuff, moves, c, at };
};
/** Every thing there is, by kind: in the cupboard, on the floor, in every hold, worn, and in bags in bags. */
function census(stuff: Stuff, moves: Moves, c: Container): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (list: readonly Stack[]): void => list.forEach((s) => {
    out[s.id] = (out[s.id] ?? 0) + s.n;
    add(s.in ?? []);
  });
  add(stuff.open(c));
  add(stuff.lying('b:0'));
  add(allOf(moves.carry));
  add(PLACES.flatMap((p) => (moves.carry[p] ? [{ ...(moves.carry[p] as Stack), in: [] }] : [])));
  add(Object.values(wornIn(moves.look, moves.carry.worn)));
  return out;
}

describe('hands', () => {
  test('taking moves what fits from the cupboard into what they carry', () => {
    const { moves, stuff, c } = set(200, [{ id: 'tin-beans', n: 6 }, { id: 'pen', n: 2 }]);
    expect(moves.take(0, 0, 2)).toBe(2);
    expect(stuff.open(c)).toEqual([{ id: 'tin-beans', n: 4 }, { id: 'pen', n: 2 }]);
    expect(moves.takeAll(0)).toBe(6);
    expect(stuff.open(c)).toEqual([]);
    expect(allOf(moves.carry).reduce((s, o) => s + o.n, 0)).toBe(8);
  });

  test('a cupboard takes no more than its litres, the floor takes everything', () => {
    const { moves, stuff } = set(1);
    moves.face([]);
    stuff.lay('b:0', { x: 0, z: 0 }, { id: 'tin-beans', n: 8 });
    expect(moves.takeAll(0)).toBe(8);
    moves.face([box('a', 1)]);
    const hold = HOLDS.find((h) => listIn(moves.carry, h).length > 0) ?? 'hands';
    expect(moves.give(hold, 0, 5, 0)).toBe(2);
    expect(moves.give(hold, 0, 1, 0)).toBe(0);
    expect(moves.give(hold, 0, 1, 1)).toBe(1);
    expect(stuff.lying('b:0')).toHaveLength(1);
  });

  test('a rucksack from a cupboard goes on the back, with what is in it when it is taken off again', () => {
    const { moves } = set(200, [{ id: 'rucksack', n: 1 }, { id: 'book', n: 3 }]);
    expect(moves.putOn({ from: 'source', source: 0, at: 0 })).toBe(true);
    expect(moves.carry.back?.id).toBe('rucksack');
    expect(moves.look.carried).toEqual([0]);
    moves.takeAll(0);
    expect(moves.carry.back?.in).toEqual([{ id: 'book', n: 3 }]);
    expect(moves.setDown('back')).toBe(true);
    expect(moves.carry.back).toBeNull();
    expect(moves.look.carried).toEqual([]);
    expect(moves.carry.hands).toEqual([{ id: 'rucksack', n: 1, in: [{ id: 'book', n: 3 }] }]);
    expect(moves.putOn({ from: 'hands', at: 0 })).toBe(true);
    expect(moves.carry.back?.in).toEqual([{ id: 'book', n: 3 }]);
    expect(moves.setDown('back', true)).toBe(true);
    expect(moves.carry.hands).toEqual([]);
    expect(moves.inSource(1)).toMatchObject([{ id: 'rucksack', in: [{ id: 'book', n: 3 }] }]);
  });

  test('a coat from a wardrobe is worn, and the jacket is in the hands', () => {
    const { moves } = set(200, [{ id: 'winter-coat', n: 1, v: cut(TOPS.indexOf('coat'), 2) }]);
    expect(moves.putOn({ from: 'source', source: 0, at: 0 })).toBe(true);
    expect(TOPS[moves.look.top]).toBe('coat');
    expect(allOf(moves.carry)).toEqual([{ id: 'jacket', n: 1, v: 0 }]);
    expect(moves.putOn({ from: 'hands', at: 9 })).toBe(false);
  });

  test('what is in the hand to fight with stays there as it wears, however much they carry', () => {
    const { moves } = set(400, [{ id: 'sledgehammer', n: 1 }]);
    // As much as one can lift, and the hammer on top of it.
    moves.receive({ id: 'hiking-rucksack', n: 1 });
    for (let i = 0; i < 120; i++) moves.receive({ id: 'tin-beans', n: 1 });
    expect(felt(moves.carry)).toBeGreaterThan(LOADS.most - 450);
    moves.hold({ from: 'source', source: 0, at: 0 });
    expect(moves.carry.held?.id).toBe('sledgehammer');
    moves.turn({ from: 'held', at: 0 }, 1, [{ id: 'sledgehammer', n: 1, q: 990 }]);
    expect(moves.carry.held).toEqual({ id: 'sledgehammer', n: 1, q: 990 });
  });

  test('it is told of every change and of nothing else', () => {
    const { moves } = set(200, [{ id: 'pen', n: 1 }]);
    let told = 0;
    moves.onChange(() => void told++);
    moves.take(0, 5, 1);
    moves.inSource(0);
    expect(told).toBe(0);
    moves.take(0, 0, 1);
    expect(told).toBe(1);
  });

  test('whatever hands do, nothing is lost and nothing comes from nowhere', () => {
    const rng = createRng(11);
    const ids = ['tin-beans', 'rucksack', 'suitcase', 'plastic-bag', 'ladder', 'pen', 'rice-bag', 'cap', 'glasses', 'dust-mask', 'nails-box', 'pillow', 'energy-drink', 'crowbar', 'axe', 'wine-bottle'] as const;
    const list: Stack[] = [...ids.map((id) => ({ id, n: rng.int(1, 6), ...(THINGS[id].garment ? { v: 0 } : {}) })), { id: 't-shirt', n: 2, v: cut(TOPS.indexOf('tee'), 3) }, { id: 'winter-coat', n: 1, v: cut(TOPS.indexOf('coat'), 1) }];
    const { moves, stuff, c, at } = set(900, list);
    const before = census(stuff, moves, c);
    for (let i = 0; i < 3000; i++) {
      const hold = rng.pick(HOLDS);
      const carried = listIn(moves.carry, hold).length;
      const source = rng.int(0, 1);
      const there = moves.inSource(source).length;
      const ref = rng.next() < 0.5 && there > 0 ? ({ from: 'source', source, at: rng.int(0, there - 1) } as const) : ({ from: hold, at: rng.int(0, Math.max(0, carried - 1)) } as const);
      switch (rng.int(0, 9)) {
        case 8: moves.hold(ref); break;
        case 9: moves.unhold(); break;
        case 0: moves.take(source, rng.int(0, Math.max(0, there - 1)), rng.int(1, 4), rng.next() < 0.5 ? rng.pick(HOLDS) : undefined); break;
        case 1: if (rng.next() < 0.1) moves.takeAll(source); break;
        case 2: moves.give(hold, rng.int(0, Math.max(0, carried - 1)), rng.int(1, 5), source); break;
        case 3: moves.shift(hold, rng.int(0, Math.max(0, carried - 1)), rng.int(1, 5), rng.pick(HOLDS)); break;
        case 4: moves.putOn(ref); break;
        case 5: moves.bare(rng.pick(['head', 'eyes', 'mouth', 'top'] as const)); break;
        case 6: moves.setDown(rng.pick(PLACES), rng.next() < 0.5); break;
        default: [at.x, at.z] = [rng.next() * 2, rng.next() * 2];
      }
      moves.face([c]);
      if (i % 50 === 0) expect(census(stuff, moves, c), `after ${i}`).toEqual(before);
    }
    expect(census(stuff, moves, c)).toEqual(before);
  });

  test('moving a pile to where only some of it goes leaves the rest where it was', () => {
    // By room: the hands hold less once a bag is in one of them.
    const { moves, stuff, c } = set(400, [{ id: 'apple', n: 40 }, { id: 'plastic-bag', n: 1 }, { id: 'book', n: 12 }]);
    moves.take(0, 0, 40, 'hands');
    const apples = listIn(moves.carry, 'hands').reduce((n, s) => n + s.n, 0);
    expect(apples).toBeGreaterThan(20);
    moves.putOn({ from: 'source', source: 0, at: moves.inSource(0).findIndex((s) => s.id === 'plastic-bag') });
    moves.take(0, moves.inSource(0).findIndex((s) => s.id === 'book'), 4, 'hand');
    const before = census(stuff, moves, c);
    for (let i = 0; i < 4; i++) moves.shift('hands', i, 99, 'hand');
    expect(census(stuff, moves, c)).toEqual(before);
    // By weight: a rucksack bears a part of it, the hands nothing.
    const heavy = set(400, [{ id: 'hiking-rucksack', n: 1 }, { id: 'rice-bag', n: 7 }, { id: 'tin-beans', n: 30 }]);
    heavy.moves.putOn({ from: 'source', source: 0, at: 0 });
    while (heavy.moves.inSource(0).length > 0 && heavy.moves.take(0, 0, 99, 'back') > 0);
    const was = census(heavy.stuff, heavy.moves, heavy.c);
    for (const to of ['hands', 'pockets', 'hands'] as const) listIn(heavy.moves.carry, 'back').forEach((_, i) => heavy.moves.shift('back', i, 99, to));
    expect(census(heavy.stuff, heavy.moves, heavy.c)).toEqual(was);
  });

  test('a bag in the hand leaves only so much room in the arms, and what was in them goes where there is room', () => {
    const { moves, stuff, c } = set(900, [{ id: 'generator', n: 1 }, { id: 'suitcase', n: 1 }]);
    expect(moves.take(0, 0, 1)).toBe(1);
    const before = census(stuff, moves, c);
    expect(moves.putOn({ from: 'source', source: 0, at: 0 })).toBe(true);
    expect(moves.carry.hand?.id).toBe('suitcase');
    expect(listIn(moves.carry, 'hands')).toEqual([]);
    expect(census(stuff, moves, c)).toEqual(before);
  });

  test('things that are laid down do not join a pile behind a wall', () => {
    const { stuff } = set();
    stuff.lay('b:0', { x: 0.5, z: 0 }, { id: 'tin-beans', n: 2 });
    stuff.lay('b:0', { x: -0.3, z: 0 }, { id: 'tin-beans', n: 1 }, (x) => x < 0);
    expect(stuff.lying('b:0').map((p) => [p.n, p.x < 0])).toEqual([[2, false], [1, true]]);
  });

  test.each(Array.from({ length: 24 }, (_, i) => i))('whole piles pushed about at random, %i: nothing is lost', (seed) => {
    const rng = createRng(seed);
    const { moves, stuff, c } = set(900, (['apple', 'tin-beans', 'rice-bag', 'hiking-rucksack', 'plastic-bag', 'suitcase', 'messenger-bag', 'generator', 'book', 'pen', 'trousers', 'water-drum'] as const).map((id) => ({ id, n: THINGS[id].bag ? 1 : rng.int(1, 40), ...(THINGS[id].garment ? { v: 0 } : {}) })));
    const before = census(stuff, moves, c);
    for (let i = 0; i < 400; i++) {
      const hold = rng.pick(HOLDS);
      const at = rng.int(0, 3);
      switch (rng.int(0, 4)) {
        case 0: moves.take(rng.int(0, 1), at, 99, rng.next() < 0.5 ? rng.pick(HOLDS) : undefined); break;
        case 1: moves.give(hold, at, 99, rng.int(0, 1)); break;
        case 2: moves.putOn(rng.next() < 0.6 ? { from: 'source', source: rng.int(0, 1), at: rng.int(0, 8) } : { from: hold, at }); break;
        case 3: if (rng.next() < 0.2) moves.setDown(rng.pick(PLACES), rng.next() < 0.5); break;
        default: moves.shift(hold, at, 99, rng.pick(HOLDS));
      }
      expect(census(stuff, moves, c), `after ${i}`).toEqual(before);
    }
  });

  test('what a new game begins with is what the look says', () => {
    const carry: Carry = startingCarry({ ...defaultLook(), carried: [0] });
    const moves = createMoves(createStuff(1), { carry, look: { ...defaultLook(), carried: [] } }, () => ({ place: 'street', x: 0, z: 0 }));
    expect(moves.look.carried).toEqual([0]);
    expect(moves.sources).toEqual([{ kind: 'ground' }]);
  });
});
