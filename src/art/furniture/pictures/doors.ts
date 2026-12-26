import type { LeafLook } from '../../../content/innerDoors.ts';
import type { Ink } from '../../surfaces/tile.ts';
import { card, INK, OWN, type Pen, pic, type Picture } from './kit.ts';

/** The leaves of doors between rooms: 0.9 m wide and 2.05 m high, or 1.2 m for beds. The hinge is on the left. */
const [WIDE, HIGH] = [29, 66];

/** Two panels in a frame, a handle at the right. */
const panelled = (light: Ink, mid: Ink, dark: Ink): ((p: Pen) => void) => (p) => {
  p.fill(mid, OWN);
  for (let i = 0; i < 40; i++) p.own(p.int(0, 28), p.int(0, 65), 1, p.int(3, 8), p.next() < 0.5 ? light : mid);
  p.frame(0, 0, WIDE, HIGH, dark, OWN);
  for (const [y, h] of [[6, 24], [35, 25]] as const) {
    p.frame(5, y, 19, h, dark, OWN);
    p.own(6, y + h - 2, 17, 1, light);
    p.own(22, y + 1, 1, h - 2, light);
  }
  p.own(24, 33, 3, 2, ['metal', 3]);
  p.own(24, 35, 3, 1, INK);
};
const plate = (p: Pen, x = 23): void => {
  p.own(x, 30, 3, 8, ['metal', 3]);
  p.own(x + 1, 32, 1, 1, INK);
};

export const DOOR_PICTURES = {
  'leaf-wood': pic(WIDE, HIGH, panelled(['wood', 2], ['wood', 2], ['wood', 0])),
  'leaf-white': pic(WIDE, HIGH, panelled(['paint', 2], ['paint', 2], ['paint', 0])),
  'leaf-dark': pic(WIDE, HIGH, panelled(['wood', 1], ['wood', 1], ['ink', 0])),
  'leaf-glass': card(WIDE, HIGH, (p) => {
    p.fill(['tile', 2], 1);
    p.frame(0, 0, WIDE, HIGH, ['tile', 0], 1);
    // Nothing but a few lines of light in the pane.
    for (let y = 8; y < 34; y++) {
      for (let x = 6; x < 23; x++) if ((x + y) % 13 < 2) p.dot(x, y, ['glass', 4], 1);
      else p.clear(x, y);
    }
    p.frame(5, 7, 19, 28, ['tile', 0], 1);
    p.rect(3, 40, 23, 20, ['tile', 3], 1);
    p.frame(3, 40, 23, 20, ['tile', 1], 1);
    p.rect(24, 36, 3, 2, ['metal', 3], 1);
  }),
  'leaf-steel': pic(WIDE, HIGH, (p) => {
    p.fill(['metal', 1], OWN);
    p.frame(0, 0, WIDE, HIGH, ['metal', 0], OWN);
    for (let i = 0; i < 24; i++) p.own(p.int(1, 24), p.int(1, 62), p.int(2, 5), 1, p.next() < 0.5 ? ['metal', 0] : ['metal', 2]);
    p.own(2, 2, 25, 1, ['metal', 2]);
    p.own(8, 12, 12, 7, ['yellow', 1]);
    for (let x = 9; x < 20; x += 3) p.own(x, 14, 1, 3, INK);
    p.own(1, 56, 27, 9, ['metal', 2]);
    plate(p);
  }),
  'leaf-swing': card(WIDE, HIGH, (p) => {
    // To a kitchen: it is pushed with the elbows full, and has a round window.
    p.fill(['metal', 2], 1);
    p.frame(0, 0, WIDE, HIGH, ['metal', 1], 1);
    for (let i = 0; i < 26; i++) p.rect(p.int(1, 22), p.int(1, 62), p.int(3, 6), 1, ['metal', 3], 1);
    p.disc(14.5, 17, 7, ['metal', 0], 1);
    for (let y = 11; y < 23; y++) for (let x = 8; x < 21; x++) if (Math.hypot(x + 0.5 - 14.5, y + 0.5 - 17) < 5.6) {
      if ((x + y) % 9 < 2) p.dot(x, y, ['glass', 4], 1);
      else p.clear(x, y);
    }
    p.rect(2, 48, 25, 16, ['metal', 3], 1);
    p.rect(2, 31, 6, 9, ['metal', 3], 1);
  }),
  'leaf-bars': card(WIDE, HIGH, (p) => {
    for (let x = 1; x < WIDE; x += 4) p.rect(x, 0, 1, HIGH, ['metal', 1], 1);
    for (let x = 2; x < WIDE; x += 4) p.rect(x, 0, 1, HIGH, ['metal', 0], 1);
    for (const y of [0, 24, 42, 63]) p.rect(0, y, WIDE, 3, ['metal', 0], 1);
    p.rect(0, 0, 2, HIGH, ['metal', 0], 1);
    p.rect(WIDE - 2, 0, 2, HIGH, ['metal', 0], 1);
    p.rect(20, 28, 8, 12, ['metal', 1], 1);
    p.rect(23, 32, 2, 3, INK, 1);
  }),
  'leaf-strips': card(WIDE, HIGH, (p) => {
    p.rect(0, 0, WIDE, 2, ['metal', 1], 1);
    for (let x = 0; x < WIDE; x++) {
      if (x % 5 === 4) continue;
      for (let y = 2; y < HIGH - (x % 3); y++) if (x % 5 === 0 || (x + y * 2) % 3 !== 0) p.dot(x, y, x % 5 === 0 ? ['glass', 4] : ['glass', 3], 1);
    }
  }),
  'leaf-ward': card(38, HIGH, (p) => {
    p.fill(['tile', 3], 1);
    p.frame(0, 0, 38, HIGH, ['tile', 1], 1);
    for (let y = 10; y < 28; y++) for (let x = 24; x < 32; x++) if ((x + y) % 9 < 2) p.dot(x, y, ['glass', 4], 1);
    else p.clear(x, y);
    p.frame(23, 9, 10, 20, ['tile', 0], 1);
    p.rect(1, 42, 36, 5, ['metal', 3], 1);
    p.rect(1, 56, 36, 9, ['metal', 3], 1);
    p.rect(32, 33, 3, 6, ['metal', 1], 1);
  }),
  // A sheet of glass that slides: a thin rail above and below, a line of dots so that nobody walks into it, and light on it.
  'leaf-pane': card(WIDE + 14, HIGH, (p) => {
    const wide = WIDE + 14;
    // Two short streaks of light, in the upper half.
    for (let y = 7; y < 27; y++) for (const at of [44, 48]) if (at - y > 5 && at - y < wide - 5) p.dot(at - y, y, ['glass', 4], 1);
    for (let x = 4; x < wide - 3; x += 5) p.rect(x, 31, 2, 2, ['paint', 3], 1);
    p.rect(0, 0, wide, 3, ['metal', 2], 1);
    p.rect(0, HIGH - 4, wide, 4, ['metal', 2], 1);
    p.rect(0, HIGH - 4, wide, 1, ['metal', 3], 1);
    p.rect(0, 0, 1, HIGH, ['metal', 1], 1);
    p.rect(wide - 1, 0, 1, HIGH, ['metal', 1], 1);
  }),
} satisfies Record<`leaf-${LeafLook}`, Picture>;
