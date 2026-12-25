import type { ThingTile } from '../../content/surfaces.ts';
import { THING_TILES } from '../../content/surfaces.ts';
import { DIM, type Ink, SIGN, TILE, type Tile } from '../surfaces/tile.ts';

/**
 * The faces of furniture, 32 texels a metre. Light grey (`paint`) takes the colour of the piece's finish; what is drawn
 * with `own` keeps its colour, and what is `lit` shines in the evening. Pictures are packed into tiles by size.
 */

/** Shines so little that it does not show: this only marks it as not to be painted. */
const OWN = DIM - 20;
/** On pictures with nothing around them: there, in the piece's colour or in its own. */
const [THERE, THERE_OWN] = [140, 200];

class Pen {
  private readonly t: Tile;
  private readonly x: number;
  private readonly y: number;
  readonly w: number;
  readonly h: number;
  private readonly card: boolean;
  constructor(t: Tile, x: number, y: number, w: number, h: number, card: boolean) {
    [this.t, this.x, this.y, this.w, this.h, this.card] = [t, x, y, w, h, card];
  }
  next(): number {
    return this.t.rng.next();
  }
  int(a: number, b: number): number {
    return this.t.rng.int(a, b);
  }
  dot(x: number, y: number, ink: Ink, glow = 0): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.t.dot(this.x + Math.floor(x), this.y + Math.floor(y), ink, this.card ? (glow > 0 ? THERE_OWN : THERE) : glow);
  }
  /** In the colour of the finish. */
  rect(x: number, y: number, w: number, h: number, ink: Ink, glow = 0): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, ink, glow);
  }
  /** In its own colour. */
  own(x: number, y: number, w: number, h: number, ink: Ink): void {
    this.rect(x, y, w, h, ink, OWN);
  }
  lit(x: number, y: number, w: number, h: number, ink: Ink): void {
    this.rect(x, y, w, h, ink, SIGN);
  }
  fill(ink: Ink, glow = 0): void {
    this.rect(0, 0, this.w, this.h, ink, glow);
  }
  frame(x: number, y: number, w: number, h: number, ink: Ink, glow = 0): void {
    this.rect(x, y, w, 1, ink, glow);
    this.rect(x, y + h - 1, w, 1, ink, glow);
    this.rect(x, y, 1, h, ink, glow);
    this.rect(x + w - 1, y, 1, h, ink, glow);
  }
  disc(cx: number, cy: number, r: number, ink: Ink, glow = 0): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) this.dot(x, y, ink, glow);
  }
  line(x0: number, y0: number, x1: number, y1: number, ink: Ink, glow = 0): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.dot(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), ink, glow);
  }
}

const [DARK, MID, LIGHT]: [Ink, Ink, Ink] = [['paint', 0], ['paint', 1], ['paint', 2]];
const GAP: Ink = ['concrete', 1];
const INK: Ink = ['ink', 0];

type Draw = (p: Pen) => void;
interface Picture {
  w: number;
  h: number;
  draw: Draw;
  card?: boolean;
}
const pic = (w: number, h: number, draw: Draw): Picture => ({ w, h, draw });
const card = (w: number, h: number, draw: Draw): Picture => ({ w, h, draw, card: true });
/** One flat colour of its own, a little worn. */
const swatch = (ink: Ink, other: Ink = ink): Picture => pic(18, 18, (p) => {
  p.fill(ink, OWN);
  for (let i = 0; i < 14; i++) p.own(p.int(0, 17), p.int(0, 17), p.int(1, 3), 1, other);
});

