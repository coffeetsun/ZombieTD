import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, GAP, INK, leaf, LIGHT, MID, OWN, type Pen, pic, type Picture, swatch } from './kit.ts';

/** The faces of industry: what lies on pallets, machines, cars and lorries. No name and no word on anything. */
const STEEL: Ink = ['metal', 3];
const IRON: Ink = ['metal', 1];
const BLACK: Ink = ['asphalt', 0];
const WHITE: Ink = ['paint', 2];
const any = <T>(p: Pen, list: readonly T[]): T => list[p.int(0, list.length - 1)] as T;

/** A box with tape over it and a pale label. */
function carton(p: Pen, x: number, y: number, w: number, h: number, ink: Ink): void {
  p.own(x, y, w, h, ink);
  p.own(x, y, w, 1, [ink[0], ink[1] + 1]);
  p.own(x + w - 1, y, 1, h, [ink[0], Math.max(0, ink[1] - 1)]);
  p.own(x, y + h - 1, w, 1, [ink[0], Math.max(0, ink[1] - 1)]);
  if (w > 6) p.own(x + (w >> 1) - 1, y, 2, Math.min(4, h), [ink[0], ink[1] + 1]);
  if (w > 7 && h > 7) p.own(x + 2, y + h - 5, 4, 3, WHITE);
}
/** What each kind of goods looks like from the front, piled up in so much space. */
const GOODS: Readonly<Record<string, (p: Pen, x: number, y: number, w: number, h: number) => void>> = {
  food: (p, x, y, w, h) => {
    for (let r = 0; r * 9 < h; r++) for (let c = 0; c * 12 < w; c++) {
      const [bw, bh] = [Math.min(12, w - c * 12), Math.min(9, h - r * 9)];
      carton(p, x + c * 12, y + h - r * 9 - bh, bw, bh, ['plaster', 1]);
      p.own(x + c * 12 + 1, y + h - r * 9 - bh + 2, Math.max(1, bw - 3), 2, r % 2 === 0 ? ['green', 1] : ['red', 1]);
    }
  },
  drink: (p, x, y, w, h) => {
    for (let r = 0; r * 10 < h; r++) {
      const top = y + h - Math.min(h, (r + 1) * 10);
      p.own(x, top, w, 10, ['glass', 2]);
      for (let c = 0; c + 3 < w; c += 4) {
        const ink: Ink = r % 2 === 0 ? ['blue', 2] : ['leaf', 3];
        p.own(x + c + 1, top + 3, 3, 6, ink);
        p.own(x + c + 2, top + 1, 1, 2, ink);
        p.own(x + c + 2, top + 1, 1, 1, r % 2 === 0 ? WHITE : ['red', 1]);
        p.own(x + c + 1, top + 5, 3, 2, WHITE);
      }
      p.own(x, top + 9, w, 1, ['wood', 1]);
    }
  },
  building: (p, x, y, w, h) => {
    // The ends of planks, with laths between the layers.
    p.own(x, y, w, h, ['wood', 0]);
    for (let r = 0; r * 6 < h; r++) for (let c = 0; c < w; c += 9) {
      const bw = Math.min(8, w - c);
      p.own(x + c, y + r * 6, bw, Math.min(4, h - r * 6), p.next() < 0.5 ? ['plaster', 1] : ['wood', 2]);
      p.own(x + c, y + r * 6, bw, 1, ['plaster', 2]);
      if (bw > 4) p.own(x + c + p.int(1, 3), y + r * 6 + 2, 3, 1, ['wood', 1]);
    }
    for (const s of [0.22, 0.74]) p.own(x + Math.floor(w * s), y, 1, h, BLACK);
  },
  furniture: (p, x, y, w, h) => {
    let at = x;
    while (at < x + w - 3) {
      const bw = Math.min(p.int(6, 13), x + w - at);
      const bh = h - p.int(0, Math.floor(h * 0.35));
      carton(p, at, y + h - bh, bw, bh, any(p, [['plaster', 2], ['earth', 3], ['plaster', 1]] as Ink[]));
      p.own(at, y + h - bh, 2, 2, ['blue', 1]);
      p.own(at + bw - 2, y + h - bh, 2, 2, ['blue', 1]);
      at += bw;
    }
  },
  parcels: (p, x, y, w, h) => {
    p.own(x, y + 2, w, h - 2, ['earth', 1]);
    for (let row = h; row > 3; ) {
      const tall = Math.min(row, p.int(6, 11));
      for (let at = 0; at < w - 2; ) {
        const bw = Math.min(p.int(6, 15), w - at);
        carton(p, x + at, y + row - tall, bw, tall, any(p, [['plaster', 1], ['earth', 3], ['earth', 2], ['plaster', 2], ['paint', 1]] as Ink[]));
        if (p.next() < 0.3) p.own(x + at + 1, y + row - tall + 3, bw - 2, 1, any(p, [['red', 1], ['blue', 2]] as Ink[]));
        at += bw;
      }
      row -= tall;
    }
  },
  paper: (p, x, y, w, h) => {
    p.own(x, y, w, h, ['concrete', 0]);
    const r = Math.min(h / 2, 13);
    for (let c = r; c < w; c += r * 2 + 1) for (let k = h - r; k > 0; k -= r * 2) {
      p.disc(x + c, y + k, r, ['plaster', 2], OWN);
      p.disc(x + c, y + k, r - 1.4, ['plaster', 3], OWN);
      for (const q of [r * 0.75, r * 0.5]) for (let a = 0; a < 16; a++) p.dot(x + c + q * Math.cos(a * 0.39), y + k + q * Math.sin(a * 0.39), ['plaster', 2], OWN);
      p.disc(x + c, y + k, 2.4, ['wood', 1], OWN);
      p.disc(x + c, y + k, 1.2, INK, OWN);
    }
  },
  chemicals: (p, x, y, w, h) => {
    p.own(x, y, w, h, ['ink', 0]);
    for (let c = 0; c + 8 < w + 2; c += 11) {
      const ink: Ink = (c / 11) % 3 === 2 ? ['red', 1] : ['blue', 1];
      const bw = Math.min(10, w - c);
      p.own(x + c, y, bw, h, ink);
      p.own(x + c + 1, y, 2, h, [ink[0], ink[1] + 1]);
      p.own(x + c + bw - 1, y, 1, h, [ink[0], 0]);
      for (let r = 0; r < h; r += Math.max(8, Math.floor(h / 3))) p.own(x + c, y + r, bw, 1, [ink[0], 0]);
      // A warning, without a word.
      const [mx, my] = [x + c + 5, y + Math.floor(h * 0.5)];
      for (let k = 0; k < 4; k++) p.own(mx - k, my - 3 + k, k * 2 + 1, 1, ['yellow', 1]);
      for (let k = 0; k < 3; k++) p.own(mx - 2 + k, my + 1 + k, 5 - k * 2, 1, ['yellow', 1]);
      p.own(mx, my - 1, 1, 2, INK);
    }
  },
};
const load = (kind: string): Picture => pic(82, 34, (p) => {
  p.own(0, 0, 82, 34, ['ink', 0]);
  for (const x of [1, 42]) {
    const h = 27 - p.int(0, 4);
    (GOODS[kind] as (typeof GOODS)[string])(p, x, 30 - h, 39, h);
    p.own(x, 30, 39, 4, ['wood', 1]);
    for (const k of [6, 24]) p.own(x + k, 31, 9, 3, INK);
    p.own(x, 30, 39, 1, ['wood', 2]);
  }
});
const pile = (kind: string): Picture => pic(38, 42, (p) => {
  (GOODS[kind] as (typeof GOODS)[string])(p, 0, 0, 38, 38);
  p.own(0, 38, 38, 4, ['wood', 1]);
  for (const k of [5, 23]) p.own(k, 39, 9, 3, INK);
  p.own(0, 38, 38, 1, ['wood', 2]);
});

