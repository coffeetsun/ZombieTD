import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, GAP, INK, LIGHT, MID, OWN, type Pen, pic, type Picture } from './kit.ts';
import { lines } from './office.ts';

/** The faces of what stands in schools. What is on the boards is no writing that anybody can read. */
const CHALK: Ink = ['tile', 3];
const SLATE: Ink = ['green', 0];
const WHITE: Ink = ['paint', 2];
const COLOURS: readonly Ink[] = [['red', 1], ['blue', 2], ['yellow', 1], ['green', 1], ['warmLight', 1], ['blue', 1]];
const hue = (i: number): Ink => COLOURS[i % COLOURS.length] as Ink;

function slate(p: Pen): void {
  p.fill(MID);
  p.own(2, 2, p.w - 4, p.h - 6, SLATE);
  // Where a hand has wiped it.
  for (let i = 0; i < 9; i++) p.own(3 + p.int(0, p.w - 20), 4 + p.int(0, p.h - 14), p.int(6, 14), 1, ['leaf', 1]);
  p.rect(2, p.h - 4, p.w - 4, 2, LIGHT);
  p.own(p.w - 18, p.h - 5, 6, 2, ['earth', 2]);
  for (let i = 0; i < 4; i++) p.own(6 + i * 4, p.h - 5, 2, 1, i === 2 ? ['yellow', 1] : WHITE);
}
/** Doors of small lockers, three across and two high. */
function lockers(p: Pen, across: number, down: number): void {
  p.fill(MID);
  const [w, h] = [p.w / across, p.h / down];
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const [x, y] = [Math.round(i * w), Math.round(j * h)];
    p.frame(x, y, Math.round(w), Math.round(h), GAP);
    for (let k = 0; k < 3; k++) p.rect(x + 3, y + 3 + k * 2, Math.round(w) - 6, 1, DARK);
    p.own(x + Math.round(w) - 4, y + Math.round(h / 2), 2, 3, ['metal', 0]);
    if (p.next() < 0.3) p.own(x + 3, y + 12, 4, 3, hue(p.int(0, 5)));
  }
}