/** A door or the front of a drawer: light at its top and left, dark at its foot. */
function leaf(p: Pen, x: number, y: number, w: number, h: number, knob: 'left' | 'right' | 'middle' | null = null): void {
  p.rect(x, y, w, h, MID);
  p.rect(x, y, w, 1, LIGHT);
  p.rect(x, y, 1, h, LIGHT);
  p.rect(x, y + h - 1, w, 1, DARK);
  p.rect(x + w - 1, y, 1, h, GAP);
  if (knob === 'middle') p.own(x + (w >> 1) - 2, y + Math.min(3, h >> 1), 4, 1, ['metal', 0]);
  else if (knob) p.own(knob === 'left' ? x + 2 : x + w - 3, y + (h >> 1) - 2, 1, 4, ['metal', 0]);
}
function grain(p: Pen, base: Ink = MID): void {
  p.fill(base);
  for (let y = 0; y < p.h; y += 1) {
    if (p.next() < 0.45) continue;
    let x = -p.int(0, 12);
    while (x < p.w) {
      const long = p.int(5, 16);
      if (p.next() < 0.5) p.rect(x, y, long, 1, p.next() < 0.3 ? LIGHT : DARK);
      x += long + p.int(4, 14);
    }
  }
}
const drawersOf = (rows: number, cols = 1): Draw => (p) => {
  p.fill(MID);
  const [w, h] = [Math.floor((p.w - 2) / cols), Math.floor((p.h - 4) / rows)];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) leaf(p, 1 + c * w, 1 + r * h, w, h, 'middle');
  p.own(1, p.h - 3, p.w - 2, 3, INK);
};
const doorsOf = (n: number, foot = 3): Draw => (p) => {
  p.fill(MID);
  const w = Math.floor((p.w - 2) / n);
  for (let i = 0; i < n; i++) leaf(p, 1 + i * w, 1, w, p.h - foot - 1, i % 2 === 0 ? 'right' : 'left');
  p.own(1, p.h - foot, p.w - 2, foot, INK);
};
const SPINES: readonly Ink[] = [['red', 1], ['blue', 1], ['green', 1], ['yellow', 0], ['paint', 1], ['wood', 1], ['blue', 2], ['brick', 2], ['plaster', 2], ['green', 0], ['red', 0]];
function spines(p: Pen, x: number, y: number, w: number, h: number, full = 0.9): void {
  let at = x;
  while (at < x + w - 1) {
    const wide = p.int(1, 3);
    if (p.next() < full) {
      const tall = h - p.int(0, Math.min(3, h - 2));
      const ink = SPINES[p.int(0, SPINES.length - 1)] as Ink;
      p.own(at, y + h - tall, Math.min(wide, x + w - at), tall, ink);
      if (wide > 1 && tall > 5) p.own(at, y + h - tall + 2, wide, 1, ['plaster', 3]);
    }
    at += wide;
  }
}
/** Shelves seen from the front: boards in the piece's colour, dark behind them, and things on them. */
const shelves = (rows: number, put: (p: Pen, x: number, y: number, w: number, h: number, row: number) => void, foot = 1): Draw => (p) => {
  p.fill(MID);
  p.rect(0, 0, p.w, 1, LIGHT);
  const h = Math.floor((p.h - 1 - foot) / rows);
  for (let r = 0; r < rows; r++) {
    p.own(2, 1 + r * h, p.w - 4, h - 1, ['ink', 0]);
    p.own(2, 1 + r * h, p.w - 4, Math.max(1, h - 5), ['concrete', 0]);
    put(p, 2, 1 + r * h, p.w - 4, h - 1, r);
  }
};
const things: (p: Pen, x: number, y: number, w: number, h: number, row: number) => void = (p, x, y, w, h, row) => {
  let at = x + 1;
  while (at < x + w - 4) {
    const [wide, tall] = [p.int(3, 8), p.int(3, Math.max(3, h - 2))];
    const ink = ([['earth', 3], ['plaster', 2], ['blue', 2], ['metal', 2], ['red', 1], ['green', 1], ['paint', 1]] as Ink[])[p.int(0, 6)] as Ink;
    p.own(at, y + h - tall, Math.min(wide, x + w - at), tall, ink);
    p.own(at, y + h - tall, Math.min(wide, x + w - at), 1, [ink[0], ink[1] + 1]);
    at += wide + p.int(0, 2) + (row % 2);
  }
};
function pillow(p: Pen, x: number, y: number, w: number, h: number): void {
  p.own(x, y, w, h, ['paint', 2]);
  p.own(x + 1, y + h - 1, w - 1, 1, ['paint', 0]);
  p.own(x + w - 1, y + 1, 1, h - 1, ['paint', 0]);
  p.own(x + 3, y + (h >> 1), w - 6, 1, ['paint', 1]);
}
/** A made bed from above, its head at the top. */
const bedding = (pillows: number, pattern: 'plain' | 'checks' | 'stripes'): Draw => (p) => {
  p.fill(['paint', 1], OWN);
  const each = Math.floor((p.w - 2) / pillows);
  for (let i = 0; i < pillows; i++) pillow(p, 2 + i * each, 3, each - 2, 10);
  const top = 17;
  p.rect(0, top, p.w, p.h - top, MID);
  p.rect(0, top, p.w, 5, LIGHT);
  p.rect(0, top + 5, p.w, 1, DARK);
  if (pattern === 'checks') for (let y = top + 6; y < p.h; y += 8) for (let x = 0; x < p.w; x += 8) if ((x + y - top - 6) % 16 === 0) p.rect(x, y, 8, 8, DARK);
  if (pattern === 'stripes') for (let y = top + 8; y < p.h; y += 6) p.rect(0, y, p.w, 2, LIGHT);
  for (let i = 0; i < 5; i++) {
    // Folds, all about the same way.
    const [x, y] = [p.int(2, p.w - 12), p.int(top + 9, p.h - 9)];
    p.line(x, y, x + p.int(5, 10), y + p.int(2, 4), DARK);
  }
  p.rect(0, p.h - 1, p.w, 1, DARK);
};
const scene = (kind: number): Draw => (p) => {
  p.fill(['wood', 0], OWN);
  p.own(1, 1, p.w - 2, p.h - 2, ['paint', 2]);
  const [x, y, w, h] = [3, 3, p.w - 6, p.h - 6];
  if (kind === 0) {
    // The sea.
    p.own(x, y, w, h, ['blue', 2]);
    p.own(x, y + (h >> 1), w, h - (h >> 1), ['water', 2]);
    p.own(x, y + h - 2, w, 2, ['plaster', 3]);
    p.own(x + (w >> 1), y + (h >> 1) - 3, 2, 3, ['paint', 2]);
  } else if (kind === 1) {
    // Hills.
    p.own(x, y, w, h, ['warmLight', 3]);
    for (let i = 0; i < w; i++) {
      const a = Math.round((Math.sin(i / 3) + 1) * 1.2 + 3);
      p.own(x + i, y + h - a - 1, 1, a + 1, ['leaf', 2]);
      const b = Math.round((Math.sin(i / 4 + 2) + 1) * 1.1 + 1);
      p.own(x + i, y + h - b, 1, b, ['leaf', 3]);
    }
  } else if (kind === 2) {
    // Only shapes.
    p.own(x, y, w, h, ['plaster', 3]);
    p.own(x + 1, y + 2, Math.floor(w * 0.45), Math.floor(h * 0.6), ['red', 1]);
    p.own(x + Math.floor(w * 0.5), y + Math.floor(h * 0.3), Math.floor(w * 0.42), Math.floor(h * 0.6), ['blue', 1]);
    p.own(x + Math.floor(w * 0.35), y + Math.floor(h * 0.55), 4, 3, ['yellow', 1]);
  } else {
    // Flowers.
    p.own(x, y, w, h, ['tile', 3]);
    p.own(x + (w >> 1) - 2, y + h - 5, 4, 5, ['blue', 1]);
    for (let i = 0; i < 6; i++) p.own(x + 2 + p.int(0, w - 5), y + 1 + p.int(0, Math.max(1, h - 8)), 2, 2, i % 2 ? ['red', 1] : ['warmLight', 1]);
  }
};
const FIGURES = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71122', '75757', '75717'];

/** A plant with nothing around it. */
const plant = (tall: number, kind: 'broad' | 'fern' | 'spikes'): Draw => (p) => {
  const [cx, foot] = [p.w / 2, p.h];
  const n = kind === 'spikes' ? 9 : 26;
  for (let i = 0; i < n; i++) {
    const way = (i / (n - 1) - 0.5) * 2;
    const up = kind === 'spikes' ? tall * (1 - Math.abs(way) * 0.35) : tall * (0.25 + 0.75 * p.next());
    const ex = cx + way * (p.w / 2 - 2) * (kind === 'spikes' ? 0.9 : 0.5 + 0.5 * p.next());
    const ey = foot - up;
    p.line(Math.round(cx), foot - 1, Math.round(ex), Math.round(ey), ['leaf', 1], 1);
    if (kind === 'spikes') p.line(Math.round(cx) + 1, foot - 1, Math.round(ex) + 1, Math.round(ey) + 1, ['leaf', 3], 1);
    else {
      const r = kind === 'broad' ? 2.4 : 1.6;
      p.disc(ex, ey, r, ['leaf', p.int(1, 3)], 1);
      p.dot(Math.round(ex) - 1, Math.round(ey) - 1, ['leaf', 4], 1);
    }
  }
};

