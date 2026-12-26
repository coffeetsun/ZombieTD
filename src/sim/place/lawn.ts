import { type Box } from '../../core/grid.ts';

/** A piece of open land in squares: where something may be laid, how far that is from what is around, and the ways over it. */

export interface Spot2 {
  x: number;
  z: number;
}

const FAR = 1e6;

export class Lawn {
  readonly cell: number;
  readonly w: number;
  readonly h: number;
  private readonly x0: number;
  private readonly z0: number;
  /** 1 where something may be laid. */
  readonly free: Uint8Array;
  /** 1 where a way goes. */
  readonly ways: Uint8Array;

  constructor([x0, z0, x1, z1]: Box, cell: number) {
    this.cell = cell;
    [this.x0, this.z0] = [x0 - cell, z0 - cell];
    this.w = Math.ceil((x1 - x0) / cell) + 2;
    this.h = Math.ceil((z1 - z0) / cell) + 2;
    this.free = new Uint8Array(this.w * this.h);
    this.ways = new Uint8Array(this.w * this.h);
  }

  at(i: number): Spot2 {
    return { x: this.x0 + ((i % this.w) + 0.5) * this.cell, z: this.z0 + (Math.floor(i / this.w) + 0.5) * this.cell };
  }

  index(x: number, z: number): number {
    const [col, row] = [Math.floor((x - this.x0) / this.cell), Math.floor((z - this.z0) / this.cell)];
    return col < 0 || row < 0 || col >= this.w || row >= this.h ? -1 : row * this.w + col;
  }

  /** Every square whose middle is in a shape. */
  fill(rings: readonly (readonly number[])[], act: (i: number) => void): void {
    const outer = rings[0] ?? [];
    let [low, high] = [Infinity, -Infinity];
    for (let i = 1; i < outer.length; i += 2) [low, high] = [Math.min(low, outer[i] as number), Math.max(high, outer[i] as number)];
    const from = Math.max(0, Math.floor((low - this.z0) / this.cell));
    const to = Math.min(this.h - 1, Math.floor((high - this.z0) / this.cell));
    for (let row = from; row <= to; row++) {
      const z = this.z0 + (row + 0.5) * this.cell;
      const cuts: number[] = [];
      for (const ring of rings) {
        for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) {
          const [ax, az, bx, bz] = [ring[k], ring[k + 1], ring[i], ring[i + 1]] as [number, number, number, number];
          if (az > z !== bz > z) cuts.push(ax + ((z - az) / (bz - az)) * (bx - ax));
        }
      }
      cuts.sort((a, b) => a - b);
      for (let n = 0; n + 1 < cuts.length; n += 2) {
        const [a, b] = [cuts[n] as number, cuts[n + 1] as number];
        for (let col = Math.max(0, Math.ceil((a - this.x0) / this.cell - 0.5)); col < this.w && this.x0 + (col + 0.5) * this.cell <= b; col++) act(row * this.w + col);
      }
    }
  }

  /** Every square whose middle is within `half` of a line. */
  strip(pts: readonly number[], half: number, act: (i: number) => void): void {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [ax, az, bx, bz] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]] as [number, number, number, number];
      const long2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      const cols = [Math.min(ax, bx) - half, Math.max(ax, bx) + half].map((v) => Math.floor((v - this.x0) / this.cell)) as [number, number];
      const rows = [Math.min(az, bz) - half, Math.max(az, bz) + half].map((v) => Math.floor((v - this.z0) / this.cell)) as [number, number];
      for (let row = Math.max(0, rows[0]); row <= Math.min(this.h - 1, rows[1]); row++) {
        for (let col = Math.max(0, cols[0]); col <= Math.min(this.w - 1, cols[1]); col++) {
          const [x, z] = [this.x0 + (col + 0.5) * this.cell, this.z0 + (row + 0.5) * this.cell];
          const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long2));
          if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) <= half) act(row * this.w + col);
        }
      }
    }
  }

  /** Metres from each square to the nearest of those that `is` says. */
  awayFrom(is: (i: number) => boolean): Float32Array {
    const { w, h, cell } = this;
    const far = new Float32Array(w * h);
    for (let i = 0; i < far.length; i++) far[i] = is(i) ? 0 : FAR;
    const [side, slant] = [cell, cell * Math.SQRT2];
    const look = (i: number, k: number, step: number): void => {
      const v = (far[k] as number) + step;
      if (v < (far[i] as number)) far[i] = v;
    };
    for (let row = 0; row < h; row++) {
      for (let col = 0; col < w; col++) {
        const i = row * w + col;
        if (col > 0) look(i, i - 1, side);
        if (row === 0) continue;
        look(i, i - w, side);
        if (col > 0) look(i, i - w - 1, slant);
        if (col + 1 < w) look(i, i - w + 1, slant);
      }
    }
    for (let row = h - 1; row >= 0; row--) {
      for (let col = w - 1; col >= 0; col--) {
        const i = row * w + col;
        if (col + 1 < w) look(i, i + 1, side);
        if (row + 1 >= h) continue;
        look(i, i + w, side);
        if (col + 1 < w) look(i, i + w + 1, slant);
        if (col > 0) look(i, i + w - 1, slant);
      }
    }
    return far;
  }

  /** The cheapest way over free squares from one to any that `isEnd` says, `costOf` being the price of a metre there. Null where there is none. */
  route(from: number, isEnd: (i: number) => boolean, costOf: (i: number) => number): number[] | null {
    const { w, h, cell, free } = this;
    const spent = new Float32Array(w * h).fill(Infinity);
    const came = new Int32Array(w * h).fill(-1);
    // Squares by what it costs to get to them, in buckets of a metre.
    const buckets: number[][] = [[from]];
    spent[from] = 0;
    for (let b = 0; b < buckets.length; b++) {
      const list = buckets[b];
      for (let n = 0; list !== undefined && n < list.length; n++) {
        const i = list[n] as number;
        const now = spent[i] as number;
        if (Math.floor(now) !== b) continue;
        if (isEnd(i)) {
          const way: number[] = [];
          for (let k = i; k >= 0; k = came[k] as number) way.push(k);
          return way.reverse();
        }
        const [col, row] = [i % w, Math.floor(i / w)];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if ((dr === 0 && dc === 0) || col + dc < 0 || col + dc >= w || row + dr < 0 || row + dr >= h) continue;
            const k = (row + dr) * w + col + dc;
            if (free[k] === 0 && !isEnd(k)) continue;
            const next = now + (dr !== 0 && dc !== 0 ? Math.SQRT2 : 1) * cell * costOf(k);
            if (next >= (spent[k] as number)) continue;
            spent[k] = next;
            came[k] = i;
            const at = Math.floor(next);
            const bucket = buckets[at];
            if (bucket) bucket.push(k);
            else buckets[at] = [k];
          }
        }
      }
    }
    return null;
  }
}
