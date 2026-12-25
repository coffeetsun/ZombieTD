import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, GAP, LIGHT, MID, OWN, type Pen, pic, type Picture } from './kit.ts';

/** The faces of what stands in hotels. */
const WHITE: Ink = ['paint', 2];
const SHADE: Ink = ['paint', 0];
const GOLD: Ink = ['warmLight', 1];

/** A bed that somebody made this morning: white, with a band of cloth over its foot. */
function made(p: Pen, pillows: number): void {
  p.fill(WHITE, OWN);
  const w = Math.floor((p.w - 6) / pillows);
  for (let i = 0; i < pillows; i++) {
    const x = 3 + i * w;
    p.own(x, 4, w - 2, 12, ['paint', 1]);
    p.own(x + 1, 4, w - 4, 10, WHITE);
    p.own(x + 3, 9, w - 8, 1, SHADE);
    // A cushion before each.
    p.rect(x + Math.floor(w / 2) - 5, 14, 9, 6, MID);
    p.rect(x + Math.floor(w / 2) - 5, 19, 9, 1, DARK);
  }
  p.own(0, 22, p.w, 1, SHADE);
  p.own(0, 25, p.w, 1, ['paint', 1]);
  const y = p.h - 21;
  p.rect(0, y, p.w, 15, MID);
  p.rect(0, y, p.w, 1, LIGHT);
  p.rect(0, y + 14, p.w, 1, DARK);
  for (let x = 3; x < p.w - 2; x += 6) p.rect(x, y + 5 + ((x / 3) % 2) * 3, 3, 1, LIGHT);
}

