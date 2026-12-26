import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, grain, INK, LIGHT, MID, OWN, type Pen, pic, type Picture, spines, swatch } from './kit.ts';

/** The faces of public buildings. Pictures in frames are landscapes, faces of nobody and plain shapes; there is no word on anything. */
const GOLD: Ink = ['yellow', 0];
const WHITE: Ink = ['paint', 2];
const BLACK: Ink = ['asphalt', 0];
const STONE: Ink = ['concrete', 3];
const any = <T>(p: Pen, list: readonly T[]): T => list[p.int(0, list.length - 1)] as T;
/** Panels side by side in the piece's own colour. */
const panels = (p: Pen, n: number, foot = 2): void => {
  p.fill(MID);
  const w = Math.floor(p.w / n);
  for (let i = 0; i < n; i++) {
    p.rect(i * w + 2, 3, w - 4, p.h - 6 - foot, DARK);
    p.rect(i * w + 3, 4, w - 5, p.h - 7 - foot, MID);
    p.rect(i * w + 2, 3, 1, p.h - 6 - foot, INK);
  }
  p.rect(0, 0, p.w, 1, LIGHT);
  p.own(0, p.h - foot, p.w, foot, BLACK);
};
const frame = (p: Pen, thick = 3): void => {
  p.fill(MID);
  p.rect(0, 0, p.w, 1, LIGHT);
  p.rect(0, 0, 1, p.h, LIGHT);
  p.rect(thick - 1, thick - 1, p.w - thick * 2 + 2, 1, DARK);
  p.rect(thick - 1, thick - 1, 1, p.h - thick * 2 + 2, DARK);
};
const painting = (w: number, h: number, paint: (p: Pen, x: number, y: number, w: number, h: number) => void): Picture => pic(w, h, (p) => {
  frame(p);
  paint(p, 3, 3, w - 6, h - 6);
});
const hills = (sky: Ink, far: Ink, near: Ink, sun: Ink | null) => (p: Pen, x: number, y: number, w: number, h: number): void => {
  p.own(x, y, w, h, sky);
  if (sun) p.disc(x + w * 0.7, y + h * 0.3, 3.4, sun, OWN);
  for (let i = 0; i < w; i++) {
    const a = Math.round(h * 0.5 + Math.sin(i / 7) * 3 + Math.sin(i / 3) * 1.2);
    p.own(x + i, y + a, 1, h - a, far);
    const b = Math.round(h * 0.74 + Math.sin(i / 11 + 2) * 2.4);
    p.own(x + i, y + b, 1, h - b, near);
  }
};
/** Folds of a curtain, from light to dark. */
const folds = (p: Pen, x: number, y: number, w: number, h: number, inks: readonly [Ink, Ink, Ink] = [LIGHT, MID, DARK], glow = 0): void => {
  for (let i = 0; i < w; i++) p.rect(x + i, y, 1, h, inks[[1, 0, 1, 2, 2, 1][i % 6] as number] as Ink, glow);
};

/** The bones of something large that is long gone, in two halves. */
const beast = (half: 0 | 1): Picture => card(71, 80, (pen) => {
  const p = { own: (x: number, y: number, w: number, h: number, ink: Ink): void => pen.own(x - half * 70, y, w, h, ink), line: (x0: number, y0: number, x1: number, y1: number, ink: Ink, glow: number): void => pen.line(x0 - half * 70, y0, x1 - half * 70, y1, ink, glow) };
  const ink: Ink = ['plaster', 3];
  const dark: Ink = ['plaster', 1];
  // From the tail along the back to the head, with ribs and legs.
  for (let i = 0; i < 112; i++) {
    const y = 34 - Math.round(Math.sin((i / 112) * Math.PI) * 12) - Math.round((Math.max(0, i - 84) / 28) ** 2 * 10);
    p.own(6 + i, y, 1, 3, i % 4 === 0 ? dark : ink);
    if (i > 42 && i < 82 && i % 5 === 0) for (let k = 0; k < 20; k++) p.own(6 + i + Math.round(Math.sin(k / 7) * 3), y + 3 + k, 1, 1, ink);
  }
  for (const [x, y] of [[50, 26], [56, 26], [86, 24], [92, 24]] as const) {
    p.line(x, y, x + 5, y + 24, ink, OWN);
    p.line(x + 1, y, x + 6, y + 24, ink, OWN);
    p.line(x + 5, y + 24, x + 1, 77, ink, OWN);
    p.line(x + 6, y + 24, x + 2, 77, ink, OWN);
    p.own(x, 77, 8, 2, ink);
  }
  p.own(114, 6, 18, 9, ink);
  p.own(120, 14, 16, 4, ink);
  p.own(122, 8, 4, 4, INK);
  for (let x = 122; x < 135; x += 2) p.own(x, 17, 1, 2, dark);
});

