import type { Ink } from '../../surfaces/tile.ts';
import { DARK, GAP, INK, leaf, LIGHT, MID, OWN, type Pen, pic, type Picture, SPINES } from './kit.ts';

/** The faces of what stands in offices. Lines of ink stand for words: nothing can be read. */
const WHITE: Ink = ['paint', 2];
const SHADE: Ink = ['paint', 0];
const STEEL: Ink = ['metal', 3];

/** Lines of writing that nobody can read. */
export function lines(p: Pen, x: number, y: number, w: number, rows: number, ink: Ink = ['asphalt', 3], step = 2): void {
  for (let r = 0; r < rows; r++) {
    let at = x;
    const end = x + (r === rows - 1 ? Math.ceil(w * 0.6) : w);
    while (at < end) {
      const long = p.int(1, 4);
      p.own(at, y + r * step, Math.min(long, end - at), 1, ink);
      at += long + 1;
    }
  }
}
/** Bars, a line or a ring on a screen or a sheet. */
export function chart(p: Pen, x: number, y: number, w: number, h: number, kind: number, put: (x: number, y: number, w: number, h: number, ink: Ink) => void): void {
  if (kind % 3 === 0) {
    for (let i = 0; i * 3 + 2 <= w; i++) {
      const tall = p.int(2, h);
      put(x + i * 3, y + h - tall, 2, tall, i % 3 === 1 ? ['yellow', 1] : ['blue', 2]);
    }
  } else if (kind % 3 === 1) {
    let v = h - 2;
    for (let i = 0; i < w; i++) {
      v = Math.max(0, Math.min(h - 1, v + p.int(-1, 1) - (i % 3 === 0 ? 1 : 0)));
      put(x + i, y + v, 1, 1, ['red', 1]);
      put(x + i, y + h - 1, 1, 1, ['metal', 2]);
    }
  } else {
    const r = Math.min(w, h) / 2;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const [dx, dy] = [i + 0.5 - w / 2, j + 0.5 - h / 2];
      if (Math.hypot(dx, dy) < r) put(x + i, y + j, 1, 1, dx > 0 && dy < 0 ? ['green', 1] : dx > 0 ? ['yellow', 1] : ['blue', 2]);
    }
  }
}

