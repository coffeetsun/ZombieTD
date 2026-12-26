import type { Ink } from '../../surfaces/tile.ts';
import { card, type Draw, pic, type Pen } from './kit.ts';

const [WET, DRY, RIM]: [Ink, Ink, Ink] = [['red', 0], ['brick', 0], ['brick', 1]];

/** A blot with a ragged edge: dark in its middle and dried at its rim. */
function blot(p: Pen, cx: number, cy: number, rx: number, ry: number): void {
  const waves = [2, 3, 5, 7].map((n) => ({ n, by: (0.3 / Math.sqrt(n)) * (0.4 + p.next()), at: p.next() * 6.283 }));
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const [dx, dy] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
    const a = Math.atan2(dy, dx);
    const edge = 1 + waves.reduce((s, w) => s + w.by * Math.sin(a * w.n + w.at), 0) - Math.hypot(dx, dy);
    if (edge > 0) p.dot(x, y, edge > 0.42 ? WET : edge > 0.12 ? DRY : RIM, 1);
  }
}
const drops = (p: Pen, n: number): void => {
  for (let i = 0; i < n; i++) {
    const r = p.next() < 0.25 ? 1.6 : 0.8;
    p.disc(2 + p.next() * (p.w - 4), 2 + p.next() * (p.h - 4), r, p.next() < 0.5 ? WET : DRY, 1);
  }
};
const pool: Draw = (p) => {
  blot(p, p.w * 0.48, p.h * 0.5, p.w * 0.3, p.h * 0.3);
  if (p.next() < 0.7) blot(p, p.w * (0.3 + p.next() * 0.4), p.h * (0.3 + p.next() * 0.4), p.w * 0.2, p.h * 0.18);
  drops(p, 9);
};
/** One sheet of paper with lines on it, turned a little. */
function sheet(p: Pen, x: number, y: number): void {
  const [w, h] = p.next() < 0.5 ? [7, 9] : [9, 7];
  p.rect(x, y, w, h, ['paint', p.next() < 0.3 ? 1 : 2]);
  for (let r = y + 2; r < y + h - 1; r += 2) p.dot(x + 1, r, ['concrete', 3], 1), p.rect(x + 2, r, p.int(2, w - 4), 1, ['concrete', 3], 1);
}

export const AFTERMATH_PICTURES = {
  'left-pool-a': card(35, 30, pool),
  'left-pool-b': card(35, 30, pool),
  'left-drops-a': card(24, 24, (p) => {
    blot(p, 10, 12, 4, 3.4);
    drops(p, 16);
  }),
  'left-drops-b': card(24, 24, (p) => drops(p, 26)),
  'left-smear': card(18, 48, (p) => {
    blot(p, 9, 8, 5.4, 5.4);
    for (let x = 3; x < 15; x++) {
      if (p.next() < 0.22) continue;
      const long = p.int(20, 47);
      for (let y = 8; y < long; y++) if (p.next() > (y - 8) / 56) p.dot(x + Math.round(Math.sin(y * 0.1) * 1.5), y, y < 21 ? WET : y < 34 ? DRY : RIM, 1);
    }
  }),
  /** Somebody walked away from there: each print fainter than the last. */
  'left-steps': card(14, 48, (p) => {
    for (let n = 0; n < 4; n++) {
      const [x, y] = [n % 2 === 0 ? 1 : 8, 1 + n * 12];
      const ink = n < 1 ? WET : n < 3 ? DRY : RIM;
      for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) if (!(j === 5 || (j === 6 && i > 0)) && p.next() > n * 0.13) p.dot(x + i + (j > 5 && i === 3 ? -1 : 0), y + j, ink, 1);
    }
  }),
  'left-papers': card(30, 26, (p) => {
    for (let i = 0; i < 6; i++) sheet(p, p.int(0, 21), p.int(0, 17));
  }),
  'left-shards': card(30, 24, (p) => {
    for (let i = 0; i < 46; i++) {
      const [x, y] = [p.int(1, 27), p.int(1, 21)];
      p.dot(x, y, ['glass', 4], 1);
      if (p.next() < 0.5) p.dot(x + 1, y, ['glass', 3], 1);
      if (p.next() < 0.3) p.dot(x, y + 1, ['tile', 3], 1);
    }
  }),
  'left-coffee': card(20, 16, (p) => {
    for (let y = 2; y < 14; y++) for (let x = 6; x < 19; x++) if (Math.hypot((x - 12) / 6.4, (y - 8) / 5.4) + p.next() * 0.14 < 1) p.dot(x, y, ['earth', x + y > 21 ? 0 : 1], 1);
  }),
  'left-phone-face': pic(5, 3, (p) => {
    p.own(0, 0, 5, 3, ['ink', 0]);
    p.own(1, 0, 1, 3, ['glass', 3]);
    p.own(2, 1, 2, 1, ['glass', 2]);
  }),
  'left-goods-strewn': card(29, 22, (p) => {
    for (const [x, y, ink] of [[16, 3, ['red', 1]], [22, 9, ['yellow', 1]], [14, 15, ['green', 1]], [24, 17, ['warmLight', 1]], [19, 11, ['blue', 2]]] as const) {
      p.rect(x, y, 4, 3, ink as Ink, 1);
      p.rect(x, y, 4, 1, ['paint', 2], 1);
    }
  }),
};