const PICTURES = {
  // What things are made of.
  wood: pic(68, 64, (p) => grain(p)),
  paint: pic(68, 66, (p) => {
    p.fill(MID);
    for (let i = 0; i < 40; i++) p.rect(p.int(0, 67), p.int(0, 65), p.int(2, 5), 1, p.next() < 0.5 ? LIGHT : DARK);
  }),
  cloth: pic(68, 48, (p) => {
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.dot(x, y, (x * 5 + y * 7) % 23 === 0 ? DARK : (x * 3 + y * 5) % 19 === 0 ? LIGHT : MID);
  }),
  steel: swatch(['metal', 2], ['metal', 3]),
  iron: swatch(['metal', 0], ['metal', 1]),
  black: swatch(['asphalt', 0], ['asphalt', 1]),
  white: swatch(['paint', 2], ['paint', 1]),
  oak: pic(50, 30, (p) => {
    p.fill(['wood', 1], OWN);
    for (let i = 0; i < 60; i++) p.own(p.int(0, 49), p.int(0, 29), p.int(4, 11), 1, p.next() < 0.6 ? ['wood', 0] : ['wood', 2]);
  }),
  pale: swatch(['plaster', 2], ['plaster', 3]),
  water: swatch(['water', 3], ['glass', 4]),
  soil: swatch(['earth', 0], ['earth', 1]),
  straw: swatch(['plaster', 2], ['plaster', 1]),
  red: swatch(['red', 1]),

  // Cupboards.
  wardrobe: pic(32, 64, doorsOf(2)),
  'wardrobe-wide': pic(51, 66, (p) => {
    doorsOf(3)(p);
    p.own(20, 4, 11, 52, ['glass', 4]);
    for (let i = 0; i < 40; i += 1) p.own(20 + ((i * 3) % 11), 6 + i, 1, 1, ['glass', 3]);
  }),
  'wardrobe-old': pic(35, 62, (p) => {
    p.fill(MID);
    p.rect(0, 0, p.w, 3, LIGHT);
    p.rect(0, 3, p.w, 1, GAP);
    leaf(p, 2, 6, 15, 40, 'right');
    leaf(p, 18, 6, 15, 40, 'left');
    for (const x of [4, 20]) p.frame(x, 9, 11, 32, DARK);
    leaf(p, 2, 47, 31, 10, 'middle');
    p.own(2, 58, 31, 4, INK);
  }),
  drawers: pic(26, 27, drawersOf(3)),
  'drawers-tall': pic(19, 38, drawersOf(5)),
  'drawers-small': pic(13, 16, drawersOf(2)),
  dresser: pic(29, 24, drawersOf(2, 3)),
  sideboard: pic(45, 26, (p) => {
    p.fill(MID);
    leaf(p, 1, 1, 14, 21, 'right');
    for (let i = 0; i < 3; i++) leaf(p, 15, 1 + i * 7, 15, 7, 'middle');
    leaf(p, 30, 1, 14, 21, 'left');
    p.own(1, 22, 43, 4, INK);
  }),
  bookcase: pic(26, 61, shelves(5, (p, x, y, w, h, r) => (r === 2 ? things(p, x, y, w, h, 0) : spines(p, x, y + 1, w, h - 1)))),
  'bookcase-low': pic(32, 27, shelves(2, (p, x, y, w, h) => spines(p, x, y + 2, w, h - 2))),
  'shelf-cubes': pic(35, 36, (p) => {
    p.fill(MID);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const [x, y] = [1 + c * 11, 1 + r * 12];
        p.own(x + 1, y, 10, 11, ['concrete', 0]);
        if ((r + c) % 3 === 0) leaf(p, x + 1, y + 2, 10, 9, 'middle');
        else if ((r + c) % 3 === 1) spines(p, x + 1, y + 3, 10, 8);
        else things(p, x + 1, y, 10, 11, 1);
      }
    }
  }),
  'shelf-metal': pic(29, 58, shelves(4, things)),
  cabinet: pic(29, 56, (p) => {
    p.fill(MID);
    p.rect(0, 0, p.w, 1, LIGHT);
    for (const x of [1, 15]) {
      p.own(x + 1, 3, 11, 28, ['glass', 1]);
      for (const y of [11, 20, 30]) {
        p.own(x + 1, y, 11, 1, ['wood', 2]);
        for (let i = 0; i < 3; i++) p.own(x + 2 + i * 4, y - 4, 2, 4, i % 2 ? ['paint', 2] : ['blue', 2]);
      }
      for (let i = 0; i < 9; i++) p.own(x + 2 + i, 12 - i, 1, 1, ['glass', 4]);
      leaf(p, x, 33, 13, 19, x < 5 ? 'right' : 'left');
    }
    p.own(1, 53, 27, 3, INK);
  }),
  'shoe-rack': pic(22, 18, (p) => {
    p.own(0, 0, p.w, p.h, ['ink', 0]);
    p.rect(0, 0, p.w, 2, LIGHT);
    p.rect(0, 9, p.w, 2, MID);
    p.rect(0, 0, 1, p.h, MID);
    p.rect(p.w - 1, 0, 1, p.h, MID);
    for (const y of [5, 14]) for (let i = 0; i < 4; i++) p.own(2 + i * 5, y, 4, 4, (([['red', 1], ['blue', 1], ['paint', 1], ['wood', 1]] as Ink[])[(i + y) % 4]) as Ink);
  }),
  'shoe-cabinet': pic(26, 32, (p) => {
    p.fill(MID);
    for (let i = 0; i < 3; i++) {
      leaf(p, 1, 1 + i * 10, 24, 10, 'middle');
      for (let s = 0; s < 4; s++) p.rect(4 + s * 5, 7 + i * 10, 3, 1, GAP);
    }
  }),
  letters: pic(38, 48, (p) => {
    p.fill(MID);
    p.rect(0, 0, p.w, 1, LIGHT);
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        const [x, y] = [1 + c * 9, 2 + r * 8];
        leaf(p, x, y, 9, 8);
        p.own(x + 2, y + 2, 5, 1, INK);
        p.own(x + 4, y + 5, 1, 1, ['yellow', 1]);
        if (p.next() < 0.2) p.own(x + 2, y + 1, 4, 2, ['paint', 2]);
      }
    }
    p.own(0, 43, p.w, 5, INK);
  }),
  board: pic(16, 12, (p) => grain(p, LIGHT)),
  crate: pic(20, 29, (p) => {
    for (const [y, h] of [[0, 15], [15, 14]] as const) {
      p.rect(0, y, p.w, h, MID);
      p.rect(0, y, p.w, 1, LIGHT);
      p.rect(0, y + h - 1, p.w, 1, GAP);
      p.own(8, y + 1, 3, h - 2, ['plaster', 3]);
      p.rect(2, y + h - 5, 4, 2, DARK);
    }
  }),
  basket: pic(14, 18, (p) => {
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.dot(x, y, (x + (y >> 1) * 2) % 4 < 2 ? MID : DARK);
    p.rect(0, 0, p.w, 2, LIGHT);
  }),

  // Kitchens and washing.
  unit: pic(20, 29, (p) => {
    p.fill(MID);
    p.own(0, 0, p.w, 2, ['paint', 2]);
    p.own(0, 2, p.w, 1, INK);
    leaf(p, 0, 3, p.w, 7, 'middle');
    leaf(p, 0, 10, p.w, 16, 'right');
    p.own(0, 26, p.w, 3, INK);
  }),
  'unit-sink': pic(26, 29, (p) => {
    p.fill(MID);
    p.own(0, 0, p.w, 2, ['paint', 2]);
    p.own(0, 2, p.w, 1, INK);
    leaf(p, 0, 3, 13, 23, 'right');
    leaf(p, 13, 3, 13, 23, 'left');
    p.own(0, 26, p.w, 3, INK);
  }),
  'top-stone': pic(42, 21, (p) => {
    p.fill(['concrete', 4], OWN);
    for (let i = 0; i < 70; i++) p.own(p.int(0, 41), p.int(0, 20), 1, 1, p.next() < 0.5 ? ['concrete', 3] : ['paint', 2]);
    p.own(0, 0, p.w, 1, ['paint', 2]);
  }),
  'top-sink': pic(26, 19, (p) => {
    p.fill(['concrete', 4], OWN);
    p.own(3, 4, 13, 12, ['metal', 3]);
    p.own(4, 5, 11, 10, ['metal', 1]);
    p.own(5, 7, 9, 7, ['metal', 2]);
    p.own(9, 10, 2, 2, INK);
    for (let x = 18; x < 25; x += 2) p.own(x, 5, 1, 11, ['metal', 3]);
  }),
  'top-hob': pic(19, 19, (p) => {
    p.fill(['asphalt', 0], OWN);
    p.frame(0, 0, 19, 19, ['metal', 2], OWN);
    for (const [x, y, r] of [[5.5, 5.5, 3.2], [13.5, 5.5, 2.6], [5.5, 13, 2.6], [13.5, 13, 3.2]] as const) {
      p.disc(x, y, r, ['metal', 2], OWN);
      p.disc(x, y, r - 1, INK, OWN);
      p.own(Math.floor(x), Math.floor(y - r), 1, Math.ceil(r * 2), ['metal', 1]);
      p.own(Math.floor(x - r), Math.floor(y), Math.ceil(r * 2), 1, ['metal', 1]);
    }
  }),
  oven: pic(19, 29, (p) => {
    p.fill(MID);
    p.own(0, 0, 19, 5, ['metal', 0]);
    for (let i = 0; i < 4; i++) p.own(2 + i * 4, 2, 2, 2, ['metal', 3]);
    p.rect(1, 6, 17, 19, MID);
    p.own(3, 7, 13, 1, ['metal', 3]);
    p.own(3, 10, 13, 11, ['asphalt', 0]);
    p.own(4, 11, 11, 9, ['glass', 1]);
    for (let i = 0; i < 6; i++) p.own(5 + i, 17 - i, 1, 1, ['glass', 3]);
    p.own(0, 26, 19, 3, INK);
  }),
  stove: pic(19, 28, (p) => {
    p.fill(MID);
    p.rect(0, 0, 19, 1, LIGHT);
    for (let i = 0; i < 5; i++) p.own(2 + i * 3, 3, 2, 2, INK);
    p.frame(2, 7, 15, 13, GAP);
    p.own(5, 10, 9, 6, ['glass', 0]);
    p.own(4, 8, 11, 1, ['metal', 3]);
    p.rect(2, 21, 15, 4, DARK);
    p.own(0, 25, 3, 3, INK);
    p.own(16, 25, 3, 3, INK);
  }),
  fridge: pic(19, 58, (p) => {
    p.fill(MID);
    leaf(p, 0, 0, 19, 17);
    leaf(p, 0, 18, 19, 37);
    p.rect(0, 17, 19, 1, GAP);
    p.own(16, 9, 1, 6, ['metal', 0]);
    p.own(16, 21, 1, 9, ['metal', 0]);
    // What people stick on them.
    p.own(4, 23, 4, 4, ['yellow', 1]);
    p.own(9, 26, 5, 3, ['paint', 2]);
    p.own(5, 30, 3, 2, ['red', 1]);
    p.own(0, 55, 19, 3, INK);
  }),
  'fridge-small': pic(16, 28, (p) => {
    p.fill(MID);
    leaf(p, 0, 0, 16, 25);
    p.own(13, 4, 1, 6, ['metal', 0]);
    p.own(3, 7, 4, 3, ['yellow', 1]);
    p.own(0, 25, 16, 3, INK);
  }),
  washer: pic(19, 28, (p) => {
    p.fill(MID);
    p.rect(0, 0, 19, 1, LIGHT);
    p.rect(0, 5, 19, 1, DARK);
    p.own(2, 2, 6, 2, ['blue', 2]);
    p.own(14, 2, 2, 2, ['metal', 0]);
    p.disc(9.5, 15, 7, ['metal', 3], OWN);
    p.disc(9.5, 15, 5.5, ['glass', 0], OWN);
    p.disc(8.5, 14, 2.5, ['glass', 2], OWN);
    p.own(7, 11, 2, 1, ['glass', 4]);
    p.own(0, 26, 19, 2, INK);
  }),
  cupboard: pic(19, 19, (p) => {
    p.fill(MID);
    leaf(p, 0, 0, 10, 19, 'right');
    leaf(p, 10, 0, 9, 19, 'left');
  }),
  microwave: pic(15, 9, (p) => {
    p.fill(MID);
    p.own(1, 1, 9, 7, ['asphalt', 0]);
    p.own(2, 2, 7, 5, ['glass', 1]);
    p.own(11, 2, 3, 1, ['green', 1]);
    for (let y = 4; y < 8; y += 2) p.own(11, y, 3, 1, ['metal', 1]);
  }),

  // Bathrooms.
  'top-basin': pic(22, 14, (p) => {
    p.fill(['paint', 2], OWN);
    p.disc(p.w / 2, 8, 5, ['tile', 3], OWN);
    p.disc(p.w / 2, 8, 4, ['paint', 1], OWN);
    p.own((p.w >> 1) - 1, 8, 2, 1, INK);
    p.own((p.w >> 1) - 1, 0, 2, 4, ['metal', 2]);
  }),
  'top-bath': pic(54, 22, (p) => {
    p.fill(MID);
    p.frame(0, 0, 54, 22, LIGHT);
    p.own(4, 4, 46, 14, ['tile', 3]);
    p.own(5, 5, 44, 12, ['paint', 2]);
    p.own(5, 5, 44, 2, ['paint', 0]);
    p.own(44, 10, 2, 2, INK);
    p.own(49, 9, 4, 3, ['metal', 1]);
  }),
  tray: pic(27, 27, (p) => {
    p.fill(['paint', 1], OWN);
    p.frame(0, 0, 27, 27, ['paint', 2], OWN);
    for (let y = 4; y < 24; y += 3) for (let x = 4; x < 24; x += 3) p.own(x, y, 1, 1, ['paint', 0]);
    p.own(12, 12, 3, 3, ['metal', 0]);
  }),
  seat: pic(12, 14, (p) => {
    p.disc(6, 7, 6.2, LIGHT);
    p.disc(6, 7, 6.2, MID);
    p.disc(6, 7, 5.2, LIGHT);
    p.disc(6, 7.5, 3, ['tile', 0], OWN);
    p.disc(6, 7.8, 2, ['water', 3], OWN);
  }),
  mirror: pic(16, 21, (p) => {
    p.fill(LIGHT);
    p.own(1, 1, 14, 19, ['glass', 4]);
    p.own(1, 1, 14, 3, ['glass', 3]);
    for (let i = 0; i < 12; i++) p.own(3 + i, 15 - i, 1, 2, ['paint', 2]);
  }),
  'mirror-tall': pic(22, 20, (p) => {
    p.fill(MID);
    p.own(2, 2, 18, 17, ['glass', 4]);
    for (let i = 0; i < 14; i++) p.own(4 + i, 16 - i, 1, 2, ['paint', 2]);
  }),
  towels: pic(18, 22, (p) => {
    p.fill(['metal', 2], OWN);
    p.rect(1, 1, 9, 18, MID);
    p.rect(1, 1, 9, 1, LIGHT);
    p.rect(1, 15, 9, 1, LIGHT);
    p.own(10, 1, 7, 13, ['paint', 2]);
    p.own(10, 11, 7, 1, ['blue', 2]);
    p.own(0, 0, 18, 1, ['metal', 3]);
    p.own(10, 14, 8, 8, ['paint', 1]);
  }),

  // Beds and seats.
  'bed-single': pic(29, 64, bedding(1, 'stripes')),
  'bed-iron': pic(29, 64, bedding(1, 'checks')),
  'bed-double': pic(48, 64, bedding(2, 'plain')),
  'bed-low': pic(48, 64, bedding(2, 'stripes')),
  cot: pic(21, 40, (p) => {
    p.fill(['paint', 2], OWN);
    pillow(p, 5, 3, 11, 6);
    p.own(1, 14, 19, 25, ['blue', 2]);
    for (let y = 18; y < 38; y += 6) for (let x = 3; x < 18; x += 6) p.own(x + ((y / 6) % 2) * 3, y, 2, 2, ['yellow', 1]);
  }),
  cushions: pic(66, 20, (p) => {
    // Seats of a sofa from above, one beside the other: a piece takes as many texels as it is wide.
    for (let x = 0; x < p.w; x += 22) leafSoft(p, x, 0, 22, 20);
  }),
  rug: pic(64, 45, (p) => {
    p.fill(MID);
    p.frame(0, 0, 64, 45, DARK);
    p.frame(2, 2, 60, 41, LIGHT);
    p.frame(4, 4, 56, 37, DARK);
    for (let y = 9; y < 37; y += 7) for (let x = 9; x < 55; x += 7) {
      p.rect(x + 1, y, 1, 3, ((x + y) / 7) % 2 < 1 ? LIGHT : DARK);
      p.rect(x, y + 1, 3, 1, ((x + y) / 7) % 2 < 1 ? LIGHT : DARK);
    }
  }),
  'rug-round': card(48, 48, (p) => {
    for (const [r, ink] of [[24, DARK], [22, MID], [17, LIGHT], [15, MID], [9, DARK], [7, MID]] as const) p.disc(24, 24, r, ink);
  }),
  'rug-long': pic(22, 58, (p) => {
    p.fill(MID);
    for (let y = 2; y < 58; y += 7) p.rect(1, y, 20, 3, y % 2 ? LIGHT : DARK);
    p.own(0, 0, 22, 1, ['paint', 2]);
    p.own(0, 57, 22, 1, ['paint', 2]);
  }),
  mat: pic(22, 13, (p) => {
    for (let y = 0; y < 13; y++) for (let x = 0; x < 22; x++) p.dot(x, y, (x + y) % 2 ? MID : DARK);
    p.frame(0, 0, 22, 13, DARK);
    p.frame(2, 2, 18, 9, LIGHT);
  }),
  curtain: pic(14, 69, (p) => {
    for (let x = 0; x < 14; x++) p.rect(x, 0, 1, 69, ([DARK, MID, LIGHT, LIGHT, MID] as Ink[])[x % 5] as Ink);
    p.own(0, 0, 14, 1, ['wood', 0]);
    p.rect(0, 66, 14, 1, DARK);
  }),
  bars: card(40, 24, (p) => {
    // The side of a cot, or the head of an iron bed.
    p.rect(0, 0, 40, 2, LIGHT);
    p.rect(0, 20, 40, 2, MID);
    for (let x = 0; x < 40; x += 4) p.rect(x, 0, 1, 24, MID);
    p.rect(39, 0, 1, 24, MID);
  }),

  // Screens.
  screen: pic(39, 22, (p) => {
    p.fill(['asphalt', 0], OWN);
    p.own(1, 1, 37, 20, ['glass', 0]);
    for (let y = 1; y < 21; y++) for (let x = 1; x < 38; x++) if (x + y > 34 && x + y < 42) p.own(x, y, 1, 1, ['glass', 1]);
    p.own(35, 20, 1, 1, ['red', 1]);
  }),
  'screen-old': pic(22, 19, (p) => {
    p.fill(MID);
    p.own(1, 1, 16, 15, ['asphalt', 0]);
    p.own(2, 2, 14, 13, ['green', 0]);
    p.own(4, 3, 5, 1, ['tile', 3]);
    p.own(18, 3, 3, 3, ['metal', 3]);
    p.own(18, 8, 3, 3, ['metal', 3]);
    p.own(18, 13, 3, 1, INK);
  }),
  monitor: pic(18, 12, (p) => {
    p.fill(['asphalt', 0], OWN);
    p.lit(1, 1, 16, 10, ['blue', 1]);
    p.lit(2, 2, 9, 6, ['blue', 2]);
    p.lit(3, 3, 6, 1, ['paint', 2]);
    p.lit(3, 5, 4, 1, ['paint', 1]);
  }),
  keys: pic(18, 6, (p) => {
    p.fill(['metal', 0], OWN);
    for (let y = 1; y < 5; y += 2) for (let x = 1; x < 17; x += 2) p.own(x, y, 1, 1, ['metal', 3]);
  }),
  radio: pic(10, 7, (p) => {
    p.fill(MID);
    p.own(1, 1, 4, 5, ['asphalt', 1]);
    p.own(6, 1, 3, 2, ['warmLight', 1]);
    p.own(6, 4, 1, 2, ['metal', 3]);
    p.own(8, 4, 1, 2, ['metal', 3]);
  }),
  shade: pic(20, 16, (p) => {
    for (let x = 0; x < 20; x++) p.rect(x, 0, 1, 16, x % 4 === 0 ? MID : LIGHT, 220);
    p.rect(0, 0, 20, 1, DARK, 220);
    p.rect(0, 15, 20, 1, DARK, 220);
  }),

  // On walls.
  sea: pic(22, 16, scene(0)),
  hills: pic(22, 16, scene(1)),
  shapes: pic(22, 16, scene(2)),
  flowers: pic(22, 16, scene(3)),
  'sea-tall': pic(14, 20, scene(0)),
  'hills-tall': pic(14, 20, scene(1)),
  'shapes-tall': pic(14, 20, scene(2)),
  'flowers-tall': pic(14, 20, scene(3)),
  photos: card(29, 19, (p) => {
    for (const [x, y, w, h] of [[0, 2, 9, 11], [11, 0, 8, 7], [11, 9, 8, 9], [21, 3, 8, 10]] as const) {
      p.rect(x, y, w, h, MID);
      p.rect(x + 1, y + 1, w - 2, h - 2, ['paint', 2], 1);
      p.rect(x + 2, y + 2, w - 4, h - 4, ['tile', 2], 1);
      p.rect(x + (w >> 1) - 1, y + 3, 2, 2, ['plaster', 2], 1);
      p.rect(x + (w >> 1) - 2, y + 5, 4, h - 8, ['blue', 1], 1);
    }
  }),
  poster: pic(19, 27, (p) => {
    p.fill(MID);
    p.rect(1, 1, 17, 25, DARK);
    p.disc(9.5, 11, 6, LIGHT);
    p.own(7, 7, 5, 9, ['ink', 0]);
    p.own(5, 12, 9, 3, ['ink', 0]);
    p.own(3, 20, 13, 2, ['paint', 2]);
    p.own(5, 23, 9, 1, ['paint', 1]);
  }),
  clock: card(10, 10, (p) => {
    p.disc(5, 5, 5, MID);
    p.disc(5, 5, 4, ['paint', 2], 1);
    p.line(5, 5, 5, 2, INK, 1);
    p.line(5, 5, 7, 6, INK, 1);
  }),
  calendar: pic(10, 15, (p) => {
    p.fill(['paint', 2], OWN);
    p.rect(0, 0, 10, 5, MID);
    for (let y = 7; y < 14; y += 2) for (let x = 1; x < 9; x += 2) p.own(x, y, 1, 1, ['concrete', 2]);
  }),
  notice: pic(32, 24, (p) => {
    p.own(0, 0, 32, 24, ['wood', 1]);
    p.rect(1, 1, 30, 22, MID);
    for (const [x, y, w, h, ink] of [[3, 3, 7, 9, ['paint', 2]], [12, 4, 8, 6, ['yellow', 1]], [22, 3, 7, 10, ['paint', 1]], [5, 14, 9, 7, ['paint', 2]], [17, 13, 6, 8, ['blue', 2]]] as [number, number, number, number, Ink][]) {
      p.own(x, y, w, h, ink);
      for (let l = y + 2; l < y + h - 1; l += 2) p.own(x + 1, l, w - 3, 1, ['concrete', 2]);
      p.own(x + (w >> 1), y, 1, 1, ['red', 1]);
    }
  }),
  vents: pic(26, 9, (p) => {
    p.fill(LIGHT);
    p.rect(0, 5, 26, 1, GAP);
    p.rect(1, 7, 24, 1, DARK);
    p.own(21, 2, 2, 1, ['green', 1]);
  }),
  coats: pic(26, 27, (p) => {
    p.own(0, 0, 26, 27, ['paint', 1]);
    p.own(0, 0, 26, 3, ['wood', 1]);
    p.rect(1, 3, 9, 22, MID);
    p.rect(3, 5, 2, 19, DARK);
    p.own(11, 3, 7, 17, ['earth', 2]);
    p.own(13, 5, 1, 14, ['earth', 1]);
    p.own(19, 3, 6, 12, ['blue', 1]);
    p.own(19, 13, 6, 5, ['red', 1]);
  }),
  heater: pic(15, 19, (p) => {
    p.fill(MID);
    p.frame(0, 0, 15, 19, LIGHT);
    p.own(5, 6, 5, 3, ['asphalt', 0]);
    p.own(6, 7, 1, 1, ['warmLight', 1]);
    p.rect(3, 13, 9, 1, DARK);
    p.own(6, 15, 3, 2, ['metal', 0]);
  }),

  // Smaller things.
  leaves: card(28, 40, plant(36, 'broad')),
  fern: card(22, 24, plant(20, 'fern')),
  spikes: card(20, 26, plant(24, 'spikes')),
  sprig: card(10, 9, plant(7, 'fern')),
  blooms: card(28, 12, (p) => {
    plant(8, 'fern')(p);
    for (let i = 0; i < 9; i++) p.rect(1 + i * 3, 1 + ((i * 5) % 6), 2, 2, i % 3 === 0 ? ['red', 1] : i % 3 === 1 ? ['yellow', 1] : ['paint', 2], 1);
  }),
  hung: card(38, 30, (p) => {
    // Washing over the bars of a clothes horse.
    p.rect(0, 0, 38, 1, MID);
    p.rect(0, 9, 38, 1, MID);
    p.rect(0, 0, 1, 30, MID);
    p.rect(37, 0, 1, 30, MID);
    for (const [x, w, h, ink] of [[2, 7, 14, ['blue', 2]], [10, 9, 18, ['paint', 2]], [20, 6, 12, ['red', 1]], [27, 9, 16, ['tile', 3]]] as [number, number, number, Ink][]) {
      p.rect(x, 0, w, h, ink, 1);
      p.rect(x + w - 1, 0, 1, h, [ink[0], Math.max(0, ink[1] - 1)], 1);
      p.rect(x, h - 1, w, 1, [ink[0], Math.max(0, ink[1] - 1)], 1);
    }
  }),
  bicycle: card(54, 33, (p) => {
    for (const x of [10, 43]) {
      for (let a = 0; a < 80; a++) p.dot(Math.round(x + Math.cos((a * Math.PI) / 40) * 9.3), Math.round(23 + Math.sin((a * Math.PI) / 40) * 9.3), INK, 1);
      for (let a = 0; a < 8; a++) p.line(x, 23, Math.round(x + Math.cos((a * Math.PI) / 4) * 8), Math.round(23 + Math.sin((a * Math.PI) / 4) * 8), ['metal', 2], 1);
    }
    for (const [a, b, c, d] of [[10, 23, 18, 10], [18, 10, 36, 10], [36, 10, 25, 24], [25, 24, 10, 23], [18, 10, 25, 24], [43, 23, 36, 8]] as const) {
      p.line(a, b, c, d, MID);
      p.line(a, b + 1, c, d + 1, DARK);
    }
    p.rect(14, 6, 8, 3, INK, 1);
    p.rect(17, 8, 1, 3, ['metal', 1], 1);
    p.line(36, 8, 34, 4, ['metal', 1], 1);
    p.rect(33, 3, 7, 2, INK, 1);
    p.disc(25, 24, 2.5, ['metal', 0], 1);
  }),
  papers: pic(13, 10, (p) => {
    p.fill(['paint', 1], OWN);
    p.own(0, 0, 9, 8, ['paint', 2]);
    p.own(4, 3, 9, 7, ['paint', 2]);
    p.own(4, 3, 9, 1, ['paint', 0]);
    for (let y = 5; y < 9; y += 2) p.own(5, y, 6, 1, ['concrete', 2]);
  }),
  'top-dishes': card(13, 10, (p) => {
    for (const [x, y, r] of [[4, 5, 3.6], [10, 4, 2.6]] as const) {
      p.disc(x, y, r, MID);
      p.disc(x, y, r - 1.2, LIGHT);
    }
    p.rect(8, 8, 5, 1, ['metal', 2], 1);
  }),
  toys: card(20, 16, (p) => {
    for (const [x, y, ink] of [[1, 2, ['red', 1]], [6, 1, ['blue', 2]], [3, 8, ['yellow', 1]], [11, 4, ['green', 1]], [15, 10, ['red', 1]], [9, 11, ['blue', 1]], [16, 3, ['yellow', 1]]] as [number, number, Ink][]) {
      p.rect(x, y, 4, 4, ink, 1);
      p.rect(x, y, 4, 1, [ink[0], ink[1] + 1], 1);
      p.rect(x + 1, y + 1, 1, 1, ['paint', 2], 1);
    }
  }),
  shoes: card(16, 10, (p) => {
    for (const x of [1, 9]) {
      p.rect(x, 1, 5, 8, MID);
      p.rect(x, 0, 5, 1, LIGHT);
      p.rect(x + 1, 6, 3, 2, INK, 1);
      p.rect(x + 1, 2, 3, 1, ['paint', 2], 1);
    }
  }),
  clothes: card(19, 16, (p) => {
    p.disc(7, 8, 6, MID);
    p.disc(12, 7, 5, DARK);
    p.rect(3, 6, 12, 2, LIGHT);
    p.disc(12, 11, 4, ['paint', 1], 1);
    p.line(4, 10, 14, 5, DARK);
  }),
  keyboard: pic(40, 8, (p) => {
    p.fill(['paint', 2], OWN);
    for (let x = 0; x < 40; x += 2) if (x % 14 !== 4 && x % 14 !== 12) p.own(x, 0, 1, 5, INK);
    p.own(0, 7, 40, 1, ['paint', 0]);
  }),
  dial: pic(18, 34, (p) => {
    p.fill(MID);
    p.frame(0, 0, 18, 34, DARK);
    p.disc(9, 8, 4, ['paint', 2], OWN);
    p.line(9, 8, 11, 6, ['red', 1], OWN);
    p.own(5, 18, 8, 5, ['asphalt', 0]);
    p.own(6, 20, 6, 2, ['warmLight', 0]);
  }),
  tools: pic(45, 24, (p) => {
    p.own(0, 0, 45, 24, ['earth', 3]);
    p.own(0, 0, 45, 1, ['earth', 2]);
    for (let i = 0; i < 9; i++) {
      p.own(3 + i * 5, 4, 1, 9 + (i % 3) * 3, i % 2 ? ['metal', 3] : ['red', 1]);
      p.own(2 + i * 5, 3, 3, 2, ['metal', 1]);
    }
  }),
  tank: pic(26, 12, (p) => {
    p.fill(['water', 2], OWN);
    p.lit(0, 0, 26, 2, ['water', 3]);
    p.own(0, 10, 26, 2, ['plaster', 2]);
    for (const [x, y] of [[5, 4], [13, 6], [20, 3], [17, 8]] as const) p.own(x, y, 3, 1, ['warmLight', 0]);
    for (const x of [2, 9, 23]) p.own(x, 5, 1, 5, ['leaf', 3]);
  }),
  shrine: pic(22, 28, (p) => {
    p.fill(MID);
    p.frame(0, 0, 22, 28, DARK);
    p.own(3, 3, 16, 14, ['wood', 0]);
    p.lit(9, 6, 4, 8, ['yellow', 1]);
    p.own(5, 13, 2, 4, ['paint', 2]);
    p.own(15, 13, 2, 4, ['paint', 2]);
    p.lit(5, 12, 1, 1, ['red', 1]);
    p.lit(16, 12, 1, 1, ['red', 1]);
    p.own(2, 18, 18, 2, ['yellow', 0]);
  }),
  canvas: pic(20, 24, (p) => {
    p.fill(['paint', 2], OWN);
    p.rect(3, 3, 13, 9, MID);
    p.rect(5, 9, 10, 8, DARK);
    p.own(2, 14, 7, 6, ['yellow', 1]);
    p.own(11, 6, 5, 5, ['red', 1]);
  }),
  grille: card(14, 14, (p) => {
    p.disc(7, 7, 7, MID);
    p.disc(7, 7, 6, ['metal', 1], 1);
    for (let a = 0; a < 8; a++) p.line(7, 7, Math.round(7 + Math.cos((a * Math.PI) / 4) * 5), Math.round(7 + Math.sin((a * Math.PI) / 4) * 5), MID);
    p.disc(7, 7, 2, MID);
  }),
  guitar: card(13, 33, (p) => {
    p.disc(6.5, 26, 6, MID);
    p.disc(6.5, 18, 4.5, MID);
    p.disc(6.5, 22, 2, INK, 1);
    p.rect(6, 2, 2, 16, ['wood', 0], 1);
    p.rect(5, 0, 4, 3, ['wood', 1], 1);
    p.rect(5, 28, 4, 1, INK, 1);
  }),
  ribs: pic(29, 20, (p) => {
    p.fill(MID);
    for (let x = 0; x < 29; x += 4) {
      p.rect(x, 1, 1, 18, LIGHT);
      p.rect(x + 3, 1, 1, 18, GAP);
    }
    p.rect(0, 0, 29, 1, LIGHT);
  }),
  ...Object.fromEntries(FIGURES.map((rows, n) => [`figure-${n}`, card(3, 5, (p) => [...rows].forEach((bits, y) => {
    for (let x = 0; x < 3; x++) if ((Number(bits) >> (2 - x)) & 1) p.dot(x, y, INK, 1);
  }))])) as Record<`figure-${number}`, Picture>,
} satisfies Record<string, Picture>;

