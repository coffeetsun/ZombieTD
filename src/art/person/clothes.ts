import type { TOPS } from '../../content/looks.ts';
import { between, type Pixels, type Ramp, type Row, type Spot } from './pixels.ts';
import { BAG, CASE, GOLD, HOLD, LEGS, MIDDLE, PACK, type Person, SHIRT, SKIN, TOP, WHITE } from './slots.ts';

/** Everything on a line from a to b. */
interface Line {
  a: Spot;
  b: Spot;
}
const line = (a: Spot, b: Spot): Line => ({ a, b });

/**
 * Draws on a chest or a back as if one stood right before it, wherever its middle has gone: `across` says where a place
 * across it is now. Lines stay lines and one pixel wide, however much nearer their ends have come to each other.
 */
export class Brush {
  private readonly c: Pixels;
  private readonly across: (x: number) => number;

  constructor(c: Pixels, across: (x: number) => number = (x) => x) {
    [this.c, this.across] = [c, across];
  }

  private spots(marks: readonly (Spot | Line)[]): Spot[] {
    const to = ([x, y]: Spot): Spot => [Math.round(this.across(x + 0.5) - 0.5), y];
    return marks.flatMap((m) => ('a' in m ? between(to(m.a), to(m.b)) : [to(m)]));
  }

  dot(slot: number, ...marks: readonly (Spot | Line)[]): void {
    this.c.dot(slot, ...this.spots(marks));
  }

  shift(ramp: Ramp, by: 1 | -1, ...marks: readonly (Spot | Line)[]): void {
    // Two places that have come together are still shaded once.
    const all = this.spots(marks);
    this.c.shift(ramp, by, ...all.filter(([x, y], i) => !all.some((o, k) => k < i && o[0] === x && o[1] === y)));
  }

  slab(rows: readonly Row[], ramp: Ramp, turned = 0, rim = true): void {
    this.c.slab(rows.map(([y, left, right]): Row => [y, this.across(left), this.across(right)]), ramp, turned, rim);
  }
}

/** How far down each top goes. */
export const LONG: Record<(typeof TOPS)[number], number> = { jacket: 48, hoodie: 48, tee: 46, coat: 56, shirt: 49, vest: 46, uniform: 47, overall: 47, sweater: 47, blouse: 46 };