export const PUBLIC_PICTURES = {
  'pew-back': pic(77, 26, (p) => panels(p, 6)),
  'cloth-altar': pic(64, 32, (p) => {
    p.fill(MID);
    p.rect(0, 0, 64, 2, LIGHT);
    for (let x = 0; x < 64; x += 8) p.rect(x + 6, 4, 1, 26, DARK);
    p.own(0, 25, 64, 2, GOLD);
    for (let x = 1; x < 64; x += 3) p.own(x, 28, 1, 3, GOLD);
  }),
  'panels-tall': pic(93, 86, (p) => {
    p.fill(DARK);
    for (let i = 0; i < 5; i++) {
      const x = 2 + i * 18;
      const h = i === 2 ? 80 : 70 - Math.abs(i - 2) * 4;
      p.rect(x, 84 - h, 17, h, MID);
      p.rect(x, 84 - h, 17, 1, LIGHT);
      // A pointed arch in each, with cloth of one colour behind.
      for (let y = 0; y < h - 14; y++) {
        const half = y < 10 ? Math.round(Math.sqrt(y / 10) * 7) : 7;
        p.own(x + 9 - half, 84 - h + 6 + y, half * 2, 1, i % 2 === 0 ? ['blue', 0] : ['red', 0]);
      }
      p.own(x + 8, 84 - h + 26, 2, h - 50, GOLD);
    }
    p.rect(0, 84, 93, 2, INK);
  }),
  'candles-lit': card(30, 14, (p) => {
    for (let x = 2; x < 29; x += 4) {
      const h = p.int(4, 8);
      p.own(x, 14 - h, 2, h, WHITE);
      p.lit(x, 14 - h - 3, 2, 3, ['warmLight', 3]);
    }
  }),
  'organ-pipes': pic(60, 48, (p) => {
    p.fill(DARK);
    for (let i = 0; i < 14; i++) {
      const h = 44 - Math.abs(i - 6.5) * 3.4;
      p.own(2 + i * 4, 46 - h, 3, h, ['metal', 3]);
      p.own(2 + i * 4, 46 - h, 1, h, ['glass', 4]);
      p.own(3 + i * 4, 38, 1, 3, INK);
    }
  }),
  'keys-organ': pic(48, 14, (p) => {
    p.fill(DARK);
    for (const y of [1, 7]) {
      p.own(2, y, 44, 5, WHITE);
      for (let x = 3; x < 45; x += 3) p.own(x, y, 1, 3, INK);
    }
  }),
  'ark-front': pic(64, 85, (p) => {
    p.fill(MID);
    p.rect(3, 12, 58, 68, DARK);
    folds(p, 8, 16, 48, 62, [['blue', 1], ['blue', 0], ['ink', 0]], OWN);
    p.own(8, 22, 48, 2, GOLD);
    p.own(8, 72, 48, 2, GOLD);
    p.rect(0, 0, 64, 2, LIGHT);
    p.own(29, 3, 6, 6, GOLD);
    p.own(0, 82, 64, 3, INK);
  }),
  'niche-front': pic(64, 88, (p) => {
    p.fill(MID);
    // Tiles in stars around a pointed arch.
    for (let y = 0; y < 88; y += 8) for (let x = 0; x < 64; x += 8) {
      p.rect(x + 3, y + 1, 2, 6, LIGHT);
      p.rect(x + 1, y + 3, 6, 2, LIGHT);
      p.own(x + 3, y + 3, 2, 2, GOLD);
    }
    for (let y = 0; y < 72; y++) {
      const half = y < 20 ? Math.round(Math.sqrt(y / 20) * 19) : 19;
      p.own(32 - half - 2, 16 + y, half * 2 + 4, 1, GOLD);
      p.own(32 - half, 16 + y, half * 2, 1, y < 34 ? ['green', 0] : ['green', 1]);
    }
    p.lit(31, 34, 3, 5, ['warmLight', 3]);
  }),
  'rug-arch': pic(23, 40, (p) => {
    p.fill(MID);
    p.own(1, 1, 21, 38, GOLD);
    p.rect(2, 2, 19, 36, DARK);
    for (let y = 0; y < 26; y++) {
      const half = y < 8 ? Math.round((y / 8) * 6) : 6;
      p.rect(11 - half, 8 + y, half * 2 + 1, 1, LIGHT);
    }
    p.rect(9, 18, 5, 14, MID);
    for (let x = 0; x < 23; x += 2) {
      p.own(x, 0, 1, 1, WHITE);
      p.own(x, 39, 1, 1, WHITE);
    }
  }),
  'taps-wall': pic(58, 20, (p) => {
    p.fill(MID);
    for (let x = 0; x < 58; x += 6) p.rect(x, 0, 1, 20, DARK);
    for (let y = 0; y < 20; y += 6) p.rect(0, y, 58, 1, DARK);
    for (const x of [9, 28, 47]) {
      p.own(x, 6, 3, 2, ['metal', 3]);
      p.own(x + 1, 8, 1, 3, ['metal', 3]);
    }
  }),
  'altar-gold': pic(93, 80, (p) => {
    p.fill(MID);
    p.rect(0, 0, 93, 2, LIGHT);
    p.own(4, 4, 85, 2, GOLD);
    p.own(6, 10, 81, 46, ['ink', 0]);
    // A gauze that hangs before what is inside, and light from lamps.
    folds(p, 26, 10, 41, 46, [GOLD, ['earth', 2], ['earth', 1]], OWN);
    for (const x of [12, 76]) {
      p.lit(x, 24, 5, 8, ['red', 1]);
      p.lit(x + 1, 26, 3, 4, ['warmLight', 3]);
    }
    p.own(6, 56, 81, 2, GOLD);
    for (let x = 8; x < 86; x += 13) {
      p.rect(x, 61, 11, 14, DARK);
      p.own(x + 4, 66, 3, 3, GOLD);
    }
  }),
  offerings: card(56, 14, (p) => {
    for (let x = 3; x < 18; x += 4) p.own(x, 8, 4, 4, ['yellow', 1]);
    p.own(5, 5, 4, 4, ['yellow', 1]);
    p.own(9, 5, 4, 4, ['brick', 2]);
    p.own(2, 12, 18, 2, WHITE);
    for (const x of [25, 31]) {
      p.own(x, 5, 2, 8, ['red', 1]);
      p.lit(x, 2, 2, 3, ['warmLight', 3]);
    }
    for (let x = 38; x < 54; x += 5) p.own(x, 7, 4, 6, any(p, [['red', 1], WHITE, ['leaf', 3]] as Ink[]));
  }),
  'cushion-round': pic(18, 18, (p) => {
    p.fill(MID);
    for (let i = 0; i < 18; i += 3) p.rect(i, 0, 1, 18, DARK);
    p.disc(9, 9, 2, LIGHT);
  }),
  'incense-smoke': card(14, 18, (p) => {
    for (const x of [3, 6, 9]) p.own(x, 8, 1, 10, ['red', 0]);
    for (let y = 0; y < 8; y++) p.own(6 + Math.round(Math.sin(y) * 2), y, 1, 1, ['concrete', 3]);
    for (const x of [3, 6, 9]) p.lit(x, 7, 1, 1, ['yellow', 1]);
  }),
  'shrine-doors': pic(38, 34, (p) => {
    grain(p);
    p.rect(18, 2, 1, 30, INK);
    for (let y = 4; y < 20; y += 4) for (const x of [3, 21]) p.rect(x, y, 14, 1, DARK);
    p.own(16, 20, 5, 3, GOLD);
    p.own(2, 0, 34, 2, WHITE);
    for (const x of [7, 17, 28]) for (let k = 0; k < 4; k++) p.own(x + (k % 2), 2 + k * 2, 2, 2, WHITE);
  }),
  'grate-offer': pic(33, 16, (p) => {
    p.fill(MID);
    for (let x = 1; x < 33; x += 4) p.own(x, 1, 2, 14, INK);
  }),
  'stack-face': pic(32, 65, (p) => {
    p.fill(MID);
    for (let r = 0; r < 6; r++) {
      const y = 2 + r * 10;
      p.own(1, y, 30, 9, INK);
      spines(p, 1, y, 30, 9);
      p.rect(0, y + 9, 32, 1, LIGHT);
    }
    p.own(12, 0, 8, 2, WHITE);
  }),
  'stack-end': pic(20, 65, (p) => {
    p.fill(MID);
    p.rect(0, 0, 1, 65, LIGHT);
    p.own(4, 12, 12, 8, WHITE);
    p.own(6, 14, 7, 1, INK);
    p.own(6, 17, 5, 1, INK);
  }),
  'books-faces': pic(38, 21, (p) => {
    p.fill(DARK);
    for (let x = 1; x < 36; x += 7) for (let y = 1; y < 20; y += 10) {
      const ink = any(p, [['red', 1], ['blue', 2], ['yellow', 1], ['leaf', 3], ['glass', 3]] as Ink[]);
      p.own(x, y, 6, 9, ink);
      p.own(x + 1, y + 2, 4, 3, any(p, [WHITE, ['warmLight', 3], ['paint', 1]] as Ink[]));
    }
  }),
  'show-pot': card(24, 26, (p) => {
    p.disc(12, 16, 7, ['brick', 2], OWN);
    p.own(9, 5, 6, 6, ['brick', 2]);
    p.own(7, 3, 10, 3, ['brick', 1]);
    p.own(5, 14, 14, 2, INK);
    for (let x = 6; x < 18; x += 3) p.own(x, 18, 2, 1, INK);
    p.own(8, 23, 8, 3, ['brick', 1]);
  }),
  'show-mask': card(24, 26, (p) => {
    p.disc(12, 12, 8, GOLD, OWN);
    p.own(6, 12, 12, 8, GOLD);
    p.own(8, 11, 3, 2, INK);
    p.own(13, 11, 3, 2, INK);
    p.own(10, 17, 4, 1, INK);
    p.own(4, 3, 16, 2, ['blue', 1]);
    p.own(11, 20, 2, 6, ['metal', 1]);
  }),
  'show-ship': card(24, 26, (p) => {
    p.own(3, 18, 18, 3, ['wood', 1]);
    p.own(5, 21, 14, 2, ['wood', 0]);
    p.own(11, 3, 1, 15, ['wood', 0]);
    p.own(6, 5, 5, 10, WHITE);
    p.own(13, 7, 5, 8, WHITE);
  }),
  'coins-laid': pic(48, 24, (p) => {
    p.own(0, 0, 48, 24, ['blue', 0]);
    for (let y = 3; y < 22; y += 6) for (let x = 3; x < 46; x += 6) {
      if (p.next() < 0.16) continue;
      p.disc(x + 1.5, y + 1.5, 2, any(p, [GOLD, ['metal', 3], ['brick', 2]] as Ink[]), OWN);
    }
    p.line(4, 22, 16, 1, ['glass', 4], OWN);
  }),
  'beast-tail': beast(0),
  'beast-head': beast(1),
  'art-hills': painting(61, 40, hills(['glass', 4], ['blue', 1], ['green', 1], ['warmLight', 3])),
  'art-dusk': painting(61, 40, hills(['brick', 3], ['red', 0], ['ink', 0], ['yellow', 1])),
  'art-sea': painting(61, 40, (p, x, y, w, h) => {
    p.own(x, y, w, h, ['glass', 4]);
    p.own(x, y + 18, w, h - 18, ['blue', 1]);
    for (let i = 0; i < 26; i++) p.own(x + p.int(0, w - 6), y + p.int(19, h - 1), p.int(3, 6), 1, ['glass', 3]);
    p.own(x + 30, y + 9, 1, 10, INK);
    p.own(x + 24, y + 9, 6, 8, WHITE);
    p.own(x + 24, y + 18, 12, 2, ['wood', 1]);
  }),
  'art-squares': painting(61, 40, (p, x, y, w, h) => {
    p.own(x, y, w, h, WHITE);
    p.own(x + 4, y + 4, 18, 20, ['red', 1]);
    p.own(x + 28, y + 14, 20, 16, ['blue', 1]);
    p.own(x + 34, y + 3, 8, 8, ['yellow', 1]);
    p.own(x, y + 26, w, 1, INK);
    p.own(x + 25, y, 1, h, INK);
  }),
  'art-flowers': painting(31, 42, (p, x, y, w, h) => {
    p.own(x, y, w, h, ['earth', 1]);
    p.own(x, y + 28, w, h - 28, ['wood', 1]);
    p.own(x + 9, y + 21, 7, 10, ['blue', 2]);
    for (let i = 0; i < 9; i++) p.disc(x + 5 + p.int(0, 14), y + 6 + p.int(0, 12), 2.4, any(p, [['red', 1], WHITE, ['yellow', 1]] as Ink[]), OWN);
  }),
  'art-person': painting(31, 42, (p, x, y, w, h) => {
    p.own(x, y, w, h, ['green', 0]);
    p.own(x + 4, y + 23, 17, 13, INK);
    p.own(x + 9, y + 20, 7, 5, WHITE);
    p.disc(x + 12.5, y + 14, 5.4, ['plaster', 2], OWN);
    p.own(x + 7, y + 8, 11, 4, ['wood', 0]);
  }),
  label: pic(12, 10, (p) => {
    p.own(0, 0, 12, 10, WHITE);
    for (const y of [2, 4, 6]) p.own(2, y, y === 6 ? 5 : 8, 1, ['concrete', 1]);
  }),
  'crate-side': pic(48, 46, (p) => {
    grain(p);
    p.frame(0, 0, 48, 46, LIGHT);
    p.line(1, 1, 46, 44, DARK);
    p.own(18, 18, 12, 10, WHITE);
    p.own(21, 20, 1, 5, INK);
    p.own(26, 20, 1, 5, INK);
    p.own(20, 26, 8, 1, INK);
  }),
  'seat-tip': pic(20, 30, (p) => {
    p.fill(MID);
    p.rect(0, 0, 20, 1, LIGHT);
    p.rect(1, 2, 18, 12, LIGHT);
    p.rect(2, 3, 16, 11, MID);
    p.rect(1, 16, 18, 12, DARK);
    p.own(0, 0, 1, 30, INK);
    p.own(19, 0, 1, 30, INK);
  }),
  'curtain-stage': pic(94, 80, (p) => {
    folds(p, 0, 0, 94, 80);
    p.own(0, 74, 94, 2, GOLD);
    p.rect(0, 0, 94, 6, DARK);
  }),
  'boards-stage': pic(94, 48, (p) => {
    p.own(0, 0, 94, 48, ['wood', 1]);
    for (let y = 0; y < 48; y += 4) p.own(0, y, 94, 1, ['wood', 0]);
    for (let i = 0; i < 30; i++) p.own(p.int(0, 88), p.int(0, 47), p.int(3, 8), 1, ['wood', 2]);
  }),
  'screen-white': pic(94, 46, (p) => {
    p.own(0, 0, 94, 46, INK);
    p.own(2, 2, 90, 42, ['paint', 2]);
    p.own(2, 2, 90, 1, ['paint', 1]);
  }),
  'mirror-lamps': pic(40, 32, (p) => {
    p.fill(MID);
    p.own(5, 4, 30, 26, ['glass', 3]);
    p.line(8, 24, 26, 6, ['glass', 4], OWN);
    for (let x = 2; x < 39; x += 7) p.lit(x, 1, 2, 2, ['warmLight', 3]);
    for (let y = 8; y < 30; y += 7) for (const x of [2, 36]) p.lit(x, y, 2, 2, ['warmLight', 3]);
  }),
  'flat-trees': pic(77, 72, (p) => {
    p.own(0, 0, 77, 72, ['glass', 4]);
    p.own(0, 50, 77, 22, ['green', 1]);
    for (let x = 4; x < 72; x += 16) {
      const h = p.int(22, 34);
      p.own(x + 5, 58 - h, 3, h, ['wood', 1]);
      p.disc(x + 6, 52 - h, 8, any(p, [['leaf', 2], ['leaf', 3], ['green', 1]] as Ink[]), OWN);
    }
  }),
  'judge-front': pic(94, 40, (p) => panels(p, 7, 3)),
  'counter-glass': card(44, 26, (p) => {
    p.own(0, 0, 44, 26, ['glass', 3]);
    for (let y = 0; y < 26; y++) for (let x = 0; x < 44; x++) if ((x + y * 2) % 4 !== 0 && p.next() < 0.66) p.clear(x, y);
    p.own(0, 0, 44, 1, ['metal', 3]);
    p.own(15, 22, 14, 4, INK);
    p.lit(18, 2, 8, 5, ['red', 1]);
  }),
  stone: swatch(STONE, ['concrete', 2]),
  golden: swatch(GOLD, ['yellow', 1]),
} satisfies Record<string, Picture>;
