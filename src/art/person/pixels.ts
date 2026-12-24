/** Drawing in palette slots. A colour is a slot number, and 0 is nothing. */
export type Spot = readonly [x: number, y: number];
/** Four slots from dark to light. */
export type Ramp = readonly [number, number, number, number];
/** A row of a body shape: its height, and where it begins and ends across. */
export type Row = readonly [y: number, left: number, right: number];

export const OUTLINE = 1;

/** How light a spot is, from 0 to 3, by the way it faces. The light comes from the upper left. */
export const tone = (nx: number, ny: number): number => {
  const s = -(nx * 0.75 + ny * 0.5);
  return s > 0.42 ? 3 : s > -0.25 ? 2 : s > -0.68 ? 1 : 0;
};

/** Every pixel on the way from a to b. */
export function between(a: Spot, b: Spot): Spot[] {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
  return Array.from({ length: n + 1 }, (_, i): Spot => [Math.round(a[0] + ((b[0] - a[0]) * i) / n), Math.round(a[1] + ((b[1] - a[1]) * i) / n)]);
}

export class Pixels {
  readonly slots: Uint8Array;
  readonly w: number;
  readonly h: number;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.slots = new Uint8Array(w * h);
  }

  get(x: number, y: number): number {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : (this.slots[y * this.w + x] as number);
  }

  dot(slot: number, ...spots: readonly Spot[]): void {
    for (const [x, y] of spots) if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.slots[y * this.w + x] = slot;
  }

  /**
   * Paints a shape. `shade` gives the lightness at a spot, or -1 outside. Where the shape lies over something already
   * there, its rim goes dark, so that the two read apart.
   */
  part(shade: (x: number, y: number) => number, ramp: Ramp, rim = true): void {
    const painted = new Map<number, number>();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const light = shade(x + 0.5, y + 0.5);
        if (light >= 0) painted.set(y * this.w + x, ramp[Math.min(3, light)] as number);
      }
    }
    if (rim) {
      for (const at of painted.keys()) {
        for (const step of [1, -1, this.w, -this.w]) if (!painted.has(at + step) && this.slots[at + step]) this.slots[at + step] = OUTLINE;
      }
    }
    for (const [at, slot] of painted) this.slots[at] = slot;
  }

  /** An arm or a leg: a thick line that may narrow. */
  limb(p: Spot, q: Spot, from: number, to: number, ramp: Ramp, rim = true): void {
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    const long = dx * dx + dy * dy || 1;
    this.part(
      (x, y) => {
        const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / long));
        const r = from + (to - from) * t;
        const [nx, ny] = [(x - p[0] - dx * t) / r, (y - p[1] - dy * t) / r];
        return nx * nx + ny * ny > 1 ? -1 : tone(nx, ny);
      },
      ramp,
      rim,
    );
  }

  /** A body shape given row by row, rounded across. */
  slab(rows: readonly Row[], ramp: Ramp, turned = 0, rim = true): void {
    const top = (rows[0] as Row)[0];
    const bottom = (rows.at(-1) as Row)[0];
    this.part(
      (x, y) => {
        if (y < top || y >= bottom) return -1;
        let i = 0;
        while (i < rows.length - 2 && (rows[i + 1] as Row)[0] <= y) i++;
        const [a, b] = [rows[i] as Row, rows[i + 1] as Row];
        const t = (y - a[0]) / (b[0] - a[0]);
        const [left, right] = [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        if (x < left || x > right) return -1;
        return tone(((x - left) / (right - left)) * 2 - 1 + turned, ((y - top) / (bottom - top)) * 0.8 - 0.5);
      },
      ramp,
      rim,
    );
  }

  oval(cx: number, cy: number, rx: number, ry: number, ramp: Ramp, keep: (x: number, y: number) => boolean = () => true): void {
    this.part((x, y) => {
      const [dx, dy] = [(x - cx) / rx, (y - cy) / ry];
      return dx * dx + dy * dy > 1 || !keep(x, y) ? -1 : tone(dx, dy);
    }, ramp);
  }

  /** One step darker or lighter within a ramp: folds and highlights. Spots of other colours stay. */
  shift(ramp: Ramp, by: 1 | -1, ...spots: readonly Spot[]): void {
    for (const [x, y] of spots) {
      const i = by > 0 ? ramp.lastIndexOf(this.get(x, y)) : ramp.indexOf(this.get(x, y));
      const next = ramp[i + by];
      if (i >= 0 && next !== undefined) this.dot(next, [x, y]);
    }
  }

  /** A dark line one pixel wide around everything. */
  outline(): void {
    const before = this.slots.slice();
    const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : (before[y * this.w + x] as number));
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (at(x, y) === 0 && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.dot(OUTLINE, [x, y]);
      }
    }
  }
}
