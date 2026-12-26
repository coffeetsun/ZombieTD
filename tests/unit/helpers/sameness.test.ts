import { describe, expect, test } from 'vitest';
import { type RoomThings, sameness, samenessOf, type Thing } from '../../helpers/sameness.ts';

const thing = (piece: string, u: number, v: number, finish = 0): Thing => ({ piece, finish, u, v });
const room = (role: string, ...things: Thing[]): RoomThings => ({ role, things });

describe('how alike two rooms are', () => {
  const bedroom = room('bedroom', thing('bed', 1, 2, 3), thing('wardrobe', 0.4, -1, 1), thing('lamp', 2, 2), thing('lamp', 0, 2));

  test('a room is wholly like itself', () => {
    expect(sameness(bedroom, bedroom)).toBe(1);
  });

  test('its mirror picture is the same room to whoever walks in', () => {
    const mirrored = room('bedroom', ...bedroom.things.map((t) => ({ ...t, v: -t.v })));
    expect(sameness(bedroom, mirrored)).toBe(1);
  });

  test('rooms that share nothing are not alike at all', () => {
    expect(sameness(bedroom, room('bedroom', thing('bunk', 1, 2, 3), thing('chest', 0.4, -1, 1)))).toBe(0);
  });

  test('things, places and colours count the same', () => {
    const [a, b] = [room('x', thing('bed', 1, 2, 3)), room('x', thing('bed', 1, 2, 4))];
    expect(sameness(a, b)).toBeCloseTo(2 / 3, 9);
    expect(sameness(a, room('x', thing('bed', 3, -1, 4)))).toBeCloseTo(1 / 3, 9);
  });

  test('what one has more of counts against it', () => {
    const [one, two] = [room('x', thing('bed', 1, 2)), room('x', thing('bed', 1, 2), thing('chest', 3, 3))];
    expect(sameness(one, two)).toBeCloseTo(2 / 3, 9);
    expect(sameness(two, one)).toBeCloseTo(2 / 3, 9);
  });

  test('a hand’s breadth is no other place', () => {
    expect(sameness(room('x', thing('bed', 1, 2)), room('x', thing('bed', 1.2, 2.1)))).toBe(1);
  });

  test('two empty rooms are the same', () => {
    expect(sameness(room('x'), room('x'))).toBe(1);
  });
});

describe('how alike two homes are', () => {
  test('rooms of one role are held against each other, the others against nothing', () => {
    const [bed, bath] = [room('bedroom', thing('bed', 1, 2)), room('bath', thing('toilet', 1, 1))];
    expect(samenessOf([bed, bath], [bath, bed])).toBe(1);
    expect(samenessOf([bed, bath], [bed])).toBeCloseTo(2 / 3, 9);
    expect(samenessOf([bed], [bath])).toBe(0);
  });
});
