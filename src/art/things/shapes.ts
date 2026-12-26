import type { ShapeId } from '../../content/thingPictures.ts';
import { between, OUTLINE, type Pixels, type Ramp, type Row, type Spot } from '../person/pixels.ts';

/** What a shape is painted with: its own three colours, and those that many share. */
export interface Paints {
  a: Ramp;
  b: Ramp;
  c: Ramp;
  steel: Ramp;
  wood: Ramp;
  dark: Ramp;
  white: Ramp;
  skin: Ramp;
}
type Draw = (p: Pixels, k: Paints) => void;

const box = (p: Pixels, x: number, y: number, w: number, h: number, r: Ramp, turned = 0): void => p.slab([[y, x, x + w], [y + h, x, x + w]], r, turned);
const rows = (p: Pixels, r: Ramp, ...list: Row[]): void => p.slab(list, r);
const line = (p: Pixels, slot: number, a: Spot, b: Spot): void => p.dot(slot, ...between(a, b));
const lineOn = (p: Pixels, r: Ramp, by: 1 | -1, a: Spot, b: Spot): void => p.shift(r, by, ...between(a, b));
const rod = (p: Pixels, r: Ramp, a: Spot, b: Spot, thick = 1.6, to = thick): void => p.limb(a, b, thick, to, r);
/** A ring seen from in front. */
const hoop = (p: Pixels, r: Ramp, x: number, y: number, rx: number, ry: number, thick: number): void =>
  p.oval(x, y, rx, ry, r, (px, py) => ((px - x) / (rx - thick)) ** 2 + ((py - y) / (ry - thick)) ** 2 > 1);
/** A tin or a tub: a can with a lid seen from a little above. */
const can = (p: Pixels, x: number, y: number, w: number, h: number, body: Ramp, lid: Ramp): void => {
  p.slab([[y, x, x + w], [y + h, x, x + w], [y + h + 2, x + 2, x + w - 2]], body);
  p.oval(x + w / 2, y, w / 2, w / 7, lid);
};
const bottle = (p: Pixels, { a, b, c }: Paints, half: number, top: number, shoulder: number): void => {
  box(p, 21, top, 6, 5, c);
  rows(p, a, [top + 4, 21.5, 26.5], [shoulder - 4, 21, 27], [shoulder, 24 - half, 24 + half], [44, 24 - half, 24 + half]);
  box(p, 24 - half, shoulder + 5, half * 2, 12, b);
};
/** A handle from the lower left to the upper right, for whatever has its head up there. */
const handle = (p: Pixels, r: Ramp, thick = 1.9): void => rod(p, r, [9, 41], [35, 12], thick);
const legs = (p: Pixels, r: Ramp, to: number): void => {
  rows(p, r, [7, 14, 34], [14, 13, 35], [20, 13, 35], [21, 13, 23.4], [to, 13, 22]);
  rows(p, r, [20, 24.6, 35], [to, 26, 35]);
  lineOn(p, r, -1, [14, 11], [33, 11]);
};
const body = (p: Pixels, r: Ramp, sleeves: number, hem: number): void => {
  rod(p, r, [14, 14], [14 - sleeves * 0.22, 14 + sleeves], 4.2, 3.4);
  rod(p, r, [34, 14], [34 + sleeves * 0.22, 14 + sleeves], 4.2, 3.4);
  rows(p, r, [8, 18, 30], [12, 13, 35], [18, 13.5, 34.5], [hem, 13, 35]);
};
const lid = (p: Pixels, k: Paints): void => {
  // An open box: its lid stands up behind it.
  rows(p, k.a, [9, 13, 37], [22, 9, 39]);
  box(p, 7, 22, 34, 4, k.dark);
};