export function topFromFront(c: Brush, p: Person, y: (v: number) => number, up: number, long: number): void {
  const [left, right] = [Math.round(MIDDLE - p.build.waist), Math.round(MIDDLE + p.build.waist) - 1];
  const hem = (): void => c.shift(TOP, -1, line([left - 1, y(long - 2)], [right + 1, y(long - 2)]));
  if (p.top !== 'overall' && p.top !== 'vest') {
    // Cloth gathers under the arms and over the belt, and lies smooth over the chest.
    c.shift(TOP, -1, line([left - 1, y(31)], [left + 2, y(33)]), line([right - 1, y(33)], [right + 1, y(31)]), line([left, y(44)], [left + 3, y(43)]), line([right - 3, y(42)], [right, y(43)]));
    c.shift(TOP, 1, line([left + 1, y(28)], [left + 3, y(27)]), line([left, y(36)], [left + 2, y(37)]));
  }
  if (p.top === 'jacket' || p.top === 'coat') {
    // Worn open over a light shirt.
    c.slab([[y(24) + up, 21, 27], [y(30), 21.5, 26.5], [y(p.top === 'coat' ? 47 : 46), 22, 26]], SHIRT, 0.1);
    c.shift(SHIRT, -1, line([22, y(33)], [25, y(34)]), line([22, y(39)], [25, y(38)]));
    c.dot(TOP[0], line([21, y(26) + up], [21, y(long - 1)]), line([26, y(26) + up], [26, y(long - 1)]));
    if (p.top === 'coat') {
      c.dot(TOP[0], line([22, y(47)], [25, y(47)]));
      for (let v = 48; v < long; v++) c.dot(LEGS[1], line([22, y(v)], [25, y(v)]));
    }
    c.shift(TOP, 1, line([20, y(27)], [20, y(44)]));
    // The collar, lit on one side and in shade on the other.
    c.dot(TOP[3], [19, y(23) + up], [18, y(24) + up], [19, y(24) + up], [19, y(25) + up], [20, y(25) + up], [20, y(26) + up]);
    c.dot(TOP[1], [28, y(23) + up], [28, y(24) + up], [29, y(24) + up], [28, y(25) + up], [27, y(25) + up], [27, y(26) + up]);
    c.dot(TOP[0], line([left, y(41)], [left + 3, y(40)]), line([right - 3, y(40)], [right, y(41)]));
    c.shift(TOP, 1, line([left, y(40)], [left + 3, y(39)]));
    if (p.top === 'jacket') {
      // A flap on the chest, the pull of the zip, and a band at the bottom.
      c.dot(TOP[0], line([28, y(31)], [30, y(31)]), [28, y(32)], [30, y(32)]);
      c.dot(WHITE, [20, y(29)], [20, y(30)]);
      c.dot(TOP[0], line([left - 1, y(long - 3)], [19, y(long - 3)]), line([27, y(long - 3)], [right + 1, y(long - 3)]));
    } else for (const v of [31, 36, 41]) c.dot(TOP[0], [19, y(v)], [19, y(v) + 1]);
    hem();
  } else if (p.top === 'hoodie') {
    c.dot(TOP[0], line([19, y(24) + up], [23, y(27) + up]), line([24, y(27) + up], [28, y(24) + up]));
    c.dot(SHIRT[3], [22, y(28) + up], [22, y(29)], [22, y(30)], [22, y(31)], [26, y(28) + up], [26, y(29)], [26, y(30)]);
    c.dot(SHIRT[0], [22, y(32)], [26, y(31)]);
    c.shift(TOP, 1, line([20, y(24) + up], [22, y(26) + up]));
    // One wide pocket.
    c.shift(TOP, 1, line([20, y(40)], [27, y(40)]));
    c.dot(TOP[0], line([19, y(39)], [28, y(39)]), line([18, y(40)], [17, y(44)]), line([29, y(40)], [30, y(44)]));
    c.shift(TOP, -1, line([left - 1, y(46)], [right + 1, y(46)]), line([left - 1, y(47)], [right + 1, y(47)]));
  } else if (p.top === 'shirt') {
    // Buttons down the middle, a pocket, and a collar with two points.
    c.dot(SKIN[2], line([22, y(23) + up], [25, y(23) + up]), [23, y(24) + up], [24, y(24) + up]);
    c.dot(TOP[0], line([24, y(26) + up], [24, y(long - 1)]));
    for (const v of [29, 33, 37, 41, 45]) c.dot(WHITE, [23, y(v)]);
    c.dot(TOP[3], [20, y(23) + up], [20, y(24) + up], [21, y(24) + up], [21, y(25) + up], [22, y(25) + up], [22, y(26) + up], [27, y(23) + up], [27, y(24) + up], [26, y(24) + up], [26, y(25) + up], [25, y(25) + up]);
    c.dot(TOP[0], [20, y(25) + up], [21, y(26) + up], [27, y(25) + up], [26, y(26) + up]);
    c.dot(TOP[0], line([27, y(31)], [30, y(31)]), line([27, y(32)], [27, y(35)]), line([30, y(32)], [30, y(35)]), line([28, y(35)], [29, y(35)]));
    hem();
  } else if (p.top === 'vest') {
    // Quilted, over a light shirt, with a zip.
    c.slab([[y(23) + up, 20, 28], [y(26) + up, 22, 26]], SHIRT, 0.1);
    c.dot(TOP[0], line([24, y(26) + up], [24, y(long - 1)]));
    c.dot(TOP[3], line([23, y(27)], [23, y(long - 2)]));
    for (const v of [30, 35, 40]) {
      c.shift(TOP, -1, line([left - 2, y(v)], [22, y(v)]), line([25, y(v)], [right + 2, y(v)]));
      c.shift(TOP, 1, line([left - 1, y(v + 1)], [21, y(v + 1)]));
    }
    c.dot(TOP[0], line([left + 1, y(42)], [left + 1, y(44)]), line([right - 1, y(42)], [right - 1, y(44)]));
    hem();
  } else if (p.top === 'uniform') {
    // Two pockets with flaps, a tie, a badge and a belt.
    c.dot(WHITE, line([21, y(23) + up], [26, y(23) + up]), [22, y(24) + up], [25, y(24) + up]);
    c.dot(TOP[0], line([23, y(24) + up], [23, y(35)]), line([24, y(24) + up], [24, y(36)]));
    for (const x of [17, 27]) {
      c.dot(TOP[0], line([x, y(30)], [x + 3, y(30)]), [x, y(31)], [x + 3, y(31)], line([x, y(35)], [x + 3, y(35)]));
      c.shift(TOP, 1, line([x + 1, y(32)], [x + 2, y(32)]));
    }
    c.dot(GOLD, [28, y(28)], [29, y(28)], [28, y(29) - 1]);
    c.dot(TOP[0], line([left - 1, y(long - 3)], [right + 1, y(long - 3)]), line([left - 1, y(long - 2)], [right + 1, y(long - 2)]));
    c.dot(GOLD, [23, y(long - 3)], [24, y(long - 3)], [23, y(long - 2)], [24, y(long - 2)]);
    // Straps on the shoulders.
    c.dot(TOP[0], line([left, y(25) + up], [left + 2, y(25) + up]), line([right - 2, y(25) + up], [right, y(25) + up]));
  } else if (p.top === 'overall') {
    // A bib on two straps, over a light shirt.
    c.slab([[y(23) + up, MIDDLE - p.build.shoulder * 0.86, MIDDLE + p.build.shoulder * 0.86], [y(27) + up, MIDDLE - p.build.shoulder, MIDDLE + p.build.shoulder], [y(33), MIDDLE - p.build.shoulder + 0.6, MIDDLE + p.build.shoulder - 0.6]], SHIRT, 0, false);
    c.dot(SKIN[2], line([22, y(23) + up], [25, y(23) + up]));
    c.slab([[y(32), 17.5, 30.5], [y(40), 17, 31]], TOP);
    for (const [x, to] of [[18, 17], [28, 29]] as const) for (const k of [0, 1]) c.dot(k ? TOP[1] : TOP[2], line([to + k, y(24) + up], [x + k, y(32)]));
    c.dot(GOLD, [18, y(33)], [29, y(33)]);
    c.dot(TOP[0], line([21, y(34)], [26, y(34)]), [21, y(35)], [21, y(36)], [26, y(35)], [26, y(36)], line([21, y(37)], [26, y(37)]));
    c.shift(TOP, -1, line([left - 1, y(41)], [right + 1, y(41)]));
  } else if (p.top === 'sweater') {
    // A thick collar, two rows of pattern, and ribs at the hem.
    c.slab([[y(21) + up, 20, 28], [y(25) + up, 19, 29]], TOP);
    for (let x = left - 1; x <= right + 1; x++) {
      if (x % 4 < 2) c.dot(SHIRT[2], [x, y(30)], [x + 2, y(32)]);
      c.dot(SHIRT[1], [x, y(34)]);
      if (x % 2 === 0) c.shift(TOP, -1, [x, y(long - 1)], [x, y(long - 2)], [x, y(long - 3)]);
    }
  } else if (p.top === 'blouse') {
    // An open neck, and a bow.
    c.dot(SKIN[2], line([20, y(23) + up], [27, y(23) + up]), line([21, y(24) + up], [26, y(24) + up]), line([22, y(25) + up], [25, y(25) + up]), [23, y(26) + up], [24, y(26) + up]);
    c.dot(TOP[0], [20, y(24) + up], [21, y(25) + up], [22, y(26) + up], [27, y(24) + up], [26, y(25) + up], [25, y(26) + up]);
    c.dot(TOP[3], [21, y(28)], [22, y(28)], [21, y(29)], [22, y(29)], [25, y(28)], [26, y(28)], [25, y(29)], [26, y(29)], [22, y(31)], [22, y(32)], [25, y(31)], [25, y(32)]);
    c.dot(TOP[0], [23, y(28)], [24, y(28)], [23, y(29)], [24, y(29)]);
    c.shift(TOP, -1, line([20, y(33)], [21, y(40)]), line([27, y(33)], [26, y(40)]), line([left, y(41)], [right, y(41)]));
  } else {
    c.dot(SKIN[2], line([21, y(23) + up], [26, y(23) + up]), line([22, y(24) + up], [25, y(24) + up]));
    c.dot(TOP[0], [20, y(23) + up], [21, y(24) + up], line([22, y(25) + up], [25, y(25) + up]), [26, y(24) + up], [27, y(23) + up]);
    // A stripe across the chest.
    c.dot(SHIRT[2], line([left + 1, y(32)], [right - 1, y(32)]), line([left + 1, y(33)], [right - 1, y(33)]));
    c.dot(SHIRT[1], line([left + 1, y(34)], [right - 1, y(34)]));
    c.shift(TOP, -1, line([left + 1, y(40)], [left + 5, y(42)]), line([right - 4, y(41)], [right - 1, y(39)]));
    hem();
  }
}

