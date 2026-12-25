import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, GAP, INK, LIGHT, MID, OWN, type Pen, pic, type Picture } from './kit.ts';

/** The faces of what stands in malls. Pictures of things only: there is no word on any of them. */
const WHITE: Ink = ['paint', 2];
const GAY: readonly Ink[] = [['red', 1], ['yellow', 1], ['green', 1], ['blue', 2], ['warmLight', 1], ['brick', 3]];
const gay = (i: number): Ink => GAY[i % GAY.length] as Ink;

/** A dish seen from above. */
function dish(p: Pen, x: number, y: number, i: number): void {
  p.lit(x, y + 1, 11, 7, WHITE);
  p.lit(x + 1, y, 9, 9, WHITE);
  p.lit(x + 2, y + 2, 7, 5, ([['warmLight', 1], ['red', 1], ['leaf', 3], ['yellow', 1], ['earth', 2], ['brick', 2]] as Ink[])[i % 6] as Ink);
  p.lit(x + 3 + (i % 3), y + 3, 2, 2, ([['leaf', 4], ['yellow', 1], ['red', 1]] as Ink[])[i % 3] as Ink);
}

export const MALL_PICTURES = {
  slatted: pic(61, 16, (p) => {
    for (let y = 0; y < 16; y += 4) {
      p.rect(0, y, 61, 3, MID);
      p.rect(0, y, 61, 1, LIGHT);
      p.own(0, y + 3, 61, 1, INK);
      for (let k = 0; k < 4; k++) p.rect(p.int(0, 50), y + 1, p.int(4, 10), 1, DARK);
    }
  }),
  'bin-holes': pic(28, 33, (p) => {
    p.fill(MID);
    p.rect(0, 0, 28, 1, LIGHT);
    for (const [x, ink] of [[1, ['green', 1]], [15, ['blue', 1]]] as [number, Ink][]) {
      p.frame(x, 1, 12, 31, DARK);
      p.own(x + 2, 5, 8, 5, INK);
      p.own(x + 2, 13, 8, 4, ink);
    }
  }),
  // The floors of a house one after the other, in colours, and where one stands.
  'map-floors': pic(32, 50, (p) => {
    p.fill(MID);
    p.lit(2, 2, 28, 46, ['paint', 1]);
    for (let j = 0; j < 3; j++) {
      const y = 4 + j * 15;
      p.lit(4, y, 24, 12, WHITE);
      for (let i = 0; i < 4; i++) {
        p.lit(5 + i * 6, y + 1, 5, 4, gay(i + j));
        p.lit(5 + i * 6, y + 7, 5, 4, gay(i + j + 3));
      }
      p.lit(5, y + 5, 22, 1, ['metal', 3]);
    }
    p.disc(17, 25, 2, ['red', 1], OWN);
  }),
  'screen-lady': pic(24, 62, (p) => {
    p.fill(MID);
    p.lit(2, 3, 20, 52, ['blue', 2]);
    p.lit(2, 36, 20, 19, ['warmLight', 2]);
    p.lit(8, 16, 8, 9, ['plaster', 3]);
    p.lit(7, 12, 10, 6, ['earth', 1]);
    p.lit(5, 25, 14, 22, ['red', 1]);
    p.lit(9, 25, 6, 3, ['plaster', 3]);
    for (let i = 0; i < 4; i++) p.lit(4 + i * 4, 49 + (i % 2), 3, 3, gay(i + 1));
    p.own(2, 56, 20, 1, GAP);
  }),
  'sweets-front': pic(61, 26, (p) => {
    p.fill(MID);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) {
      p.own(2 + i * 10, 2 + j * 12, 8, 10, ['glass', 2]);
      for (let k = 0; k < 14; k++) p.own(2 + i * 10 + p.int(0, 7), 5 + j * 12 + p.int(0, 6), 1, 1, gay(i + j * 2 + (k % 2)));
      p.own(2 + i * 10, 2 + j * 12, 8, 1, WHITE);
    }
  }),
  'cases-front': pic(61, 26, (p) => {
    p.fill(MID);
    p.own(1, 1, 59, 24, ['ink', 0]);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 10; i++) {
      const [x, y] = [3 + i * 6, 2 + j * 12];
      p.own(x, y, 4, 9, gay(p.int(0, 5)));
      p.own(x + 1, y + 1, 1, 2, INK);
      p.own(x, y + 8, 4, 1, DARK);
    }
  }),
  'fruit-front': pic(61, 26, (p) => {
    p.fill(MID);
    p.rect(0, 0, 61, 1, LIGHT);
    for (let i = 0; i < 5; i++) {
      p.disc(7 + i * 12, 13, 5, gay(i), OWN);
      p.disc(7 + i * 12, 13, 3, i % 2 ? ['warmLight', 3] : WHITE, OWN);
      p.own(6 + i * 12, 6, 2, 3, ['leaf', 2]);
    }
  }),
  'awning-gay': pic(64, 14, (p) => {
    for (let x = 0; x < 64; x++) {
      const white = Math.floor(x / 5) % 2 === 1;
      p.rect(x, 0, 1, 14, white ? WHITE : MID, white ? OWN : 0);
    }
    p.rect(0, 13, 64, 1, DARK);
  }),
  'booth-photo': pic(54, 63, (p) => {
    p.fill(MID);
    p.lit(2, 2, 50, 9, ['warmLight', 3]);
    for (let i = 0; i < 4; i++) { p.own(5 + i * 12, 3, 8, 7, ['blue', 2]); p.own(8 + i * 12, 4, 3, 3, ['plaster', 3]); p.own(7 + i * 12, 7, 5, 3, gay(i)); }
    // A curtain, somebody's stool under it, and a slot for the pictures.
    p.own(4, 14, 24, 46, INK);
    for (let x = 4; x < 28; x++) p.own(x, 14, 1, 30, x % 4 === 0 ? ['red', 0] : ['red', 1]);
    p.own(12, 50, 8, 2, ['metal', 3]); p.own(15, 52, 2, 8, ['metal', 1]);
    p.own(33, 18, 15, 20, WHITE);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { p.own(34 + i * 7, 19 + j * 10, 6, 8, ['blue', 2]); p.own(36 + i * 7, 21 + j * 10, 3, 3, ['plaster', 3]); p.own(35 + i * 7, 24 + j * 10, 5, 3, gay(i + j + 1)); }
    p.own(36, 44, 9, 5, INK);
  }),
  'capsule-front': pic(34, 42, (p) => {
    p.fill(MID);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
      const [x, y] = [1 + i * 11, 1 + j * 20];
      p.own(x, y, 10, 11, ['glass', 3]);
      for (let k = 0; k < 9; k++) p.own(x + 1 + (k % 3) * 3, y + 3 + Math.floor(k / 3) * 3, 2, 2, gay(k + i + j));
      p.rect(x, y + 11, 10, 8, DARK);
      p.disc(x + 3, y + 15, 2, WHITE, OWN);
      p.own(x + 6, y + 14, 3, 4, INK);
    }
  }),
  'mat-road': pic(76, 76, (p) => {
    p.fill(MID);
    // A road that goes round, houses, a pond.
    p.frame(8, 8, 60, 60, ['asphalt', 2], OWN);
    for (let k = 1; k < 8; k++) p.frame(8 + k, 8 + k, 60 - k * 2, 60 - k * 2, ['asphalt', 2], OWN);
    for (let i = 12; i < 64; i += 7) { p.own(i, 11, 3, 1, WHITE); p.own(i, 64, 3, 1, WHITE); p.own(11, i, 1, 3, WHITE); p.own(64, i, 1, 3, WHITE); }
    p.disc(46, 44, 8, ['blue', 2], OWN);
    for (const [x, y, i] of [[22, 22, 0], [36, 20, 1], [24, 42, 3], [50, 22, 4]] as const) { p.own(x, y, 9, 8, gay(i)); p.own(x, y, 9, 2, ['brick', 1]); p.own(x + 3, y + 5, 2, 3, INK); }
    for (let i = 0; i < 9; i++) p.disc(20 + p.int(0, 36), 54 - p.int(0, 6), 1.5, ['leaf', 2], OWN);
  }),
  'banner-face': card(23, 48, (p) => {
    p.rect(0, 0, 23, 44, MID);
    p.rect(0, 0, 23, 2, LIGHT);
    for (let k = 0; k < 4; k++) p.rect(k, 44 + k, 23 - k * 2, 1, MID);
    p.rect(0, 40, 23, 2, DARK);
    // A flower on it.
    for (let i = 0; i < 6; i++) p.disc(11.5 + Math.cos((i * Math.PI) / 3) * 5, 20 + Math.sin((i * Math.PI) / 3) * 5, 3, LIGHT);
    p.disc(11.5, 20, 2.4, DARK);
  }),
  'dishes-glass': pic(48, 12, (p) => {
    p.fill(['metal', 1], OWN);
    for (let i = 0; i < 6; i++) {
      p.own(1 + i * 8, 2, 7, 9, ['metal', 3]);
      p.own(2 + i * 8, 3, 5, 7, ([['earth', 2], ['leaf', 3], ['warmLight', 1], ['red', 1], ['yellow', 1], ['brick', 2]] as Ink[])[i] as Ink);
      for (let k = 0; k < 5; k++) p.own(2 + i * 8 + p.int(0, 4), 3 + p.int(0, 6), 1, 1, ([['leaf', 4], ['red', 1], ['plaster', 3]] as Ink[])[k % 3] as Ink);
    }
  }),
  'menu-dishes': pic(61, 21, (p) => {
    p.fill(MID);
    p.lit(1, 1, 59, 19, ['warmLight', 3]);
    for (let i = 0; i < 4; i++) {
      dish(p, 3 + i * 15, 3, i + p.int(0, 5));
      p.lit(4 + i * 15, 15, 9, 1, ['red', 1]);
      p.lit(4 + i * 15, 17, 5, 1, ['earth', 1]);
    }
  }),
  'trays-in': pic(48, 46, (p) => {
    p.fill(MID);
    for (const x of [2, 25]) {
      p.own(x, 3, 21, 26, INK);
      for (let j = 0; j < 6; j++) {
        p.own(x, 7 + j * 4, 21, 1, ['metal', 3]);
        if (p.next() < 0.8) { p.own(x + 2, 5 + j * 4, 17, 2, gay(j)); if (p.next() < 0.6) p.own(x + 5, 4 + j * 4, 5, 1, WHITE); }
      }
      p.frame(x, 32, 21, 12, DARK);
      p.own(x + 4, 35, 13, 4, INK);
    }
  }),
  'beauty-front': pic(48, 29, (p) => {
    p.fill(MID);
    p.lit(2, 3, 44, 11, ['warmLight', 3]);
    for (let i = 0; i < 11; i++) { const h = 3 + ((i * 5) % 6); p.own(4 + i * 4, 14 - h, 2, h, ([['brick', 3], ['red', 1], ['warmLight', 1], ['blue', 2], ['asphalt', 0]] as Ink[])[i % 5] as Ink); }
    p.rect(2, 16, 44, 1, LIGHT);
    for (let x = 2; x < 46; x += 15) p.frame(x, 18, 14, 9, DARK);
  }),
  'beauty-top': pic(48, 20, (p) => {
    p.fill(WHITE, OWN);
    for (let i = 0; i < 6; i++) {
      p.own(2 + i * 8, 4, 6, 5, ['asphalt', 0]);
      for (let k = 0; k < 6; k++) p.own(3 + i * 8 + (k % 3) * 2 - (k % 3 === 2 ? 1 : 0), 5 + Math.floor(k / 3) * 2, 1, 1, ([['red', 1], ['brick', 3], ['plaster', 2], ['blue', 2], ['warmLight', 1], ['earth', 2]] as Ink[])[(k + i) % 6] as Ink);
      p.own(3 + i * 8, 12, 2, 3, gay(i));
      p.own(6 + i * 8, 13, 1, 3, ['warmLight', 1]);
    }
  }),
  'case-inside': pic(38, 32, (p) => {
    p.fill(MID);
    p.lit(1, 2, 36, 16, ['blue', 2]);
    p.own(1, 10, 36, 1, WHITE);
    for (let i = 0; i < 6; i++) {
      p.own(3 + i * 6, 6, 3, 4, i % 2 ? ['metal', 3] : ['warmLight', 1]);
      p.disc(4 + i * 6, 14.5, 2, i % 2 ? ['warmLight', 1] : ['metal', 3], OWN);
    }
    p.rect(1, 20, 36, 1, LIGHT);
    p.frame(1, 21, 18, 9, DARK);
    p.frame(19, 21, 18, 9, DARK);
  }),
  'case-high': pic(26, 62, (p) => {
    p.fill(MID);
    p.lit(2, 3, 22, 46, ['glass', 3]);
    for (let j = 0; j < 4; j++) {
      p.own(2, 14 + j * 11, 22, 1, WHITE);
      for (let i = 0; i < 3; i++) { const h = 4 + p.int(0, 3); p.own(4 + i * 7, 14 + j * 11 - h, 4, h, ([['warmLight', 1], ['blue', 1], ['metal', 3], ['red', 1], ['green', 1]] as Ink[])[(i + j) % 5] as Ink); }
    }
    p.frame(2, 51, 22, 9, DARK);
  }),
  'shoes-out': pic(45, 26, (p) => {
    p.fill(MID);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
      const [x, y, ink] = [2 + i * 7, 2 + j * 8, ([['asphalt', 0], ['wood', 1], ['red', 1], ['plaster', 3], ['blue', 1]] as Ink[])[(i + j * 2) % 5] as Ink];
      for (const dx of [0, 3]) { p.own(x + dx, y, 2, 6, ink); p.own(x + dx, y + 4, 2, 1, INK); }
    }
  }),
  'plates-laid': pic(54, 30, (p) => {
    p.fill(MID);
    for (const [x, y] of [[10, 7], [27, 7], [44, 7], [10, 23], [27, 23], [44, 23]] as const) {
      p.disc(x, y, 5, WHITE, OWN); p.disc(x, y, 3, ['blue', 2], OWN); p.disc(x, y, 2, WHITE, OWN);
      p.own(x - 7, y - 3, 1, 6, ['metal', 3]); p.own(x + 6, y - 3, 1, 6, ['metal', 3]);
    }
    p.own(0, 14, 54, 2, ['red', 1]);
  }),
} satisfies Record<string, Picture>;