export const SHAPES_DRAWN: Readonly<Record<ShapeId, Draw>> = {
  tin(p, k) {
    can(p, 12, 13, 24, 27, k.steel, k.steel);
    box(p, 12, 18, 24, 17, k.a);
    p.oval(24, 26.5, 7, 6, k.b);
    p.oval(24, 27, 4, 3.4, k.c);
  },
  tinFlat(p, k) {
    p.oval(24, 29, 19, 10, k.steel);
    p.oval(24, 25, 19, 10, k.a);
    p.oval(24, 25, 13, 6, k.b);
    hoop(p, k.steel, 32, 24, 5, 3.4, 1.6);
  },
  tinTall(p, k) {
    can(p, 14, 10, 20, 32, k.a, k.steel);
    box(p, 14, 26, 20, 11, k.b);
    p.oval(24, 25, 4, 4, k.c);
  },
  tinSquare(p, k) {
    rows(p, k.steel, [14, 12, 36], [18, 9, 39]);
    box(p, 9, 18, 30, 20, k.a);
    box(p, 9, 24, 30, 6, k.b);
    rod(p, k.steel, [32, 12], [38, 8], 1.4);
  },
  jar(p, k) {
    rows(p, k.a, [15, 16, 32], [19, 12, 36], [40, 12, 36], [43, 15, 33]);
    box(p, 12, 25, 24, 10, k.white);
    box(p, 14, 8, 20, 7, k.b);
    lineOn(p, k.a, 1, [14, 20], [14, 40]);
  },
  sack(p, k) {
    rows(p, k.a, [6, 15, 33], [10, 17, 31], [16, 11, 37], [40, 9, 39], [44, 12, 36]);
    rows(p, k.b, [22, 10.5, 37.5], [27, 10, 38]);
    box(p, 9.6, 30, 28.8, 2, k.b);
    lineOn(p, k.a, -1, [16, 10], [32, 10]);
  },
  carton(p, k) {
    rows(p, k.a, [7, 17, 31], [10, 17, 31], [17, 13, 35], [44, 13, 35]);
    box(p, 13, 26, 22, 10, k.b);
    lineOn(p, k.a, -1, [14, 17], [34, 17]);
  },
  box(p, k) {
    rows(p, k.a, [8, 14, 38], [13, 10, 34]);
    rows(p, k.a, [13, 10, 34], [43, 10, 34]);
    p.slab([[10, 34, 38], [40, 34, 38]], k.a, 0.9);
    box(p, 10, 22, 24, 11, k.b);
    p.oval(22, 27.5, 5, 4, k.c);
  },
  boxOpen(p, k) {
    lid(p, k);
    for (let i = 0; i < 6; i++) rod(p, i % 2 ? k.c : k.b, [11 + i * 5.2, 27], [12 + i * 5, 19 + (i % 3)], 1.7);
    box(p, 7, 26, 34, 15, k.a);
  },
  packet(p, k) {
    rows(p, k.a, [8, 11, 37], [11, 12, 36], [24, 9, 39], [38, 12, 36], [41, 11, 37]);
    p.oval(24, 24, 9, 7, k.b);
    lineOn(p, k.a, -1, [11, 11], [36, 11]);
    lineOn(p, k.a, -1, [11, 38], [36, 38]);
  },
  bottle: (p, k) => bottle(p, k, 7.5, 4, 19),
  bottleBig: (p, k) => bottle(p, k, 11, 5, 17),
  drum(p, k) {
    box(p, 19, 4, 10, 6, k.b);
    rows(p, k.a, [9, 20, 28], [15, 10, 38], [41, 10, 38], [44, 13, 35]);
    for (const y of [21, 28, 35]) lineOn(p, k.a, -1, [10, y], [37, y]);
  },
  can(p, k) {
    can(p, 15, 10, 18, 32, k.a, k.steel);
    rows(p, k.b, [20, 15, 33], [26, 15, 33]);
    rows(p, k.b, [29, 15, 33], [31, 15, 33]);
  },
  tub(p, k) {
    can(p, 11, 16, 26, 26, k.a, k.b);
    box(p, 11, 13, 26, 6, k.b);
    box(p, 11, 27, 26, 8, k.b);
  },
  tube(p, k) {
    rows(p, k.a, [6, 12, 36], [9, 12, 36], [34, 17, 31]);
    box(p, 19, 34, 10, 8, k.b);
    rows(p, k.b, [16, 13.6, 34.4], [22, 15, 33]);
  },
  blister(p, k) {
    box(p, 8, 14, 32, 22, k.a);
    for (let i = 0; i < 5; i++) for (const y of [20, 30]) p.oval(12.5 + i * 5.8, y, 2.3, 3, k.b);
  },
  pot(p, k) {
    rows(p, k.a, [14, 11, 37], [42, 15, 33]);
    rows(p, k.b, [22, 12.2, 35.8], [32, 13.6, 34.4]);
    p.oval(24, 13, 14, 4, k.steel);
  },
  loaf(p, k) {
    p.oval(14, 22, 9, 9, k.a);
    rows(p, k.a, [15, 10, 38], [22, 6, 42], [38, 7, 41]);
    for (const x of [15, 21, 27, 33]) line(p, k.a[1], [x, 16], [x, 36]);
    p.oval(38, 25, 5, 11, k.b);
  },
  eggs(p, k) {
    rows(p, k.a, [8, 10, 38], [20, 7, 41]);
    for (const x of [13, 24, 35]) p.oval(x, 23, 4.8, 6, k.b);
    rows(p, k.a, [26, 6, 42], [38, 9, 39]);
    for (const x of [18, 29]) line(p, k.a[1], [x, 28], [x, 37]);
  },
  wedge(p, k) {
    p.part((x, y) => (y > 16 + (40 - x) * 0.28 && y < 27 && x > 7 && x < 41 ? 3 : -1), k.a);
    rows(p, k.a, [26, 7, 41], [39, 7, 41]);
    for (const [x, y, r] of [[15, 32, 2.6], [27, 35, 2], [34, 30, 2.4]] as const) p.oval(x, y, r, r, [k.a[0], k.a[0], k.a[1], k.a[1]]);
  },
  block(p, k) {
    rows(p, k.a, [16, 10, 42], [22, 6, 38]);
    box(p, 6, 22, 32, 14, k.a);
    box(p, 6, 22, 20, 14, k.b);
    line(p, k.a[1], [32, 22], [32, 35]);
  },
  fruit(p, k) {
    p.oval(24, 27, 15, 14.5, k.a);
    rod(p, k.wood, [24, 14], [25, 8], 1.2);
    p.oval(30, 10, 5, 2.6, k.b);
  },
  banana(p, k) {
    for (const [dx, dy] of [[0, 0], [5, 4]] as const) {
      p.part((x, y) => {
        const out = Math.hypot(x - 34 - dx, y - 8 - dy);
        const inn = Math.hypot(x - 36 - dx, y - 4 - dy);
        return out < 28 && inn > 23 && x < 34 + dx && y > 10 + dy ? (out > 26 ? 1 : 2) : -1;
      }, k.a);
    }
    rod(p, k.wood, [11, 10], [13, 14], 2);
  },
  roots(p, k) {
    p.oval(16, 24, 9, 7, k.a);
    p.oval(32, 21, 9, 7.5, k.a);
    p.oval(24, 33, 11, 7.5, k.a);
    p.dot(k.a[0], [15, 23], [20, 32], [28, 34], [33, 20], [30, 24]);
    for (const x of [22, 25, 28]) line(p, k.b[2], [x, 14], [x + 2, 8]);
  },
  carrot(p, k) {
    for (const [x, y] of [[8, 34], [17, 39], [27, 42]] as const) {
      rod(p, k.b, [29 + (x - 17) * 0.3, 16], [32 + (x - 17) * 0.4, 5], 1.6);
      rod(p, k.a, [29 + (x - 17) * 0.3, 16], [x, y], 4.4, 1);
    }
  },
  cabbage(p, k) {
    p.oval(24, 26, 17, 16, k.a);
    for (const [x, y] of [[13, 16], [35, 17], [12, 34], [37, 33]] as const) lineOn(p, k.a, 1, [24, 27], [x, y]);
    p.oval(26, 24, 8, 8, k.a);
  },
  tray(p, k) {
    rows(p, k.b, [15, 9, 39], [35, 6, 42], [38, 8, 40]);
    for (const [x, y] of [[17, 23], [30, 22], [24, 29]] as const) p.oval(x, y, 7.5, 5, k.a);
    line(p, k.white[3], [32, 17], [37, 26]);
  },
  fish(p, k) {
    p.part((x, y) => (x > 32 && x < 43 && Math.abs(y - 25) < (x - 31) * 0.9 ? 1 : -1), k.b);
    p.oval(20, 25, 16, 8.5, k.a);
    p.dot(OUTLINE, [10, 23], [11, 23]);
    line(p, k.a[1], [14, 20], [15, 30]);
    for (const x of [20, 24, 28]) lineOn(p, k.a, -1, [x, 21], [x, 28]);
  },
  triangle(p, k) {
    p.part((x, y) => (y > 10 && y < 40 && Math.abs(x - 24) < (y - 7) * 0.52 ? (x < 22 ? 3 : 2) : -1), k.a);
    box(p, 17, 29, 14, 11, k.b);
  },
  mealBox(p, k) {
    rows(p, k.b, [16, 11, 37], [24, 8, 40]);
    box(p, 6, 24, 36, 15, k.a);
    p.slab([[11, 16, 42], [17, 14, 43]], k.a, 0.3);
  },
  roll(p, k) {
    box(p, 14, 13, 25, 24, k.a);
    p.oval(14, 25, 7, 12, k.b);
    p.oval(14, 25, 2.6, 4.6, k.dark);
    lineOn(p, k.a, -1, [30, 14], [30, 36]);
  },
  coil(p, k) {
    for (const [x, y] of [[24, 31], [24, 27], [24, 23], [24, 19]] as const) hoop(p, k.a, x, y, 17, 10, 4);
    rod(p, k.b, [36, 28], [41, 39], 1.6);
  },
  spray(p, k) {
    rows(p, k.a, [18, 18, 30], [42, 18, 30]);
    rows(p, k.b, [6, 23, 25], [18, 19, 29]);
    box(p, 18, 26, 12, 8, k.b);
  },
  inhaler(p, k) {
    box(p, 17, 5, 13, 12, k.steel);
    box(p, 15, 14, 17, 22, k.a);
    rows(p, k.a, [31, 15, 38], [42, 15, 40]);
    box(p, 33, 33, 8, 7, k.b);
  },
  needle(p, k) {
    rod(p, k.steel, [36, 12], [43, 5], 0.8);
    rod(p, k.a, [17, 31], [35, 13], 4);
    rod(p, k.b, [17, 31], [24, 24], 2.4);
    rod(p, k.b, [8, 40], [16, 32], 1.6);
    rod(p, k.b, [5, 37], [11, 43], 1.6);
  },
  tweezers(p, k) {
    rod(p, k.a, [38, 8], [10, 33], 2.4, 1);
    rod(p, k.a, [38, 8], [16, 40], 2.4, 1);
  },
  scissors(p, k) {
    rod(p, k.a, [22, 28], [33, 6], 2.6, 1);
    rod(p, k.a, [26, 28], [15, 6], 2.6, 1);
    hoop(p, k.b, 16, 36, 7, 7, 3);
    hoop(p, k.b, 32, 36, 7, 7, 3);
  },
  cuff(p, k) {
    box(p, 7, 10, 28, 17, k.a);
    p.oval(35, 36, 6, 7, k.b);
    line(p, k.b[1], [21, 27], [30, 36]);
    p.oval(15, 36, 5, 5, k.white);
  },
  crutch(p, k) {
    rod(p, k.a, [21, 9], [24, 42], 1.7);
    rod(p, k.a, [28, 9], [24, 28], 1.7);
    rod(p, k.b, [17, 8], [31, 8], 2.8);
    rod(p, k.b, [21, 21], [27, 21], 2);
  },
  razor(p, k) {
    rod(p, k.a, [12, 40], [29, 16], 2.4);
    rows(p, k.b, [8, 20, 40], [15, 22, 38]);
  },
  brushSmall(p, k) {
    rod(p, k.a, [8, 41], [30, 17], 2.2, 1.7);
    rod(p, k.b, [31, 16], [39, 7], 4);
  },
  cloth(p, k) {
    for (const y of [31, 24, 17]) p.slab([[y, 8, 40], [y + 7, 8, 40]], k.a);
    box(p, 14, 17, 4, 21, k.white);
  },
  sponge(p, k) {
    rows(p, k.a, [16, 12, 40], [22, 8, 36]);
    box(p, 8, 22, 28, 12, k.a);
    box(p, 8, 31, 28, 4, k.b);
    p.dot(k.a[1], [13, 25], [19, 27], [25, 24], [30, 28], [22, 19], [30, 18]);
  },

  hammer(p, k) {
    handle(p, k.b);
    rod(p, k.a, [27, 8], [38, 18], 3.4);
    rod(p, k.a, [22, 7], [28, 8], 1.6);
  },
  screwdriver(p, k) {
    rod(p, k.a, [22, 26], [39, 8], 1.4);
    rod(p, k.b, [10, 39], [22, 26], 4);
  },
  spanner(p, k) {
    rod(p, k.a, [13, 36], [34, 14], 2.6);
    p.oval(36, 12, 7, 7, k.a, (x, y) => !(Math.abs(x - 38 + (y - 10)) < 3.4 && x - y > 24));
    hoop(p, k.a, 12, 37, 6, 6, 3);
    if (k.b !== k.a) rod(p, k.b, [14, 35], [22, 27], 2.8);
  },
  pliers(p, k) {
    rod(p, k.b, [23, 22], [13, 42], 2.6, 2);
    rod(p, k.b, [25, 22], [35, 42], 2.6, 2);
    rod(p, k.a, [22, 20], [22, 7], 3, 1.6);
    rod(p, k.a, [26, 20], [26, 7], 3, 1.6);
    p.oval(24, 21, 4, 4, k.a);
  },
  cutters(p, k) {
    rod(p, k.b, [23, 20], [12, 43], 2, 2.6);
    rod(p, k.b, [25, 20], [36, 43], 2, 2.6);
    rod(p, k.a, [22, 18], [21, 6], 3.4, 2);
    rod(p, k.a, [26, 18], [27, 6], 3.4, 2);
  },
  crowbar(p, k) {
    rod(p, k.a, [10, 41], [33, 14], 2.1);
    rod(p, k.a, [33, 14], [32, 7], 2.1);
    rod(p, k.a, [32, 7], [25, 6], 2.1, 1.2);
  },
  saw(p, k) {
    p.part((x, y) => (x > 5 && x < 33 && y > 17 + (33 - x) * 0.18 && y < 30 + (x % 3 < 1.5 ? 1 : 0) ? (y < 21 ? 3 : 2) : -1), k.a);
    hoop(p, k.b, 36, 25, 8, 9, 4);
  },
  axe(p, k) {
    handle(p, k.b);
    p.part((x, y) => {
      const [u, v] = [(x - 34) * 0.74 + (y - 13) * -0.67, (x - 34) * 0.67 + (y - 13) * 0.74];
      return v > -3 && v < 11 && Math.abs(u + 1) < 4 + v * 0.45 ? (v > 8 ? 3 : 2) : -1;
    }, k.a);
  },
  sledge(p, k) {
    handle(p, k.b, 2);
    rod(p, k.a, [27, 6], [41, 20], 5.4);
  },
  shovel(p, k) {
    rod(p, k.b, [38, 8], [22, 26], 1.9);
    rod(p, k.b, [35, 5], [41, 11], 2);
    p.part((x, y) => {
      const [u, v] = [(x - 21) * 0.7 + (y - 27) * 0.72, (x - 21) * -0.72 + (y - 27) * 0.7];
      return v > 0 && v < 19 && Math.abs(u) < (v < 12 ? 7 : 7 - (v - 12) * 0.9) ? (u < -2 ? 3 : 2) : -1;
    }, k.a);
  },
  pickaxe(p, k) {
    rod(p, k.b, [12, 42], [30, 12], 2);
    rod(p, k.a, [30, 12], [14, 8], 3, 1);
    rod(p, k.a, [30, 12], [42, 24], 3, 1);
  },
  fork(p, k) {
    rod(p, k.b, [39, 7], [24, 24], 1.9);
    for (const [x, y] of [[9, 30], [12, 34], [16, 38], [20, 41]] as const) rod(p, k.a, [x + 11, y - 11], [x, y], 1.1);
    rod(p, k.a, [18, 19], [30, 31], 1.7);
  },
  hoe(p, k) {
    handle(p, k.b, 1.6);
    rod(p, k.a, [35, 12], [40, 19], 3, 3.6);
  },
  shears(p, k) {
    rod(p, k.a, [23, 25], [15, 5], 3.2, 1.2);
    rod(p, k.a, [25, 25], [33, 5], 3.2, 1.2);
    rod(p, k.b, [23, 26], [14, 43], 2.8);
    rod(p, k.b, [25, 26], [34, 43], 2.8);
  },
  tape(p, k) {
    p.oval(24, 27, 17, 15, k.a);
    p.oval(24, 24, 17, 15, k.a);
    p.oval(24, 24, 8, 7, k.dark);
    lineOn(p, k.a, 1, [12, 18], [18, 13]);
  },
  drill(p, k) {
    rod(p, k.steel, [36, 14], [44, 14], 1.2);
    box(p, 30, 10, 7, 8, k.b);
    box(p, 8, 7, 23, 14, k.a);
    rows(p, k.b, [20, 11, 20], [35, 9, 18]);
    box(p, 6, 34, 17, 8, k.a);
  },
  ladder(p, k) {
    for (const y of [13, 21, 29, 37]) rod(p, k.a, [15, y], [31, y], 1.3);
    rod(p, k.a, [17, 5], [12, 43], 1.7);
    rod(p, k.a, [29, 5], [34, 43], 1.7);
  },
  bucket(p, k) {
    hoop(p, k.b, 24, 17, 15, 12, 1.6);
    rows(p, k.a, [16, 9, 39], [42, 14, 34]);
    p.oval(24, 16, 15, 4, [k.a[0], k.a[0], k.a[1], k.a[1]]);
  },
  broom(p, k) {
    rod(p, k.b, [38, 4], [22, 28], 1.7);
    p.part((x, y) => (y > 27 && y < 43 && Math.abs(x - 21 + (y - 27) * 0.35) < 5 + (y - 27) * 0.45 ? ((x | 0) % 3 === 0 ? 1 : 2) : -1), k.a);
  },
  mop(p, k) {
    rod(p, k.b, [36, 4], [23, 26], 1.6);
    for (let i = 0; i < 7; i++) rod(p, k.a, [22, 27], [9 + i * 4, 42 - Math.abs(i - 3)], 1.9);
  },
  planks(p, k) {
    p.part((x, y) => (Math.abs(y - 30 + (x - 24) * 0.35) < 5 && x > 4 && x < 40 ? 2 : -1), k.a);
    p.part((x, y) => (Math.abs(y - 19 + (x - 24) * 0.35) < 5 && x > 8 && x < 44 ? 3 : -1), k.a);
    lineOn(p, k.a, -1, [12, 24], [40, 14]);
    lineOn(p, k.a, -1, [8, 36], [36, 26]);
  },
  sheet(p, k) {
    p.part((x, y) => (x > 7 && x < 41 && y > 6 + (x - 7) * 0.15 && y < 38 + (x - 7) * 0.12 ? (k.b === k.a ? 2 : (x | 0) % 6 < 3 ? 3 : 1) : -1), k.a);
    if (k.b === k.a) for (const y of [15, 23, 31]) lineOn(p, k.a, -1, [9, y], [38, y + 4]);
  },
  sandbag(p, k) {
    rows(p, k.a, [16, 10, 38], [20, 6, 42], [34, 6, 42], [38, 10, 38]);
    p.oval(40, 24, 4, 4, k.a);
    lineOn(p, k.a, -1, [10, 20], [36, 20]);
  },
  opener(p, k) {
    rod(p, k.b, [20, 26], [9, 41], 2.4);
    rod(p, k.b, [25, 28], [19, 43], 2.4);
    rod(p, k.a, [22, 26], [34, 12], 3.2, 2);
    p.oval(34, 14, 5, 5, k.a);
    rod(p, k.a, [36, 20], [42, 27], 1.7);
  },
  knife(p, k) {
    p.part((x, y) => {
      const t = (x - 18) * 0.72 - (y - 28) * 0.7;
      const u = (x - 18) * 0.7 + (y - 28) * 0.72;
      return t > 0 && t < 28 && u > -1.8 && u < Math.min(4, (29 - t) * 0.5) ? (u > 1.5 ? 3 : 2) : -1;
    }, k.a);
    rod(p, k.b, [8, 39], [18, 29], 2.8);
  },
  cleaver(p, k) {
    p.part((x, y) => (x > 15 && x < 42 && y > 9 && y < 27 ? (y > 23 ? 3 : 2) : -1), k.a);
    p.oval(37, 13, 1.6, 1.6, k.dark);
    rod(p, k.b, [16, 23], [7, 38], 2.8);
  },
  pan(p, k) {
    rod(p, k.b, [28, 28], [41, 41], 2.6);
    p.oval(19, 20, 15, 14, k.a);
    p.oval(19, 20, 11, 10, k.b);
  },
  potLid(p, k) {
    rod(p, k.b, [5, 26], [43, 26], 2.2);
    rows(p, k.a, [20, 9, 39], [40, 9, 39], [43, 12, 36]);
    p.oval(24, 19, 16, 6, k.a);
    p.oval(24, 12, 3, 3, k.b);
  },
  kettle(p, k) {
    hoop(p, k.b, 24, 15, 12, 11, 2.4);
    rod(p, k.a, [36, 28], [44, 19], 2.4, 1.6);
    rows(p, k.a, [18, 17, 31], [24, 11, 37], [38, 9, 39], [42, 12, 36]);
    p.oval(24, 17, 3, 2.4, k.b);
  },
  stove(p, k) {
    rows(p, k.a, [22, 9, 39], [38, 7, 41]);
    p.oval(24, 21, 12, 5, k.steel);
    p.oval(24, 20, 5, 2.4, k.b);
    p.oval(15, 32, 3, 3, k.dark);
    for (const x of [13, 35]) rod(p, k.steel, [x, 20], [x + (x < 24 ? 5 : -5), 14], 1.3);
  },
  lighter(p, k) {
    box(p, 18, 9, 12, 8, k.b);
    box(p, 16, 17, 16, 25, k.a);
    lineOn(p, k.a, 1, [19, 20], [19, 38]);
  },
  candle(p, k) {
    box(p, 18, 18, 12, 25, k.a);
    line(p, OUTLINE, [24, 14], [24, 18]);
    p.oval(24, 10, 2.8, 5, k.b);
    rows(p, k.a, [18, 17, 22], [26, 17, 20]);
  },
  rod(p, k) {
    rod(p, k.a, [9, 42], [40, 5], 1.9, 0.8);
    line(p, k.white[2], [40, 5], [42, 30]);
    p.oval(17, 37, 5, 5, k.b);
  },
  binoculars(p, k) {
    for (const x of [15, 33]) {
      rows(p, k.a, [9, x - 4, x + 4], [18, x - 5, x + 5], [36, x - 8, x + 8]);
      p.oval(x, 37, 8, 4, k.b);
    }
    box(p, 20, 16, 8, 8, k.a);
  },
  compass(p, k) {
    p.oval(24, 26, 17, 16, k.a);
    p.oval(24, 25, 13, 12, k.b);
    p.part((x, y) => (Math.abs(x - 24 - (25 - y) * 0.4) < 2.4 - Math.abs(y - 25) * 0.2 && y <= 25 ? 2 : -1), k.c);
    p.part((x, y) => (Math.abs(x - 24 - (25 - y) * 0.4) < 2.4 - Math.abs(y - 25) * 0.2 && y > 25 ? 1 : -1), k.dark);
    box(p, 21, 4, 6, 5, k.a);
  },
  whistle(p, k) {
    p.oval(18, 28, 11, 10, k.a);
    box(p, 18, 18, 24, 9, k.a);
    p.oval(18, 28, 4, 4, k.dark);
    hoop(p, k.b, 10, 13, 7, 7, 1.6);
  },
  pump(p, k) {
    rod(p, k.b, [15, 7], [33, 7], 2.4);
    rod(p, k.steel, [24, 8], [24, 20], 1.4);
    box(p, 19, 18, 10, 24, k.a);
    line(p, k.b[1], [29, 38], [38, 42]);
  },
  toolbox(p, k) {
    hoop(p, k.b, 24, 14, 10, 8, 3);
    rows(p, k.a, [15, 9, 39], [22, 6, 42]);
    box(p, 6, 22, 36, 18, k.a);
    if (k.c !== k.a) {
      box(p, 21, 24, 6, 14, k.c);
      box(p, 17, 28, 14, 6, k.c);
    } else for (const x of [13, 31]) box(p, x, 20, 4, 6, k.b);
  },
  toolbelt(p, k) {
    box(p, 4, 13, 40, 6, k.a);
    box(p, 20, 11, 8, 10, k.b);
    for (const x of [6, 30]) rows(p, k.a, [19, x, x + 12], [38, x + 1, x + 11]);
    for (const x of [6, 30]) lineOn(p, k.a, -1, [x + 1, 25], [x + 10, 25]);
  },
  padlock(p, k) {
    hoop(p, k.b, 24, 18, 10, 13, 3.4);
    box(p, 10, 20, 28, 22, k.a);
    p.oval(24, 29, 3, 3, k.dark);
    box(p, 23, 30, 2, 6, k.dark);
  },

  bat(p, k) {
    rod(p, k.a, [9, 42], [22, 27], 1.7);
    rod(p, k.a, [22, 27], [38, 9], 2.4, 5);
    p.oval(9, 42, 2.6, 2.6, k.a);
    if (k.b !== k.a) for (const [x, y] of [[30, 8], [39, 18], [27, 14], [42, 9], [34, 22]] as const) rod(p, k.b, [x, y], [x + (x < 34 ? -3 : 3), y + (x < 34 ? -2 : 2)], 0.8);
  },
  club(p, k) {
    rod(p, k.b, [9, 42], [18, 32], 2);
    p.part((x, y) => {
      const [t, u] = [(x - 18) * 0.7 - (y - 32) * 0.7, (x - 18) * 0.7 + (y - 32) * 0.7];
      return t > 0 && t < 33 && Math.abs(u) < 5.4 ? (u < -1 ? 3 : 2) : -1;
    }, k.a);
  },
  pipe: (p, k) => rod(p, k.a, [9, 41], [39, 8], 3),
  machete(p, k) {
    p.part((x, y) => {
      const [t, u] = [(x - 16) * 0.72 - (y - 33) * 0.7, (x - 16) * 0.7 + (y - 33) * 0.72];
      return t > 0 && t < 36 && u > -2 && u < Math.min(3 + t * 0.09, (37 - t) * 1.2) ? (u > 2 ? 3 : 2) : -1;
    }, k.a);
    rod(p, k.b, [8, 41], [16, 33], 2.8);
  },
  spear(p, k) {
    rod(p, k.b, [6, 44], [32, 16], 1.7);
    rod(p, k.a, [32, 16], [43, 4], 3, 0.8);
    rod(p, k.dark, [29, 19], [33, 15], 2.6);
  },
  shield(p, k) {
    rows(p, k.a, [4, 13, 35], [8, 10, 38], [40, 10, 38], [44, 13, 35]);
    box(p, 17, 22, 14, 4, k.b);
    line(p, k.a[3], [14, 9], [14, 38]);
  },
  slingshot(p, k) {
    rod(p, k.a, [24, 43], [24, 27], 2.6);
    rod(p, k.a, [24, 27], [13, 9], 2.4);
    rod(p, k.a, [24, 27], [35, 9], 2.4);
    line(p, k.b[2], [13, 10], [24, 19]);
    line(p, k.b[2], [35, 10], [24, 19]);
    line(p, k.b[1], [13, 11], [24, 20]);
    line(p, k.b[1], [35, 11], [24, 20]);
  },
  bow(p, k) {
    p.part((x, y) => {
      const d = Math.hypot(x - 8, y - 24);
      return d > 21 && d < 25.6 && x > 14 ? 2 : -1;
    }, k.a);
    line(p, k.b[2], [18, 3], [18, 44]);
    rod(p, k.dark, [32, 21], [32, 28], 2.8);
  },
  arrows(p, k) {
    for (let i = 0; i < 5; i++) {
      rod(p, k.a, [8 + i * 3, 40 - i], [32 + i * 2, 8 + i * 3], 0.9);
      rod(p, k.b, [8 + i * 3, 40 - i], [12 + i * 3, 35 - i], 1.8);
    }
  },
  crossbow(p, k) {
    rod(p, k.a, [8, 40], [36, 12], 2.8);
    p.part((x, y) => {
      const d = Math.hypot(x - 20, y - 28);
      return d > 20 && d < 23.6 && x > 21 && y < 27 ? 2 : -1;
    }, k.b);
    line(p, k.white[2], [21, 6], [42, 27]);
    rod(p, k.a, [16, 34], [21, 41], 2);
  },
  pistol(p, k) {
    p.part((x, y) => {
      const v = (y - 20) - (x - 14) * -0.32;
      return x > 9 && x < 24 && v > 0 && y < 42 && x < 22 - (y - 20) * 0.1 ? 1 : -1;
    }, k.b);
    box(p, 8, 11, 34, 9, k.a);
    hoop(p, k.a, 25, 23, 5, 5, 1.8);
    lineOn(p, k.a, 1, [9, 12], [40, 12]);
  },
  rifle(p, k) {
    rod(p, k.a, [20, 27], [44, 7], 1.6);
    rod(p, k.b, [5, 40], [18, 28], 4.4, 2.4);
    rod(p, k.b, [18, 28], [31, 18], 2.4);
    hoop(p, k.a, 20, 32, 3.4, 3.4, 1.4);
  },
  rounds(p, k) {
    lid(p, k);
    for (let i = 0; i < 6; i++) {
      box(p, 10 + i * 5, 17, 4, 9, k.b);
      p.oval(12 + i * 5, 17, 2, 3, k.b);
    }
    box(p, 7, 26, 34, 15, k.a);
  },

  tee(p, k) {
    body(p, k.a, 7, 42);
    p.oval(24, 8, 5, 3, k.dark);
  },
  shirt(p, k) {
    body(p, k.a, 20, 42);
    line(p, k.a[0], [24, 12], [24, 40]);
    p.oval(24, 9, 4, 3, k.b);
    for (const y of [17, 23, 29, 35]) p.dot(k.b[3], [25, y]);
  },
  coat(p, k) {
    body(p, k.a, 22, 44);
    rows(p, k.b, [9, 21, 27], [43, 23, 25]);
    lineOn(p, k.a, -1, [14, 31], [20, 31]);
    lineOn(p, k.a, -1, [28, 31], [33, 31]);
  },
  trousers: (p, k) => legs(p, k.a, 44),
  shorts: (p, k) => legs(p, k.a, 30),
  skirt(p, k) {
    rows(p, k.a, [9, 16, 32], [14, 15, 33], [40, 8, 40]);
    for (const [x, y] of [[13, 39], [21, 39], [28, 39], [35, 39]] as const) lineOn(p, k.a, -1, [20 + (x - 20) * 0.4, 16], [x, y]);
  },
  dress(p, k) {
    rows(p, k.a, [6, 16, 32], [10, 14, 34], [21, 17, 31], [43, 8, 40]);
    p.oval(24, 6, 5, 4, k.dark);
    lineOn(p, k.a, -1, [17, 21], [30, 21]);
  },
  pants(p, k) {
    rows(p, k.a, [15, 9, 39], [21, 9, 39], [34, 20, 28]);
    lineOn(p, k.a, -1, [10, 18], [38, 18]);
  },
  socks(p, k) {
    for (const x of [0, 13]) {
      rows(p, k.a, [7, 9 + x, 19 + x], [30, 9 + x, 19 + x]);
      rod(p, k.a, [14 + x, 34], [22 + x, 38], 5);
      lineOn(p, k.a, -1, [9 + x, 11], [18 + x, 11]);
    }
  },
  shoes(p, k) {
    for (const [x, y] of [[3, -8], [0, 4]] as const) {
      rows(p, k.a, [19 + y, 9 + x, 20 + x], [26 + y, 8 + x, 30 + x], [32 + y, 8 + x, 40 + x]);
      box(p, 7 + x, 32 + y, 34, 4, k.white);
      line(p, k.b[2], [18 + x, 23 + y], [26 + x, 28 + y]);
    }
  },
  boots(p, k) {
    for (const [x, y] of [[8, -3], [0, 1]] as const) {
      rows(p, k.a, [8 + y, 9 + x, 21 + x], [28 + y, 9 + x, 21 + x], [30 + y, 9 + x, 27 + x], [38 + y, 9 + x, 33 + x]);
      box(p, 8 + x, 38 + y, 26, 4, k.b);
    }
  },
  sandals(p, k) {
    for (const x of [14, 34]) {
      p.oval(x, 25, 7, 17, k.b);
      p.oval(x, 25, 5, 14, k.a);
      rod(p, k.b, [x - 5, 22], [x, 14], 1.4);
      rod(p, k.b, [x + 5, 22], [x, 14], 1.4);
    }
  },
  cap(p, k) {
    p.oval(20, 26, 15, 14, k.a, (_, y) => y < 28);
    p.oval(33, 28, 12, 4, k.a);
    p.dot(k.a[3], [20, 12]);
    lineOn(p, k.a, -1, [20, 13], [22, 27]);
  },
  hat(p, k) {
    p.oval(24, 26, 15, 17, k.a, (_, y) => y < 30);
    box(p, 8, 29, 32, 9, k.a);
    p.oval(24, 8, 5, 5, k.b);
    for (let x = 10; x < 39; x += 3) lineOn(p, k.a, -1, [x, 30], [x, 36]);
  },
  scarf(p, k) {
    rows(p, k.a, [9, 9, 39], [22, 9, 39]);
    rows(p, k.a, [20, 24, 36], [42, 25, 37]);
    rows(p, k.b, [31, 24.6, 36.6], [34, 24.7, 36.7]);
    for (const x of [26, 29, 32, 35]) line(p, k.a[1], [x, 42], [x, 44]);
  },
  gloves(p, k) {
    for (const [x, w] of [[14, 1], [33, -1]] as const) {
      for (let i = -1; i < 3; i++) rod(p, k.a, [x - 1.5 + i * 3.2, 20], [x - 2 + i * 3.6, 9 + Math.abs(i - 0.5) * 2], 1.9);
      rod(p, k.a, [x + 5 * w, 26], [x + 9 * w, 19], 2.2);
      rows(p, k.a, [18, x - 6, x + 6], [32, x - 6, x + 6]);
      box(p, x - 6, 32, 12, 8, k.b);
    }
  },
  belt(p, k) {
    hoop(p, k.a, 24, 27, 18, 12, 4);
    hoop(p, k.a, 24, 23, 18, 12, 4);
    box(p, 18, 32, 11, 10, k.b);
    box(p, 21, 35, 5, 4, k.a);
  },
  glasses(p, k) {
    rod(p, k.a, [6, 21], [4, 14], 1.3);
    rod(p, k.a, [42, 21], [44, 14], 1.3);
    for (const x of [14, 34]) {
      p.oval(x, 25, 9, 8, k.a);
      p.oval(x, 25, 6.6, 5.6, k.b);
    }
    rod(p, k.a, [22, 23], [26, 23], 1.2);
  },
  watch(p, k) {
    box(p, 18, 3, 12, 42, k.b);
    p.oval(24, 24, 12, 12, k.a);
    p.oval(24, 24, 8.4, 8.4, k.white);
    line(p, OUTLINE, [24, 24], [24, 18]);
    line(p, OUTLINE, [24, 24], [28, 26]);
  },
  helmet(p, k) {
    p.oval(24, 27, 18, 18, k.a, (_, y) => y < 29);
    box(p, 4, 28, 40, 5, k.b);
    lineOn(p, k.a, -1, [17, 12], [15, 27]);
    lineOn(p, k.a, -1, [31, 12], [33, 27]);
  },
  helmetFull(p, k) {
    p.oval(24, 24, 18, 19, k.a);
    rows(p, k.b, [18, 13, 41], [29, 14, 41]);
    lineOn(p, k.a, 1, [12, 14], [18, 9]);
  },
  vest(p, k) {
    rows(p, k.a, [6, 14, 34], [14, 15, 33], [20, 12, 36], [42, 11, 37]);
    p.part((x, y) => (y > 5 && y < 18 && Math.abs(x - 24) < (18 - y) * 0.42 ? 1 : -1), k.dark);
    rows(p, k.b, [25, 11.7, 36.3], [28, 11.6, 36.4]);
    rows(p, k.b, [33, 11.4, 36.6], [36, 11.3, 36.7]);
    line(p, k.a[0], [24, 18], [24, 41]);
  },
  pads(p, k) {
    for (const x of [14, 34]) {
      rod(p, k.dark, [x - 8, 14], [x + 8, 14], 1.7);
      rod(p, k.dark, [x - 8, 35], [x + 8, 35], 1.7);
      rows(p, k.a, [8, x - 6, x + 6], [24, x - 8, x + 8], [41, x - 6, x + 6]);
      p.oval(x, 25, 6, 8, k.b);
    }
  },
  gasmask(p, k) {
    p.oval(24, 21, 16, 17, k.a);
    p.oval(17, 19, 5.4, 6, k.b);
    p.oval(31, 19, 5.4, 6, k.b);
    p.oval(24, 34, 8, 8, k.steel);
    p.oval(24, 35, 5, 5, k.dark);
  },
  mask(p, k) {
    hoop(p, k.b, 24, 24, 21, 11, 1.4);
    p.oval(24, 26, 15, 13, k.a);
    p.oval(24, 30, 4.6, 4.4, k.b);
    lineOn(p, k.a, -1, [12, 24], [36, 24]);
  },

  carrier(p, k) {
    hoop(p, k.a, 17, 14, 5, 9, 2.4);
    hoop(p, k.a, 31, 14, 5, 9, 2.4);
    rows(p, k.a, [16, 11, 37], [40, 8, 40], [43, 12, 36]);
    lineOn(p, k.a, -1, [15, 20], [13, 38]);
    lineOn(p, k.a, -1, [30, 22], [33, 40]);
  },
  tote(p, k) {
    hoop(p, k.b, 24, 17, 9, 13, 2.4);
    rows(p, k.a, [17, 9, 39], [43, 11, 37]);
    lineOn(p, k.a, -1, [10, 20], [38, 20]);
  },
  handbag(p, k) {
    hoop(p, k.a, 24, 17, 10, 12, 2.6);
    rows(p, k.a, [18, 12, 36], [40, 7, 41], [43, 10, 38]);
    rows(p, k.a, [18, 12, 36], [28, 10, 38]);
    box(p, 21, 26, 6, 4, k.b);
  },
  bumbag(p, k) {
    box(p, 3, 18, 42, 4, k.a);
    rows(p, k.a, [15, 11, 37], [30, 10, 38], [36, 16, 32]);
    line(p, k.b[3], [13, 20], [35, 20]);
  },
  satchel(p, k) {
    hoop(p, k.b, 24, 19, 17, 16, 2.4);
    box(p, 7, 18, 34, 24, k.a);
    rows(p, k.a, [18, 7, 41], [31, 8, 40]);
    for (const x of [14, 31]) box(p, x, 27, 4, 8, k.b);
  },
  pack(p, k) {
    hoop(p, k.b, 24, 8, 5, 5, 2);
    rows(p, k.a, [7, 16, 32], [13, 11, 37], [40, 10, 38], [44, 13, 35]);
    box(p, 14, 26, 20, 14, k.a);
    line(p, k.b[2], [15, 29], [32, 29]);
    lineOn(p, k.a, -1, [12, 19], [36, 19]);
  },
  packBig(p, k) {
    rod(p, k.b, [12, 6], [36, 6], 3.6);
    rows(p, k.a, [9, 14, 34], [14, 11, 37], [41, 11, 37], [45, 15, 33]);
    for (const x of [17, 29]) box(p, x, 9, 2, 33, k.b);
    box(p, 6, 23, 6, 15, k.a);
    box(p, 36, 23, 6, 15, k.a);
  },
  holdall(p, k) {
    hoop(p, k.b, 24, 18, 11, 10, 2.4);
    rows(p, k.a, [18, 8, 40], [24, 4, 44], [36, 4, 44], [40, 8, 40]);
    line(p, k.b[2], [8, 21], [39, 21]);
    for (const x of [14, 32]) box(p, x, 18, 2, 21, k.b);
  },
  suitcase(p, k) {
    box(p, 18, 3, 2, 10, k.b);
    box(p, 28, 3, 2, 10, k.b);
    box(p, 17, 2, 14, 3, k.b);
    rows(p, k.a, [10, 12, 36], [12, 10, 38], [40, 10, 38], [42, 12, 36]);
    for (const x of [16, 21, 27, 32]) lineOn(p, k.a, -1, [x, 13], [x, 39]);
    for (const x of [14, 34]) p.oval(x, 43, 2.6, 2.6, k.dark);
  },
  coolbox(p, k) {
    hoop(p, k.b, 24, 15, 15, 11, 2.4);
    box(p, 7, 22, 34, 20, k.a);
    box(p, 5, 15, 38, 8, k.b);
  },
  trolley(p, k) {
    rod(p, k.b, [31, 3], [38, 3], 1.5);
    rod(p, k.b, [34, 4], [34, 40], 1.5);
    rows(p, k.a, [9, 13, 33], [13, 11, 33], [39, 11, 33]);
    rows(p, k.a, [9, 13, 33], [18, 10, 33]);
    p.oval(31, 41, 4, 4, k.dark);
  },

  torch(p, k) {
    rod(p, k.a, [9, 40], [27, 21], 3.6);
    rod(p, k.a, [27, 21], [34, 14], 4, 7);
    rod(p, k.b, [36, 12], [38, 10], 6);
  },
  headTorch(p, k) {
    hoop(p, k.a, 24, 24, 19, 13, 3.4);
    box(p, 15, 24, 18, 15, k.a);
    p.oval(24, 31, 6, 6, k.b);
  },
  lantern(p, k) {
    hoop(p, k.steel, 24, 11, 10, 9, 1.8);
    box(p, 14, 11, 20, 5, k.a);
    box(p, 16, 16, 16, 17, k.b);
    rows(p, k.a, [33, 13, 35], [43, 11, 37]);
  },
  battery(p, k) {
    box(p, 11, 10, 6, 6, k.b);
    box(p, 31, 10, 6, 6, k.steel);
    box(p, 7, 15, 34, 26, k.a);
    box(p, 12, 23, 24, 10, k.white);
  },
  batteries(p, k) {
    for (const x of [6, 15.4, 24.8, 34.2]) {
      box(p, x + 2.4, 8, 3, 3, k.steel);
      box(p, x, 11, 8, 30, k.a);
      box(p, x, 25, 8, 16, k.b);
    }
  },
  phone(p, k) {
    rows(p, k.a, [4, 15, 33], [6, 14, 34], [42, 14, 34], [44, 15, 33]);
    box(p, 16, 9, 16, 28, k.b);
    line(p, k.a[3], [18, 12], [24, 18]);
  },
  plug(p, k) {
    for (const x of [18, 27]) box(p, x, 4, 3, 8, k.steel);
    rows(p, k.a, [11, 13, 35], [27, 13, 35], [31, 17, 31]);
    p.dot(k.b[1], ...between([24, 31], [24, 36]), ...between([24, 36], [36, 40]), ...between([36, 40], [40, 32]));
    rod(p, k.b, [40, 31], [40, 26], 2);
  },
  radio(p, k) {
    rod(p, k.steel, [36, 16], [42, 3], 0.9);
    box(p, 6, 16, 36, 24, k.a);
    p.oval(17, 28, 8, 8, k.b);
    p.oval(17, 28, 4, 4, k.dark);
    box(p, 28, 20, 11, 6, k.white);
    p.oval(33, 33, 3.4, 3.4, k.b);
  },
  handsets(p, k) {
    for (const x of [13, 33]) {
      rod(p, k.dark, [x - 4, 16], [x - 4, 4], 1.4);
      box(p, x - 7, 14, 14, 29, k.a);
      box(p, x - 5, 17, 10, 7, k.dark);
      for (const y of [29, 32, 35]) line(p, k.b[1], [x - 4, y], [x + 3, y]);
    }
  },
  laptop(p, k) {
    rows(p, k.a, [13, 12, 42], [31, 6, 36]);
    rows(p, k.b, [31, 6, 36], [35, 6, 36]);
    p.slab([[14, 36, 42], [34, 35, 37]], k.b);
    p.oval(24, 22, 3, 2, k.white);
  },
  cable(p, k) {
    hoop(p, k.a, 22, 22, 15, 14, 3);
    hoop(p, k.a, 24, 25, 15, 14, 3);
    box(p, 24, 33, 20, 9, k.b);
    for (const x of [28, 34, 40]) p.oval(x, 37.5, 1.7, 1.7, k.dark);
  },
  bulb(p, k) {
    p.oval(24, 18, 13, 14, k.a);
    rows(p, k.a, [27, 16, 32], [34, 19, 29]);
    box(p, 19, 33, 10, 9, k.b);
    for (const y of [35, 38, 41]) lineOn(p, k.b, -1, [19, y], [28, y]);
  },
  panel(p, k) {
    for (const x of [5, 25]) {
      box(p, x, 9, 18, 30, k.b);
      box(p, x + 1.5, 10.5, 15, 27, k.a);
      for (const y of [17, 24, 31]) line(p, k.a[3], [x + 2, y], [x + 15, y]);
      line(p, k.a[3], [x + 9, 11], [x + 9, 36]);
    }
  },
  generator(p, k) {
    hoop(p, k.steel, 24, 24, 21, 18, 2);
    box(p, 9, 12, 30, 9, k.a);
    box(p, 8, 21, 32, 18, k.b);
    p.oval(17, 30, 6, 6, k.steel);
    box(p, 27, 25, 10, 9, k.white);
  },
  jerry(p, k) {
    box(p, 30, 4, 8, 7, k.b);
    rows(p, k.a, [9, 10, 34], [13, 8, 40], [41, 8, 40], [44, 11, 37]);
    box(p, 13, 13, 12, 5, k.dark);
    lineOn(p, k.a, -1, [13, 23], [34, 39]);
    lineOn(p, k.a, -1, [34, 23], [13, 39]);
  },
  gasTall(p, k) {
    box(p, 20, 3, 8, 6, k.b);
    rows(p, k.a, [8, 20, 28], [15, 14, 34], [42, 14, 34], [44, 16, 32]);
    box(p, 14, 19, 20, 6, k.b);
  },
  canister(p, k) {
    box(p, 21, 6, 6, 6, k.b);
    rows(p, k.a, [11, 20, 28], [16, 15, 33], [42, 15, 33]);
    box(p, 15, 24, 18, 9, k.b);
  },
  logs(p, k) {
    for (const [x, y] of [[13, 34], [24, 35], [35, 34], [18, 25], [30, 25], [24, 16]] as const) {
      p.oval(x, y, 6.6, 6, k.a);
      p.oval(x, y, 4.6, 4, k.b);
      p.dot(k.b[0], [x, y]);
    }
    line(p, k.white[1], [8, 28], [40, 28]);
  },

  notes(p, k) {
    for (const [x, y] of [[3, 5], [0, 0]] as const) {
      box(p, 5 + x, 14 + y, 36, 18, k.a);
      p.oval(23 + x, 23 + y, 6, 6, k.b);
    }
    box(p, 17, 13, 5, 20, k.white);
  },
  coins(p, k) {
    for (const [x, y] of [[16, 37], [16, 33], [32, 38], [32, 34], [32, 30], [23, 26], [23, 22]] as const) p.oval(x, y, 9, 4.6, k.a);
  },
  ring(p, k) {
    hoop(p, k.a, 24, 26, 14, 14, 4);
    lineOn(p, k.a, 1, [13, 20], [17, 15]);
  },
  necklace(p, k) {
    hoop(p, k.a, 24, 18, 15, 15, 2);
    p.oval(24, 36, 4.6, 6, k.a);
  },
  earrings(p, k) {
    for (const x of [14, 34]) {
      hoop(p, k.a, x, 16, 4, 6, 1.6);
      p.oval(x, 28, 5, 6.4, k.a);
    }
  },
  cigarettes(p, k) {
    for (const x of [19, 25]) {
      box(p, x, 6, 4, 16, k.white);
      box(p, x, 6, 4, 5, [k.wood[1], k.wood[2], k.wood[3], k.wood[3]]);
    }
    box(p, 12, 17, 24, 26, k.a);
    rows(p, k.b, [17, 12, 36], [26, 12, 36]);
  },
  lipstick(p, k) {
    p.part((x, y) => (x > 19 && x < 29 && y > 6 + (x - 19) * 0.6 && y < 20 ? (x < 23 ? 3 : 2) : -1), k.a);
    box(p, 18, 19, 12, 6, [k.steel[1], k.steel[2], k.steel[3], k.steel[3]]);
    box(p, 16, 25, 16, 18, k.b);
  },
  compact(p, k) {
    p.oval(24, 14, 14, 9, k.a);
    p.oval(24, 14, 11, 6.6, k.steel);
    p.oval(24, 32, 16, 11, k.a);
    p.oval(24, 31, 12, 7.6, k.b);
  },
  camera(p, k) {
    box(p, 16, 9, 14, 7, k.a);
    box(p, 5, 15, 38, 25, k.a);
    p.oval(24, 27, 10, 10, k.steel);
    p.oval(24, 27, 6.6, 6.6, k.b);
    box(p, 35, 18, 5, 4, k.white);
  },
  console(p, k) {
    rows(p, k.a, [13, 7, 41], [17, 4, 44], [33, 4, 44], [37, 7, 41]);
    box(p, 13, 16, 22, 17, k.b);
    p.oval(8.6, 24, 2.4, 2.4, k.dark);
    p.oval(39.4, 24, 2.4, 2.4, k.white);
  },
  headphones(p, k) {
    hoop(p, k.a, 24, 25, 17, 19, 3.6);
    p.part((x, y) => (y > 30 && x > 9 && x < 39 ? 0 : -1), [0, 0, 0, 0]);
    for (const x of [9, 39]) p.oval(x, 31, 6, 9, k.b);
  },
  cards(p, k) {
    for (const [x, y] of [[8, 9], [15, 7], [22, 9]] as const) {
      box(p, x, y, 17, 24, k.b);
      box(p, x + 2, y + 2, 13, 20, k.a);
    }
    box(p, 12, 22, 19, 21, k.a);
    p.oval(21.5, 32, 5, 5, k.b);
  },
  key(p, k) {
    rod(p, k.a, [20, 26], [40, 40], 2);
    rod(p, k.a, [34, 36], [37, 31], 1.4);
    rod(p, k.a, [39, 39], [42, 35], 1.4);
    hoop(p, k.a, 14, 18, 10, 10, 5);
  },
  keys(p, k) {
    hoop(p, k.steel, 24, 13, 9, 9, 1.8);
    for (const [x, y] of [[10, 38], [19, 42], [29, 42]] as const) {
      rod(p, k.a, [24, 21], [x, y], 1.6);
      p.oval(24 + (x - 24) * 0.3, 21 + (y - 21) * 0.3, 4, 4, k.a);
    }
    rod(p, k.b, [31, 20], [38, 34], 3.4);
  },
  carKey(p, k) {
    rod(p, k.b, [24, 21], [24, 5], 2.4);
    rows(p, k.a, [20, 16, 32], [24, 14, 34], [40, 15, 33], [43, 18, 30]);
    for (const y of [27, 34]) p.oval(24, y, 4, 2.4, k.b);
  },
  card(p, k) {
    rows(p, k.a, [12, 6, 42], [37, 6, 42]);
    box(p, 9, 16, 11, 14, k.b);
    for (const y of [18, 23, 28]) line(p, k.a[0], [24, y], [38 - (y % 4), y]);
  },

  photo(p, k) {
    box(p, 5, 9, 38, 31, k.white);
    box(p, 8, 12, 32, 21, k.a);
    rows(p, k.b, [27, 8, 40], [33, 8, 40]);
    for (const [x, y] of [[14, 22], [21, 20], [28, 21], [34, 23]] as const) {
      rows(p, k.c, [y + 3, x - 2.6, x + 2.6], [33, x - 2.6, x + 2.6]);
      p.oval(x, y, 2.3, 2.6, k.skin);
    }
  },
  frame(p, k) {
    box(p, 6, 6, 36, 36, k.a);
    box(p, 10, 10, 28, 28, k.white);
    box(p, 12, 12, 24, 24, k.b);
    rows(p, k.c, [30, 12, 36], [36, 12, 36]);
    for (const x of [20, 28]) {
      rows(p, k.dark, [24, x - 3, x + 3], [35, x - 3, x + 3]);
      p.oval(x, 21, 2.7, 3, k.skin);
    }
  },
  drawing(p, k) {
    box(p, 5, 8, 38, 32, k.a);
    p.oval(36, 14, 3.6, 3.6, k.c);
    p.dot(k.b[2], ...between([9, 32], [9, 22]), ...between([21, 32], [21, 22]), ...between([9, 32], [21, 32]), ...between([8, 22], [15, 14]), ...between([15, 14], [22, 22]));
    for (const x of [26, 33]) p.dot(k.dark[2], ...between([x, 24], [x, 30]), ...between([x, 30], [x - 2, 35]), ...between([x, 30], [x + 2, 35]), ...between([x - 3, 27], [x + 3, 27]), [x - 1, 22], [x, 21], [x + 1, 22], [x, 23]);
    line(p, k.wood[2], [8, 36], [40, 36]);
  },
  letter(p, k) {
    box(p, 12, 5, 24, 26, k.a);
    for (const y of [10, 14, 18]) line(p, k.dark[2], [15, y], [32 - (y % 5), y]);
    box(p, 6, 21, 36, 21, k.b);
    line(p, k.b[0], [7, 22], [24, 33]);
    line(p, k.b[0], [24, 33], [41, 22]);
  },
  book(p, k) {
    rows(p, k.white, [38, 12, 38], [42, 12, 38]);
    box(p, 10, 6, 28, 33, k.a);
    p.slab([[6, 10, 14], [42, 10, 14]], k.a, -0.6);
    box(p, 19, 13, 14, 9, k.b);
  },
  postcard(p, k) {
    box(p, 5, 11, 38, 27, k.white);
    box(p, 7, 13, 34, 23, k.a);
    p.part((x, y) => (y > 28 - Math.max(0, 11 - Math.abs(x - 17)) && y < 36 && x > 7 && x < 41 ? 2 : -1), k.steel);
    rows(p, k.b, [29, 7, 41], [36, 7, 41]);
    p.oval(33, 18, 3, 3, k.white);
  },
  ringBox(p, k) {
    rows(p, k.a, [6, 11, 37], [21, 9, 39]);
    rows(p, k.white, [9, 14, 34], [20, 12, 36]);
    box(p, 8, 28, 32, 13, k.a);
    hoop(p, k.b, 24, 23, 6, 7, 2.2);
    box(p, 8, 27, 32, 4, k.a);
  },
  bear(p, k) {
    for (const x of [14, 34]) p.oval(x, 9, 5, 5, k.a);
    for (const [x, y] of [[10, 28], [38, 28], [15, 41], [33, 41]] as const) p.oval(x, y, 5.6, 5, k.a);
    p.oval(24, 31, 12, 12, k.a);
    p.oval(24, 32, 7, 8, k.b);
    p.oval(24, 15, 11.6, 10, k.a);
    p.oval(24, 18, 5, 4, k.b);
    p.dot(OUTLINE, [20, 13], [28, 13], [24, 17], [23, 17]);
  },
  toyCar(p, k) {
    rows(p, k.b, [13, 16, 31], [22, 12, 35]);
    rows(p, k.a, [21, 6, 42], [32, 4, 44]);
    line(p, k.a[1], [23, 14], [23, 31]);
    for (const x of [14, 34]) {
      p.oval(x, 33, 5.4, 5.4, k.dark);
      p.oval(x, 33, 2.2, 2.2, k.steel);
    }
  },
  doll(p, k) {
    for (const x of [-1, 1]) {
      rod(p, k.skin, [24 + x * 7, 26], [24 + x * 13, 32], 2);
      rod(p, k.skin, [24 + x * 3, 38], [24 + x * 4, 44], 2);
    }
    rows(p, k.a, [21, 19, 29], [39, 12, 36]);
    p.oval(24, 13, 9.4, 9.4, k.b);
    p.oval(24, 14, 6.6, 6.6, k.skin);
    p.dot(OUTLINE, [22, 14], [26, 14]);
  },
  musicBox(p, k) {
    rows(p, k.a, [6, 12, 40], [19, 8, 38]);
    box(p, 8, 19, 30, 5, k.dark);
    rod(p, k.b, [14, 21], [32, 21], 2.4);
    box(p, 6, 24, 34, 17, k.a);
    rod(p, k.b, [40, 32], [44, 32], 1.4);
    rod(p, k.b, [44, 32], [44, 27], 1.4);
  },
  medal(p, k) {
    p.part((x, y) => (y > 4 && y < 24 && Math.abs(Math.abs(x - 24) - (24 - y) * 0.45) < 4 ? 2 : -1), k.b);
    p.oval(24, 32, 11, 11, k.a);
    p.oval(24, 32, 6, 6, k.a);
  },
  wallet(p, k) {
    box(p, 7, 13, 34, 26, k.a);
    box(p, 7, 11, 32, 5, k.white);
    rows(p, k.a, [15, 7, 41], [38, 7, 41]);
    box(p, 32, 22, 10, 8, k.b);
    lineOn(p, k.a, -1, [9, 17], [39, 17]);
  },
  paper(p, k) {
    rows(p, k.a, [6, 11, 39], [42, 9, 37]);
    rows(p, k.b, [9, 13, 36], [14, 13, 36]);
    box(p, 12, 18, 11, 10, k.b);
    for (const y of [19, 23, 27, 32, 36]) line(p, k.a[0], [y < 30 ? 26 : 12, y], [34, y]);
  },
  map(p, k) {
    for (let i = 0; i < 4; i++) p.part((x, y) => (x > 5 + i * 9.5 && x <= 14.5 + i * 9.5 && y > 9 + (i % 2 ? (x - 5 - i * 9.5) * 0.4 : (14.5 + i * 9.5 - x) * 0.4) && y < 36 + (i % 2 ? (x - 5 - i * 9.5) * 0.4 : (14.5 + i * 9.5 - x) * 0.4) ? (i % 2 ? 1 : 3) : -1), k.a, false);
    p.dot(k.b[2], ...between([6, 20], [24, 26]), ...between([24, 26], [42, 18]), ...between([24, 26], [28, 38]));
    p.dot(k.c[2], ...between([6, 32], [20, 34]), ...between([20, 34], [20, 40]));
  },
  notebook(p, k) {
    box(p, 11, 6, 28, 37, k.a);
    for (let y = 9; y < 42; y += 4) rod(p, k.steel, [9, y], [14, y], 1);
    box(p, 19, 13, 15, 8, k.white);
  },
  pen(p, k) {
    rod(p, k.a, [15, 34], [37, 10], 2.6);
    rod(p, k.b, [15, 34], [10, 40], 2, 0.7);
    rod(p, k.b, [35, 9], [39, 8], 2.6);
  },

  plate(p, k) {
    p.oval(24, 30, 19, 10, k.a);
    p.oval(24, 25, 19, 10, k.a);
    hoop(p, k.b, 24, 25, 16, 8, 1.6);
    p.oval(24, 25, 11, 5, k.a);
  },
  bowl(p, k) {
    p.oval(24, 25, 17, 16, k.a, (_, y) => y > 21);
    rows(p, k.b, [25, 7.6, 40.4], [28, 8.6, 39.4]);
    p.oval(24, 20, 17, 5, k.a);
    p.oval(24, 20.6, 13.6, 3.4, [k.a[0], k.a[1], k.a[1], k.a[2]]);
    box(p, 18, 40, 12, 3, k.a);
  },
  mug(p, k) {
    hoop(p, k.a, 35, 26, 8, 9, 3.6);
    box(p, 9, 12, 26, 29, k.a);
    p.oval(22, 12, 13, 4, k.b);
    p.oval(22, 12.6, 10, 2.6, k.dark);
  },
  glass(p, k) {
    rows(p, k.a, [8, 13, 35], [42, 16, 32]);
    p.oval(24, 8, 11, 3, k.white);
    line(p, k.a[3], [17, 13], [19, 37]);
  },
  cutlery(p, k) {
    rod(p, k.a, [11, 43], [11, 22], 1.7);
    for (const x of [8, 11, 14]) rod(p, k.a, [x, 20], [x, 6], 1);
    rod(p, k.a, [8, 20], [14, 20], 1.4);
    rod(p, k.a, [24, 43], [24, 25], 1.9);
    rod(p, k.a, [24, 25], [24, 6], 2.8, 1.8);
    rod(p, k.a, [37, 43], [37, 20], 1.7);
    p.oval(37, 12, 4.6, 7, k.a);
  },
  chopsticks(p, k) {
    rod(p, k.a, [9, 38], [40, 7], 1.7, 1);
    rod(p, k.a, [13, 42], [42, 11], 1.7, 1);
  },
  flask(p, k) {
    box(p, 17, 4, 14, 9, k.b);
    rows(p, k.a, [13, 18, 30], [17, 15, 33], [42, 15, 33], [44, 17, 31]);
    box(p, 15, 36, 18, 3, k.b);
  },
  pillow(p, k) {
    rows(p, k.a, [13, 7, 41], [18, 9, 39], [31, 9, 39], [37, 6, 42]);
    lineOn(p, k.a, -1, [12, 17], [17, 22]);
    lineOn(p, k.a, -1, [36, 17], [31, 22]);
    lineOn(p, k.a, -1, [12, 34], [18, 29]);
  },
  blanket(p, k) {
    for (const y of [30, 22, 14]) p.slab([[y, 7, 41], [y + 8, 7, 41]], k.a);
    box(p, 7, 17, 34, 2, k.b);
    box(p, 7, 33, 34, 2, k.b);
  },
  bedroll(p, k) {
    box(p, 12, 14, 30, 21, k.a);
    p.oval(12, 24.5, 7, 10.6, k.a);
    hoop(p, k.b, 12, 24.5, 4, 6.6, 1.6);
    for (const x of [21, 34]) box(p, x, 13.5, 3, 22, k.b);
  },
  umbrella(p, k) {
    rod(p, k.steel, [40, 6], [36, 11], 1);
    rod(p, k.a, [36, 11], [15, 34], 2, 5);
    rod(p, k.b, [14, 35], [9, 41], 1.8);
    lineOn(p, k.a, -1, [34, 14], [18, 34]);
  },
  flowerpot(p, k) {
    rows(p, k.a, [17, 11, 37], [42, 16, 32]);
    box(p, 8, 11, 32, 8, k.a);
    p.oval(24, 12, 14, 3, k.dark);
  },
  seeds(p, k) {
    for (const [x, y, r] of [[6, 6, k.b], [23, 8, k.c], [14, 14, k.b]] as const) {
      box(p, x, y, 18, 26, k.a);
      p.oval(x + 9, y + 15, 5, 6, r);
      box(p, x, y, 18, 5, r);
    }
  },
};
