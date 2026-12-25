import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, GAP, INK, leaf, LIGHT, MID, OWN, type Pen, pic, type Picture } from './kit.ts';

/** The faces of what stands in police and fire stations. There is no emblem and no word on anything. */
const WHITE: Ink = ['paint', 2];
const STEEL: Ink = ['metal', 3];

/** Upright bars with cross pieces, and nothing between them. */
const cage = (w: number, h: number, lock: boolean): Picture => card(w, h, (p) => {
  for (let x = 1; x < w; x += 6) {
    p.rect(x, 0, 2, h, MID);
    p.rect(x, 0, 1, h, LIGHT);
  }
  for (const y of [0, Math.floor(h * 0.45), h - 3]) {
    p.rect(0, y, w, 3, MID);
    p.rect(0, y, w, 1, LIGHT);
    p.rect(0, y + 2, w, 1, DARK);
  }
  if (lock) {
    p.rect(w - 7, Math.floor(h * 0.45) - 4, 7, 11, MID);
    p.own(w - 5, Math.floor(h * 0.45), 2, 3, INK);
  }
});

/** A lorry's roller blind. */
function blind(p: Pen, x: number, y: number, w: number, h: number): void {
  p.own(x, y, w, h, ['metal', 2]);
  for (let i = 0; i < h; i += 2) p.own(x, y + i, w, 1, STEEL);
  p.own(x, y, 1, h, ['metal', 0]);
  p.own(x + w - 1, y, 1, h, ['metal', 0]);
  p.own(x + (w >> 1) - 3, y + h - 4, 6, 2, ['metal', 0]);
}
/** The band that runs around a fire engine. */
function band(p: Pen, y: number): void {
  p.own(0, y, p.w, 3, WHITE);
  p.own(0, y + 3, p.w, 1, ['yellow', 1]);
}