export const SCHOOL_PICTURES = {
  slate: pic(94, 38, (p) => {
    slate(p);
    // Sums, a shape and a long line of something.
    lines(p, 6, 6, 26, 5, CHALK, 4);
    p.frame(40, 8, 14, 12, CHALK, OWN);
    p.line(40, 8, 53, 19, CHALK, OWN);
    p.own(46, 23, 3, 1, ['yellow', 1]);
    for (let i = 0; i < 20; i++) p.own(62 + i, 18 - Math.round(Math.sin(i / 3) * 5), 1, 1, i > 12 ? ['yellow', 1] : CHALK);
    p.own(61, 8, 1, 18, CHALK);
    p.own(61, 26, 24, 1, CHALK);
  }),
  'slate-small': pic(56, 34, (p) => {
    slate(p);
    lines(p, 6, 6, 18, 4, CHALK, 4);
    p.disc(38, 13, 7, CHALK, OWN);
    p.disc(38, 13, 5.8, SLATE, OWN);
    p.line(38, 13, 43, 9, ['yellow', 1], OWN);
  }),
  paintings: pic(54, 30, (p) => {
    p.fill(MID);
    p.frame(0, 0, p.w, p.h, DARK);
    for (let i = 0; i < 8; i++) {
      const [x, y] = [3 + (i % 4) * 12, 3 + (i >> 2) * 13];
      p.own(x, y, 10, 11, WHITE);
      // A house, a sun, somebody, a flower.
      if (i % 4 === 0) { p.own(x + 2, y + 5, 6, 5, hue(i)); p.line(x + 1, y + 5, x + 5, y + 2, hue(i + 1), OWN); p.line(x + 5, y + 2, x + 8, y + 5, hue(i + 1), OWN); }
      else if (i % 4 === 1) { p.disc(x + 5, y + 5, 2.6, ['warmLight', 1], OWN); for (const [a, b] of [[5, 0], [0, 5], [9, 5], [1, 1], [8, 9]] as const) p.own(x + a, y + b, 1, 1, ['yellow', 1]); }
      else if (i % 4 === 2) { p.disc(x + 5, y + 3, 1.7, ['plaster', 1], OWN); p.own(x + 4, y + 5, 3, 3, hue(i)); p.own(x + 4, y + 8, 1, 2, INK); p.own(x + 6, y + 8, 1, 2, INK); }
      else { p.own(x + 5, y + 5, 1, 5, ['green', 1]); p.disc(x + 5, y + 4, 2, hue(i + 2), OWN); }
      p.own(x + 4, y - 1, 2, 1, hue(i + 3));
    }
  }),
  cubby: pic(38, 36, (p) => {
    p.fill(MID);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
      const [x, y] = [1 + i * 9, 1 + j * 12];
      p.own(x, y, 8, 10, ['earth', 0]);
      const kind = p.int(0, 4);
      if (kind < 3) p.own(x + 1, y + 10 - (4 + kind), 6, 4 + kind, hue(p.int(0, 5)));
      if (kind === 3) { p.disc(x + 4, y + 7, 2.4, hue(p.int(0, 5)), OWN); }
      p.rect(x, y + 10, 8, 1, LIGHT);
    }
  }),
  'shoes-many': pic(38, 42, (p) => {
    p.fill(MID);
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      const [x, y] = [1 + i * 7, 1 + j * 8];
      p.own(x, y, 6, 7, ['earth', 0]);
      if (p.next() < 0.75) for (const k of [0, 3]) { p.own(x + k, y + 4, 2, 3, hue(p.int(0, 5))); p.own(x + k, y + 6, 2, 1, WHITE); }
    }
  }),
  'lockers-six': pic(30, 57, (p) => lockers(p, 3, 2)),
  'coats-row': card(45, 29, (p) => {
    for (let y = 0; y < 4; y++) p.rect(0, y, 45, 1, y === 0 ? LIGHT : MID);
    for (let i = 0; i < 6; i++) {
      const x = 3 + i * 7;
      p.own(x + 1, 3, 1, 2, ['metal', 3]);
      if (i === 4) continue;
      const long = p.int(13, 22);
      for (let y = 0; y < long; y++) p.own(x - (y > 3 ? 1 : 0), 5 + y, y > 3 ? 6 : 4, 1, y % 5 === 4 ? ['ink', 0] : hue(i + 1));
      p.own(x + 1, 7, 1, long - 4, ['paint', 1]);
    }
  }),
  bones: card(16, 54, (p) => {
    const bone: Ink = ['paint', 2];
    p.disc(8, 5, 4, bone, OWN);
    p.own(6, 4, 1, 2, INK); p.own(9, 4, 1, 2, INK); p.own(6, 8, 5, 1, ['paint', 0]);
    p.own(7, 9, 2, 20, bone);
    for (let i = 0; i < 6; i++) p.own(4, 12 + i * 2, 8, 1, bone);
    p.own(3, 11, 10, 1, bone); p.own(4, 27, 8, 3, bone); p.own(7, 28, 2, 1, INK);
    for (const x of [1, 14]) { p.own(x, 12, 1, 10, bone); p.own(x, 23, 1, 8, bone); }
    for (const x of [5, 10]) { p.own(x, 30, 1, 11, bone); p.own(x, 42, 1, 10, bone); p.own(x - 1, 52, 3, 1, bone); }
  }),
  'paint-stains': pic(48, 28, (p) => {
    p.fill(MID);
    for (let i = 0; i < 26; i++) p.disc(p.int(2, 45), p.int(2, 25), 0.8 + p.next() * 1.4, hue(i), OWN);
    p.own(6, 5, 11, 8, WHITE); p.disc(11, 9, 2.4, ['red', 1], OWN);
    p.own(30, 14, 11, 9, WHITE); p.own(32, 18, 7, 3, ['blue', 2]);
    p.own(22, 6, 4, 4, ['blue', 1]); p.own(23, 7, 2, 2, ['water', 3]);
  }),
  'sheets-drying': pic(25, 48, (p) => {
    p.fill(DARK);
    for (let j = 0; j < 12; j++) {
      p.rect(1, 2 + j * 4, 23, 1, LIGHT);
      if (j % 4 !== 3) { p.own(3, 3 + j * 4, 19, 1, WHITE); p.own(4 + p.int(0, 6), 3 + j * 4, p.int(4, 9), 1, hue(j)); }
    }
  }),
  'kiln-front': pic(25, 38, (p) => {
    p.fill(MID);
    p.frame(2, 8, 21, 22, DARK);
    p.own(4, 10, 17, 18, ['metal', 1]);
    p.disc(12, 19, 2.5, ['metal', 0], OWN);
    p.lit(12, 19, 1, 1, ['warmLight', 0]);
    p.own(20, 17, 2, 5, ['metal', 3]);
    p.own(4, 2, 17, 4, ['asphalt', 1]);
    p.lit(6, 3, 5, 2, ['red', 1]);
  }),
  'books-deep': pic(31, 48, (p) => {
    p.fill(MID);
    for (let j = 0; j < 4; j++) {
      const y = 2 + j * 12;
      p.own(1, y, 29, 10, ['earth', 0]);
      let x = 1;
      while (x < 28) {
        const [w, h] = [p.int(1, 3), p.int(6, 9)];
        if (p.next() < 0.1) { x += 2; continue; }
        p.own(x, y + 10 - h, Math.min(w, 30 - x), h, hue(p.int(0, 5)));
        if (w > 1) p.own(x, y + 12 - h, w, 1, ['paint', 1]);
        x += w + (p.next() < 0.15 ? 1 : 0);
      }
      p.rect(0, y + 10, 31, 2, LIGHT);
    }
  }),
  'screens-two': card(44, 14, (p) => {
    for (const x of [3, 25]) {
      p.own(x, 0, 16, 11, ['asphalt', 0]);
      p.lit(x + 1, 1, 14, 9, x < 10 ? ['paint', 2] : ['blue', 1]);
      p.lit(x + 2, 3, 8, 1, x < 10 ? ['blue', 2] : ['paint', 2]);
      p.lit(x + 2, 5, 5, 3, ['green', 1]);
      p.own(x + 7, 11, 2, 3, ['asphalt', 1]);
    }
  }),
  'mat-top': pic(62, 38, (p) => {
    p.fill(MID);
    p.frame(0, 0, 62, 38, DARK);
    for (const x of [20, 41]) p.rect(x, 1, 1, 36, DARK);
    for (let i = 0; i < 26; i++) p.rect(p.int(2, 57), p.int(2, 35), 2, 1, LIGHT);
  }),
  'rungs-wall': card(31, 76, (p) => {
    for (const x of [0, 14, 28]) p.rect(x, 0, 3, 76, x === 14 ? MID : LIGHT);
    for (let y = 3; y < 74; y += 6) { p.rect(0, y, 31, 2, LIGHT); p.rect(0, y + 2, 31, 1, DARK); }
  }),
  'hoop-board': pic(40, 28, (p) => {
    p.fill(WHITE, OWN);
    p.frame(0, 0, 40, 28, ['red', 1], OWN);
    p.frame(13, 10, 14, 12, ['red', 1], OWN);
  }),
  'net-hoop': card(14, 18, (p) => {
    for (let y = 0; y < 18; y++) for (let x = 0; x < 14; x++) if ((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) p.dot(x, y, WHITE, OWN);
  }),
  'trays-hot': pic(62, 26, (p) => {
    p.fill(['metal', 2], OWN);
    const food: readonly Ink[] = [['warmLight', 1], ['red', 1], ['leaf', 4], ['plaster', 3], ['earth', 2]];
    for (let i = 0; i < 5; i++) {
      p.own(2 + i * 12, 3, 10, 18, ['metal', 0]);
      p.own(3 + i * 12, 4, 8, 16, food[i] as Ink);
      for (let k = 0; k < 9; k++) p.own(3 + i * 12 + p.int(0, 7), 4 + p.int(0, 15), 1, 1, food[(i + 1 + k) % 5] as Ink);
    }
  }),
  'rug-road': pic(76, 56, (p) => {
    p.fill(['green', 1], OWN);
    // A small town to push cars through.
    p.own(0, 24, 76, 9, ['asphalt', 2]); p.own(22, 0, 9, 56, ['asphalt', 2]); p.own(54, 0, 8, 28, ['asphalt', 2]);
    for (let x = 1; x < 76; x += 6) p.own(x, 28, 3, 1, WHITE);
    for (let y = 1; y < 56; y += 6) p.own(26, y, 1, 3, WHITE);
    for (const [x, y, w, h, c] of [[4, 5, 12, 12, 0], [36, 4, 13, 14, 1], [65, 6, 9, 13, 2], [4, 38, 13, 12, 4], [38, 38, 12, 13, 3], [57, 37, 15, 13, 0]] as const) { p.own(x, y, w, h, hue(c)); p.own(x + 1, y + 1, w - 2, 2, WHITE); }
    p.disc(46, 21, 2, ['green', 0], OWN); p.disc(10, 21, 2, ['green', 0], OWN); p.disc(68, 23, 2, ['green', 0], OWN);
    p.frame(0, 0, 76, 56, MID);
  }),
  'cups-gold': pic(38, 58, (p) => {
    p.fill(MID);
    for (let j = 0; j < 4; j++) {
      const y = 2 + j * 14;
      p.own(2, y, 34, 12, ['earth', 0]);
      for (let i = 0; i < 4; i++) {
        const x = 4 + i * 8;
        const gold: Ink = (i + j) % 3 === 0 ? ['metal', 3] : ['warmLight', 1];
        if ((i * 3 + j) % 7 === 6) continue;
        p.own(x, y + 3, 5, 4, gold); p.own(x + 1, y + 7, 3, 1, gold); p.own(x + 2, y + 8, 1, 2, gold); p.own(x + 1, y + 10, 3, 2, ['wood', 0]);
      }
      p.rect(1, y + 12, 36, 1, LIGHT);
    }
  }),
} satisfies Record<string, Picture>;
