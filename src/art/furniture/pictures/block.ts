import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, GAP, INK, leaf, LIGHT, MID, OWN, pic, type Picture, things } from './kit.ts';

/** The faces of what a block has for everybody. */
export const BLOCK_PICTURES = {
  'coin-washer': pic(22, 35, (p) => {
    p.fill(MID);
    p.rect(0, 0, 22, 1, LIGHT);
    p.own(1, 2, 20, 6, ['metal', 0]);
    p.lit(3, 4, 5, 2, ['green', 1]);
    p.own(10, 4, 3, 2, ['metal', 3]);
    p.own(16, 3, 3, 4, ['yellow', 1]);
    p.own(17, 4, 1, 2, INK);
    p.disc(11, 20, 9, ['metal', 3], OWN);
    p.disc(11, 20, 7, ['glass', 0], OWN);
    p.disc(10, 22, 4, ['blue', 2], OWN);
    p.disc(13, 23, 2, ['paint', 2], OWN);
    p.own(7, 15, 3, 1, ['glass', 4]);
    p.own(0, 32, 22, 3, INK);
  }),
  dryer: pic(24, 59, (p) => {
    p.fill(MID);
    for (const y of [0, 28]) {
      p.rect(0, y, 24, 1, LIGHT);
      p.rect(0, y + 27, 24, 1, GAP);
      p.own(2, y + 2, 20, 4, ['metal', 0]);
      p.lit(4, y + 3, 4, 2, ['warmLight', 1]);
      p.own(18, y + 3, 2, 2, ['metal', 3]);
      p.disc(12, y + 17, 9.5, ['metal', 2], OWN);
      p.disc(12, y + 17, 7.6, ['glass', 1], OWN);
      p.disc(11, y + 19, 3, y ? ['red', 1] : ['paint', 1], OWN);
      p.own(8, y + 12, 3, 1, ['glass', 4]);
    }
    p.own(0, 56, 24, 3, INK);
  }),
  drinks: pic(31, 59, (p) => {
    p.fill(MID);
    p.rect(0, 0, 31, 1, LIGHT);
    p.lit(2, 2, 27, 30, ['paint', 2]);
    const cans: Ink[] = [['red', 1], ['blue', 1], ['green', 1], ['yellow', 1], ['metal', 3], ['warmLight', 0]];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        const ink = cans[(c >> 1) + r * 2 < 6 ? ((c >> 1) + r * 2) % 6 : (c + r) % 6] as Ink;
        p.own(4 + c * 3, 4 + r * 10, 2, 6, ink);
        p.own(4 + c * 3, 4 + r * 10, 2, 1, ['metal', 3]);
        p.lit(4 + c * 3, 11 + r * 10, 2, 1, ['blue', 2]);
      }
      p.own(2, 12 + r * 10, 27, 1, ['metal', 1]);
    }
    p.own(20, 36, 7, 8, ['metal', 0]);
    p.lit(21, 37, 5, 2, ['green', 1]);
    p.own(23, 41, 1, 2, ['metal', 3]);
    p.own(4, 47, 20, 6, INK);
    p.own(5, 48, 18, 2, ['metal', 0]);
    p.own(0, 57, 31, 2, INK);
  }),
  /** Small stones in cement, ground flat, in the colour of the piece. */
  terrazzo: pic(18, 18, (p) => {
    p.fill(MID);
    for (let i = 0; i < 46; i++) p.dot(p.int(0, 17), p.int(0, 17), i % 3 === 0 ? DARK : LIGHT);
    for (let i = 0; i < 7; i++) p.dot(p.int(0, 17), p.int(0, 17), ['concrete', 1], OWN);
  }),
  chessboard: pic(16, 16, (p) => {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) p.own(c * 2, r * 2, 2, 2, (r + c) % 2 === 0 ? ['paint', 2] : ['asphalt', 1]);
  }),
  'board-block': pic(54, 37, (p) => {
    p.fill(MID);
    p.rect(0, 0, 54, 5, DARK);
    p.own(3, 1, 18, 2, ['paint', 2]);
    p.own(2, 7, 50, 28, ['earth', 3]);
    const papers: Ink[] = [['paint', 2], ['plaster', 3], ['yellow', 1], ['paint', 2], ['blue', 2]];
    let x = 4;
    for (let i = 0; x < 46; i++) {
      const [w, h] = [p.int(6, 10), p.int(9, 13)];
      for (const y of [8, 22]) {
        p.own(x, y, w, Math.min(h, 33 - y), papers[(i + y) % 5] as Ink);
        for (let line = 2; line < Math.min(h, 33 - y) - 2; line += 2) p.own(x + 1, y + line, w - 3 + (line % 4 === 0 ? 1 : 0), 1, (i + line) % 5 === 0 ? ['red', 1] : ['asphalt', 2]);
      }
      x += w + 2;
    }
    // The pane before it.
    for (let i = 0; i < 12; i++) p.own(40 - i, 8 + i * 2, 1, 2, ['glass', 4]);
  }),
  mesh: card(38, 60, (p) => {
    // Wire on a frame: one sees through it.
    for (let y = 0; y < 60; y++) for (let x = 0; x < 38; x++) if ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0) p.dot(x, y, (x + y) % 12 === 0 ? LIGHT : MID);
    p.frame(0, 0, 38, 60, LIGHT);
    p.rect(1, 0, 1, 60, DARK);
    p.rect(19, 0, 2, 60, MID);
    p.rect(21, 28, 4, 5, ['yellow', 1], 1);
    p.rect(22, 30, 1, 1, INK, 1);
  }),
  heap: pic(36, 58, (p) => {
    p.own(0, 0, 36, 58, ['concrete', 0]);
    things(p, 1, 2, 34, 17, 0);
    things(p, 0, 20, 36, 18, 1);
    things(p, 0, 39, 36, 19, 0);
  }),
  switches: pic(29, 60, (p) => {
    p.fill(MID);
    leaf(p, 1, 1, 13, 55, 'right');
    leaf(p, 14, 1, 14, 55, 'left');
    p.own(5, 10, 6, 5, ['yellow', 1]);
    p.own(7, 11, 2, 3, INK);
    for (let i = 0; i < 4; i++) p.lit(18 + (i % 2) * 5, 8 + (i >> 1) * 4, 2, 2, i === 1 ? ['red', 1] : ['green', 1]);
    p.own(17, 18, 8, 5, ['asphalt', 0]);
    p.own(18, 20, 6, 1, ['warmLight', 1]);
    for (let y = 40; y < 52; y += 2) p.rect(4, y, 8, 1, GAP);
    p.own(0, 57, 29, 3, INK);
  }),
  'bin-front': pic(38, 34, (p) => {
    p.fill(MID);
    p.rect(0, 0, 38, 4, LIGHT);
    p.rect(0, 4, 38, 1, GAP);
    for (const x of [6, 18, 31]) p.rect(x, 7, 1, 22, DARK);
    p.own(15, 12, 9, 8, ['paint', 2]);
    p.own(17, 14, 5, 4, ['green', 1]);
    p.rect(0, 30, 38, 1, DARK);
    p.own(0, 31, 38, 3, INK);
  }),
  sorted: pic(40, 30, (p) => {
    p.fill(MID);
    for (const [i, ink] of ([['blue', 1], ['green', 1], ['yellow', 1]] as Ink[]).entries()) {
      const x = 1 + i * 13;
      leaf(p, x, 0, 12, 28);
      p.own(x + 1, 4, 10, 9, ink);
      if (i === 0) p.own(x + 3, 8, 6, 1, INK);
      else p.disc(x + 6, 8.5, 2.4, INK, OWN);
      p.own(x + 3, 17, 6, 5, ['paint', 2]);
    }
    p.own(0, 28, 40, 2, INK);
  }),
  court: pic(87, 48, (p) => {
    p.fill(MID);
    for (let i = 0; i < 30; i++) p.rect(p.int(0, 80), p.int(0, 47), p.int(2, 6), 1, DARK);
    p.frame(0, 0, 87, 48, ['paint', 2], OWN);
    p.own(0, 23, 87, 1, ['paint', 2]);
  }),
  net: card(49, 6, (p) => {
    p.rect(0, 0, 49, 1, ['paint', 2], 1);
    for (let x = 0; x < 49; x++) for (let y = 1; y < 6; y++) if ((x + y) % 2) p.dot(x, y, INK, 1);
  }),
} satisfies Record<string, Picture>;