export const HOTEL_PICTURES = {
  'made-double': pic(51, 66, (p) => made(p, 2)),
  'made-single': pic(35, 66, (p) => made(p, 1)),
  'made-king': pic(64, 68, (p) => made(p, 2)),
  buttoned: pic(64, 26, (p) => {
    p.fill(MID);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) p.rect(3 + i * 7 + (j % 2) * 3, 4 + j * 8, 1, 1, DARK);
    p.frame(0, 0, 64, 26, DARK);
    p.rect(1, 1, 62, 1, LIGHT);
  }),
  'open-wardrobe': pic(34, 67, (p) => {
    p.fill(MID);
    p.own(2, 3, 30, 47, ['earth', 0]);
    p.own(2, 8, 30, 1, ['metal', 3]);
    // Hangers, a robe, an iron, a blanket on the shelf.
    for (const x of [5, 9, 13]) { p.own(x, 9, 1, 2, ['metal', 3]); p.own(x - 1, 11, 3, 1, ['wood', 2]); }
    p.own(18, 10, 8, 26, WHITE); p.own(21, 10, 1, 24, SHADE); p.own(18, 22, 8, 1, SHADE);
    p.own(27, 12, 4, 20, ['blue', 2]);
    p.own(3, 42, 14, 7, ['plaster', 2]); p.own(3, 45, 14, 1, ['plaster', 0]);
    p.own(20, 45, 9, 4, ['metal', 3]);
    p.rect(2, 50, 30, 1, LIGHT);
    for (const y of [52, 59]) { p.frame(2, y, 30, 6, GAP); p.own(15, y + 2, 4, 1, ['metal', 3]); }
  }),
  'minibar-front': pic(17, 26, (p) => {
    p.fill(MID);
    p.frame(1, 2, 15, 22, DARK);
    p.own(2, 3, 13, 20, ['glass', 1]);
    for (let j = 0; j < 3; j++) { for (let i = 0; i < 4; i++) p.own(3 + i * 3, 5 + j * 6, 2, 4, ([['red', 1], ['green', 1], ['yellow', 1], ['blue', 2]] as Ink[])[(i + j) % 4] as Ink); p.own(2, 9 + j * 6, 13, 1, ['metal', 3]); }
  }),
  'landscape-wide': pic(42, 20, (p) => {
    p.fill(MID);
    p.own(2, 2, 38, 16, ['warmLight', 3]);
    for (let i = 0; i < 38; i++) {
      const a = Math.round(4 + Math.sin(i / 6) * 2 + Math.sin(i / 2.6));
      p.own(2 + i, 18 - a - 3, 1, a + 3, ['blue', 2]);
      const b = Math.round(3 + Math.sin(i / 5 + 2) * 1.6);
      p.own(2 + i, 18 - b, 1, b, ['leaf', 3]);
    }
    p.disc(31, 6, 2, GOLD, OWN);
  }),
  'sheets-tall': pic(30, 54, (p) => {
    p.fill(MID);
    for (let j = 0; j < 4; j++) {
      const y = 2 + j * 13;
      p.own(1, y, 28, 11, ['earth', 0]);
      for (let i = 0; i < 3; i++) {
        const n = p.int(2, 4);
        for (let k = 0; k < n; k++) p.own(2 + i * 9, y + 9 - k * 2, 8, 2, k % 2 ? ['paint', 1] : j % 2 ? ['blue', 2] : WHITE);
      }
      p.rect(0, y + 11, 30, 2, LIGHT);
    }
  }),
  'cart-side': pic(40, 30, (p) => {
    p.fill(['metal', 1], OWN);
    for (let j = 0; j < 2; j++) {
      p.own(1, 13 + j * 14, 38, 1, ['metal', 3]);
      for (let i = 0; i < 5; i++) p.own(2 + i * 7, 4 + j * 14 + (i % 2) * 2, 6, 9 - (i % 2) * 2, ([WHITE, ['blue', 2], WHITE, ['plaster', 2], WHITE] as Ink[])[i] as Ink);
      for (let i = 0; i < 5; i++) p.own(2 + i * 7, 8 + j * 14, 6, 1, SHADE);
    }
  }),
  'ice-front': pic(25, 55, (p) => {
    p.fill(MID);
    p.lit(3, 3, 19, 11, ['blue', 2]);
    for (let i = 0; i < 5; i++) p.lit(5 + i * 3, 5 + ((i * 5) % 6), 3, 3, WHITE);
    p.own(5, 18, 15, 16, ['asphalt', 1]);
    p.own(10, 18, 5, 4, ['metal', 3]);
    p.own(6, 31, 13, 2, ['metal', 2]);
    p.lit(17, 15, 2, 2, ['green', 1]);
    p.frame(3, 38, 19, 14, DARK);
  }),
  'keys-wall': pic(48, 30, (p) => {
    p.fill(MID);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) {
      const [x, y] = [2 + i * 5, 2 + j * 9];
      p.own(x, y, 4, 8, ['earth', 0]);
      if (p.next() < 0.7) { p.own(x + 1, y + 1, 1, 2, GOLD); p.own(x + 1, y + 3, 2, 3, ['red', 1]); }
      if (p.next() < 0.2) p.own(x, y + 5, 3, 3, WHITE);
    }
  }),
  'rug-hotel': pic(96, 66, (p) => {
    p.fill(MID);
    p.frame(0, 0, 96, 66, DARK);
    p.frame(3, 3, 90, 60, ['warmLight', 1], OWN);
    p.frame(5, 5, 86, 56, DARK);
    for (let y = 12; y < 58; y += 10) for (let x = 12; x < 88; x += 12) {
      const o = ((y - 12) / 10) % 2 ? 6 : 0;
      if (x + o > 86) continue;
      p.disc(x + o, y, 2.4, LIGHT);
      p.own(x + o, y, 1, 1, GOLD);
    }
  }),
  'food-buffet': pic(68, 24, (p) => {
    p.fill(WHITE, OWN);
    const food: readonly Ink[] = [['warmLight', 1], ['red', 1], ['leaf', 4], ['earth', 2], ['yellow', 1], ['plaster', 2]];
    for (let i = 0; i < 5; i++) {
      p.disc(8 + i * 13, 12, 5.8, ['metal', 3], OWN);
      p.disc(8 + i * 13, 12, 4.6, food[i] as Ink, OWN);
      for (let k = 0; k < 8; k++) p.own(5 + i * 13 + p.int(0, 6), 9 + p.int(0, 6), 1, 1, food[(i + 2) % 6] as Ink);
    }
  }),
  waves: pic(90, 64, (p) => {
    p.fill(['water', 2], OWN);
    for (let i = 0; i < 90; i++) {
      const [x, y] = [p.int(0, 84), p.int(0, 63)];
      p.own(x, y, p.int(2, 6), 1, p.next() < 0.6 ? ['water', 3] : ['blue', 2]);
    }
    for (let x = 14; x < 90; x += 30) for (let y = 0; y < 64; y += 5) p.own(x, y, 2, 3, ['blue', 1]);
  }),
  robe: card(16, 40, (p) => {
    p.own(7, 0, 2, 2, ['metal', 3]);
    p.rect(3, 2, 10, 4, LIGHT);
    p.rect(1, 5, 14, 12, MID);
    p.rect(2, 17, 12, 22, LIGHT);
    p.rect(7, 4, 1, 34, DARK);
    p.rect(2, 20, 12, 2, MID);
    p.rect(4, 22, 1, 9, MID);
  }),
  drops: card(38, 24, (p) => {
    for (let x = 1; x < 37; x += 3) for (let y = 2; y < 24 - Math.abs(x - 18) * 0.7; y += 3) p.lit(x, y, 1, 2, y % 2 ? ['warmLight', 3] : ['warmLight', 2]);
  }),
} satisfies Record<string, Picture>;
