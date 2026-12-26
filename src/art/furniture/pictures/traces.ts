import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, type Draw, GAP, INK, leaf, LIGHT, MID, OWN, type Pen, pic, type Picture, pillow, spines } from './kit.ts';

/** The faces of what people leave behind them, and of what stands in for a thing now and then. */
const WHITE: Ink = ['paint', 2];
const SHADE: Ink = ['paint', 0];
const SHEET: Ink = ['paint', 1];

/** A bed that somebody got out of: the cover thrown back from one side, a sheet with folds, a pillow that is not straight. */
const undone = (pillows: number, pattern: 'plain' | 'checks' | 'stripes' | 'hotel'): Draw => (p) => {
  p.fill(SHEET, OWN);
  const each = Math.floor((p.w - 2) / pillows);
  for (let i = 0; i < pillows; i++) {
    const [x, y] = [2 + i * each + (i === 0 ? 1 : -1), i === 0 ? 5 : 2];
    pillow(p, x, y, each - 3, 9);
    // Where a head was.
    p.own(x + 4, y + 3, Math.max(3, each - 13), 4, SHADE);
  }
  for (let i = 0; i < 9; i++) {
    const [x, y] = [p.int(2, p.w - 14), p.int(16, p.h - 12)];
    p.line(x, y, x + p.int(6, 13), y + p.int(-2, 4), i % 3 ? SHADE : WHITE, OWN);
  }
  // The cover, thrown over to the right and down.
  const edge = (y: number): number => Math.round(p.w * 0.62 - (y - 16) * 0.75 + Math.sin(y / 3) * 1.6);
  for (let y = 18; y < p.h; y++) {
    const from = Math.max(0, edge(y));
    const ink = (x: number): Ink => (pattern === 'checks' ? ((x >> 3) + (y >> 3)) % 2 : pattern === 'stripes' ? (y + (x >> 2)) % 6 < 2 : false) ? LIGHT : MID;
    if (pattern === 'hotel') p.own(from, y, p.w - from, 1, WHITE);
    else for (let x = from; x < p.w; x++) p.dot(x, y, ink(x));
    // Its other side shows where it is turned over.
    if (pattern === 'hotel') p.own(from, y, 5, 1, SHADE);
    else p.rect(from, y, 5, 1, LIGHT);
    if (pattern === 'hotel') p.own(from + 5, y, 1, 1, SHADE);
    else p.rect(from + 5, y, 1, 1, DARK);
  }
  for (let i = 0; i < 7; i++) {
    const y = p.int(26, p.h - 9);
    const x = Math.max(6, edge(y) + 8 + p.int(0, 8));
    if (pattern === 'hotel') p.line(x, y, x + p.int(4, 11), y + p.int(2, 6), SHADE, OWN);
    else p.line(x, y, x + p.int(4, 11), y + p.int(2, 6), DARK);
  }
  if (pattern === 'hotel') p.rect(Math.floor(p.w * 0.35), p.h - 9, Math.ceil(p.w * 0.65), 9, MID);
};
/** A picture that somebody watches: a studio with a desk, and a band under it. */
const shown = (p: Pen, x: number, y: number, w: number, h: number): void => {
  p.lit(x, y, w, h, ['blue', 1]);
  p.lit(x, y, w, Math.floor(h * 0.3), ['blue', 2]);
  p.lit(x + Math.floor(w * 0.1), y + 2, Math.floor(w * 0.3), Math.floor(h * 0.45), ['warmLight', 2]);
  p.lit(x + Math.floor(w * 0.14), y + 4, Math.floor(w * 0.14), Math.floor(h * 0.22), ['red', 1]);
  const m = x + Math.floor(w * 0.62);
  p.lit(m, y + Math.floor(h * 0.28), 4, 4, ['brick', 3]);
  p.lit(m - 2, y + Math.floor(h * 0.28) + 4, 8, Math.floor(h * 0.25), ['ink', 0]);
  p.lit(x + Math.floor(w * 0.4), y + Math.floor(h * 0.68), Math.floor(w * 0.56), 2, ['wood', 2]);
  p.lit(x, y + h - 4, w, 4, ['red', 1]);
  p.lit(x + 2, y + h - 3, Math.floor(w * 0.6), 1, WHITE);
};
const plate = (p: Pen, x: number, y: number, r: number, food: readonly Ink[]): void => {
  p.disc(x, y, r, MID);
  p.disc(x, y, r - 0.9, LIGHT);
  food.forEach((ink, i) => p.own(Math.round(x - r * 0.45 + (i % 2) * 2), Math.round(y - r * 0.4 + (i >> 1) * 2), 2, 2, ink));
};