export function topFromBehind(c: Brush, p: Person, y: (v: number) => number, up: number, long: number): void {
  const [left, right] = [Math.round(MIDDLE - p.build.waist), Math.round(MIDDLE + p.build.waist) - 1];
  if (p.top !== 'overall' && p.top !== 'vest') {
    // Between the shoulder blades, and where it hangs over the belt.
    c.shift(TOP, -1, line([left + 1, y(33)], [left + 2, y(37)]), line([right - 2, y(33)], [right - 3, y(38)]), line([left, y(43)], [left + 4, y(42)]), line([right - 5, y(43)], [right - 1, y(42)]));
    c.shift(TOP, 1, line([left + 2, y(27)], [left + 5, y(26)]), line([left + 3, y(33)], [left + 3, y(36)]));
    if (p.top !== 'hoodie') c.dot(TOP[0], line([21, y(24) + up], [26, y(24) + up]));
  }
  if (p.top === 'hoodie') {
    c.slab([[y(22) + up, 18, 30], [y(26) + up, 17.5, 30.5], [y(31) + up, 21, 27]], TOP);
    c.shift(TOP, -1, line([left - 1, y(46)], [right + 1, y(46)]));
  } else if (p.top === 'coat') {
    c.dot(TOP[0], line([24, y(44)], [24, y(long - 1)]), line([left, y(39)], [right, y(39)]));
    c.shift(TOP, 1, line([left + 1, y(40)], [right - 5, y(40)]));
  } else if (p.top === 'jacket') {
    c.shift(TOP, -1, line([left - 1, y(45)], [right + 1, y(45)]), line([left - 1, y(46)], [right + 1, y(46)]));
    c.shift(TOP, -1, line([left, y(30) + up], [right, y(30) + up]));
  } else if (p.top === 'overall') {
    c.slab([[y(23) + up, MIDDLE - p.build.shoulder * 0.86, MIDDLE + p.build.shoulder * 0.86], [y(27) + up, MIDDLE - p.build.shoulder, MIDDLE + p.build.shoulder], [y(37), MIDDLE - p.build.waist - 0.4, MIDDLE + p.build.waist + 0.4]], SHIRT, 0, false);
    for (const k of [0, 1]) c.dot(k ? TOP[1] : TOP[2], line([17 + k, y(24) + up], [27 + k, y(37)]), line([29 + k, y(24) + up], [19 + k, y(37)]));
    c.dot(TOP[0], line([left - 1, y(37)], [right + 1, y(37)]));
  } else if (p.top === 'vest') {
    for (const v of [30, 35, 40]) c.shift(TOP, -1, line([left - 2, y(v)], [right + 2, y(v)]));
  } else if (p.top === 'uniform') {
    c.shift(TOP, -1, line([left - 1, y(30) + up], [right + 1, y(30) + up]));
    c.dot(TOP[0], line([left - 1, y(44)], [right + 1, y(44)]), line([left - 1, y(45)], [right + 1, y(45)]));
  } else if (p.top === 'sweater') {
    for (let x = left - 1; x <= right + 1; x++) {
      if (x % 4 < 2) c.dot(SHIRT[2], [x, y(30)], [x + 2, y(32)]);
      c.dot(SHIRT[1], [x, y(34)]);
      if (x % 2 === 0) c.shift(TOP, -1, [x, y(45)], [x, y(44)]);
    }
  } else if (p.top === 'shirt') {
    c.shift(TOP, -1, line([left - 1, y(29) + up], [right + 1, y(29) + up]), line([24, y(30)], [24, y(45)]));
    c.dot(TOP[3], line([20, y(23) + up], [27, y(23) + up]));
  } else c.shift(TOP, -1, line([left + 2, y(38)], [right - 3, y(40)]));
}