/** A steel housing with a door, vents and a plate. */
const housing = (w: number, h: number, more: (p: Pen) => void = () => {}): Picture => pic(w, h, (p) => {
  p.fill(MID);
  p.rect(0, 0, w, 1, LIGHT);
  p.rect(0, 0, 1, h, LIGHT);
  p.rect(w - 1, 0, 1, h, DARK);
  more(p);
  p.own(0, h - 3, w, 3, BLACK);
});
function vents(p: Pen, x: number, y: number, w: number, h: number): void {
  for (let k = 0; k < h; k += 2) p.own(x, y + k, w, 1, IRON);
}
function knobs(p: Pen, x: number, y: number, w: number, h: number): void {
  p.own(x, y, w, h, ['metal', 0]);
  p.lit(x + 1, y + 1, Math.max(3, (w >> 1) - 1), Math.max(2, (h >> 1) - 1), ['glass', 2]);
  for (let k = 0; k < Math.floor((w - 2) / 3); k++) p.own(x + 1 + k * 3, y + h - 3, 2, 2, any(p, [['red', 1], ['leaf', 3], ['yellow', 1], WHITE] as Ink[]));
}
function hazard(p: Pen, x: number, y: number, w: number, h: number): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.own(x + i, y + j, 1, 1, ((i + j) >> 2) % 2 === 0 ? ['yellow', 1] : BLACK);
}

/** Half of the side of a car, from its bumper to its middle; `nose` says which bumper, and `left` on which side of the picture that is. */
const carSide = (nose: boolean, left: boolean): Picture => pic(70, 20, (p) => {
  const at = (x: number, y: number, w: number, h: number, ink: Ink, own = false): void => (own ? p.own(left ? x : 70 - x - w, y, w, h, ink) : p.rect(left ? x : 70 - x - w, y, w, h, ink));
  p.fill(LIGHT);
  at(0, 0, 70, 1, MID);
  at(0, 7, 70, 1, MID);
  at(0, 9, 70, 6, MID);
  at(0, 16, 70, 4, BLACK, true);
  for (const x of [30, 68]) at(x, 0, 1, 16, DARK);
  at(36, 4, 7, 1, IRON, true);
  if (nose) at(0, 4, 6, 4, WHITE, true);
  else at(0, 3, 4, 6, ['red', 1], true);
  at(0, 11, 3, 4, ['asphalt', 1], true);
});
const glazed = (p: Pen, x: number, y: number, w: number, h: number): void => {
  p.own(x, y, w, h, ['glass', 1]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j) % 30 < 8) p.own(x + i, y + j, 1, 1, ['glass', j < h / 2 ? 3 : 2]);
  p.own(x, y, w, 1, ['glass', 0]);
};

