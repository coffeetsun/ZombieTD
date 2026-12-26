import { FIGURE, INKS } from './turned.ts';
import { H, W } from './slots.ts';

/** What stands over the head of one of the turned: that they have noticed somebody, and that they have heard something. Drawn in the same cells as they are. */
export const MARK_CELLS = { noticed: 0, heard: 1 } as const;

const PICTURES = {
  noticed: [
    '..####..',
    '.#oooo#.',
    '.#oooo#.',
    '.#oooo#.',
    '.#oooo#.',
    '.#ooo##.',
    '..#oo#..',
    '..#oo#..',
    '..####..',
    '.#oooo#.',
    '.#oooo#.',
    '..####..',
  ],
  heard: [
    '..#####..',
    '.#+++++#.',
    '#+++#+++#',
    '#++#.#++#',
    '.##.#+++#',
    '...#+++#.',
    '...#++#..',
    '...#++#..',
    '....##...',
    '...#++#..',
    '...#++#..',
    '....##...',
  ],
} as const;
const [EDGE, LOUD, FAINT] = [1, 2, 3];

/** Draws both marks into the first cells of a stack's first layer, at their lower end in the middle. */
export function drawMarks(into: Uint8Array): Uint8Array {
  for (const [name, col] of Object.entries(MARK_CELLS) as [keyof typeof MARK_CELLS, number][]) {
    const rows = PICTURES[name];
    rows.forEach((line, r) => [...line].forEach((c, x) => {
      if (c === '.') return;
      into[(H - 2 - rows.length + r) * FIGURE.width + col * W + Math.floor((W - line.length) / 2) + x] = c === '#' ? EDGE : c === 'o' ? LOUD : FAINT;
    }));
  }
  return into;
}

/** Their colours, as a row of the palettes. */
export const MARK_INKS = ((): Uint8Array => {
  const inks = new Uint8Array(INKS * 4);
  for (const [slot, colour] of [[EDGE, [23, 16, 22]], [LOUD, [232, 86, 56]], [FAINT, [232, 206, 132]]] as const) inks.set([...colour, 255], slot * 4);
  return inks;
})();