/** A bag at the hip on a strap across the chest. It hangs at the same side of them, whichever way they face. */
export function bagFromFront(c: Pixels, p: Person, y: (v: number) => number, up: number, away: boolean): void {
  const side = away ? 1 : -1;
  const [from, to] = [Math.round(MIDDLE - side * p.build.shoulder * 0.62), Math.round(MIDDLE + side * (p.build.hip + 0.5))];
  for (const k of [0, 1]) c.dot(k ? BAG[2] : BAG[0], ...between([from, y(24) + up + k], [to, y(43) + k]));
  const x = MIDDLE + side * (p.build.hip + 1.6);
  c.slab([[y(43), x - 4.6, x + 4.6], [y(53), x - 5, x + 5]], BAG);
  c.dot(BAG[0], ...between([Math.round(x) - 4, y(47)], [Math.round(x) + 3, y(47)]));
  c.dot(GOLD, [Math.round(x), y(48)]);
}

export function straps(c: Brush, p: Person, y: (v: number) => number, up: number): void {
  const out = Math.round(p.build.shoulder * 0.72);
  for (const x of [MIDDLE - out - 1, MIDDLE + out - 1]) {
    for (let v = 24; v < 37; v++) c.dot(PACK[1], [x, y(v) + (v < 28 ? up : 0)], [x + 1, y(v) + (v < 28 ? up : 0)]);
    c.dot(WHITE, [x, y(33)]);
  }
}

