import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, INK, LIGHT, MID, OWN, type Pen, pic, type Picture, swatch } from './kit.ts';

/** The faces of stations and car parks. Boards show rows of lights and never a word. */
const STEEL: Ink = ['metal', 3];
const IRON: Ink = ['metal', 1];
const BLACK: Ink = ['asphalt', 0];
const WHITE: Ink = ['paint', 2];
const LINES: readonly Ink[] = [['red', 1], ['blue', 2], ['leaf', 3], ['yellow', 1], ['warmLight', 0], ['green', 1]];
const any = <T>(p: Pen, list: readonly T[]): T => list[p.int(0, list.length - 1)] as T;
/** Something that shows light in short strokes, as writing does from far off. */
const strokes = (p: Pen, x: number, y: number, w: number, ink: Ink): void => {
  for (let at = x; at < x + w; ) {
    const long = Math.min(p.int(2, 6), x + w - at);
    p.lit(at, y, long, 2, ink);
    at += long + 1;
  }
};
const box = (w: number, h: number, more: (p: Pen) => void): Picture => pic(w, h, (p) => {
  p.fill(MID);
  p.rect(0, 0, w, 1, LIGHT);
  p.rect(0, 0, 1, h, LIGHT);
  p.rect(w - 1, 0, 1, h, DARK);
  more(p);
  p.own(0, h - 3, w, 3, BLACK);
});

/** One figure as a stencil paints it, from seven strokes. */
const STROKES = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'] as const;
const figure = (n: number): Picture => card(8, 15, (p) => {
  const on = STROKES[n] as string;
  const at = { a: [1, 0, 6, 2], b: [6, 1, 2, 6], c: [6, 8, 2, 6], d: [1, 13, 6, 2], e: [0, 8, 2, 6], f: [0, 1, 2, 6], g: [1, 6, 6, 2] } as const;
  for (const [k, [x, y, w, h]] of Object.entries(at)) if (on.includes(k)) p.rect(x, y, w, h, LIGHT);
});

