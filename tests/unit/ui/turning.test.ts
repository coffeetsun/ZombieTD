import { expect, test } from 'vitest';
import { drawCell } from '../../../src/art/person/sheet.ts';
import { defaultLook, type Look } from '../../../src/sim/person/look.ts';
import { pick, shownBy } from '../../../src/ui/makePerson.ts';
import { DRAG, dragged, toward, turnFor, WAYS } from '../../../src/ui/turning.ts';

test('a finger turns them by eighths, both ways and all the way around', () => {
  expect(dragged(0, 4)).toBe(0);
  expect(dragged(0, DRAG)).toBe(1);
  expect(dragged(0, -DRAG)).toBe(7);
  expect(dragged(6, DRAG * 3)).toBe(1);
  expect(dragged(3, DRAG * WAYS)).toBe(3);
});

test('they turn to another way on the shorter side', () => {
  const steps = (from: number, to: number): number[] => {
    const out = [from];
    while (out.at(-1) !== to && out.length < 20) out.push(toward(out.at(-1) as number, to));
    return out;
  };
  expect(steps(0, 3)).toEqual([0, 1, 2, 3]);
  expect(steps(0, 6)).toEqual([0, 7, 6]);
  expect(steps(5, 5)).toEqual([5]);
  expect(steps(7, 2)).toEqual([7, 0, 1, 2]);
});

test('they turn only when what was changed is not to be seen, and to the nearest side that shows it', () => {
  expect(turnFor([10, 9, 4, 1, 0, 1, 4, 9], 0)).toBe(0);
  expect(turnFor([0, 2, 6, 9, 10, 9, 6, 2], 0)).toBe(2);
  expect(turnFor([0, 2, 6, 9, 10, 9, 6, 2], 7)).toBe(6);
  expect(turnFor([0, 0, 0, 0, 0, 0, 0, 0], 3)).toBe(3);
});

test('of a real person: a rucksack shows them from behind, a new jacket, a face and shoes do not', () => {
  const look: Look = { ...defaultLook(), carried: [] };
  const turned = (next: Look, facing = 0): number => turnFor(shownBy(look, next), facing);
  const back = turned(pick(look, 'carried', 0));
  expect([2, 3, 4, 5, 6]).toContain(back);
  for (const [key, choice] of [['top', (look.top + 1) % 4], ['shoes', look.shoes === 0 ? 1 : 0], ['gender', look.gender === 'male' ? 1 : 0]] as const) expect(turned(pick(look, key, choice)), key).toBe(0);
  expect(turned({ ...look, skin: look.skin === 0 ? 1 : 0 })).toBe(0);
  // Whoever is seen from behind turns round for another colour of their eyes.
  expect([7, 0, 1, 6, 2]).toContain(turned({ ...look, eyeColour: look.eyeColour === 0 ? 1 : 0 }, 4));
  expect(drawCell(look, 0, 0).length).toBe(48 * 72 * 4);
});