export function packFromBehind(c: Brush, p: Person, y: (v: number) => number, up: number): void {
  const w = p.build.shoulder * 0.84;
  c.slab([[y(24) + up, MIDDLE - w + 1.5, MIDDLE + w - 1.5], [y(26) + up, MIDDLE - w, MIDDLE + w], [y(41), MIDDLE - w, MIDDLE + w], [y(43), MIDDLE - w + 1, MIDDLE + w - 1]], PACK);
  c.shift(PACK, -1, line([17, y(31) + up], [30, y(31) + up]));
  c.slab([[y(34), 19, 29], [y(41), 19, 29]], PACK, -0.2);
  c.dot(WHITE, [21, y(31) + up], [21, y(32) + up], [27, y(31) + up], [27, y(32) + up]);
}

/** What tells the newer tops apart from the side. */
export function sideOf(c: Pixels, p: Person, y: (v: number) => number, up: number, long: number, front: number): void {
  const back = Math.round(MIDDLE - p.build.waist * 0.72);
  if (p.top === 'shirt') {
    c.dot(TOP[3], ...between([22, y(23) + up], [26, y(24) + up]));
    for (const v of [30, 35, 40]) c.dot(WHITE, [front, y(v)]);
  } else if (p.top === 'vest') {
    c.dot(WHITE, ...between([22, y(23) + up], [26, y(23) + up]));
    for (const v of [30, 35, 40]) c.shift(TOP, -1, ...between([back, y(v)], [front, y(v)]));
  } else if (p.top === 'uniform') {
    c.dot(WHITE, ...between([23, y(23) + up], [26, y(23) + up]));
    c.dot(TOP[0], ...between([back - 1, y(long - 3)], [front + 1, y(long - 3)]), ...between([back - 1, y(long - 2)], [front + 1, y(long - 2)]), ...between([front - 4, y(30)], [front - 1, y(30)]));
    c.dot(GOLD, [front, y(long - 3)], [front, y(long - 2)]);
  } else if (p.top === 'overall') {
    const deep = p.build.shoulder * 0.66;
    c.slab([[y(23) + up, MIDDLE - 4, MIDDLE + 3], [y(26) + up, MIDDLE - deep, MIDDLE + deep - 0.6], [y(38), MIDDLE - deep, MIDDLE + deep - 0.4]], SHIRT, 0, false);
    c.slab([[y(32), 26, front + 1.6], [y(39), 25, front + 1.6]], TOP);
    c.dot(TOP[1], ...between([22, y(24) + up], [front - 1, y(32)]), ...between([21, y(24) + up], [back + 1, y(38)]));
    c.dot(TOP[0], ...between([back, y(38)], [front, y(38)]));
  } else if (p.top === 'sweater') {
    c.slab([[y(21) + up, 20, 27], [y(25) + up, 19.5, 28]], TOP);
    for (let x = back; x <= front; x++) {
      if (x % 4 < 2) c.dot(SHIRT[2], [x, y(30)]);
      c.dot(SHIRT[1], [x, y(34)]);
    }
  } else if (p.top === 'blouse') {
    c.dot(SKIN[2], [26, y(23) + up], [27, y(23) + up], [27, y(24) + up]);
    c.dot(TOP[3], [front, y(28)], [front + 1, y(28)], [front, y(29)], [front + 1, y(29)], [front, y(31)]);
    c.shift(TOP, -1, ...between([back + 1, y(40)], [front - 1, y(40)]));
  }
}