export const TERMINAL_PICTURES = {
  'figure-0': figure(0),
  'figure-1': figure(1),
  'figure-2': figure(2),
  'figure-3': figure(3),
  'figure-4': figure(4),
  'figure-5': figure(5),
  'figure-6': figure(6),
  'figure-7': figure(7),
  'figure-8': figure(8),
  'figure-9': figure(9),
  concrete: swatch(['concrete', 3], ['concrete', 2]),
  'gate-side': pic(48, 31, (p) => {
    p.own(0, 0, 48, 31, STEEL);
    p.own(0, 0, 48, 1, WHITE);
    p.own(4, 8, 40, 14, ['metal', 2]);
    p.rect(4, 24, 40, 3, MID);
    p.own(21, 5, 6, 20, ['red', 1]);
    p.own(21, 5, 1, 20, ['red', 0]);
    p.own(0, 29, 48, 2, BLACK);
  }),
  'gate-top': pic(9, 48, (p) => {
    p.own(0, 0, 9, 48, ['metal', 0]);
    p.rect(1, 1, 7, 46, MID);
    for (const y of [5, 34]) {
      p.lit(2, y, 5, 8, ['blue', 2]);
      p.lit(3, y + 2, 3, 4, ['glass', 4]);
    }
    p.lit(3, 22, 3, 3, ['leaf', 4]);
  }),
  'gate-end': pic(9, 31, (p) => {
    p.own(0, 0, 9, 31, STEEL);
    p.rect(1, 1, 7, 7, MID);
    p.lit(3, 2, 3, 5, ['leaf', 4]);
    p.own(0, 29, 9, 2, BLACK);
  }),
  'tickets-face': box(30, 60, (p) => {
    p.lit(3, 5, 24, 18, ['blue', 0]);
    for (let y = 8; y < 21; y += 4) for (let x = 5; x < 24; x += 7) p.lit(x, y, 5, 2, any(p, [['glass', 4], ['yellow', 1], ['blue', 2]] as Ink[]));
    p.own(4, 27, 9, 6, INK);
    p.own(5, 29, 7, 1, ['yellow', 1]);
    p.own(17, 27, 9, 3, INK);
    p.own(17, 32, 9, 2, STEEL);
    for (let y = 36; y < 42; y += 3) for (let x = 5; x < 13; x += 3) p.own(x, y, 2, 2, WHITE);
    p.own(16, 37, 11, 6, INK);
    p.own(17, 38, 9, 1, STEEL);
  }),
  'topup-face': box(18, 50, (p) => {
    p.lit(3, 6, 12, 10, ['blue', 0]);
    p.lit(5, 9, 8, 2, ['leaf', 4]);
    p.lit(5, 13, 5, 1, ['glass', 4]);
    p.own(4, 20, 10, 5, INK);
    p.lit(6, 21, 6, 2, ['yellow', 1]);
    p.own(4, 29, 10, 4, INK);
  }),
  'speak-glass': card(47, 26, (p) => {
    p.own(0, 0, 47, 26, ['glass', 3]);
    for (let y = 0; y < 26; y++) for (let x = 0; x < 47; x++) if ((x + y * 2) % 4 !== 0 && p.next() < 0.62) p.clear(x, y);
    p.line(6, 22, 20, 3, ['glass', 4], OWN);
    p.disc(24, 13, 3.4, STEEL, OWN);
    for (const [x, y] of [[23, 12], [25, 12], [24, 14]] as const) p.own(x, y, 1, 1, INK);
    p.own(14, 23, 20, 3, INK);
  }),
  departures: pic(94, 32, (p) => {
    p.own(0, 0, 94, 32, BLACK);
    p.rect(0, 0, 94, 1, LIGHT);
    for (let y = 4; y < 30; y += 5) {
      p.lit(3, y, 6, 3, any(p, LINES));
      strokes(p, 12, y, p.int(20, 36), ['warmLight', 2]);
      strokes(p, 56, y, 11, ['warmLight', 1]);
      p.lit(76, y, 3, 2, WHITE);
      if (p.next() < 0.4) strokes(p, 83, y, 8, ['red', 1]);
      else p.lit(83, y, 5, 2, ['leaf', 4]);
    }
  }),
  'platform-way': pic(50, 13, (p) => {
    p.fill(MID);
    p.lit(3, 3, 7, 7, WHITE);
    p.lit(5, 4, 3, 5, INK);
    for (let k = 0; k < 4; k++) p.lit(38 + k, 6 - k + 0, 1, 1 + k * 2, WHITE);
    p.lit(42, 5, 5, 3, WHITE);
    strokes(p, 14, 5, 20, WHITE);
  }),
  'clock-large': pic(20, 20, (p) => {
    p.fill(MID);
    p.disc(10, 10, 9.4, IRON, OWN);
    p.disc(10, 10, 8.2, WHITE, 230);
    for (let i = 0; i < 12; i++) p.lit(Math.round(9.5 + 7 * Math.cos(i * 0.5236)), Math.round(9.5 + 7 * Math.sin(i * 0.5236)), 1, 1, INK);
    p.line(10, 10, 10, 5, INK, 230);
    p.line(10, 10, 14, 12, INK, 230);
  }),
  'lines-map': pic(58, 35, (p) => {
    p.fill(MID);
    p.own(1, 1, 56, 33, WHITE);
    const at = (points: readonly (readonly [number, number])[], ink: Ink): void => {
      for (let i = 0; i + 1 < points.length; i++) {
        const [a, b] = [points[i] as readonly [number, number], points[i + 1] as readonly [number, number]];
        for (const off of [0, 1]) p.line(a[0], a[1] + off, b[0], b[1] + off, ink, OWN);
      }
    };
    at([[4, 8], [18, 8], [30, 20], [54, 20]], ['red', 1]);
    at([[4, 26], [20, 26], [34, 12], [54, 12]], ['blue', 2]);
    at([[12, 3], [12, 18], [22, 30], [50, 30]], ['leaf', 3]);
    at([[28, 3], [28, 14], [44, 30]], ['yellow', 1]);
    for (const [x, y] of [[10, 8], [18, 8], [24, 14], [34, 20], [42, 20], [50, 20], [10, 26], [26, 20], [34, 12], [44, 12], [12, 14], [30, 30], [40, 30]] as const) {
      p.own(x, y, 2, 2, INK);
      p.own(x + 3, y - 2, 4, 1, ['concrete', 2]);
    }
  }),
  'coin-lockers': pic(45, 61, (p) => {
    p.fill(MID);
    for (let c = 0; c < 4; c++) for (let r = 0; r < (c === 3 ? 2 : 4); r++) {
      const [x, y, w, h] = [1 + c * 11, 1 + r * (c === 3 ? 28 : 14), 10, c === 3 ? 27 : 13];
      p.rect(x, y, w, h, MID);
      p.rect(x, y, w, 1, LIGHT);
      p.rect(x, y, 1, h, LIGHT);
      p.rect(x + w - 1, y, 1, h, DARK);
      p.rect(x, y + h - 1, w, 1, DARK);
      p.own(x + 2, y + 3, 3, 3, WHITE);
      p.own(x + 7, y + 5, 2, 4, IRON);
      if (p.next() < 0.6) p.own(x + 7, y + 4, 2, 1, ['red', 1]);
      else p.own(x + 7, y + 4, 2, 1, ['leaf', 4]);
    }
    p.own(0, 58, 45, 3, BLACK);
  }),
  'steps-down': pic(76, 66, (p) => {
    p.own(0, 0, 76, 66, ['concrete', 1]);
    for (let y = 0; y < 66; y += 8) {
      const at = 4 - Math.floor(((66 - y) / 66) * 3);
      p.own(0, y, 76, 8, ['concrete', at]);
      p.own(0, y, 76, 1, ['yellow', 1]);
      p.own(0, y + 6, 76, 2, ['concrete', Math.max(0, at - 1)]);
    }
  }),
  'steps-dark': pic(76, 66, (p) => {
    p.own(0, 0, 76, 66, INK);
    for (let y = 26; y < 66; y += 8) {
      p.own(0, y, 76, 8, y < 42 ? ['asphalt', 0] : ['concrete', 0]);
      p.own(0, y, 76, 1, y < 42 ? ['concrete', 0] : ['yellow', 0]);
    }
  }),
  chain: card(78, 12, (p) => {
    for (let x = 0; x < 78; x++) {
      const y = Math.round(2 + 8 * (1 - ((x - 39) / 39) ** 2));
      p.own(x, y - 1, 1, 2, x % 6 < 3 ? ['red', 1] : WHITE);
    }
    p.own(32, 7, 14, 5, WHITE);
    p.own(33, 9, 12, 2, ['red', 1]);
  }),
  'bay-bus': pic(19, 16, (p) => {
    p.fill(MID);
    p.lit(9, 3, 8, 8, WHITE);
    p.lit(10, 4, 6, 3, ['blue', 1]);
    p.lit(10, 9, 1, 1, ['warmLight', 1]);
    p.lit(15, 9, 1, 1, ['warmLight', 1]);
    p.own(10, 11, 2, 1, INK);
    p.own(14, 11, 2, 1, INK);
  }),
  'track-screen': pic(23, 15, (p) => {
    p.lit(0, 0, 23, 15, ['ink', 0]);
    for (const y of [3, 7, 11]) p.lit(2, y, 19, 1, ['leaf', 3]);
    for (const [x, y] of [[4, 3], [12, 7], [15, 11]] as const) p.lit(x, y, 4, 1, ['red', 1]);
    p.line(8, 3, 12, 7, ['leaf', 3], 200);
  }),
  'lost-things': pic(38, 62, (p) => {
    p.fill(MID);
    for (let r = 0; r < 4; r++) {
      const y = 1 + r * 15;
      p.own(2, y, 34, 13, INK);
      if (r === 1) for (let x = 4; x < 34; x += 4) {
        // Umbrellas, side by side.
        const ink = any(p, [['blue', 0], ['red', 1], BLACK, ['green', 1], ['yellow', 0]] as Ink[]);
        p.own(x, y + 2, 2, 9, ink);
        p.own(x, y + 11, 1, 2, ['wood', 2]);
      } else for (let x = 3; x < 31; ) {
        const [w, h] = [p.int(5, 9), p.int(6, 11)];
        const ink = any(p, [['blue', 1], ['red', 1], ['wood', 2], ['green', 1], ['plaster', 1], ['metal', 1]] as Ink[]);
        p.own(x, y + 13 - h, Math.min(w, 35 - x), h, ink);
        p.own(x + 1, y + 13 - h - 1, 3, 1, IRON);
        p.own(x + 1, y + 13 - (h >> 1), 3, 2, WHITE);
        x += w + 1;
      }
    }
    p.own(0, 60, 38, 2, BLACK);
  }),

  'paint-line': card(4, 80, (p) => {
    p.rect(0, 0, 4, 80, LIGHT);
    for (let i = 0; i < 26; i++) p.clear(p.int(0, 3), p.int(0, 79));
  }),
  arrow: card(26, 76, (p) => {
    for (let y = 0; y < 48; y++) p.rect(10, y, 6, 1, LIGHT);
    for (let k = 0; k < 26; k++) p.rect(13 - Math.floor((25 - k) / 2), 48 + k, Math.max(1, 25 - k), 1, LIGHT);
    for (let i = 0; i < 80; i++) p.clear(p.int(0, 25), p.int(0, 75));
  }),
  'hazard-tall': pic(16, 30, (p) => {
    for (let y = 0; y < 30; y++) for (let x = 0; x < 16; x++) {
      if (((x + y) >> 3) % 2 === 0) p.rect(x, y, 1, 1, MID);
      else p.own(x, y, 1, 1, BLACK);
    }
  }),
  'pole-stripes': pic(4, 58, (p) => {
    for (let y = 0; y < 58; y++) p.own(0, y, 4, 1, (y >> 3) % 2 === 0 ? ['red', 1] : WHITE);
  }),
  'ramp-top': pic(94, 78, (p) => {
    p.own(0, 0, 94, 78, ['asphalt', 2]);
    for (let y = 0; y < 78; y += 6) p.own(0, y, 94, 1, ['asphalt', 4]);
    for (let i = 0; i < 60; i++) p.own(p.int(0, 90), p.int(0, 77), p.int(1, 3), 1, ['asphalt', 1]);
    for (const x of [28, 62]) for (let y = 0; y < 78; y++) if (p.next() < 0.5) p.own(x + p.int(0, 5), y, 2, 1, ['asphalt', 1]);
  }),
  'pay-face': box(22, 55, (p) => {
    p.lit(3, 5, 16, 11, ['blue', 0]);
    p.lit(5, 7, 9, 2, ['warmLight', 2]);
    p.lit(5, 12, 6, 2, ['leaf', 4]);
    p.own(4, 20, 6, 2, INK);
    p.lit(4, 23, 6, 1, ['leaf', 4]);
    p.own(13, 20, 5, 7, STEEL);
    p.own(15, 21, 1, 5, INK);
    p.own(5, 32, 12, 6, INK);
    p.own(6, 33, 10, 1, STEEL);
  }),
  'charge-face': box(13, 48, (p) => {
    p.lit(3, 5, 7, 8, ['blue', 0]);
    p.lit(5, 7, 3, 4, ['leaf', 4]);
    p.own(4, 20, 5, 7, INK);
    p.own(5, 22, 3, 3, IRON);
  }),
  dome: pic(16, 20, (p) => {
    p.fill(MID);
    p.disc(8, 10, 7.6, ['glass', 2], OWN);
    p.disc(7, 8, 5, ['glass', 3], OWN);
    p.disc(6, 6, 2.2, ['glass', 4], OWN);
  }),
} satisfies Record<string, Picture>;