/** Something soft with seams: a seat, or the back of one. */
function leafSoft(p: Pen, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, MID);
  p.rect(x + 1, y + 1, w - 3, 2, LIGHT);
  p.rect(x + w - 1, y, 1, h, GAP);
  p.rect(x, y + h - 1, w, 1, DARK);
}

export type PictureId = keyof typeof PICTURES;
export type Region = readonly [x: number, y: number, w: number, h: number];

interface Place {
  tile: ThingTile;
  region: Region;
  card: boolean;
}
/** Where each picture is: which of the tiles, and where in it. The largest go first, each into the space it fits best. */
export const PLACES: Readonly<Record<string, Place>> = (() => {
  const out: Record<string, Place> = {};
  const space = THING_TILES.map((): [number, number, number, number][] => [[0, 0, TILE + 1, TILE + 1]]);
  const list = Object.entries(PICTURES as Record<string, Picture>).sort((a, b) => Math.max(b[1].w, b[1].h) - Math.max(a[1].w, a[1].h) || b[1].w * b[1].h - a[1].w * a[1].h || (a[0] < b[0] ? -1 : 1));
  for (const [id, picture] of list) {
    // One texel between them, so that none shows at another's edge.
    const [w, h] = [picture.w + 1, picture.h + 1];
    let best: { tile: number; i: number; left: number } | null = null;
    for (const [tile, free] of space.entries()) {
      free.forEach(([, , fw, fh], i) => {
        const left = Math.min(fw - w, fh - h) + tile * 8;
        if (fw >= w && fh >= h && (!best || left < best.left)) best = { tile, i, left };
      });
    }
    const found = best as { tile: number; i: number } | null;
    if (!found) throw new Error(`no space left for ${id}: add a tile to THING_TILES`);
    const free = space[found.tile] as [number, number, number, number][];
    const [x, y, fw, fh] = free.splice(found.i, 1)[0] as [number, number, number, number];
    // What is left beside it and under it, cut so that the larger piece stays whole.
    if (fw - w > fh - h) free.push([x + w, y, fw - w, fh], [x, y + h, w, fh - h]);
    else free.push([x + w, y, fw - w, h], [x, y + h, fw, fh - h]);
    out[id] = { tile: THING_TILES[found.tile] as ThingTile, region: [x, y, picture.w, picture.h], card: picture.card ?? false };
  }
  return out;
})();

/** Draws all pictures that lie in a tile. */
export function drawThings(t: Tile, tile: ThingTile): void {
  for (const [id, { w, h, draw, card: isCard = false }] of Object.entries(PICTURES as Record<string, Picture>)) {
    const at = PLACES[id];
    if (at?.tile === tile) draw(new Pen(t, at.region[0], at.region[1], w, h, isCard));
  }
}