/** A large rucksack from behind, up past their neck and as wide as they are. */
export function bigPackFromBehind(c: Brush, p: Person, y: (v: number) => number, up: number): void {
  const w = p.build.shoulder * 0.98;
  c.slab([[y(17) + up, MIDDLE - w + 1.5, MIDDLE + w - 1.5], [y(20) + up, MIDDLE - w, MIDDLE + w], [y(44), MIDDLE - w, MIDDLE + w], [y(47), MIDDLE - w + 1.5, MIDDLE + w - 1.5]], PACK);
  // What is rolled up on top, two buckles, and a large pocket.
  c.slab([[y(13) + up, MIDDLE - w - 1.5, MIDDLE + w + 1.5], [y(18) + up, MIDDLE - w - 1.5, MIDDLE + w + 1.5]], BAG);
  for (const x of [18, 28]) {
    c.dot(PACK[0], line([x, y(18) + up], [x, y(43)]), line([x + 1, y(18) + up], [x + 1, y(43)]));
    c.dot(WHITE, [x, y(28)], [x + 1, y(28)]);
  }
  c.shift(PACK, -1, line([15, y(24) + up], [32, y(24) + up]));
  c.slab([[y(33), 18.5, 29.5], [y(43), 18.5, 29.5]], PACK, -0.2);
}

/** Where a bag hangs from a hand: before them in the picture, at their side, or half way. `back` is the way behind them, across the picture. */
export function heldBag(c: Pixels, p: Person, hand: Spot, back: -1 | 0 | 1): void {
  const [x, y] = [hand[0], hand[1] + 2.5];
  if (p.held === 'carrier') {
    c.dot(SHIRT[1], ...between([Math.round(x) - 2, Math.round(y) + 4], [Math.round(x), Math.round(y)]), ...between([Math.round(x) + 1, Math.round(y) + 4], [Math.round(x), Math.round(y)]));
    c.slab([[y + 3, x - 3.6, x + 3.6], [y + 7, x - 4.6, x + 4.6], [y + 14, x - 5, x + 5], [y + 16, x - 3.4, x + 3.4]], SHIRT);
    c.shift(SHIRT, -1, ...between([Math.round(x) - 2, Math.round(y) + 6], [Math.round(x) - 3, Math.round(y) + 13]), ...between([Math.round(x) + 2, Math.round(y) + 8], [Math.round(x) + 3, Math.round(y) + 14]));
  } else if (p.held === 'holdall') {
    // Seen from its end when they come or go, and along its side otherwise.
    const half = back === 0 ? 5 : 8.5;
    for (const k of [-1, 1]) c.dot(HOLD[0], ...between([Math.round(x + k * half * 0.45), Math.round(y) + 5], [Math.round(x), Math.round(y)]));
    c.slab([[y + 4, x - half + 1.5, x + half - 1.5], [y + 6, x - half, x + half], [y + 13, x - half, x + half], [y + 15, x - half + 1.5, x + half - 1.5]], HOLD);
    c.dot(HOLD[3], ...between([Math.round(x - half) + 2, Math.round(y) + 6], [Math.round(x + half) - 2, Math.round(y) + 6]));
    for (const k of [-1, 1]) c.dot(HOLD[0], ...between([Math.round(x + k * half * 0.45), Math.round(y) + 6], [Math.round(x + k * half * 0.45), Math.round(y) + 14]));
  } else if (p.held === 'suitcase') {
    // It rolls behind them on its two wheels, on a long handle.
    const at = x + back * 8;
    c.limb([x, y], [at, 53], 0.8, 0.8, CASE);
    c.slab([[51, at - 5, at + 5], [53, at - 5.6, at + 5.6], [67, at - 5.6, at + 5.6], [69, at - 4.6, at + 4.6]], CASE);
    for (const k of [-3, 0, 3]) c.shift(CASE, -1, ...between([Math.round(at) + k, 54], [Math.round(at) + k, 66]));
    c.dot(SHIRT[0], [Math.round(at) - 4, 69], [Math.round(at) - 3, 69], [Math.round(at) + 3, 69], [Math.round(at) + 2, 69]);
  }
}