export const STATION_PICTURES = {
  'cell-bars': cage(34, 72, false),
  'cell-door': cage(26, 72, true),
  guns: pic(36, 62, (p) => {
    p.fill(MID);
    p.own(2, 2, 32, 57, ['ink', 0]);
    for (let x = 5; x < 32; x += 6) {
      p.own(x + 1, 6, 1, 26, ['metal', 1]);
      p.own(x, 26, 3, 10, ['metal', 0]);
      p.own(x, 36, 3, 14, ['wood', 1]);
      p.own(x + 2, 40, 1, 9, ['wood', 0]);
      p.own(x + 2, 30, 1, 4, ['metal', 2]);
    }
    p.rect(2, 20, 32, 2, LIGHT);
    p.rect(2, 44, 32, 2, LIGHT);
    // Barred, with a lock.
    for (let x = 3; x < 34; x += 6) p.rect(x, 2, 1, 57, LIGHT);
    p.own(16, 29, 5, 6, ['yellow', 0]);
    p.own(18, 31, 1, 2, INK);
    p.own(0, 59, 36, 3, INK);
  }),
  rounds: pic(22, 40, (p) => {
    p.fill(MID);
    for (let y = 1; y < 34; y += 8) {
      leaf(p, 1, y, 20, 8, 'middle');
      p.own(3, y + 2, 4, 3, ['yellow', 1]);
      p.own(16, y + 2, 3, 3, ['red', 1]);
    }
    p.own(0, 37, 22, 3, INK);
  }),
  vests: pic(41, 34, (p) => {
    p.own(0, 0, 41, 34, ['concrete', 0]);
    for (let x = 1; x < 38; x += 8) {
      const ink: Ink = p.next() < 0.6 ? ['asphalt', 0] : ['blue', 0];
      p.own(x + 2, 1, 1, 3, STEEL);
      p.own(x + 5, 1, 1, 3, STEEL);
      p.own(x, 4, 8, 24, ink);
      p.own(x + 2, 4, 4, 4, ['concrete', 0]);
      p.own(x + 1, 13, 6, 3, ['asphalt', 3]);
      for (const y of [18, 23]) p.own(x + 1, y, 6, 4, [ink[0], ink[1] + 1]);
      p.own(x + 7, 5, 1, 23, ['ink', 0]);
    }
  }),
  helmets: pic(41, 9, (p) => {
    p.own(0, 0, 41, 9, ['concrete', 0]);
    for (let x = 1; x < 36; x += 8) {
      p.own(x + 1, 1, 5, 2, ['asphalt', 1]);
      p.own(x, 3, 7, 4, ['asphalt', 1]);
      p.own(x + 1, 4, 5, 2, ['glass', 3]);
    }
    p.own(0, 8, 41, 1, STEEL);
  }),
  shield: pic(17, 32, (p) => {
    p.fill(['glass', 3], OWN);
    p.frame(0, 0, 17, 32, ['asphalt', 0], OWN);
    p.line(3, 14, 12, 3, ['glass', 4], OWN);
    p.line(4, 16, 14, 4, ['glass', 4], OWN);
    p.own(1, 21, 15, 5, ['asphalt', 1]);
  }),
  evidence: pic(32, 60, (p) => {
    p.fill(MID);
    for (let r = 0; r < 4; r++) {
      const y = 1 + r * 14;
      p.own(2, y, 28, 13, ['ink', 0]);
      let x = 3;
      while (x < 26) {
        const w = p.int(6, 9);
        const h = p.int(6, 11);
        const kind = p.int(0, 2);
        // Brown bags, boxes with a label, clear bags.
        p.own(x, y + 13 - h, Math.min(w, 30 - x), h, kind === 0 ? ['earth', 2] : kind === 1 ? ['plaster', 2] : ['glass', 3]);
        p.own(x + 1, y + 13 - h + 2, 4, 3, kind === 2 ? ['red', 1] : WHITE);
        x += w + 1;
      }
    }
    p.own(0, 57, 32, 3, INK);
  }),
  switches: pic(52, 18, (p) => {
    p.fill(['asphalt', 1], OWN);
    p.lit(2, 2, 14, 9, ['glass', 1]);
    for (let i = 0; i < 6; i++) p.lit(3 + p.int(0, 11), 3 + p.int(0, 6), 1, 1, ['leaf', 4]);
    p.lit(18, 2, 14, 9, ['blue', 0]);
    p.lit(19, 4, 9, 1, ['glass', 4]);
    p.lit(19, 7, 11, 1, ['glass', 4]);
    for (let y = 2; y < 16; y += 3) for (let x = 35; x < 50; x += 3) p.lit(x, y, 1, 1, ([['red', 1], ['warmLight', 2], ['leaf', 4], ['metal', 2]] as Ink[])[p.int(0, 3)] as Ink);
    for (let x = 3; x < 32; x += 4) p.own(x, 13, 2, 3, ['metal', 3]);
  }),
  cases: pic(51, 33, (p) => {
    p.fill(['wood', 2], OWN);
    p.frame(0, 0, 51, 33, ['wood', 0], OWN);
    const spots: [number, number][] = [[4, 4], [18, 3], [33, 5], [42, 14], [27, 15], [8, 17], [19, 23], [36, 24]];
    for (const [i, [x, y]] of spots.entries()) {
      if (i % 3 === 2) {
        p.own(x, y, 6, 6, ['yellow', 1]);
        p.own(x + 1, y + 2, 4, 1, ['yellow', 0]);
      } else {
        p.own(x, y, 6, 7, WHITE);
        p.own(x + 1, y + 1, 4, 4, ['concrete', 2]);
        p.own(x + 2, y + 2, 2, 2, ['concrete', 4]);
      }
    }
    for (let i = 0; i + 1 < spots.length; i += 1) {
      const [a, b] = [spots[i] as [number, number], spots[i + 1] as [number, number]];
      if (i !== 3) p.line(a[0] + 3, a[1], b[0] + 3, b[1], ['red', 1], OWN);
    }
  }),
  'mirror-dark': pic(51, 28, (p) => {
    p.fill(MID);
    p.own(2, 2, 47, 24, ['glass', 1]);
    p.line(6, 22, 24, 4, ['glass', 2], OWN);
    p.line(8, 23, 27, 4, ['glass', 2], OWN);
    p.line(30, 23, 40, 13, ['glass', 2], OWN);
  }),
  measure: pic(28, 60, (p) => {
    p.fill(MID);
    for (let y = 0; y < 60; y += 6) {
      p.own(0, y, 28, y % 12 === 0 ? 2 : 1, y % 12 === 0 ? ['asphalt', 0] : ['asphalt', 4]);
      if (y % 12 === 0) p.own(2, y + 3, 2, 2, ['asphalt', 1]);
    }
  }),

  /** Coats of thick cloth with bright bands, boots under them and helmets over. */
  turnout: pic(47, 63, (p) => {
    p.own(0, 0, 47, 63, ['concrete', 0]);
    for (let x = 1; x < 44; x += 11) {
      p.own(x + 2, 2, 7, 3, ['yellow', 1]);
      p.own(x + 1, 5, 9, 2, ['yellow', 0]);
      const cloth: Ink = ['earth', 3];
      p.own(x, 13, 10, 28, cloth);
      p.own(x + 9, 14, 1, 27, ['earth', 1]);
      p.own(x + 4, 13, 1, 28, ['earth', 1]);
      for (const y of [23, 35]) {
        p.own(x, y, 10, 3, ['yellow', 1]);
        p.own(x, y + 1, 10, 1, WHITE);
      }
      p.own(x + 1, 52, 3, 8, ['asphalt', 0]);
      p.own(x + 6, 52, 3, 8, ['asphalt', 0]);
      p.own(x, 58, 4, 2, ['asphalt', 1]);
      p.own(x + 5, 58, 4, 2, ['asphalt', 1]);
      p.own(x + 1, 52, 3, 1, ['yellow', 1]);
      p.own(x + 6, 52, 3, 1, ['yellow', 1]);
    }
    p.rect(0, 9, 47, 2, LIGHT);
    p.rect(0, 48, 47, 2, MID);
    p.rect(0, 61, 47, 2, DARK);
  }),
  'hose-rolls': pic(39, 57, (p) => {
    p.own(0, 0, 39, 57, ['ink', 0]);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      const [x, y] = [7 + c * 13, 7 + r * 14];
      const ink: Ink = (r + c) % 3 === 0 ? ['red', 1] : (r + c) % 3 === 1 ? ['plaster', 3] : ['warmLight', 1];
      p.disc(x, y, 6, ink, OWN);
      p.disc(x, y, 4.2, [ink[0], Math.max(0, ink[1] - 1)], OWN);
      p.disc(x, y, 3, ink, OWN);
      p.disc(x, y, 1.6, ['ink', 0], OWN);
      p.own(x + 4, y + 3, 3, 2, ['yellow', 0]);
    }
    for (let y = 13; y < 57; y += 14) p.rect(0, y, 39, 1, LIGHT);
    p.frame(0, 0, 39, 57, MID);
  }),
  cylinders: pic(35, 32, (p) => {
    p.own(0, 0, 35, 32, ['concrete', 0]);
    for (let x = 1; x < 32; x += 7) {
      p.own(x + 2, 1, 2, 4, ['metal', 3]);
      p.own(x, 5, 6, 25, ['yellow', 1]);
      p.own(x + 1, 5, 1, 25, ['warmLight', 2]);
      p.own(x + 5, 5, 1, 25, ['yellow', 0]);
      p.own(x, 13, 6, 2, ['asphalt', 0]);
    }
    p.rect(0, 9, 35, 1, LIGHT);
    p.rect(0, 23, 35, 1, LIGHT);
  }),
  coil: pic(22, 22, (p) => {
    p.fill(MID);
    p.disc(11, 11, 10.5, ['red', 0], OWN);
    for (const [r, ink] of [[9.5, ['red', 1]], [7.8, ['red', 0]], [7, ['red', 1]], [5.2, ['red', 0]], [4.4, ['metal', 3]], [2, ['metal', 0]]] as [number, Ink][]) p.disc(11, 11, r, ink, OWN);
  }),
  chest: pic(25, 30, (p) => {
    p.fill(MID);
    for (const [y, h] of [[0, 4], [4, 4], [8, 5], [13, 6], [19, 8]] as const) {
      p.rect(1, y, 23, h, MID);
      p.rect(1, y, 23, 1, LIGHT);
      p.own(4, y + 1, 17, 1, ['metal', 3]);
      p.rect(1, y + h - 1, 23, 1, GAP);
    }
    p.own(0, 28, 25, 2, INK);
  }),

  /** The sides of a fire engine: the cab with its door, and the lockers behind it. */
  'engine-cab': pic(64, 80, (p) => {
    p.fill(MID);
    p.rect(0, 0, 64, 2, LIGHT);
    for (const [x, w] of [[5, 24], [34, 25]] as const) {
      p.frame(x - 1, 6, w + 2, 66, DARK);
      p.own(x + 1, 9, w - 2, 22, ['glass', 1]);
      p.own(x + 1, 9, w - 2, 2, ['glass', 3]);
      p.line(x + 5, 29, x + 14, 12, ['glass', 3], OWN);
      p.own(x + w - 6, 40, 4, 2, ['metal', 0]);
    }
    band(p, 46);
    p.own(0, 74, 64, 6, ['asphalt', 0]);
  }),
  'engine-lockers': pic(94, 80, (p) => {
    p.fill(MID);
    p.rect(0, 0, 94, 2, LIGHT);
    for (const x of [3, 34, 65]) blind(p, x, 7, 27, 36);
    band(p, 46);
    for (const x of [3, 65]) blind(p, x, 53, 27, 18);
    p.own(36, 54, 23, 15, ['metal', 1]);
    for (const [x, y] of [[41, 59], [53, 59], [41, 65], [53, 65]] as const) p.disc(x, y, 2.6, ['yellow', 1], OWN);
    for (const x of [45, 48]) p.own(x, 56, 2, 11, ['red', 0]);
    p.own(0, 74, 94, 6, ['asphalt', 0]);
  }),
  'engine-face': pic(78, 82, (p) => {
    p.fill(MID);
    p.rect(0, 0, 78, 2, LIGHT);
    p.own(5, 7, 68, 29, ['glass', 1]);
    p.own(5, 7, 68, 3, ['glass', 3]);
    p.line(12, 34, 28, 9, ['glass', 3], OWN);
    p.line(15, 34, 31, 9, ['glass', 3], OWN);
    p.own(38, 7, 2, 29, ['asphalt', 0]);
    p.own(10, 34, 22, 1, INK);
    p.own(46, 34, 22, 1, INK);
    band(p, 42);
    p.own(20, 49, 38, 13, ['asphalt', 0]);
    for (let y = 50; y < 62; y += 3) p.own(21, y, 36, 1, ['metal', 2]);
    for (const x of [4, 62]) {
      p.lit(x, 51, 12, 8, ['warmLight', 3]);
      p.own(x, 50, 12, 1, ['metal', 3]);
      p.own(x, 60, 12, 2, ['warmLight', 0]);
    }
    p.own(0, 66, 78, 12, ['paint', 2]);
    p.own(29, 69, 20, 6, ['yellow', 1]);
    p.own(0, 78, 78, 4, ['asphalt', 0]);
  }),
  'engine-tail': pic(78, 82, (p) => {
    p.fill(MID);
    p.rect(0, 0, 78, 2, LIGHT);
    blind(p, 18, 8, 42, 44);
    // Stripes that show it to whoever comes from behind.
    for (let y = 54; y < 74; y++) for (let x = 0; x < 78; x++) if (((x < 39 ? x + y : 78 - x + y) >> 2) % 2 === 0) p.own(x, y, 1, 1, ['yellow', 1]);
    for (const x of [3, 67]) {
      p.own(x, 12, 8, 12, ['red', 1]);
      p.own(x, 26, 8, 6, ['warmLight', 1]);
      p.own(x, 34, 8, 5, ['paint', 2]);
    }
    // Rungs up to the roof.
    for (let y = 6; y < 54; y += 6) p.own(62, y, 4, 1, STEEL);
    p.own(0, 76, 78, 6, ['asphalt', 0]);
  }),
  beacon: pic(20, 6, (p) => {
    p.lit(0, 0, 20, 6, ['blue', 2]);
    p.lit(1, 1, 18, 2, ['glass', 4]);
    p.lit(9, 0, 2, 6, ['blue', 1]);
  }),
  tyre: card(30, 30, (p) => {
    p.disc(15, 15, 15, ['asphalt', 0], OWN);
    p.disc(15, 15, 13, ['asphalt', 1], OWN);
    p.disc(15, 15, 9, ['metal', 2], OWN);
    p.disc(15, 15, 7, ['metal', 3], OWN);
    p.disc(15, 15, 3, ['metal', 1], OWN);
    for (let i = 0; i < 6; i++) p.own(Math.round(14.5 + 5 * Math.cos(i * 1.047)), Math.round(14.5 + 5 * Math.sin(i * 1.047)), 1, 1, ['metal', 0]);
  }),
  rungs: card(84, 16, (p) => {
    p.own(0, 0, 84, 3, STEEL);
    p.own(0, 13, 84, 3, STEEL);
    p.own(0, 2, 84, 1, ['metal', 1]);
    p.own(0, 15, 84, 1, ['metal', 1]);
    for (let x = 4; x < 84; x += 9) p.own(x, 3, 2, 10, ['metal', 2]);
  }),
} satisfies Record<string, Picture>;
