import { inRamp, PALETTE, type RampName } from '../../content/palette.ts';
import { createRng, hash32, type Rng } from '../../core/rng.ts';

/** Texels along each side of a tile, which is 3 m. */
export const TILE = 96;

/** How strongly a texel shines at night: glass and curtains with a light behind them, or a sign that is always on. */
export const LIT = 128;
export const DIM = 84;
export const SIGN = 255;

/** A colour: a ramp, and how far from its dark end. */
export type Ink = readonly [ramp: RampName, at: number];

/** One tile being drawn, in places of the palette. Drawing past a side comes in again at the other. */
export class Tile {
  readonly slots = new Uint8Array(TILE * TILE);
  readonly glow = new Uint8ClampedArray(TILE * TILE);
  readonly rng: Rng;

  constructor(name: string) {
    this.rng = createRng(hash32('tile', name));
  }

  private at(x: number, y: number): number {
    return (((Math.floor(y) % TILE) + TILE) % TILE) * TILE + (((Math.floor(x) % TILE) + TILE) % TILE);
  }

  dot(x: number, y: number, [ramp, at]: Ink, glow = 0): void {
    const i = this.at(x, y);
    this.slots[i] = inRamp(ramp, at);
    this.glow[i] = glow;
  }

  rect(x: number, y: number, w: number, h: number, ink: Ink, glow = 0): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, ink, glow);
  }

  fill(ink: Ink): void {
    this.rect(0, 0, TILE, TILE, ink);
  }

  /** A line one texel wide. */
  line(x0: number, y0: number, x1: number, y1: number, ink: Ink): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.dot(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), ink);
  }

  /** The outline of a box. */
  frame(x: number, y: number, w: number, h: number, ink: Ink): void {
    this.rect(x, y, w, 1, ink);
    this.rect(x, y + h - 1, w, 1, ink);
    this.rect(x, y, 1, h, ink);
    this.rect(x + w - 1, y, 1, h, ink);
  }

  /** One step darker or lighter within whatever ramp is there. Texels that shine stay as they are. */
  shift(x: number, y: number, by: 1 | -1): void {
    const i = this.at(x, y);
    const next = SHIFTED[by === 1 ? 1 : 0][this.slots[i] as number] as number;
    if (this.glow[i] === 0) this.slots[i] = next;
  }

  /** Small clusters, one step darker or lighter, of a few texels each. */
  wear(count: number, by: 1 | -1, inside: readonly [x: number, y: number, w: number, h: number] = [0, 0, TILE, TILE], long = 3): void {
    const { rng } = this;
    for (let n = 0; n < count; n++) {
      const [x, y] = [inside[0] + rng.int(0, inside[2] - 1), inside[1] + rng.int(0, inside[3] - 1)];
      const w = rng.int(1, long);
      for (let i = 0; i < w; i++) this.shift(x + i, y, by);
      if (rng.next() < 0.5) for (let i = 0; i < w - 1; i++) this.shift(x + i + 1, y + 1, by);
    }
  }

  /** Dirt that ran down a wall from a ledge. */
  stain(x: number, y: number, w: number, h: number): void {
    for (let i = 0; i < w; i++) {
      const long = Math.round(h * (0.3 + 0.7 * this.rng.next()) * (i === 0 || i === w - 1 ? 0.5 : 1));
      if (this.rng.next() < 0.7) for (let j = 0; j < long; j++) this.shift(x + i, y + j, -1);
    }
  }

  /** A crack: a dark line that wanders. */
  crack(x: number, y: number, dx: number, dy: number, steps: number, ink: Ink): void {
    let [px, py] = [x, y];
    for (let i = 0; i < steps; i++) {
      this.dot(px, py, ink);
      const turn = this.rng.next();
      if (turn < 0.7) px += dx;
      if (turn > 0.3) py += dy;
      if (turn > 0.9) px -= 2 * dx;
    }
  }

  rgba(): Uint8ClampedArray {
    const out = new Uint8ClampedArray(TILE * TILE * 4);
    this.slots.forEach((slot, i) => out.set([...(PALETTE[slot] as (typeof PALETTE)[number]), 255], i * 4));
    return out;
  }
}

/** For each place of the palette, the one a step darker and a step lighter in its own ramp. */
const SHIFTED: readonly [number[], number[]] = (() => {
  const names = ['ink', 'concrete', 'plaster', 'brick', 'tile', 'glass', 'asphalt', 'paint', 'yellow', 'leaf', 'earth', 'water', 'metal', 'warmLight', 'red', 'blue', 'green', 'wood'] as const satisfies readonly RampName[];
  const [down, up]: [number[], number[]] = [[], []];
  for (const name of names) {
    for (let at = 0, before = -1; inRamp(name, at) !== before; at++) {
      before = inRamp(name, at);
      down[before] = inRamp(name, at - 1);
      up[before] = inRamp(name, at + 1);
    }
  }
  return [down, up];
})();
