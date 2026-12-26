import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, grain, INK, LIGHT, MID, OWN, type Pen, pic, type Picture } from './kit.ts';

/** The faces of what stands in sheds, kiosks and cellars. */
const WHITE: Ink = ['paint', 2];
const IRON: Ink = ['metal', 1];
const STEEL: Ink = ['metal', 3];
const BLACK: Ink = ['asphalt', 0];
const any = <T>(p: Pen, list: readonly T[]): T => list[p.int(0, list.length - 1)] as T;
/** Boards of a shelf with what stands on each. */
const shelf = (w: number, h: number, n: number, on: (p: Pen, x: number, y: number, w: number, h: number) => void): Picture => pic(w, h, (p) => {
  grain(p);
  const each = Math.floor((h - 3) / n);
  for (let i = 0; i < n; i++) {
    const y = 1 + i * each;
    p.own(2, y, w - 4, each - 2, INK);
    on(p, 2, y, w - 4, each - 2);
    p.rect(0, y + each - 2, w, 2, LIGHT);
  }
});

export const SMALL_PICTURES = {
  'garden-shelf': shelf(32, 54, 4, (p, x, y, w, h) => {
    for (let k = x; k < x + w - 4; ) {
      const [a, b] = [p.int(4, 6), p.int(4, h - 1)];
      p.own(k, y + h - b, a, b, any(p, [['brick', 2], ['brick', 1], ['green', 1], ['yellow', 0], ['metal', 2], ['blue', 1]] as Ink[]));
      p.own(k, y + h - b, a, 1, WHITE);
      k += a + 1;
    }
  }),
  'jars-shelf': shelf(32, 59, 5, (p, x, y, w, h) => {
    for (let k = x; k < x + w - 3; k += 5) {
      if (p.next() < 0.14) continue;
      p.own(k, y + h - 7, 4, 7, any(p, [['red', 1], ['leaf', 3], ['yellow', 1], ['brick', 3], ['red', 0], ['yellow', 0]] as Ink[]));
      p.own(k, y + h - 8, 4, 1, STEEL);
      p.own(k, y + h - 6, 1, 4, ['glass', 4]);
      p.own(k + 1, y + h - 4, 2, 2, WHITE);
    }
  }),
  'bottles-laid': pic(35, 54, (p) => {
    grain(p);
    for (let y = 2; y < 52; y += 7) for (let x = 2; x < 32; x += 7) {
      p.own(x, y, 6, 6, INK);
      if (p.next() < 0.75) {
        p.disc(x + 3, y + 3, 2.4, ['green', 0], OWN);
        p.own(x + 2, y + 2, 2, 2, any(p, [['red', 0], ['yellow', 0], ['ink', 0]] as Ink[]));
      }
    }
  }),
  'papers-rack': pic(30, 46, (p) => {
    p.fill(MID);
    for (let y = 2; y < 42; y += 10) for (let x = 2; x < 28; x += 9) {
      p.own(x, y, 8, 8, WHITE);
      p.own(x + 1, y + 1, 6, 1, INK);
      p.own(x + 1, y + 3, 3, 3, any(p, [['blue', 1], ['red', 1], ['leaf', 3], ['concrete', 2]] as Ink[]));
      for (const k of [3, 5]) p.own(x + 5, y + k, 2, 1, ['concrete', 1]);
    }
  }),
  'kiosk-sweets-row': pic(51, 30, (p) => {
    p.fill(MID);
    for (let y = 3; y < 24; y += 7) {
      p.own(2, y, 47, 6, INK);
      for (let x = 3; x < 47; x += 4) p.own(x, y + 1, 3, 5, any(p, [['red', 1], ['yellow', 1], ['blue', 2], ['leaf', 3], WHITE, ['warmLight', 1]] as Ink[]));
    }
    p.own(0, 28, 51, 2, BLACK);
  }),
  'keys-hung': pic(17, 23, (p) => {
    p.fill(MID);
    p.own(2, 2, 13, 19, INK);
    for (let y = 4; y < 20; y += 5) for (let x = 4; x < 14; x += 4) if (p.next() < 0.8) {
      p.own(x, y, 1, 3, STEEL);
      p.own(x, y, 2, 1, any(p, [['red', 1], ['yellow', 1], ['blue', 2]] as Ink[]));
    }
  }),
  'fins-cooling': pic(60, 52, (p) => {
    p.fill(MID);
    for (let x = 1; x < 60; x += 4) {
      p.rect(x, 3, 2, 44, DARK);
      p.rect(x - 1, 3, 1, 44, LIGHT);
    }
    p.own(20, 14, 20, 14, ['yellow', 1]);
    // A bolt of lightning needs no word.
    p.line(31, 15, 27, 21, INK, OWN);
    p.line(27, 21, 32, 21, INK, OWN);
    p.line(32, 21, 28, 27, INK, OWN);
  }),
  'boat-side': pic(94, 20, (p) => {
    p.fill(MID);
    p.rect(0, 0, 94, 2, LIGHT);
    for (const y of [6, 11, 16]) p.rect(0, y, 94, 1, DARK);
    p.own(0, 3, 94, 1, WHITE);
  }),
  'oars-stood': pic(48, 66, (p) => {
    p.fill(DARK);
    for (let x = 4; x < 46; x += 7) {
      p.own(x + 1, 14, 2, 50, ['wood', 2]);
      p.own(x, 2, 4, 14, any(p, [['red', 1], WHITE, ['blue', 1], ['yellow', 1]] as Ink[]));
    }
    p.rect(0, 30, 48, 3, LIGHT);
  }),
  'vests-row': card(41, 48, (p) => {
    p.own(0, 1, 41, 2, STEEL);
    for (let x = 1; x < 38; x += 8) {
      const ink = any(p, [['warmLight', 0], ['red', 1], ['warmLight', 1]] as Ink[]);
      p.own(x, 5, 7, 20, ink);
      p.own(x + 3, 5, 1, 20, INK);
      p.own(x, 12, 7, 2, WHITE);
      p.own(x, 19, 7, 1, INK);
    }
  }),
  'bags-sand': pic(51, 27, (p) => {
    p.fill(DARK);
    for (let r = 0; r < 4; r++) for (let x = -(r % 2) * 7; x < 51; x += 14) {
      p.rect(x, r * 7, 13, 6, MID);
      p.rect(x + 1, r * 7, 11, 1, LIGHT);
      p.rect(x + 6, r * 7 + 2, 1, 3, DARK);
    }
  }),
  'boiler-face': pic(35, 62, (p) => {
    p.fill(MID);
    p.rect(0, 0, 35, 1, LIGHT);
    p.own(6, 5, 9, 9, WHITE);
    p.line(10, 9, 13, 6, INK, OWN);
    p.own(20, 5, 9, 9, WHITE);
    p.line(24, 9, 22, 6, INK, OWN);
    p.own(7, 24, 21, 17, INK);
    p.lit(10, 34, 15, 5, ['warmLight', 0]);
    p.lit(12, 32, 4, 4, ['warmLight', 2]);
    p.lit(19, 33, 4, 4, ['warmLight', 2]);
    p.own(7, 24, 21, 1, STEEL);
    p.own(12, 48, 11, 7, DARK);
    p.own(0, 59, 35, 3, BLACK);
  }),
  'generator-side': pic(82, 48, (p) => {
    p.fill(MID);
    p.rect(0, 0, 82, 1, LIGHT);
    for (let y = 8; y < 34; y += 4) p.rect(6, y, 34, 2, DARK);
    p.own(50, 8, 24, 16, INK);
    p.lit(53, 10, 8, 5, ['leaf', 4]);
    p.own(64, 11, 3, 3, ['red', 1]);
    p.own(69, 11, 3, 3, ['leaf', 3]);
    p.own(0, 40, 82, 8, BLACK);
  }),
  'rails-toy': pic(67, 40, (p) => {
    p.fill(MID);
    for (let i = 0; i < 60; i++) p.rect(p.int(0, 66), p.int(0, 39), 2, 1, any(p, [LIGHT, DARK]));
    for (const [dx, dy, ink] of [[0, 0, IRON], [4, 4, STEEL]] as const) {
      p.own(10, 5 + dy, 47, 1, ink);
      p.own(10, 34 - dy, 47, 1, ink);
      p.own(5 + dx, 10, 1, 20, ink);
      p.own(61 - dx, 10, 1, 20, ink);
    }
    p.own(26, 14, 9, 8, ['red', 1]);
    p.own(40, 17, 7, 7, WHITE);
    p.own(22, 4, 12, 3, ['blue', 1]);
    p.disc(18, 24, 3, ['leaf', 2], OWN);
    p.disc(50, 13, 3, ['leaf', 3], OWN);
  }),
  'back-bar-small': pic(54, 34, (p) => {
    grain(p);
    for (let x = 0; x < 54; x += 14) p.rect(x, 2, 1, 30, DARK);
    p.own(0, 29, 54, 2, ['yellow', 0]);
  }),
} satisfies Record<string, Picture>;