export const OFFICE_PICTURES = {
  'work-screen': pic(16, 11, (p) => {
    p.lit(0, 0, 16, 11, ['blue', 1]);
    p.lit(1, 1, 14, 9, ['paint', 2]);
    p.lit(1, 1, 14, 1, ['blue', 2]);
    for (let y = 3; y < 10; y += 2) p.lit(2, y, p.int(4, 8), 1, ['metal', 2]);
    p.lit(11, 3, 3, 4, ['green', 1]);
  }),
  'code-screen': pic(15, 11, (p) => {
    p.lit(0, 0, 15, 11, ['glass', 0]);
    for (let y = 1; y < 10; y += 1) {
      const x = 1 + (y % 4);
      p.lit(x, y, p.int(2, 9), 1, ([['leaf', 4], ['glass', 4], ['yellow', 1], ['blue', 2]] as Ink[])[p.int(0, 3)] as Ink);
    }
  }),
  'watch-screens': pic(47, 21, (p) => {
    p.fill(['asphalt', 0], OWN);
    for (let i = 0; i < 4; i++) {
      const x = 1 + i * 11 + (i > 1 ? 1 : 0);
      p.lit(x, 2, 10, 16, ['glass', 2]);
      p.lit(x, 11, 10, 7, ['glass', 3]);
      // A corridor, a door, a yard, a stair.
      p.lit(x + 3, 6, 4, 6, i % 2 ? ['glass', 0] : ['glass', 4]);
      p.lit(x, 9, 10, 1, ['glass', 1]);
      p.lit(x + 1, 3, 2, 1, ['leaf', 4]);
    }
  }),
  'plot-front': pic(51, 13, (p) => {
    p.fill(MID);
    p.rect(0, 0, 51, 1, LIGHT);
    p.own(3, 7, 45, 3, INK);
    p.own(4, 9, 43, 2, WHITE);
    p.lit(42, 2, 6, 3, ['blue', 2]);
    p.own(38, 3, 2, 2, ['green', 1]);
  }),
  'plan-sheet': pic(32, 20, (p) => {
    p.fill(WHITE, OWN);
    p.frame(2, 2, 28, 16, ['blue', 1], OWN);
    p.own(12, 2, 1, 9, ['blue', 1]);
    p.own(2, 11, 18, 1, ['blue', 1]);
    p.own(21, 8, 1, 10, ['blue', 1]);
    lines(p, 23, 13, 6, 2, ['blue', 2]);
  }),
  servers: pic(21, 64, (p) => {
    p.fill(MID);
    p.own(1, 2, 19, 58, ['ink', 0]);
    for (let y = 3; y < 58; y += 4) {
      p.own(2, y, 17, 3, ['asphalt', 1]);
      p.own(2, y, 17, 1, ['asphalt', 3]);
      for (let x = 11; x < 18; x += 2) if (p.next() < 0.75) p.lit(x, y + 1, 1, 1, ([['leaf', 4], ['leaf', 4], ['blue', 2], ['warmLight', 1]] as Ink[])[p.int(0, 3)] as Ink);
    }
    p.own(0, 61, 21, 3, INK);
  }),
  'cool-front': pic(35, 60, (p) => {
    p.fill(MID);
    p.rect(0, 0, 35, 1, LIGHT);
    for (let y = 4; y < 24; y += 2) p.own(3, y, 29, 1, ['metal', 0]);
    p.lit(24, 27, 7, 4, ['blue', 2]);
    leaf(p, 2, 34, 31, 22, 'left');
    p.own(0, 57, 35, 3, INK);
  }),
  'tambour-low': pic(30, 22, (p) => {
    p.fill(MID);
    for (const x of [1, 15]) {
      for (let i = 0; i < 14; i += 2) p.rect(x + i, 2, 1, 16, DARK);
      p.rect(x, 1, 13, 1, LIGHT);
    }
    p.own(14, 8, 2, 5, ['metal', 0]);
    p.own(0, 20, 30, 2, INK);
  }),
  tambour: pic(30, 62, (p) => {
    p.fill(MID);
    p.rect(0, 0, 30, 1, LIGHT);
    // One side is drawn back: files in rows.
    for (let i = 1; i < 16; i += 2) p.rect(i, 2, 1, 56, DARK);
    for (let y = 3; y < 56; y += 11) {
      p.own(17, y, 12, 10, ['ink', 0]);
      for (let x = 17; x < 28; x += 3) {
        const ink = SPINES[p.int(0, SPINES.length - 1)] as Ink;
        p.own(x, y + 1, 3, 9, ink);
        p.own(x + 1, y + 3, 1, 3, WHITE);
      }
    }
    p.own(15, 26, 1, 7, ['metal', 0]);
    p.own(0, 59, 30, 3, INK);
  }),
  'rolling-end': pic(32, 66, (p) => {
    p.fill(MID);
    p.frame(1, 1, 30, 62, DARK);
    p.rect(2, 2, 28, 1, LIGHT);
    // The wheel that moves it along its rails.
    p.disc(16, 32, 7, ['metal', 1], OWN);
    p.disc(16, 32, 5.4, ['metal', 3], OWN);
    p.own(15, 26, 2, 12, ['metal', 1]);
    p.own(10, 31, 12, 2, ['metal', 1]);
    p.own(8, 10, 16, 6, WHITE);
    lines(p, 10, 12, 12, 2);
    p.own(0, 63, 32, 3, INK);
  }),
  'boxed-files': pic(28, 66, (p) => {
    p.fill(['ink', 0], OWN);
    for (let y = 1; y < 62; y += 10) {
      for (let x = 0; x < 27; x += 4) {
        if (p.next() < 0.08) continue;
        const ink = ([['earth', 3], ['plaster', 2], ['blue', 1], ['earth', 3], ['green', 0]] as Ink[])[p.int(0, 4)] as Ink;
        p.own(x, y + 1, 3, 8, ink);
        p.own(x, y + 3, 3, 2, WHITE);
      }
      p.rect(0, y + 9, 28, 1, LIGHT);
    }
  }),
  pigeonholes: pic(38, 58, (p) => {
    p.fill(MID);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) {
      const [x, y] = [1 + c * 6, 1 + r * 8];
      p.own(x + 1, y + 1, 5, 6, ['ink', 0]);
      const n = p.int(0, 3);
      for (let i = 0; i < n; i++) p.own(x + 1, y + 6 - i, 5, 1, i % 2 ? ['plaster', 3] : WHITE);
      if (n === 3 && p.next() < 0.5) p.own(x + 1, y + 3, 4, 3, ['earth', 3]);
    }
  }),
  'law-books': pic(32, 70, (p) => {
    p.fill(MID);
    p.rect(0, 0, 32, 2, LIGHT);
    const sets: Ink[] = [['red', 0], ['brick', 1], ['green', 0], ['blue', 0], ['wood', 1]];
    for (let r = 0; r < 5; r++) {
      const y = 3 + r * 11;
      p.own(2, y, 28, 10, ['ink', 0]);
      // Whole rows of one set, with gold on every spine.
      const ink = sets[(r * 2 + 1) % 5] as Ink;
      for (let x = 2; x < 29; x += 3) {
        p.own(x, y + 1, 2, 9, ink);
        p.own(x, y + 3, 2, 1, ['yellow', 1]);
        p.own(x, y + 7, 2, 1, ['yellow', 0]);
      }
    }
    leaf(p, 1, 58, 15, 9, 'right');
    leaf(p, 16, 58, 15, 9, 'left');
    p.own(0, 67, 32, 3, INK);
  }),
  'chart-page': pic(23, 31, (p) => {
    p.fill(WHITE, OWN);
    lines(p, 3, 3, 16, 2, ['blue', 1], 3);
    chart(p, 4, 10, 14, 10, 0, (x, y, w, h, ink) => p.own(x, y, w, h, ink));
    p.own(3, 21, 17, 1, INK);
    lines(p, 3, 24, 15, 2, ['red', 1], 3);
  }),
  'chart-screen': pic(54, 32, (p) => {
    p.fill(['asphalt', 0], OWN);
    p.lit(2, 2, 50, 28, ['glass', 0]);
    chart(p, 5, 9, 20, 17, 0, (x, y, w, h, ink) => p.lit(x, y, w, h, ink));
    chart(p, 30, 6, 13, 13, 2, (x, y, w, h, ink) => p.lit(x, y, w, h, ink));
    for (const y of [5, 23, 26]) p.lit(y === 5 ? 5 : 30, y, 18, 1, ['glass', 4]);
  }),
  'booth-door': { ...pic(31, 63, (p) => {
    p.rect(0, 0, 31, 2, ['asphalt', 0], 1);
    p.rect(0, 61, 31, 2, ['asphalt', 0], 1);
    p.rect(0, 0, 2, 63, ['asphalt', 0], 1);
    p.rect(29, 0, 2, 63, ['asphalt', 0], 1);
    p.rect(26, 28, 1, 9, ['metal', 3], 1);
    for (let i = 0; i < 7; i++) p.dot(6 + i, 16 - i, ['glass', 4], 1);
    for (let i = 0; i < 5; i++) p.dot(8 + i, 17 - i, ['glass', 4], 1);
  }), card: true },
  'unit-run': pic(60, 25, (p) => {
    p.fill(MID);
    for (let i = 0; i < 4; i++) leaf(p, 1 + i * 14, 1, 14, 22, i % 2 ? 'left' : 'right');
    p.own(45, 3, 10, 17, ['metal', 2]);
    p.own(45, 3, 10, 1, STEEL);
    p.own(46, 11, 1, 6, ['metal', 0]);
  }),
  'coffee-front': pic(13, 15, (p) => {
    p.fill(['asphalt', 0], OWN);
    p.lit(2, 1, 9, 4, ['blue', 2]);
    p.own(4, 7, 5, 1, STEEL);
    p.own(5, 10, 3, 3, WHITE);
    p.own(2, 13, 9, 1, STEEL);
  }),
  'snack-front': pic(31, 59, (p) => {
    p.fill(MID);
    p.lit(2, 3, 20, 44, ['asphalt', 0]);
    for (let y = 10; y < 47; y += 7) {
      for (let x = 3; x < 20; x += 4) {
        const ink = ([['red', 1], ['yellow', 1], ['blue', 2], ['green', 1], ['earth', 3], ['warmLight', 1]] as Ink[])[p.int(0, 5)] as Ink;
        p.lit(x, y - 5, 3, 5, ink);
        p.lit(x, y - 4, 3, 1, WHITE);
      }
      p.own(2, y, 20, 1, STEEL);
    }
    p.lit(24, 12, 5, 5, ['blue', 2]);
    for (let y = 20; y < 29; y += 3) for (let x = 24; x < 29; x += 2) p.own(x, y, 1, 2, WHITE);
    p.own(24, 32, 5, 1, INK);
    p.own(3, 50, 18, 5, INK);
    p.own(0, 57, 31, 2, INK);
  }),
  /** Who is on which floor: a colour, a line and a number that says nothing. */
  tenants: pic(35, 48, (p) => {
    p.fill(MID);
    p.lit(2, 2, 31, 6, ['warmLight', 2]);
    for (let y = 11; y < 45; y += 5) {
      p.lit(3, y, 3, 3, ([['blue', 2], ['green', 1], ['red', 1], ['yellow', 1]] as Ink[])[p.int(0, 3)] as Ink);
      let x = 8;
      while (x < 27) {
        const w = p.int(2, 5);
        p.lit(x, y + 1, Math.min(w, 28 - x), 1, ['paint', 2]);
        x += w + 1;
      }
      p.lit(30, y, 2, 3, ['paint', 1]);
    }
  }),
  /** A plain box with a green leaf on it: no sign of anybody. */
  'red-cross-box': pic(13, 13, (p) => {
    p.fill(MID);
    p.frame(0, 0, 13, 13, DARK);
    p.own(5, 3, 3, 7, ['green', 1]);
    p.own(3, 5, 7, 3, ['green', 1]);
  }),
  panelling: pic(40, 67, (p) => {
    // Narrow boards from the skirting to a rail: nothing on it looks like a door.
    p.fill(MID);
    for (let x = 4; x < 40; x += 5) {
      p.rect(x, 4, 1, 58, GAP);
      p.rect(x + 1, 4, 1, 58, LIGHT);
    }
    p.rect(0, 0, 40, 4, DARK);
    p.rect(0, 1, 40, 1, LIGHT);
    p.rect(0, 40, 40, 3, DARK);
    p.rect(0, 40, 40, 1, LIGHT);
    p.rect(0, 62, 40, 5, DARK);
  }),
  drawing: pic(48, 28, (p) => {
    p.fill(WHITE, OWN);
    p.own(0, 0, 48, 1, SHADE);
    p.frame(4, 3, 40, 22, ['blue', 2], OWN);
    // The front of a house with its windows.
    p.frame(9, 9, 20, 13, INK, OWN);
    p.line(9, 9, 19, 4, INK, OWN);
    p.line(19, 4, 28, 9, INK, OWN);
    for (const x of [12, 18, 24]) p.own(x, 13, 3, 4, ['blue', 1]);
    p.own(32, 10, 9, 1, ['red', 1]);
    lines(p, 32, 14, 9, 4);
    p.own(33, 22, 12, 1, ['yellow', 1]);
  }),
  'model-ground': pic(44, 44, (p) => {
    p.fill(['plaster', 3], OWN);
    p.own(16, 0, 5, 44, ['concrete', 3]);
    p.own(0, 18, 44, 4, ['concrete', 3]);
    for (let i = 0; i < 26; i++) p.own(p.int(24, 42), p.int(24, 42), 2, 2, ['leaf', p.int(3, 4)]);
    p.own(26, 2, 12, 12, ['plaster', 2]);
  }),
  pinned: pic(64, 38, (p) => {
    p.fill(MID);
    p.frame(0, 0, 64, 38, DARK);
    for (let i = 0; i < 15; i++) {
      const [x, y, w, h] = [3 + (i % 5) * 12 + p.int(0, 2), 3 + Math.floor(i / 5) * 11 + p.int(0, 1), p.int(7, 10), p.int(7, 9)];
      const kind = p.int(0, 3);
      p.own(x, y, w, h, kind === 0 ? ['blue', 2] : kind === 1 ? ['yellow', 1] : WHITE);
      if (kind === 0) p.own(x + 1, y + h - 4, w - 2, 3, ['leaf', 3]);
      else if (kind === 2) chart(p, x + 1, y + 1, w - 2, h - 2, i, (a, b, c, d, ink) => p.own(a, b, c, d, ink));
      else lines(p, x + 1, y + 2, w - 2, 3);
      p.own(x + (w >> 1), y, 1, 1, ['red', 1]);
    }
  }),
  pitch: pic(45, 22, (p) => {
    p.fill(['green', 1], OWN);
    p.frame(1, 1, 43, 20, WHITE, OWN);
    p.own(22, 1, 1, 20, WHITE);
    p.own(20, 9, 5, 4, ['green', 0]);
  }),
} satisfies Record<string, Picture>;