/** Seven rows of five dots, the leftmost the highest bit. */
const LIFT_FIGURES = {
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
  b: [30, 17, 17, 30, 17, 17, 30], up: [0, 4, 14, 31, 4, 4, 0], down: [0, 4, 4, 31, 14, 4, 0], still: [0, 0, 0, 0, 0, 0, 0],
} as const;

export const TRACE_PICTURES = {
  'undone-single': pic(29, 64, undone(1, 'stripes')),
  'undone-iron': pic(29, 64, undone(1, 'checks')),
  'undone-double': pic(48, 64, undone(2, 'plain')),
  'undone-low': pic(48, 64, undone(2, 'stripes')),
  'undone-hotel': pic(51, 66, undone(2, 'hotel')),
  'undone-hotel-single': pic(35, 66, undone(1, 'hotel')),
  'undone-king': pic(64, 68, undone(2, 'hotel')),
  'screen-on': pic(39, 22, (p) => {
    p.fill(['asphalt', 0], OWN);
    shown(p, 1, 1, 37, 20);
  }),
  'screen-old-on': pic(22, 19, (p) => {
    p.fill(MID);
    p.own(1, 1, 16, 15, ['asphalt', 0]);
    shown(p, 2, 2, 14, 13);
    p.own(18, 3, 3, 3, ['metal', 3]);
    p.own(18, 8, 3, 3, ['metal', 3]);
    p.own(18, 13, 3, 1, INK);
  }),
  'screen-lap': pic(12, 7, (p) => {
    p.fill(INK, OWN);
    p.lit(1, 1, 10, 5, ['paint', 2]);
    p.lit(1, 1, 10, 1, ['blue', 2]);
    p.lit(2, 3, 6, 1, ['metal', 1]);
    p.lit(2, 5, 4, 1, ['metal', 1]);
  }),
  gingham: pic(54, 30, (p) => {
    p.fill(LIGHT);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const [a, b] = [(x >> 2) % 2, (y >> 2) % 2];
      if (a && b) p.dot(x, y, DARK);
      else if (a || b) p.dot(x, y, MID);
    }
  }),
  throw: pic(22, 20, (p) => {
    p.fill(WHITE, OWN);
    for (let y = 2; y < p.h; y += 5) {
      p.own(0, y, p.w, 1, ['red', 1]);
      p.own(0, y + 1, p.w, 1, ['yellow', 1]);
    }
    for (let x = 0; x < p.w; x += 2) p.own(x, p.h - 1, 1, 1, ['yellow', 0]);
  }),
  'wardrobe-ajar': pic(32, 64, (p) => {
    p.fill(MID);
    leaf(p, 1, 1, 15, 59, 'right');
    p.own(17, 2, 14, 57, INK);
    p.own(17, 7, 14, 1, ['metal', 3]);
    (([['blue', 1], ['paint', 1], ['red', 1], ['green', 1], ['plaster', 2]]) as Ink[]).forEach((ink, i) => {
      p.own(17 + i * 3, 8, 2, 1, ['metal', 2]);
      p.own(17 + i * 3, 9, 2, 24 + ((i * 7) % 9), ink);
    });
    p.own(17, 50, 13, 4, ['blue', 2]);
    p.own(18, 54, 11, 4, ['brick', 2]);
    // The door that stands open, seen from its edge.
    p.rect(16, 1, 2, 59, LIGHT);
    p.own(1, 61, 30, 3, INK);
  }),
  'drawers-ajar': pic(26, 27, (p) => {
    p.fill(MID);
    leaf(p, 1, 1, 24, 7, 'middle');
    p.own(1, 8, 24, 3, INK);
    p.own(4, 8, 7, 3, ['paint', 2]);
    p.own(12, 9, 6, 2, ['red', 1]);
    leaf(p, 1, 11, 24, 6, 'middle');
    leaf(p, 1, 17, 24, 6, 'middle');
    p.own(1, 24, 24, 3, INK);
  }),

  // What is wet.
  'top-bath-full': pic(54, 22, (p) => {
    p.fill(MID);
    p.frame(0, 0, 54, 22, LIGHT);
    p.own(4, 4, 46, 14, ['tile', 3]);
    p.own(5, 5, 44, 12, ['water', 3]);
    for (let i = 0; i < 16; i++) p.own(p.int(6, 42), p.int(6, 15), p.int(2, 5), 1, i % 3 ? ['glass', 4] : ['water', 2]);
    p.own(49, 9, 4, 3, ['metal', 1]);
  }),
  'glass-door': card(27, 58, (p) => {
    p.frame(0, 0, 27, 58, ['metal', 3], 1);
    p.rect(13, 0, 1, 58, ['metal', 2], 1);
    p.rect(11, 26, 1, 8, ['metal', 3], 1);
    for (let i = 0; i < 26; i++) if (i % 2) p.dot(2 + (i % 10), 34 - i, ['glass', 4], 1);
    for (let i = 0; i < 18; i++) if (i % 2) p.dot(16 + (i % 9), 50 - i, ['glass', 4], 1);
  }),
  'tiles-small': pic(28, 60, (p) => {
    p.fill(MID);
    for (let y = 0; y < p.h; y += 5) p.rect(0, y, p.w, 1, LIGHT);
    for (let x = 0; x < p.w; x += 5) p.rect(x, 0, 1, p.h, LIGHT);
    for (let i = 0; i < 16; i++) p.rect(1 + 5 * p.int(0, 4), 1 + 5 * p.int(0, 11), 4, 4, DARK);
  }),
  'towels-two': card(17, 20, (p) => {
    p.rect(0, 0, 17, 2, ['metal', 3], 1);
    for (const [x, w, h, own] of [[1, 6, 17, false], [9, 7, 13, true]] as const) {
      p.rect(x, 1, w, h, own ? WHITE : MID, own ? 1 : 0);
      p.rect(x + 1, 3, 1, h - 4, own ? SHADE : DARK, own ? 1 : 0);
      p.rect(x, h - 2, w, 1, own ? ['blue', 2] : LIGHT, own ? 1 : 0);
    }
  }),
  'shelf-soaps': pic(16, 13, (p) => {
    p.fill(MID);
    p.own(1, 1, 14, 5, ['concrete', 0]);
    p.own(1, 7, 14, 5, ['concrete', 0]);
    (([['green', 1], ['paint', 2], ['warmLight', 1], ['blue', 2]]) as Ink[]).forEach((ink, i) => {
      p.own(2 + i * 3, 2 + (i % 2), 2, 4 - (i % 2), ink);
      p.own(2 + i * 3, 8 + ((i + 1) % 2), 2, 4 - ((i + 1) % 2), (([['red', 1], ['paint', 2], ['blue', 1], ['yellow', 1]]) as Ink[])[i] as Ink);
    });
  }),
  'cabinet-glass': pic(18, 20, (p) => {
    p.fill(LIGHT);
    for (const x of [1, 10]) {
      p.own(x, 1, 7, 18, ['glass', 4]);
      p.own(x, 1, 7, 2, ['glass', 3]);
      for (let i = 0; i < 6; i++) p.own(x + i, 13 - i, 1, 2, WHITE);
    }
  }),
  'glass-round': card(17, 17, (p) => {
    p.disc(8.5, 8.5, 8.4, MID);
    p.disc(8.5, 8.5, 7.1, ['glass', 4], 1);
    for (let i = 0; i < 8; i++) p.rect(4 + i, 12 - i, 1, 2, WHITE, 1);
  }),

  // What is eaten.
  'meal-top': card(13, 10, (p) => {
    plate(p, 6, 5, 4.6, [['earth', 3], ['leaf', 3], ['red', 1], ['warmLight', 1]]);
    p.rect(0, 1, 1, 8, ['metal', 3], 1);
    p.rect(12, 1, 1, 8, ['metal', 3], 1);
  }),
  'bowls-top': card(16, 12, (p) => {
    plate(p, 3.6, 3.6, 3.4, [['paint', 2], ['paint', 2]]);
    plate(p, 11.6, 4, 3.6, [['leaf', 3], ['brick', 2], ['leaf', 2]]);
    plate(p, 4.4, 9, 2.6, [['brick', 1]]);
    p.line(9, 10, 15, 9, ['wood', 2], 1);
    p.line(9, 11, 15, 10, ['wood', 2], 1);
  }),
  'boxes-food': pic(11, 8, (p) => {
    p.fill(MID);
    p.rect(0, 0, 11, 1, LIGHT);
    p.own(1, 2, 5, 5, ['brick', 2]);
    p.own(2, 3, 2, 2, ['leaf', 3]);
    p.own(7, 2, 3, 5, WHITE);
  }),
  'bread-top': pic(12, 8, (p) => {
    p.fill(MID);
    p.frame(0, 0, 12, 8, DARK);
    p.own(2, 2, 5, 4, ['earth', 3]);
    p.own(3, 2, 3, 1, ['plaster', 3]);
    p.own(8, 3, 2, 1, ['plaster', 3]);
    p.own(8, 5, 3, 1, ['metal', 3]);
  }),
  greens: card(9, 6, (p) => {
    for (let i = 0; i < 9; i++) p.line(4, 5, i, i % 3, ['leaf', 1 + (i % 3)], 1);
    p.rect(6, 1, 2, 5, ['earth', 3], 1);
  }),
  'tins-front': pic(16, 15, (p) => {
    p.own(0, 0, 16, 15, INK);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const [x, y] = [c * 4, r * 5];
      p.own(x, y, 3, 5, ['metal', 3]);
      if ((r + c) % 3) p.rect(x, y + 1, 3, 3, (r + c) % 2 ? MID : LIGHT);
      else p.own(x, y + 1, 3, 3, ['leaf', 3]);
    }
  }),

  // What is read, played and shown.
  'news-top': pic(13, 10, (p) => {
    p.fill(MID);
    p.own(1, 1, 11, 1, INK);
    p.own(1, 3, 5, 4, ['metal', 1]);
    for (let y = 3; y < 9; y += 2) p.own(7, y, 5, 1, ['metal', 2]);
    p.own(1, 8, 5, 1, ['metal', 2]);
  }),
  'homework-top': pic(13, 9, (p) => {
    p.fill(WHITE, OWN);
    p.rect(0, 0, 6, 9, MID);
    p.own(1, 1, 4, 2, WHITE);
    for (let y = 2; y < 8; y += 2) p.own(7, y, 5, 1, ['blue', 2]);
    p.own(5, 7, 7, 1, ['yellow', 1]);
    p.own(12, 7, 1, 1, ['red', 1]);
  }),
  'game-top': pic(12, 12, (p) => {
    p.fill(MID);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) p.own(1 + x * 2, 1 + y * 2, 2, 2, (x + y) % 2 ? ['plaster', 3] : ['wood', 1]);
    p.own(3, 3, 1, 1, ['red', 1]);
    p.own(7, 5, 1, 1, ['red', 1]);
    p.own(5, 9, 1, 1, INK);
    p.own(9, 7, 1, 1, INK);
  }),
  'photo-little': pic(6, 7, (p) => {
    p.fill(MID);
    p.own(1, 1, 4, 5, ['blue', 2]);
    p.own(1, 3, 2, 3, ['brick', 3]);
    p.own(3, 4, 2, 2, ['paint', 2]);
  }),
  'cards-row': card(13, 6, (p) => {
    (([['paint', 2], ['warmLight', 2], ['blue', 2]]) as Ink[]).forEach((ink, i) => {
      p.rect(i * 4 + (i === 1 ? 1 : 0), i === 1 ? 0 : 1, 4, 6 - (i === 1 ? 0 : 1), ink, 1);
      p.rect(i * 4 + 1 + (i === 1 ? 1 : 0), 2, 2, 2, (([['red', 1], ['leaf', 3], ['yellow', 1]]) as Ink[])[i] as Ink, 1);
    });
  }),
  'sprouts-row': card(13, 6, (p) => {
    for (let i = 0; i < 4; i++) {
      p.rect(i * 3 + 1, 4, 2, 2, ['plaster', 3], 1);
      p.rect(i * 3 + 1 + (i % 2), 1 + ((i * 2) % 3), 1, 3 - ((i * 2) % 3), ['leaf', 3], 1);
      p.dot(i * 3 + 1, 1 + ((i * 2) % 3), ['leaf', 4], 1);
    }
  }),
  certs: pic(31, 14, (p) => {
    p.fill(WHITE, OWN);
    for (const x of [0, 11, 21]) {
      p.frame(x, 0, 10, 14, MID);
      p.own(x + 2, 3, 6, 1, ['metal', 1]);
      p.own(x + 2, 6, 6, 1, ['metal', 3]);
      p.own(x + 2, 8, 4, 1, ['metal', 3]);
      p.own(x + 6, 10, 2, 2, ['red', 1]);
    }
  }),
  'drawings-row': pic(28, 18, (p) => {
    p.fill(WHITE, OWN);
    p.own(13, 0, 1, 18, ['metal', 3]);
    // A house with a sun, and a family.
    p.own(3, 9, 6, 6, ['red', 1]);
    for (let i = 0; i < 4; i++) p.own(2 + i, 8 - i, 8 - i * 2, 1, ['wood', 2]);
    p.own(5, 11, 2, 4, ['wood', 1]);
    p.own(10, 1, 2, 2, ['yellow', 1]);
    p.own(1, 15, 11, 1, ['leaf', 3]);
    ([[16, 7, ['blue', 1]], [20, 6, ['red', 1]], [24, 10, ['yellow', 1]]] as const).forEach(([x, y, ink]) => {
      p.own(x, y - 2, 2, 2, ['brick', 3]);
      p.own(x, y, 2, 5, ink);
      p.own(x, y + 5, 1, 2, INK);
      p.own(x + 1, y + 5, 1, 2, INK);
    });
    p.own(15, 17, 12, 1, ['leaf', 3]);
  }),
  'stars-grid': pic(26, 22, (p) => {
    p.fill(MID);
    p.own(1, 1, 24, 20, WHITE);
    p.rect(1, 1, 24, 3, MID);
    for (let r = 0; r < 5; r++) {
      p.own(2, 5 + r * 3, 5, 1, ['metal', 1]);
      for (let c = 0; c < 6; c++) if (p.next() < 0.6) p.own(9 + c * 3, 5 + r * 3, 2, 2, (([['yellow', 1], ['red', 1], ['blue', 2]]) as Ink[])[p.int(0, 2)] as Ink);
    }
  }),
  'body-chart': pic(18, 32, (p) => {
    p.fill(MID);
    p.own(1, 1, 16, 30, ['paint', 2]);
    p.own(7, 3, 4, 4, ['brick', 3]);
    p.own(5, 8, 8, 10, ['brick', 3]);
    p.own(3, 9, 2, 9, ['brick', 3]);
    p.own(13, 9, 2, 9, ['brick', 3]);
    p.own(5, 18, 3, 11, ['brick', 3]);
    p.own(10, 18, 3, 11, ['brick', 3]);
    p.own(6, 9, 2, 3, ['red', 1]);
    p.own(9, 9, 3, 4, ['red', 0]);
    p.own(7, 13, 4, 3, ['yellow', 1]);
    p.own(8, 3, 2, 2, ['blue', 2]);
    for (const y of [5, 11, 15, 22]) p.own(15, y, 2, 1, INK);
  }),
  jersey: pic(20, 24, (p) => {
    p.fill(['wood', 0], OWN);
    p.own(1, 1, 18, 22, ['paint', 2]);
    p.rect(5, 6, 10, 14, MID);
    p.rect(2, 6, 3, 6, MID);
    p.rect(15, 6, 3, 6, MID);
    p.own(8, 6, 4, 2, ['paint', 2]);
    p.own(9, 11, 2, 6, ['paint', 2]);
    p.rect(5, 19, 10, 1, DARK);
  }),
  'pennant-row': card(29, 15, (p) => {
    for (let k = 0; k < 3; k++) for (let y = 0; y < 13; y++) {
      const half = 4 - Math.floor(y / 3);
      for (let x = -half; x <= half; x++) p.dot(4 + k * 10 + x, y, k === 1 ? WHITE : y < 2 ? LIGHT : MID, k === 1 ? 1 : 0);
    }
  }),
  bunting: card(54, 11, (p) => {
    for (let x = 0; x < 54; x++) {
      const y = Math.round(3 - 3 * Math.sin((x / 53) * Math.PI) * -1);
      p.dot(x, y > 6 ? 6 : y, INK, 1);
      const [cell, into] = [Math.floor(x / 6), x % 6];
      const tall = 5 - Math.abs(into - 2.5) * 1.8;
      for (let k = 1; k <= tall; k++) p.dot(x, y + k, (([['red', 1], ['yellow', 1], ['blue', 2], ['green', 1]]) as Ink[])[cell % 4] as Ink, 1);
    }
  }),
  'altar-front': pic(16, 17, (p) => {
    p.fill(MID);
    p.frame(0, 0, 16, 17, ['yellow', 1], OWN);
    p.own(3, 3, 10, 9, ['red', 0]);
    p.own(6, 4, 4, 7, ['yellow', 1]);
    p.own(7, 5, 2, 2, ['brick', 3]);
    p.lit(3, 10, 1, 2, ['warmLight', 2]);
    p.lit(12, 10, 1, 2, ['warmLight', 2]);
    p.own(6, 13, 4, 2, ['metal', 2]);
    p.own(7, 12, 1, 1, ['red', 1]);
  }),
  'coat-front': card(16, 34, (p) => {
    p.rect(7, 0, 2, 2, ['metal', 3], 1);
    for (let y = 2; y < 34; y++) {
      const half = y < 6 ? 3 + (y - 2) : 7;
      p.rect(8 - half, y, half * 2, 1, MID);
    }
    p.rect(2, 7, 1, 18, DARK);
    p.rect(13, 7, 1, 18, DARK);
    p.rect(8, 6, 1, 28, DARK);
    p.rect(6, 3, 4, 3, LIGHT);
    for (const y of [10, 15, 20]) p.rect(9, y, 1, 1, ['metal', 3], 1);
    p.rect(3, 21, 4, 1, DARK);
    p.rect(10, 21, 3, 1, DARK);
    p.rect(1, 33, 14, 1, DARK);
  }),
  'bag-school': pic(11, 13, (p) => {
    p.fill(MID);
    p.rect(0, 0, 11, 1, LIGHT);
    p.rect(1, 6, 9, 6, DARK);
    p.rect(2, 7, 7, 4, MID);
    p.own(3, 5, 1, 2, ['metal', 3]);
    p.own(7, 5, 1, 2, ['metal', 3]);
    p.own(4, 8, 3, 1, ['yellow', 1]);
  }),
  'bag-paper': pic(9, 14, (p) => {
    p.fill(MID);
    p.rect(0, 0, 9, 1, LIGHT);
    p.own(2, 5, 5, 4, WHITE);
    p.own(3, 6, 3, 2, ['red', 1]);
    p.rect(8, 1, 1, 13, DARK);
  }),
  packed: pic(30, 22, (p) => {
    p.fill(MID);
    p.own(1, 1, 28, 20, ['plaster', 2]);
    p.own(2, 2, 12, 9, ['blue', 2]);
    p.own(2, 6, 12, 1, ['blue', 1]);
    p.own(15, 2, 13, 6, ['paint', 2]);
    p.own(15, 9, 7, 11, ['red', 1]);
    p.own(18, 9, 1, 11, ['red', 0]);
    p.own(2, 12, 6, 8, ['green', 1]);
    p.own(9, 13, 5, 7, ['metal', 1]);
    p.own(23, 9, 5, 6, ['asphalt', 1]);
    p.own(23, 16, 5, 4, ['warmLight', 1]);
  }),
  'stove-door': pic(20, 24, (p) => {
    p.fill(MID);
    p.frame(0, 0, 20, 24, DARK);
    p.frame(3, 3, 14, 11, ['metal', 1], OWN);
    p.own(4, 4, 12, 9, INK);
    p.own(6, 10, 8, 2, ['brick', 2]);
    p.own(8, 9, 4, 1, ['red', 1]);
    p.own(16, 7, 2, 3, ['metal', 3]);
    p.rect(3, 17, 14, 3, DARK);
    p.own(6, 18, 8, 1, ['metal', 2]);
  }),
  'heater-front': pic(14, 14, (p) => {
    p.fill(MID);
    p.own(2, 2, 10, 7, ['metal', 0]);
    for (let y = 3; y < 9; y += 2) p.own(2, y, 10, 1, ['metal', 2]);
    p.own(5, 3, 4, 5, ['brick', 2]);
    p.own(3, 11, 8, 1, INK);
  }),
  'woven-rug': pic(64, 45, (p) => {
    p.fill(MID);
    for (const [i, ink] of ([[0, INK], [2, ['plaster', 3]], [4, INK]] as const)) p.frame(i, i, 64 - i * 2, 45 - i * 2, ink, OWN);
    for (let k = 0; k < 3; k++) {
      const cx = 16 + k * 16;
      for (let r = 9; r > 0; r -= 3) for (let y = -r; y <= r; y++) p.rect(cx - (r - Math.abs(y)), 22 + y, (r - Math.abs(y)) * 2 + 1, 1, r === 6 ? LIGHT : DARK);
      p.own(cx - 1, 21, 3, 3, ['yellow', 1]);
    }
    for (let x = 0; x < 64; x += 2) {
      p.own(x, 0, 1, 1, ['plaster', 3]);
      p.own(x, 44, 1, 1, ['plaster', 3]);
    }
  }),
  'straw-mat': pic(58, 29, (p) => {
    p.fill(MID);
    for (let y = 0; y < 29; y += 2) p.rect(0, y, 58, 1, LIGHT);
    for (let i = 0; i < 30; i++) p.rect(p.int(0, 50), p.int(1, 27), p.int(3, 8), 1, DARK);
    p.own(0, 0, 58, 2, ['green', 0]);
    p.own(0, 27, 58, 2, ['green', 0]);
  }),
  'yoga-mat': pic(20, 55, (p) => {
    p.fill(MID);
    p.frame(0, 0, 20, 55, LIGHT);
    for (let y = 4; y < 52; y += 3) for (let x = 3 + (y % 2); x < 18; x += 4) p.rect(x, y, 1, 1, DARK);
  }),
  'fan-blades': card(40, 40, (p) => {
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) for (let r = 5; r < 20; r++) for (let k = -2; k <= 2; k++) {
      const [x, y] = [20 + dx * r - dy * k, 20 + dy * r + dx * k];
      p.dot(x, y, k === -2 ? LIGHT : k === 2 ? DARK : MID);
    }
    p.disc(20, 20, 5, ['metal', 2], 1);
    p.disc(20, 20, 3, ['warmLight', 3], 1);
  }),
  'flowers-tied': card(13, 7, (p) => {
    for (let x = 5; x < 13; x++) for (let y = 3 - ((x - 5) >> 2); y < 5 + ((x - 5) >> 2); y++) p.dot(x, y, MID);
    for (const [x, y, ink] of [[0, 2, ['red', 1]], [1, 4, ['warmLight', 1]], [3, 1, ['red', 1]], [3, 4, ['paint', 2]], [2, 3, ['leaf', 3]], [4, 3, ['leaf', 2]]] as const) p.rect(x, y, 2, 2, ink, 1);
  }),
  'books-row': pic(16, 11, (p) => {
    p.fill(MID);
    spines(p, 1, 2, 14, 8, 0.85);
    p.rect(0, 10, 16, 1, GAP);
  }),
  // The sign over a lift: figures of light on a dark plate, and which way the car goes.
  ...(Object.fromEntries(Object.entries(LIFT_FIGURES).map(([name, rows]) => [`lift-${name}`, pic(6, 9, (p) => {
    p.fill(INK, OWN);
    rows.forEach((bits, y) => {
      for (let x = 0; x < 5; x++) if ((bits >> (4 - x)) & 1) p.lit(x, y + 1, 1, 1, ['warmLight', 1]);
    });
  })])) as Record<`lift-${keyof typeof LIFT_FIGURES}`, Picture>),
  'lift-bar': pic(50, 3, (p) => {
    p.fill(['warmLight', 2], OWN);
    p.lit(0, 1, 50, 1, ['warmLight', 3]);
  }),
} satisfies Record<string, Picture>;
