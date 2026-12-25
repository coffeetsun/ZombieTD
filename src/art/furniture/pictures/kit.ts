import { DIM, type Ink, SIGN, TILE, type Tile } from '../../surfaces/tile.ts';

/**
 * The faces of furniture, 32 texels a metre. Light grey (`paint`) takes the colour of the piece's finish; what is drawn
 * with `own` keeps its colour, and what is `lit` shines in the evening. Pictures are packed into tiles by size.
 */

/** Shines so little that it does not show: this only marks it as not to be painted. */
export const OWN = DIM - 20;
/** On pictures with nothing around them: there, in the piece's colour or in its own. */
const [THERE, THERE_OWN] = [140, 200];

export class Pen {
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
  /** Takes away what is there, on a picture with nothing around it. */
  clear(x: number, y: number): void {
    this.t.glow[(this.y + y) * TILE + this.x + x] = 0;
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

export const [DARK, MID, LIGHT]: [Ink, Ink, Ink] = [['paint', 0], ['paint', 1], ['paint', 2]];
export const GAP: Ink = ['concrete', 1];
export const INK: Ink = ['ink', 0];

export type Draw = (p: Pen) => void;
export interface Picture {
  w: number;
  h: number;
  draw: Draw;
  card?: boolean;
}
export const pic = (w: number, h: number, draw: Draw): Picture => ({ w, h, draw });
export const card = (w: number, h: number, draw: Draw): Picture => ({ w, h, draw, card: true });
/** One flat colour of its own, a little worn. */
export const swatch = (ink: Ink, other: Ink = ink): Picture => pic(18, 18, (p) => {
  p.fill(ink, OWN);
  for (let i = 0; i < 14; i++) p.own(p.int(0, 17), p.int(0, 17), p.int(1, 3), 1, other);
});

/** A door or the front of a drawer: light at its top and left, dark at its foot. */
export function leaf(p: Pen, x: number, y: number, w: number, h: number, knob: 'left' | 'right' | 'middle' | null = null): void {
  p.rect(x, y, w, h, MID);
  p.rect(x, y, w, 1, LIGHT);
  p.rect(x, y, 1, h, LIGHT);
  p.rect(x, y + h - 1, w, 1, DARK);
  p.rect(x + w - 1, y, 1, h, GAP);
  if (knob === 'middle') p.own(x + (w >> 1) - 2, y + Math.min(3, h >> 1), 4, 1, ['metal', 0]);
  else if (knob) p.own(knob === 'left' ? x + 2 : x + w - 3, y + (h >> 1) - 2, 1, 4, ['metal', 0]);
}
export function grain(p: Pen, base: Ink = MID): void {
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
export const drawersOf = (rows: number, cols = 1): Draw => (p) => {
  p.fill(MID);
  const [w, h] = [Math.floor((p.w - 2) / cols), Math.floor((p.h - 4) / rows)];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) leaf(p, 1 + c * w, 1 + r * h, w, h, 'middle');
  p.own(1, p.h - 3, p.w - 2, 3, INK);
};
export const doorsOf = (n: number, foot = 3): Draw => (p) => {
  p.fill(MID);
  const w = Math.floor((p.w - 2) / n);
  for (let i = 0; i < n; i++) leaf(p, 1 + i * w, 1, w, p.h - foot - 1, i % 2 === 0 ? 'right' : 'left');
  p.own(1, p.h - foot, p.w - 2, foot, INK);
};
export const SPINES: readonly Ink[] = [['red', 1], ['blue', 1], ['green', 1], ['yellow', 0], ['paint', 1], ['wood', 1], ['blue', 2], ['brick', 2], ['plaster', 2], ['green', 0], ['red', 0]];
export function spines(p: Pen, x: number, y: number, w: number, h: number, full = 0.9): void {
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
export const shelves = (rows: number, put: (p: Pen, x: number, y: number, w: number, h: number, row: number) => void, foot = 1): Draw => (p) => {
  p.fill(MID);
  p.rect(0, 0, p.w, 1, LIGHT);
  const h = Math.floor((p.h - 1 - foot) / rows);
  for (let r = 0; r < rows; r++) {
    p.own(2, 1 + r * h, p.w - 4, h - 1, ['ink', 0]);
    p.own(2, 1 + r * h, p.w - 4, Math.max(1, h - 5), ['concrete', 0]);
    put(p, 2, 1 + r * h, p.w - 4, h - 1, r);
  }
};
export const things: (p: Pen, x: number, y: number, w: number, h: number, row: number) => void = (p, x, y, w, h, row) => {
  let at = x + 1;
  while (at < x + w - 4) {
    const [wide, tall] = [p.int(3, 8), p.int(3, Math.max(3, h - 2))];
    const ink = ([['earth', 3], ['plaster', 2], ['blue', 2], ['metal', 2], ['red', 1], ['green', 1], ['paint', 1]] as Ink[])[p.int(0, 6)] as Ink;
    p.own(at, y + h - tall, Math.min(wide, x + w - at), tall, ink);
    p.own(at, y + h - tall, Math.min(wide, x + w - at), 1, [ink[0], ink[1] + 1]);
    at += wide + p.int(0, 2) + (row % 2);
  }
};
export function pillow(p: Pen, x: number, y: number, w: number, h: number): void {
  p.own(x, y, w, h, ['paint', 2]);
  p.own(x + 1, y + h - 1, w - 1, 1, ['paint', 0]);
  p.own(x + w - 1, y + 1, 1, h - 1, ['paint', 0]);
  p.own(x + 3, y + (h >> 1), w - 6, 1, ['paint', 1]);
}
/** A made bed from above, its head at the top. */
export const bedding = (pillows: number, pattern: 'plain' | 'checks' | 'stripes'): Draw => (p) => {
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
export const scene = (kind: number): Draw => (p) => {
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
export const FIGURES = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71122', '75757', '75717'];

/** A plant with nothing around it. */
export const plant = (tall: number, kind: 'broad' | 'fern' | 'spikes'): Draw => (p) => {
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

/** Something soft with seams: a seat, or the back of one. */
export function leafSoft(p: Pen, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, MID);
  p.rect(x + 1, y + 1, w - 3, 2, LIGHT);
  p.rect(x + w - 1, y, 1, h, GAP);
  p.rect(x, y + h - 1, w, 1, DARK);
}