export const WORKS_PICTURES = {
  'load-food': load('food'), 'load-drink': load('drink'), 'load-building': load('building'), 'load-furniture': load('furniture'), 'load-parcels': load('parcels'), 'load-paper': load('paper'), 'load-chemicals': load('chemicals'),
  'pile-food': pile('food'), 'pile-drink': pile('drink'), 'pile-building': pile('building'), 'pile-furniture': pile('furniture'), 'pile-parcels': pile('parcels'), 'pile-paper': pile('paper'), 'pile-chemicals': pile('chemicals'),
  upright: swatch(['blue', 0], ['blue', 1]),
  tarmac: swatch(['asphalt', 1], ['asphalt', 2]),
  'pallet-side': pic(38, 34, (p) => {
    p.own(0, 0, 38, 34, INK);
    for (let y = 0; y < 34; y += 5) {
      p.rect(0, y, 38, 1, LIGHT);
      for (const x of [0, 16, 32]) p.rect(x, y + 1, 6, 3, MID);
      p.rect(0, y + 4, 38, 1, DARK);
    }
  }),
  'pallet-top': pic(38, 32, (p) => {
    p.own(0, 0, 38, 32, INK);
    for (let x = 0; x < 38; x += 6) {
      p.rect(x, 0, 4, 32, MID);
      p.rect(x, 0, 1, 32, LIGHT);
      p.own(x + 1, 3, 1, 1, IRON);
      p.own(x + 1, 28, 1, 1, IRON);
    }
  }),
  'grid-steel': card(48, 66, (p) => {
    for (let y = 0; y < 66; y += 4) p.rect(0, y, 48, 1, MID);
    for (let x = 0; x < 48; x += 4) p.rect(x, 0, 1, 66, LIGHT);
    p.rect(0, 0, 48, 2, LIGHT);
    p.rect(0, 64, 48, 2, DARK);
  }),
  'lines-lane': card(88, 70, (p) => {
    for (const [x, y, w, h] of [[0, 0, 88, 3], [0, 67, 88, 3], [0, 0, 3, 70], [85, 0, 3, 70]] as const) p.rect(x, y, w, h, MID);
    for (let k = 0; k < 220; k++) p.clear(p.int(0, 87), p.int(0, 69));
  }),
  'pane-inner': pic(45, 32, (p) => {
    p.fill(LIGHT);
    p.own(2, 2, 41, 28, ['glass', 2]);
    for (let y = 3; y < 17; y += 2) p.own(3, y, 39, 1, ['glass', 4]);
    p.own(6, 22, 8, 5, ['metal', 0]);
    p.lit(7, 23, 6, 3, ['blue', 2]);
    p.own(18, 24, 14, 3, ['wood', 1]);
    p.own(22, 2, 1, 28, WHITE);
    p.line(27, 27, 38, 14, ['glass', 4], OWN);
  }),
  'signs-safety': pic(29, 22, (p) => {
    p.fill(MID);
    p.rect(0, 0, 29, 1, LIGHT);
    // A helmet, a boot, an ear with a cap over it: nobody has to read.
    for (const [x, ink] of [[2, ['blue', 1]], [11, ['blue', 1]], [20, ['yellow', 1]]] as [number, Ink][]) p.disc(x + 3.5, 7, 3.6, ink, OWN);
    p.own(3, 6, 5, 2, WHITE);
    p.own(4, 4, 3, 2, WHITE);
    p.own(13, 4, 2, 5, WHITE);
    p.own(13, 8, 4, 1, WHITE);
    p.own(23, 5, 1, 3, INK);
    p.own(23, 9, 1, 1, INK);
    for (let y = 14; y < 20; y += 2) p.own(3, y, 23 - ((y * 5) % 7), 1, ['concrete', 1]);
  }),
  'plan-shifts': pic(48, 32, (p) => {
    p.fill(MID);
    p.own(1, 1, 46, 30, WHITE);
    for (let x = 9; x < 46; x += 7) p.own(x, 1, 1, 30, ['concrete', 3]);
    for (let y = 5; y < 30; y += 4) p.own(1, y, 46, 1, ['concrete', 3]);
    for (let y = 6; y < 29; y += 4) for (let x = 10; x < 45; x += 7) if (p.next() < 0.7) p.own(x, y, p.int(3, 6), 2, any(p, [['blue', 2], ['red', 1], ['leaf', 3], ['yellow', 1]] as Ink[]));
    for (let y = 6; y < 29; y += 4) p.own(2, y + 1, p.int(4, 6), 1, ['concrete', 1]);
  }),
  scraps: pic(51, 34, (p) => {
    p.fill(DARK);
    for (let i = 0; i < 60; i++) p.own(p.int(0, 44), p.int(0, 32), p.int(2, 7), p.int(1, 2), any(p, [STEEL, ['metal', 2], IRON, ['earth', 2], ['brick', 2]] as Ink[]));
    p.frame(0, 0, 51, 34, MID);
  }),
  'skip-side': pic(51, 30, (p) => {
    p.fill(MID);
    p.rect(0, 0, 51, 2, LIGHT);
    for (const x of [8, 24, 40]) {
      p.rect(x, 2, 3, 26, DARK);
      p.rect(x, 2, 1, 26, LIGHT);
    }
    for (let i = 0; i < 18; i++) p.own(p.int(1, 46), p.int(12, 28), p.int(1, 4), 1, ['brick', 2]);
  }),
  'knobs-panel': housing(25, 50, (p) => {
    knobs(p, 3, 4, 19, 13);
    p.lit(4, 20, 3, 3, ['leaf', 4]);
    p.lit(10, 20, 3, 3, ['red', 1]);
    p.own(16, 20, 5, 5, ['yellow', 1]);
    p.own(17, 21, 3, 3, ['red', 1]);
    leaf(p, 3, 28, 19, 17, 'right');
  }),
  'machine-side': housing(44, 38, (p) => {
    vents(p, 5, 7, 14, 9);
    leaf(p, 23, 4, 18, 28, 'left');
    hazard(p, 1, 31, 42, 3);
  }),
  'machine-long': housing(66, 34, (p) => {
    for (const x of [2, 24, 45]) leaf(p, x, 3, 19, 25, 'middle');
    vents(p, 6, 18, 11, 7);
    knobs(p, 47, 5, 14, 9);
  }),
  'lathe-front': pic(70, 48, (p) => {
    p.fill(MID);
    p.own(0, 0, 70, 24, ['ink', 0]);
    p.rect(0, 2, 20, 24, MID);
    p.rect(0, 2, 20, 1, LIGHT);
    knobs(p, 3, 5, 13, 9);
    p.disc(25, 14, 7, STEEL, OWN);
    p.disc(25, 14, 5, IRON, OWN);
    p.own(27, 13, 28, 3, ['metal', 3]);
    p.own(27, 13, 28, 1, WHITE);
    p.rect(55, 8, 15, 16, DARK);
    p.own(42, 17, 7, 7, IRON);
    p.own(20, 24, 50, 3, STEEL);
    p.own(20, 26, 50, 1, IRON);
    for (let x = 4; x < 66; x += 22) leaf(p, x, 30, 18, 14, 'middle');
    p.own(0, 45, 70, 3, BLACK);
  }),
  'press-front': pic(48, 82, (p) => {
    p.fill(MID);
    p.rect(0, 0, 48, 2, LIGHT);
    p.disc(24, 13, 9, DARK);
    p.disc(24, 13, 6, ['metal', 2], OWN);
    p.disc(24, 13, 2, IRON, OWN);
    p.own(8, 27, 32, 30, INK);
    p.own(12, 27, 24, 9, STEEL);
    p.own(12, 35, 24, 2, IRON);
    p.own(10, 50, 28, 7, ['metal', 2]);
    p.own(10, 50, 28, 1, WHITE);
    hazard(p, 4, 59, 40, 4);
    knobs(p, 38, 38, 9, 10);
    leaf(p, 8, 65, 32, 13, 'middle');
    p.own(0, 79, 48, 3, BLACK);
  }),
  'weld-front': pic(51, 26, (p) => {
    p.fill(MID);
    p.rect(0, 0, 51, 3, LIGHT);
    p.own(3, 6, 20, 17, ['ink', 0]);
    p.own(6, 12, 6, 11, ['red', 1]);
    p.own(14, 9, 5, 14, ['green', 1]);
    leaf(p, 26, 5, 22, 9, 'middle');
    leaf(p, 26, 14, 22, 9, 'middle');
  }),
  'print-side': pic(68, 48, (p) => {
    p.fill(MID);
    p.rect(0, 0, 68, 1, LIGHT);
    for (const x of [3, 24, 45]) {
      p.rect(x, 3, 19, 40, LIGHT);
      p.rect(x + 18, 3, 1, 40, DARK);
      for (const [y, r] of [[13, 6], [27, 6]] as const) {
        p.disc(x + 9, y, r, IRON, OWN);
        p.disc(x + 9, y, r - 1.5, STEEL, OWN);
        p.disc(x + 9, y, 1.5, INK, OWN);
      }
      p.own(x + 2, 36, 14, 3, any(p, [['blue', 2], ['red', 1], ['yellow', 1]] as Ink[]));
    }
    p.own(0, 20, 68, 1, WHITE);
    p.own(0, 45, 68, 3, BLACK);
  }),
  'cutter-front': housing(48, 46, (p) => {
    p.own(4, 5, 40, 16, INK);
    p.own(4, 5, 40, 7, STEEL);
    p.own(4, 11, 40, 1, WHITE);
    p.own(6, 16, 36, 4, WHITE);
    knobs(p, 5, 26, 14, 9);
    hazard(p, 24, 28, 20, 4);
  }),
  'vat-side': pic(24, 74, (p) => {
    p.fill(MID);
    p.rect(3, 0, 2, 74, LIGHT);
    p.rect(20, 0, 2, 74, DARK);
    for (const y of [8, 38, 66]) p.own(0, y, 24, 2, ['metal', 1]);
  }),
  'tunnel-front': housing(58, 56, (p) => {
    for (const x of [3, 31]) {
      leaf(p, x, 4, 24, 20, null);
      p.own(x + 4, 8, 16, 9, ['ink', 0]);
      p.lit(x + 5, 12, 14, 3, ['warmLight', 0]);
    }
    p.own(3, 28, 52, 5, ['metal', 1]);
    for (let x = 4; x < 54; x += 4) p.own(x, 29, 2, 3, STEEL);
    knobs(p, 38, 37, 16, 11);
    vents(p, 5, 38, 24, 9);
  }),
  'cloth-rolls': pic(56, 58, (p) => {
    p.fill(MID);
    p.own(2, 1, 52, 55, INK);
    for (let y = 1; y < 52; y += 11) {
      for (let x = 3; x < 51; x += 9) {
        const ink = any(p, [['red', 1], ['blue', 1], ['blue', 2], ['green', 1], ['yellow', 1], ['plaster', 2], ['paint', 1], ['wood', 2]] as Ink[]);
        p.disc(x + 4, y + 5, 4.4, ink, OWN);
        p.disc(x + 4, y + 5, 2.2, [ink[0], Math.max(0, ink[1] - 1)], OWN);
        p.disc(x + 4, y + 5, 1, WHITE, OWN);
      }
      p.rect(0, y + 10, 56, 1, LIGHT);
    }
  }),
  'cloth-laid': pic(94, 46, (p) => {
    p.fill(LIGHT);
    p.own(6, 5, 74, 36, ['blue', 2]);
    p.own(6, 5, 74, 1, ['glass', 4]);
    for (const [x, y, w, h] of [[12, 9, 14, 22], [30, 9, 14, 22], [50, 10, 22, 9], [50, 24, 22, 9]] as const) {
      p.frame(x, y, w, h, WHITE, OWN);
      p.own(x + 2, y + 2, w - 4, 1, WHITE);
    }
    p.own(82, 12, 8, 3, STEEL);
    p.own(84, 20, 5, 9, ['red', 1]);
    for (let x = 4; x < 90; x += 4) p.own(x, 43, 1, x % 20 === 4 ? 3 : 2, INK);
  }),
  'sew-front': pic(38, 16, (p) => {
    p.own(0, 0, 38, 16, INK);
    p.own(5, 2, 24, 6, WHITE);
    p.own(5, 8, 7, 5, WHITE);
    p.own(24, 8, 6, 6, WHITE);
    p.own(5, 2, 24, 1, STEEL);
    p.disc(31, 5, 3, STEEL, OWN);
    p.own(8, 13, 1, 3, STEEL);
    p.own(13, 0, 2, 2, ['red', 1]);
  }),
  'moulder-side': pic(66, 62, (p) => {
    p.fill(MID);
    p.rect(0, 0, 66, 2, LIGHT);
    p.own(4, 14, 34, 22, ['glass', 1]);
    p.own(6, 16, 13, 18, IRON);
    p.own(23, 16, 13, 18, IRON);
    p.own(18, 22, 6, 6, ['yellow', 1]);
    p.line(8, 33, 22, 17, ['glass', 3], OWN);
    p.rect(20, 12, 2, 26, LIGHT);
    knobs(p, 44, 12, 17, 15);
    hazard(p, 3, 39, 60, 3);
    vents(p, 6, 46, 22, 9);
    leaf(p, 36, 44, 27, 14, 'left');
    p.own(0, 59, 66, 3, BLACK);
  }),
  'solder-front': pic(48, 28, (p) => {
    p.own(0, 0, 48, 28, ['concrete', 1]);
    p.lit(2, 0, 44, 2, ['glass', 4]);
    p.own(2, 5, 44, 1, STEEL);
    for (let x = 3; x < 42; x += 6) p.own(x, 6, 5, 5, any(p, [['blue', 2], ['red', 1], ['yellow', 1], ['green', 1]] as Ink[]));
    p.own(3, 15, 13, 9, ['metal', 0]);
    p.lit(4, 16, 9, 5, ['leaf', 3]);
    p.own(20, 17, 11, 7, ['green', 1]);
    for (let i = 0; i < 9; i++) p.own(21 + p.int(0, 8), 18 + p.int(0, 4), 2, 1, any(p, [INK, STEEL, ['yellow', 1]] as Ink[]));
    p.own(35, 14, 8, 10, IRON);
    p.own(37, 12, 1, 6, ['warmLight', 1]);
  }),
  'placer-front': housing(66, 46, (p) => {
    p.own(6, 4, 54, 16, ['glass', 1]);
    for (let x = 9; x < 56; x += 6) p.own(x, 13, 4, 5, any(p, [['green', 1], STEEL, ['yellow', 1]] as Ink[]));
    p.line(9, 18, 22, 5, ['glass', 3], OWN);
    for (let x = 4; x < 62; x += 5) p.disc(x + 2, 29, 2.4, ['blue', 1], OWN);
    knobs(p, 46, 34, 16, 9);
  }),
  'saw-top': pic(56, 40, (p) => {
    p.own(0, 0, 56, 40, ['metal', 2]);
    p.own(0, 0, 56, 1, STEEL);
    p.own(14, 19, 28, 2, INK);
    p.own(18, 19, 20, 1, WHITE);
    p.own(0, 30, 56, 2, STEEL);
    p.own(0, 6, 56, 1, ['metal', 1]);
    for (let i = 0; i < 40; i++) p.own(p.int(0, 54), p.int(0, 39), 2, 1, ['plaster', 2]);
  }),
  'band-front': pic(28, 64, (p) => {
    p.fill(MID);
    p.disc(13, 11, 10, LIGHT);
    p.disc(13, 11, 3, DARK);
    p.own(3, 24, 22, 14, INK);
    p.own(15, 22, 1, 18, WHITE);
    p.own(1, 38, 26, 3, STEEL);
    leaf(p, 3, 44, 22, 16, 'right');
    p.own(0, 61, 28, 3, BLACK);
  }),
  'belt-top': pic(64, 24, (p) => {
    p.own(0, 0, 64, 24, ['asphalt', 1]);
    for (let x = 0; x < 64; x += 8) p.own(x, 2, 1, 20, ['asphalt', 3]);
    p.own(0, 0, 64, 2, STEEL);
    p.own(0, 22, 64, 2, STEEL);
    for (let x = 6; x < 60; x += 15) if (p.next() < 0.75) carton(p, x, 6, 10, 11, any(p, [['plaster', 1], ['paint', 1], ['earth', 3]] as Ink[]));
  }),
  'drum-side': pic(12, 29, (p) => {
    p.fill(MID);
    p.rect(2, 0, 2, 29, LIGHT);
    for (const y of [0, 9, 19, 28]) p.rect(0, y, 12, 1, DARK);
  }),
  'drum-lid': pic(19, 19, (p) => {
    p.fill(MID);
    p.disc(9.5, 9.5, 8, LIGHT);
    p.disc(9.5, 9.5, 7, MID);
    p.own(5, 6, 3, 3, STEEL);
    p.own(12, 11, 2, 2, IRON);
  }),
  'planks-side': pic(94, 34, (p) => {
    p.fill(MID);
    for (let y = 0; y < 34; y += 4) {
      p.rect(0, y, 94, 1, LIGHT);
      p.rect(0, y + 3, 94, 1, DARK);
      for (let k = 0; k < 6; k++) p.rect(p.int(0, 84), y + 1 + p.int(0, 1), p.int(4, 10), 1, DARK);
    }
    for (const x of [16, 46, 76]) p.own(x, 0, 2, 34, BLACK);
    p.own(0, 32, 94, 2, INK);
  }),
  'planks-end': pic(34, 34, (p) => {
    p.fill(DARK);
    for (let y = 0; y < 32; y += 4) for (let x = 0; x < 34; x += 7) {
      p.rect(x, y, 6, 3, p.next() < 0.5 ? MID : LIGHT);
      p.rect(x + 2, y + 1, 2, 1, DARK);
    }
  }),
  'sheets-side': pic(76, 20, (p) => {
    p.fill(MID);
    for (let y = 0; y < 16; y += 2) p.rect(0, y, 76, 1, y % 4 === 0 ? LIGHT : DARK);
    p.own(0, 16, 76, 4, INK);
    for (const x of [4, 34, 64]) p.own(x, 16, 8, 4, ['wood', 1]);
  }),
  'pipe-ends': pic(31, 32, (p) => {
    p.own(0, 0, 31, 32, ['ink', 0]);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4 - (r % 2); c++) {
      const [x, y] = [4 + c * 8 + (r % 2) * 4, 27 - r * 7];
      p.disc(x, y, 4, MID);
      p.disc(x, y, 2.4, INK, OWN);
      p.dot(x - 3, y - 2, LIGHT);
    }
  }),
  'pipes-side': pic(94, 32, (p) => {
    p.fill(DARK);
    for (let y = 1; y < 32; y += 7) {
      p.rect(0, y, 94, 6, MID);
      p.rect(0, y + 1, 94, 1, LIGHT);
      p.rect(0, y + 6, 94, 1, GAP);
    }
    for (const x of [14, 78]) p.own(x, 0, 2, 32, ['wood', 1]);
  }),
  'bags-cement': pic(38, 34, (p) => {
    p.fill(DARK);
    for (let r = 0; r < 5; r++) for (let c = r % 2 === 0 ? 0 : -9; c < 38; c += 19) {
      const y = r * 6;
      p.rect(c, y, 18, 6, MID);
      p.rect(c + 1, y, 16, 1, LIGHT);
      p.rect(c, y + 5, 18, 1, DARK);
      p.own(c + 5, y + 2, 8, 2, ['blue', 2]);
    }
    p.own(0, 30, 38, 4, ['wood', 1]);
  }),
  'bricks-pile': pic(35, 30, (p) => {
    p.fill(DARK);
    for (let y = 0; y < 26; y += 4) for (let x = (y / 4) % 2 === 0 ? 0 : -4; x < 35; x += 8) {
      p.rect(x, y, 7, 3, p.next() < 0.6 ? MID : LIGHT);
    }
    p.own(0, 26, 35, 4, ['wood', 1]);
  }),
  'bars-steel': pic(94, 70, (p) => {
    p.fill(MID);
    p.own(2, 2, 90, 66, INK);
    for (let y = 8; y < 66; y += 15) {
      for (let k = 0; k < 4; k++) p.own(2, y + k * 2, 90, 1, k % 2 === 0 ? STEEL : ['metal', 2]);
      p.rect(0, y + 8, 94, 2, LIGHT);
    }
    for (const x of [0, 45, 91]) p.rect(x, 0, 3, 70, MID);
  }),

  'side-nose-left': carSide(true, true),
  'side-nose-right': carSide(true, false),
  'side-tail-left': carSide(false, true),
  'side-tail-right': carSide(false, false),
  'car-nose': pic(56, 20, (p) => {
    p.fill(LIGHT);
    p.rect(0, 0, 56, 1, MID);
    for (const x of [2, 43]) {
      p.own(x, 3, 11, 5, WHITE);
      p.own(x, 3, 11, 1, STEEL);
      p.own(x + 3, 4, 4, 3, ['glass', 4]);
    }
    p.own(15, 3, 26, 5, INK);
    p.own(15, 5, 26, 1, IRON);
    p.own(5, 11, 46, 4, BLACK);
    p.own(21, 10, 14, 4, WHITE);
    p.own(23, 11, 10, 1, ['metal', 0]);
    p.own(0, 17, 56, 3, INK);
  }),
  'car-tail': pic(56, 20, (p) => {
    p.fill(LIGHT);
    p.rect(0, 0, 56, 1, MID);
    for (const x of [1, 47]) {
      p.own(x, 2, 8, 6, ['red', 1]);
      p.own(x + 1, 6, 6, 1, ['warmLight', 1]);
    }
    p.own(20, 4, 16, 5, WHITE);
    p.own(22, 6, 12, 1, ['metal', 0]);
    p.own(3, 12, 50, 3, BLACK);
    p.own(0, 17, 56, 3, INK);
  }),
  'car-panes': pic(80, 18, (p) => {
    p.fill(LIGHT);
    glazed(p, 3, 2, 35, 14);
    glazed(p, 42, 2, 35, 14);
  }),
  wheel: card(20, 20, (p) => {
    for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) {
      const off = Math.hypot(i - 9.5, j - 9.5);
      const spoke = Math.abs(Math.sin(Math.atan2(j - 9.5, i - 9.5) * 2.5)) > 0.45;
      if (off <= 9.8) p.dot(i, j, off > 6 ? BLACK : off < 1.5 ? IRON : off > 5 ? STEEL : spoke ? ['metal', 2] : INK, OWN);
    }
  }),
  'lorry-side': pic(94, 74, (p) => {
    p.fill(MID);
    p.rect(0, 0, 94, 2, LIGHT);
    for (let x = 0; x < 94; x += 9) {
      p.rect(x, 2, 1, 68, DARK);
      p.rect(x + 1, 2, 1, 68, LIGHT);
    }
    for (let x = 2; x < 94; x += 12) p.own(x, 66, 7, 2, ['red', 1]);
    p.own(0, 70, 94, 4, IRON);
  }),
  'lorry-cab': pic(60, 74, (p) => {
    p.fill(MID);
    p.rect(0, 0, 60, 2, LIGHT);
    p.frame(8, 8, 42, 58, DARK);
    glazed(p, 11, 11, 36, 21);
    p.own(38, 38, 7, 2, IRON);
    p.own(8, 66, 42, 4, IRON);
    p.own(0, 70, 60, 4, BLACK);
  }),
  'lorry-face': pic(74, 74, (p) => {
    p.fill(MID);
    p.rect(0, 0, 74, 2, LIGHT);
    glazed(p, 5, 7, 64, 27);
    p.own(12, 33, 20, 1, INK);
    p.own(42, 33, 20, 1, INK);
    p.own(14, 40, 46, 16, ['asphalt', 1]);
    for (let y = 42; y < 55; y += 3) p.own(15, y, 44, 1, ['metal', 2]);
    for (const x of [4, 60]) {
      p.lit(x, 58, 10, 7, ['warmLight', 3]);
      p.own(x, 57, 10, 1, STEEL);
    }
    p.own(26, 59, 22, 6, WHITE);
    p.own(0, 68, 74, 6, BLACK);
  }),
  'lorry-doors': pic(76, 74, (p) => {
    p.fill(MID);
    p.frame(1, 1, 37, 66, DARK);
    p.frame(38, 1, 37, 66, DARK);
    for (const x of [10, 28, 46, 64]) p.own(x, 3, 2, 62, STEEL);
    for (const x of [2, 66]) p.own(x, 68, 8, 4, ['red', 1]);
    p.own(28, 68, 20, 4, WHITE);
    p.own(0, 72, 76, 2, BLACK);
  }),
  'bus-side': pic(94, 82, (p) => {
    p.fill(MID);
    p.rect(0, 0, 94, 3, LIGHT);
    for (const x of [2, 33, 64]) glazed(p, x, 9, 28, 26);
    p.own(0, 42, 94, 5, WHITE);
    p.rect(0, 60, 94, 1, DARK);
    for (const x of [30, 62]) p.rect(x, 48, 1, 26, DARK);
    p.own(0, 76, 94, 6, BLACK);
  }),
  'bus-door': pic(94, 82, (p) => {
    p.fill(MID);
    p.rect(0, 0, 94, 3, LIGHT);
    for (const x of [10, 26]) {
      p.own(x, 8, 15, 66, INK);
      glazed(p, x + 1, 10, 13, 60);
    }
    for (const x of [46, 70]) glazed(p, x, 9, 21, 26);
    p.own(42, 42, 52, 5, WHITE);
    p.own(0, 76, 94, 6, BLACK);
  }),
  'bus-face': pic(78, 82, (p) => {
    p.fill(MID);
    p.lit(10, 3, 58, 7, ['ink', 0]);
    for (let x = 13; x < 62; x += 5) p.lit(x, 5, 3, 3, ['warmLight', 1]);
    glazed(p, 4, 13, 70, 34);
    p.own(38, 13, 1, 34, BLACK);
    for (const x of [5, 61]) {
      p.lit(x, 58, 12, 8, ['warmLight', 3]);
      p.own(x, 57, 12, 1, STEEL);
    }
    p.own(26, 60, 26, 6, WHITE);
    p.own(0, 72, 78, 10, BLACK);
  }),
  tyres: pic(56, 62, (p) => {
    p.fill(MID);
    p.own(2, 1, 52, 59, INK);
    for (let y = 2; y < 58; y += 20) {
      for (let x = 4; x < 48; x += 7) {
        p.own(x, y, 6, 17, ['asphalt', 1]);
        p.own(x + 1, y, 1, 17, ['asphalt', 3]);
        for (let k = 1; k < 17; k += 3) p.own(x + 3, y + k, 2, 1, BLACK);
      }
      p.rect(0, y + 17, 56, 2, LIGHT);
    }
  }),
  'pump-front': housing(27, 56, (p) => {
    p.own(3, 4, 21, 14, ['ink', 0]);
    for (const y of [6, 11]) for (let x = 5; x < 21; x += 4) p.lit(x, y, 3, 3, ['leaf', 4]);
    p.own(4, 22, 6, 20, INK);
    p.own(5, 24, 4, 9, ['metal', 2]);
    p.own(6, 31, 2, 8, ['green', 1]);
    p.own(13, 23, 9, 3, WHITE);
  }),
  'cans-red': pic(28, 40, (p) => {
    p.fill(MID);
    p.own(2, 1, 24, 36, INK);
    for (const y of [2, 20]) {
      for (const x of [3, 14]) {
        p.own(x, y + 3, 10, 13, ['red', 1]);
        p.own(x, y + 3, 10, 1, ['brick', 3]);
        p.own(x + 2, y, 5, 3, ['red', 0]);
        p.line(x + 2, y + 6, x + 7, y + 13, ['red', 0], OWN);
        p.line(x + 7, y + 6, x + 2, y + 13, ['red', 0], OWN);
      }
      p.rect(0, y + 16, 28, 2, LIGHT);
    }
  }),
  bristles: pic(30, 86, (p) => {
    p.fill(MID);
    for (let y = 0; y < 86; y += 2) for (let x = 0; x < 30; x++) p.rect(x, y + ((x * 7) % 3), 1, 1, (x + y) % 5 < 2 ? LIGHT : DARK);
  }),
  'keys-board': pic(32, 26, (p) => {
    p.fill(MID);
    for (let y = 3; y < 23; y += 7) for (let x = 3; x < 29; x += 5) {
      p.own(x, y, 2, 1, IRON);
      if (p.next() < 0.75) {
        p.own(x, y + 1, 1, 3, STEEL);
        p.own(x - 1, y + 3, 3, 2, any(p, [['red', 1], ['blue', 2], ['yellow', 1], ['green', 1]] as Ink[]));
      }
    }
  }),
  'cow-hide': pic(64, 34, (p) => {
    p.own(0, 0, 64, 34, ['paint', 2]);
    for (let i = 0; i < 7; i++) p.disc(p.int(2, 60), p.int(2, 30), p.int(3, 6), ['asphalt', 0], OWN);
  }),
  hay: pic(51, 46, (p) => {
    p.own(0, 0, 51, 46, ['yellow', 1]);
    for (let i = 0; i < 260; i++) p.own(p.int(0, 48), p.int(0, 45), p.int(2, 6), 1, any(p, [['yellow', 0], ['warmLight', 2], ['plaster', 1]] as Ink[]));
    for (const y of [0, 15, 30, 45]) p.own(0, y, 51, 1, ['yellow', 0]);
    for (const x of [12, 38]) p.own(x, 0, 1, 46, ['brick', 1]);
  }),
  'cartons-top': pic(80, 34, (p) => {
    for (let y = 0; y < 34; y += 11) for (let x = 0; x < 80; x += 14) carton(p, x, y, Math.min(14, 80 - x), Math.min(11, 34 - y), any(p, [['plaster', 1], ['plaster', 1], ['earth', 3], ['plaster', 2]] as Ink[]));
  }),
  'plants-row': card(76, 26, (p) => {
    for (let k = 0; k < 17; k++) {
      const x = 2 + k * 4.4;
      const tall = p.int(10, 24);
      p.line(Math.round(x), 25, Math.round(x + p.int(-2, 2)), 26 - tall, ['leaf', 2], 1);
      for (let i = 0; i < 6; i++) p.disc(x + p.int(-3, 3), 26 - p.int(4, tall), 1.8, ['leaf', p.int(1, 4)], 1);
      if (p.next() < 0.45) p.disc(x + p.int(-2, 2), 26 - p.int(5, Math.max(6, tall - 4)), 1.4, any(p, [['red', 1], ['warmLight', 1]] as Ink[]), 1);
    }
  }),
  'seedlings-top': pic(76, 34, (p) => {
    p.own(0, 0, 76, 34, ['earth', 1]);
    for (let y = 1; y < 34; y += 5) for (let x = 1; x < 75; x += 5) {
      p.own(x, y, 4, 4, ['earth', 0]);
      if (p.next() < 0.85) {
        p.own(x + 1, y + 1, 2, 2, ['leaf', p.int(2, 4)]);
        p.own(x + p.int(0, 2), y + p.int(0, 2), 1, 1, ['leaf', 4]);
      }
    }
  }),
  'hatch-round': pic(35, 42, (p) => {
    p.fill(MID);
    p.disc(17.5, 20, 15, DARK);
    p.disc(17.5, 20, 13.5, LIGHT);
    p.disc(17.5, 20, 12, MID);
    for (let i = 0; i < 12; i++) p.own(Math.round(17 + 13 * Math.cos(i * 0.524)), Math.round(19.5 + 13 * Math.sin(i * 0.524)), 1, 1, IRON);
    p.own(10, 19, 15, 2, STEEL);
    p.own(16.5, 12, 2, 15, STEEL);
    p.disc(17.5, 20, 2.5, IRON, OWN);
  }),
} satisfies Record<string, Picture>;
