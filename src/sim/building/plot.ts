import { type Seg, type Shape } from '../../core/planar.ts';
import { clipLine } from './cut.ts';
import { groundOf } from './room.ts';

/**
 * A piece of floor that is to be cut into rooms, as whoever cuts it sees it: `p` goes along its front, where one comes
 * in, and `q` from there into it. It is laid out in squares, so that many ways of cutting can be tried quickly. The
 * lines that come of it follow the true shape.
 */

/** A box of a way of cutting. Later boxes lie over earlier ones, and boxes with the same `room` are one. */
export interface Rect {
  room: string;
  use: string;
  box: readonly [p0: number, q0: number, p1: number, q1: number];
  entry?: boolean;
}

/** Metres along the side of a square: for a home, and for a block that is still to be cut into homes. */
const [FINE, COARSE] = [0.25, 0.5];
/** What the squares outside are: nothing, or somewhere that people come from. */
const [OUT, WAY] = [255, 254] as const;
/** Squares of wall that a door needs with what is left beside it. */
const DOOR_SQUARES = 6;
/** Squares that somebody needs to pass between two walls. */
const PASS = 5;
/** Metres of wall that a door between two rooms needs, by the coarse count of squares. */
export const DOOR_RUN = 1.5;

/**
 * A pane: its two ends on the line of the outside. Where several floors are cut alike, on which of them it is there, one
 * bit for each, and how many floors that is about.
 */
export type Pane = readonly [ax: number, az: number, bx: number, bz: number, on?: number, of?: number];

/** What came of one way of cutting, for each room. */
export interface Measured {
  rooms: { room: string; use: string; entry: boolean }[];
  /** Square metres, metres of glass, the largest square that fits, and how much of the box around it is filled. */
  size: number[];
  glass: number[];
  square: number[];
  filled: number[];
  /** Metres that lie apart from the most of the room. */
  loose: number[];
  /** The longest straight wall between two rooms, `a * rooms + b`, and to where people come from. Worked out when first asked for. */
  readonly shared: Float64Array;
  readonly front: number[];
  /** Which room each square belongs to, or 255. */
  labels: Uint8Array;
}

/** The walls of a shape, turned: p and q of both ends of each. */
function wallsAlong(shape: Shape, c: number, s: number): Float64Array {
  const out = new Float64Array(shape.reduce((n, ring) => n + ring.length * 2, 0));
  let n = 0;
  for (const ring of shape) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2, n += 4) {
      out[n] = (ring[j] as number) * c + (ring[j + 1] as number) * s;
      out[n + 1] = (ring[j + 1] as number) * c - (ring[j] as number) * s;
      out[n + 2] = (ring[i] as number) * c + (ring[i + 1] as number) * s;
      out[n + 3] = (ring[i + 1] as number) * c - (ring[i] as number) * s;
    }
  }
  return out;
}
/** Where a straight line crosses them, in order: along q at one p (`across` is 0), or along p at one q (1). Between the first and the second one is inside. */
function cutsAt(walls: Float64Array, at: number, across: 0 | 1): number[] {
  const out: number[] = [];
  for (let i = 0; i < walls.length; i += 4) {
    const a = walls[i + across] as number;
    const b = walls[i + 2 + across] as number;
    if (a > at === b > at) continue;
    const from = walls[i + 1 - across] as number;
    out.push(from + ((at - a) / (b - a)) * ((walls[i + 3 - across] as number) - from));
  }
  return out.length > 2 ? out.sort((a, b) => a - b) : out.length === 2 && (out[0] as number) > (out[1] as number) ? [out[1] as number, out[0] as number] : out;
}

export class Plot {
  readonly shape: Shape;
  private readonly turn: number;
  private readonly isWay: ((x: number, z: number) => boolean) | null;
  readonly size: number;
  /** How wide and how deep. */
  readonly wide: number;
  readonly deep: number;
  /** Where along the front people can come in. */
  readonly from: number;
  readonly to: number;
  /** Metres of front along which people can come in. Nought where there is no way in at all. */
  readonly way: number;
  /** How far in the front lies, where the shape goes on beside it. */
  readonly step: number;
  private readonly c: number;
  private readonly s: number;
  private readonly x0: number;
  private readonly z0: number;
  /** Room to count in, used again for every way of cutting. */
  private readonly spare: { grown: Uint8Array; runs: Runs };
  /** For which way of cutting the last of that is. */
  private sparedFor: Uint8Array | null = null;
  private readonly cell: number;
  private readonly rough: boolean;
  readonly cols: number;
  readonly rows: number;
  private readonly base: Uint8Array;
  private readonly glass: { i: number; long: number }[] = [];
  /** The squares that are no floor. */
  private readonly taken: number[] = [];
  /** The squares that people come from. */
  private readonly ways: number[] = [];
  private on = 0;
  private of = 1;
  /** Stretches with glass, along p and along q: no wall should end there. */
  readonly panesP: [number, number, side: number][] = [];
  readonly panesQ: [number, number, side: number][] = [];

  /** Where its walls turn a corner, along p and along q: rooms that end there have no bites out of them. */
  readonly turnsP: number[] = [];
  readonly turnsQ: number[] = [];
  /** Every corner of it. */
  readonly corners: [p: number, q: number][] = [];

  /** `isWay` says where people come from, or is null when nobody asks for that. */
  constructor(shape: Shape, turn: number, isWay: ((x: number, z: number) => boolean) | null, panes: readonly Pane[], rough = false, solid: (x: number, z: number) => boolean = () => false) {
    this.shape = shape;
    [this.turn, this.isWay] = [turn, isWay];
    this.rough = rough;
    this.cell = rough ? COARSE : FINE;
    this.size = groundOf(shape).size;
    let best: { c: number; s: number; from: number; to: number; at: number; box: [number, number, number, number]; long: number } | null = null;
    const g = groundOf(shape);
    for (let quarter = 0; quarter < 4; quarter++) {
      const way = turn + (quarter * Math.PI) / 2;
      const [c, s] = [Math.cos(way), Math.sin(way)];
      const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const ring of shape) {
        for (let i = 0; i < ring.length; i += 2) {
          const p = (ring[i] as number) * c + (ring[i + 1] as number) * s;
          const q = (ring[i + 1] as number) * c - (ring[i] as number) * s;
          box[0] = Math.min(box[0], p);
          box[1] = Math.min(box[1], q);
          box[2] = Math.max(box[2], p);
          box[3] = Math.max(box[3], q);
        }
      }
      // The longest straight stretch along which one can come in from less `q` to more.
      const runs = new Map<number, [from: number, to: number, last: number]>();
      const done: [at: number, from: number, to: number][] = [];
      const step = this.cell;
      const walls = isWay ? wallsAlong(shape, c, s) : null;
      if (isWay && walls) for (let p = box[0] + step / 2; p < box[2]; p += step) {
        const cuts = cutsAt(walls, p, 0);
        let k = 0;
        let here = false;
        for (let q = box[1] - step / 2; q < box[3]; q += step) {
          const outside = !here;
          while (k < cuts.length && (cuts[k] as number) <= q + step) k++;
          here = k % 2 === 1;
          if (!outside || !here || !isWay(p * c - q * s, p * s + q * c)) continue;
          const row = Math.round((q - box[1]) / step);
          const had = runs.get(row);
          if (had && p - had[2] < step * 1.5) {
            had[1] = p + step / 2;
            had[2] = p;
          } else {
            if (had) done.push([box[1] + row * step, had[0], had[1]]);
            runs.set(row, [p - step / 2, p + step / 2, p]);
          }
        }
      }
      for (const [row, r] of runs) done.push([box[1] + row * step, r[0], r[1]]);
      for (const [at, from, to] of done) {
        const long = to - from;
        if (best === null || long > best.long + 0.3) best = { c, s, from, to, at, box, long };
      }
      if (quarter === 0 && best === null) best = { c, s, from: box[0], to: box[2], at: box[1], box, long: 0 };
    }
    const { c, s, from, to, at, box, long } = best as NonNullable<typeof best>;
    this.way = long;
    [this.c, this.s, this.x0, this.z0] = [c, s, box[0], box[1]];
    [this.wide, this.deep] = [box[2] - box[0], box[3] - box[1]];
    [this.from, this.to, this.step] = [Math.max(0, from - box[0]), Math.min(this.wide, to - box[0]), Math.max(0, at - box[1])];
    this.cols = Math.ceil(this.wide / this.cell - 0.01) + 2;
    this.rows = Math.ceil(this.deep / this.cell - 0.01) + 2;
    this.base = new Uint8Array(this.cols * this.rows).fill(OUT);
    this.spare = { grown: new Uint8Array(this.base.length), runs: new Runs(this.base.length) };
    const walls = wallsAlong(shape, c, s);
    for (let r = 0; r < this.rows; r++) {
      const v = (r - 0.5) * this.cell + this.z0;
      const cuts = cutsAt(walls, v, 1);
      let n = 0;
      for (let k = 0; k < this.cols; k++) {
        const u = (k - 0.5) * this.cell + this.x0;
        while (n < cuts.length && (cuts[n] as number) <= u) n++;
        const x = u * this.c - v * this.s;
        const z = u * this.s + v * this.c;
        this.base[r * this.cols + k] = n % 2 === 1 && !solid(x, z) ? 0 : isWay?.(x, z) ? WAY : OUT;
      }
    }
    for (let i = 0; i < this.base.length; i++) {
      if (this.base[i] === WAY) this.ways.push(i);
      if (this.base[i] !== 0) this.taken.push(i);
    }
    for (const ring of shape) {
      for (let i = 0; i < ring.length; i += 2) {
        const [p, q] = this.toOwn(ring[i] as number, ring[i + 1] as number);
        this.corners.push([p, q]);
        if (p > 1 && p < this.wide - 1) this.turnsP.push(p);
        if (q > 1 && q < this.deep - 1) this.turnsQ.push(q);
      }
    }
    for (const [ax, az, bx, bz, on = 1, of = 1] of panes) {
      const long = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(long / this.cell));
      const [nx, nz] = [(bz - az) / long, -(bx - ax) / long];
      const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
      const way = g.has(mx + nx * 0.2, mz + nz * 0.2) ? 1 : g.has(mx - nx * 0.2, mz - nz * 0.2) ? -1 : 0;
      if (way === 0) continue;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        // Along a wall that is a little slanted the squares begin further in.
        for (const deep of rough ? [0.2, 0.5] : [0.2]) {
          const square = this.squareAt(ax + (bx - ax) * t + nx * way * deep, az + (bz - az) * t + nz * way * deep);
          if (square < 0 || this.base[square] !== 0) continue;
          let share = 0;
          for (let bit = 0; bit < of; bit++) share += (on >> bit) & 1;
          this.glass.push({ i: square, long: ((long / n) * share) / of });
          this.on |= on;
          this.of = Math.max(this.of, of);
          break;
        }
      }
      const [a, b, m] = [this.toOwn(ax, az), this.toOwn(bx, bz), this.toOwn(mx, mz)];
      if (Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1])) this.panesP.push([Math.min(a[0], b[0]), Math.max(a[0], b[0]), m[1]]);
      else this.panesQ.push([Math.min(a[1], b[1]), Math.max(a[1], b[1]), m[0]]);
    }
  }

  /** A part of it, to be cut on: the same way in, no glass. */
  like(part: Shape, rough = true): Plot {
    return new Plot(part, this.turn, this.isWay, [], rough);
  }

  toOwn(x: number, z: number): [p: number, q: number] {
    return [x * this.c + z * this.s - this.x0, z * this.c - x * this.s - this.z0];
  }

  fromOwn(p: number, q: number): [x: number, z: number] {
    const [u, v] = [p + this.x0, q + this.z0];
    return [u * this.c - v * this.s, u * this.s + v * this.c];
  }

  /** The place in the list of the room that a spot of the world is in, or -1. */
  roomAt({ labels }: Measured, x: number, z: number): number {
    const i = this.squareAt(x, z);
    const label = i < 0 ? OUT : (labels[i] as number);
    return label >= WAY ? -1 : label;
  }

  /** Whether a spot, in its own way of counting, is part of it. */
  holds(p: number, q: number): boolean {
    const [k, r] = [Math.floor(p / this.cell) + 1, Math.floor(q / this.cell) + 1];
    return k >= 0 && r >= 0 && k < this.cols && r < this.rows && this.base[r * this.cols + k] === 0;
  }

  /** Square metres of a room that lie apart from the most of it, by ways that somebody could squeeze through. */
  cutOff({ labels }: Measured, own: number): number {
    const { cols, cell, rough } = this;
    const body = (i: number): boolean => {
      if (labels[i] !== own) return false;
      return rough || (labels[i - 1] === own && labels[i + 1] === own && labels[i - cols] === own && labels[i + cols] === own);
    };
    const seen = new Uint8Array(labels.length);
    let [most, all] = [0, 0];
    for (let from = 0; from < labels.length; from++) {
      if (seen[from] || !body(from)) continue;
      const list = [from];
      seen[from] = 1;
      for (const i of list) for (const j of [i - 1, i + 1, i - cols, i + cols]) if (!seen[j] && body(j)) {
        seen[j] = 1;
        list.push(j);
      }
      all += list.length;
      most = Math.max(most, list.length);
    }
    return (all - most) * cell * cell;
  }

  /** Square metres of it that lie in a box. */
  within([p0, q0, p1, q1]: Rect['box']): number {
    const from = (v: number): number => Math.max(1, Math.round(v / this.cell) + 1);
    let n = 0;
    for (let r = from(q0); r <= Math.min(this.rows - 1, Math.round(q1 / this.cell)); r++) for (let k = from(p0); k <= Math.min(this.cols - 1, Math.round(p1 / this.cell)); k++) if (this.base[r * this.cols + k] === 0) n++;
    return n * this.cell * this.cell;
  }

  private squareAt(x: number, z: number): number {
    const [p, q] = this.toOwn(x, z);
    const [k, r] = [Math.floor(p / this.cell) + 1, Math.floor(q / this.cell) + 1];
    return k < 0 || r < 0 || k >= this.cols || r >= this.rows ? -1 : r * this.cols + k;
  }

  /** The share of the floors cut like this that have some glass here. */
  get lit(): number {
    let floors = 0;
    for (let bit = 0; bit < this.of; bit++) floors += (this.on >> bit) & 1;
    return floors / this.of;
  }

  /** Metres of glass in the whole of it. */
  get light(): number {
    return this.glass.reduce((sum, g) => sum + g.long, 0);
  }

  /** The spot nearest to this one along p where no wall would end in a pane, no further off than `most`. */
  free(at: number, way: 'p' | 'q', near: number | null = null, most = 1): number {
    if (near !== null || most !== 1) return this.freeAt(at, way, near, most);
    const known = this.spots[way].get(at) ?? this.freeAt(at, way, near, most);
    this.spots[way].set(at, known);
    return known;
  }

  /** Free spots that were asked for before. */
  private readonly spots = { p: new Map<number, number>(), q: new Map<number, number>() };

  private freeAt(at: number, way: 'p' | 'q', near: number | null, most: number): number {
    // In line with a corner of the walls, or a sliver would be left beside it.
    const corner = nearestOf(way === 'p' ? this.turnsP : this.turnsQ, at, 0.45);
    if (corner !== undefined) return corner;
    const panes = way === 'p' ? this.panesP : this.panesQ;
    const ok = (v: number): boolean => {
      for (const [a, b, side] of panes) if (v > a - 0.12 && v < b + 0.12 && (near === null || Math.abs(side - near) < 1.5)) return false;
      return true;
    };
    if (ok(at)) return at;
    for (let off = 0.05; off <= most; off += 0.05) for (const v of [at - off, at + off]) if (ok(v)) return Math.round(v * 100) / 100;
    return at;
  }

  /** The squares whose middles a box holds: columns from the first up to the second, and rows. */
  private squaresOf(box: Rect['box']): [k0: number, k1: number, r0: number, r1: number] {
    const at = (v: number): number => Math.ceil(v / this.cell + 0.5);
    return [Math.max(1, at(box[0])), Math.min(this.cols - 1, at(box[2])), Math.max(1, at(box[1])), Math.min(this.rows - 1, at(box[3]))];
  }

  /** Two ways of cutting with the same name measure the same, though their lines may lie a little apart. */
  nameOf(rects: readonly Rect[]): string {
    let name = '';
    for (const r of rects) {
      const [k0, k1, r0, r1] = this.squaresOf(r.box);
      name += `${r.room} ${r.use} ${k0} ${k1} ${r0} ${r1}${r.entry ? '!' : ';'}`;
    }
    return name;
  }

  /** The room that each square is in, by the last box that holds its middle. */
  private paint(rects: readonly Rect[], names: Map<string, number>): Uint8Array {
    const { cols } = this;
    const labels = new Uint8Array(this.base.length).fill(OUT);
    for (const r of rects) {
      const label = names.get(r.room) as number;
      const [k0, k1, r0, r1] = this.squaresOf(r.box);
      for (let j = r0; j < r1; j++) for (let i = j * cols + k0, end = j * cols + k1; i < end; i++) labels[i] = label;
    }
    for (const i of this.taken) labels[i] = OUT;
    return labels;
  }

  measure(rects: readonly Rect[]): Measured {
    const { cols, rows, cell, rough } = this;
    const pass = rough ? 2 : PASS;
    const names = new Map<string, number>();
    const rooms: Measured['rooms'] = [];
    for (const r of rects) {
      const known = names.get(r.room);
      if (known === undefined) {
        names.set(r.room, rooms.length);
        rooms.push({ room: r.room, use: r.use, entry: r.entry ?? false });
      } else if (r.entry) (rooms[known] as { entry: boolean }).entry = true;
    }
    const n = rooms.length;
    const labels = this.paint(rects, names);
    const count = new Int32Array(n);
    const [square, loose] = [new Int32Array(n), new Array<number>(n).fill(0)];
    const box = new Int32Array(n * 4);
    for (let i = 0; i < n; i++) box[i * 4] = box[i * 4 + 1] = 1 << 20;
    const { grown, runs } = this.spare;
    this.sparedFor = labels;
    runs.begin();
    // This runs for every square of every try, so nothing in it makes a list, not even to set two things at once.
    for (let r = 1; r < rows; r++) {
      runs.row(r);
      // What was to the left, and above that.
      let own: number = OUT;
      let left = 0;
      let over: number = OUT;
      let above = 0;
      let from = 0;
      let widest = 0;
      // Where a stretch wide enough to pass began, or -1. Those hang together from row to row. A closet is reached into and not walked through.
      let wide = -1;
      const row = r * cols;
      for (let k = 0; k <= cols; k++) {
        const i = row + k;
        const next = k < cols ? (labels[i] as number) : OUT;
        if (next !== own) {
          if (own !== OUT) {
            // The end of a stretch of one room.
            if (wide >= 0) runs.add(own, wide, k - 1);
            wide = -1;
            const b = own * 4;
            count[own] = (count[own] as number) + k - from;
            if (from < (box[b] as number)) box[b] = from;
            if (r < (box[b + 1] as number)) box[b + 1] = r;
            if (k - 1 > (box[b + 2] as number)) box[b + 2] = k - 1;
            box[b + 3] = r;
            if (widest > (square[own] as number)) square[own] = widest;
          }
          own = next;
          left = 0;
          from = k;
          widest = 0;
        }
        if (k === cols) break;
        const up = labels[i - cols] as number;
        const upGrown = grown[i - cols] as number;
        let least = 0;
        if (own !== OUT) {
          if (left > 0 && up === own && over === own) {
            least = above;
            if (left < least) least = left;
            if (upGrown < least) least = upGrown;
          }
          least++;
          if (least > widest) widest = least;
          if (least >= pass) {
            if (wide < 0) wide = k;
          } else if (wide >= 0) {
            runs.add(own, wide, k - 1);
            wide = -1;
          }
        }
        grown[i] = least;
        left = least;
        over = up;
        above = upGrown;
      }
    }
    const most = new Int32Array(n);
    for (let run = 0; run < runs.length; run++) {
      const size = runs.size[run] as number;
      if (size === 0) continue;
      const own = runs.own[run] as number;
      const had = most[own] as number;
      const less = size < had ? size : had;
      // Behind a narrow way lies more than the squares say.
      if (less > 0) loose[own] = (loose[own] as number) + less * cell * cell + 0.42;
      if (size > had) most[own] = size;
    }
    const size = Array.from(count, (v) => v * cell * cell);
    const glass = new Array<number>(n).fill(0);
    for (const { i, long } of this.glass) if (labels[i] !== OUT) glass[labels[i] as number] = (glass[labels[i] as number] as number) + long;
    const filled = size.map((v, i) => v / Math.max(cell * cell, ((box[i * 4 + 2] as number) - (box[i * 4] as number) + 1) * ((box[i * 4 + 3] as number) - (box[i * 4 + 1] as number) + 1) * cell * cell));
    let walls: Pick<Measured, 'shared' | 'front'> | null = null;
    const wallsOf = (): Pick<Measured, 'shared' | 'front'> => (walls ??= this.wallsOf(labels, n));
    return {
      rooms,
      size,
      glass,
      square: Array.from(square, (v) => v * cell),
      filled,
      loose,
      labels,
      get shared() {
        return wallsOf().shared;
      },
      get front() {
        return wallsOf().front;
      },
    };
  }

  /** The walls between rooms that a door can be in. */
  private wallsOf(labels: Uint8Array, n: number): Pick<Measured, 'shared' | 'front'> {
    const { cols, rows, base, cell, rough } = this;
    const doorway = rough ? DOOR_SQUARES / 2 : DOOR_SQUARES;
    const shared = new Float64Array(n * n);
    const front = new Array<number>(n).fill(0);
    let ends = labels;
    if (this.ways.length > 0) {
      ends = labels.slice();
      for (const i of this.ways) ends[i] = WAY;
    }
    /** Whether somebody can stand before a door here: round about there is only this room, and no outer wall is near. */
    const stands = (i: number, own: number): boolean => {
      for (let y = -2; y <= 2; y++) {
        for (let x = -2; x <= 2; x++) {
          const there = i + y * cols + x;
          if (Math.abs(x) < 2 && Math.abs(y) < 2 ? labels[there] !== own : base[there] === OUT) return false;
        }
      }
      return true;
    };
    /** Notes a wall between two rooms that is so many squares long, if a door can be in it. */
    const note = (a: number, b: number, first: number, count: number, along: number, over: number): void => {
      if (a === OUT || b === OUT || a === b || count < doorway) return;
      const own = a === WAY ? b : a;
      const other = a === WAY || b === WAY ? -1 : b;
      const long = count * cell;
      if (other < 0 ? (front[own] as number) >= long : (shared[a * n + b] as number) >= long) return;
      if (rough) {
        if (other < 0) front[own] = long;
        else shared[a * n + b] = shared[b * n + a] = long;
        return;
      }
      for (let k = 2; k <= count - 4; k++) {
        const i = first + k * along;
        // The door's middle is between this square and the next: both must do.
        const ok = [i, i + along].every((j) => (a === WAY || stands(j - 2 * over, a)) && (b === WAY || stands(j + 3 * over, b)));
        if (!ok) continue;
        if (other < 0) front[own] = long;
        else shared[a * n + b] = shared[b * n + a] = long;
        return;
      }
    };
    for (const [outer, inner, along, over] of [[cols - 1, rows, cols, 1], [rows - 1, cols, 1, cols]] as const) {
      for (let o = 0; o < outer; o++) {
        let a: number = OUT;
        let b: number = OUT;
        let first = 0;
        let long = 0;
        for (let k = 0, i = o * over; k < inner; k++, i += along) {
          const p = ends[i] as number;
          const q = ends[i + over] as number;
          if (p === a && q === b) long++;
          else {
            if (long >= doorway && a !== b) note(a, b, first, long, along, over);
            a = p;
            b = q;
            first = i;
            long = 1;
          }
        }
        if (long >= doorway && a !== b) note(a, b, first, long, along, over);
      }
    }
    return { shared, front };
  }

  private readonly trees = new Map<string, HallTree>();

  /** Every way for a hall from a spot of the front, or from a spot inside: around whatever is in the way, with few turns. */
  halls(p: number, q: number | null = null): HallTree {
    const name = `${Math.round(p * 2)} ${q === null ? '' : Math.round(q * 2)}`;
    const known = this.trees.get(name) ?? new HallTree(this.cols, this.rows, (i) => this.base[i] === 0, p, q ?? this.step + HALL / 2 + 0.05);
    this.trees.set(name, known);
    return known;
  }

  /**
   * The parts of rooms that lie apart from the most of them, or behind a way too narrow to pass, each as a box with how
   * much wall it shares with other rooms. Whoever has `measured` them already need not have them painted again.
   */
  apart(rects: readonly Rect[], measured?: Measured): { room: string; box: [number, number, number, number]; size: number; beside: Map<string, number> }[] {
    const { cols } = this;
    const names = new Map<string, number>();
    for (const r of rects) if (!names.has(r.room)) names.set(r.room, names.size);
    const rooms = [...names.keys()];
    const labels = measured?.labels ?? this.paint(rects, names);
    const found = measured && this.sparedFor === measured.labels && !this.rough ? this.piecesIn(measured) : this.pieces(labels);
    return rooms.flatMap((room, own) =>
      found.filter((f) => f.own === own).sort((a, b) => b.count - a.count).slice(1).map(({ k0, r0, k1, r1 }) => {
        const beside = new Map<string, number>();
        let size = 0;
        const note = (i: number): void => {
          const other = labels[i] as number;
          if (other !== OUT && other !== own) beside.set(rooms[other] as string, (beside.get(rooms[other] as string) ?? 0) + this.cell);
        };
        for (let r = r0; r <= r1; r++) {
          for (let k = k0; k <= k1; k++) {
            const i = r * cols + k;
            if (labels[i] !== own) continue;
            size += this.cell * this.cell;
            for (const next of [i - 1, i + 1, i - cols, i + cols]) note(next);
          }
        }
        return { room, box: [(k0 - 1) * this.cell, (r0 - 1) * this.cell, k1 * this.cell, r1 * this.cell] as [number, number, number, number], size, beside };
      }),
    );
  }

  /** The pieces of rooms that somebody can move about in, in the order of their first squares. */
  private pieces(labels: Uint8Array): Piece[] {
    const { cols } = this;
    const grown = new Uint8Array(labels.length);
    for (let i = cols + 1; i < labels.length; i++) {
      const own = labels[i] as number;
      if (own !== OUT) grown[i] = Math.min(labels[i - 1] === own ? (grown[i - 1] as number) : 0, labels[i - cols] === own ? (grown[i - cols] as number) : 0, labels[i - cols - 1] === own ? (grown[i - cols - 1] as number) : 0) + 1;
    }
    const seen = new Uint8Array(labels.length);
    const found: Piece[] = [];
    for (let i = 0; i < labels.length; i++) {
      const own = labels[i] as number;
      if (own === OUT || seen[i] || (grown[i] as number) < PASS) continue;
      const piece: Piece = { own, count: 0, k0: cols, r0: this.rows, k1: 0, r1: 0 };
      const stack = [i];
      seen[i] = 1;
      while (stack.length > 0) {
        const at = stack.pop() as number;
        extend(piece, at % cols, (at / cols) | 0);
        for (const next of [at - 1, at + 1, at - cols, at + cols]) {
          if (labels[next] !== own || seen[next] || (grown[next] as number) < PASS) continue;
          seen[next] = 1;
          stack.push(next);
        }
      }
      found.push(piece);
    }
    return found;
  }

  /** The same from what was measured last, and only of rooms that are not in one piece. */
  private piecesIn({ loose }: Measured): Piece[] {
    const { runs } = this.spare;
    const found = new Map<number, Piece>();
    for (let run = 0; run < runs.length; run++) {
      const own = runs.own[run] as number;
      if (loose[own] === 0) continue;
      const root = runs.root(run);
      let piece = found.get(root);
      if (!piece) found.set(root, (piece = { own, count: 0, k0: this.cols, r0: this.rows, k1: 0, r1: 0 }));
      const [from, to, r] = [runs.from[run] as number, runs.to[run] as number, runs.rows[run] as number];
      piece.count += to - from - 1;
      extend(piece, from, r);
      extend(piece, to, r);
    }
    return [...found.values()];
  }

  /** The walls between rooms: only what is seen of the boxes, cut off where the shape ends. */
  lines(rects: readonly Rect[]): Seg[] {
    const { wide, deep } = this;
    const ends = (list: number[], most: number): number[] => [...new Set([-1, most + 1, ...list.filter((v) => v > -1 && v < most + 1)])].sort((a, b) => a - b);
    const ps = ends(rects.flatMap((r) => [r.box[0], r.box[2]]), wide);
    const qs = ends(rects.flatMap((r) => [r.box[1], r.box[3]]), deep);
    const top = (p: number, q: number): string => rects.findLast((r) => p > r.box[0] && p < r.box[2] && q > r.box[1] && q < r.box[3])?.room ?? '';
    const names = qs.slice(1).map((q, j) => ps.slice(1).map((p, i) => top((p + (ps[i] as number)) / 2, (q + (qs[j] as number)) / 2)));
    const out: Seg[] = [];
    const put = (p0: number, q0: number, p1: number, q1: number): void => void out.push(...clipLine(this.shape, ...this.fromOwn(p0, q0), ...this.fromOwn(p1, q1)));
    for (let i = 1; i + 1 < ps.length; i++) {
      for (let j = 0, from = -1; j < qs.length; j++) {
        const wall = j + 1 < qs.length && names[j]?.[i - 1] !== names[j]?.[i];
        if (wall && from < 0) from = j;
        if (!wall && from >= 0) {
          put(ps[i] as number, qs[from] as number, ps[i] as number, qs[j] as number);
          from = -1;
        }
      }
    }
    for (let j = 1; j + 1 < qs.length; j++) {
      for (let i = 0, from = -1; i < ps.length; i++) {
        const wall = i + 1 < ps.length && names[j - 1]?.[i] !== names[j]?.[i];
        if (wall && from < 0) from = i;
        if (!wall && from >= 0) {
          put(ps[from] as number, qs[j] as number, ps[i] as number, qs[j] as number);
          from = -1;
        }
      }
    }
    return out;
  }

  /** The box that a spot is in. */
  rectAt(rects: readonly Rect[], x: number, z: number): Rect | undefined {
    const [p, q] = this.toOwn(x, z);
    return rects.findLast((r) => p >= r.box[0] && p <= r.box[2] && q >= r.box[1] && q <= r.box[3]);
  }
}

/** What hangs together of a room, and the box around it. */
interface Piece {
  own: number;
  count: number;
  k0: number;
  r0: number;
  k1: number;
  r1: number;
}

/** One more square, with those that it is the corner of. */
function extend(piece: Piece, k: number, r: number): void {
  piece.count++;
  if (k - PASS + 1 < piece.k0) piece.k0 = k - PASS + 1;
  if (r - PASS + 1 < piece.r0) piece.r0 = r - PASS + 1;
  if (k > piece.k1) piece.k1 = k;
  if (r > piece.r1) piece.r1 = r;
}

/** The one of these that is nearest to a spot, and nearer than that. */
export function nearestOf(list: readonly number[], at: number, within: number, fits?: (v: number) => boolean): number | undefined {
  let [best, off]: [number | undefined, number] = [undefined, within];
  for (const v of list) {
    const far = Math.abs(v - at);
    if (far < off && (!fits || fits(v))) [best, off] = [v, far];
  }
  return best;
}

/** Stretches of squares side by side in one room, and which of them hang together over the rows. */
class Runs {
  length = 0;
  readonly own: Uint8Array;
  readonly from: Int32Array;
  readonly to: Int32Array;
  readonly rows: Int32Array;
  /** Squares in all that hang together, noted at the first stretch of them, and 0 at all others. */
  readonly size: Int32Array;
  private readonly tree: Int32Array;
  private now = 0;
  /** Where the stretches of the row above begin, and those of this one. */
  private before = 0;
  private here = 0;

  constructor(most: number) {
    this.own = new Uint8Array(most);
    [this.from, this.to, this.rows, this.size, this.tree] = [new Int32Array(most), new Int32Array(most), new Int32Array(most), new Int32Array(most), new Int32Array(most)];
  }

  begin(): void {
    this.length = this.before = this.here = 0;
    this.now = 0;
  }

  /** What is added from here on lies in this row, which is the one below the last. */
  row(r: number): void {
    this.now = r;
    this.before = this.here;
    this.here = this.length;
  }

  add(own: number, from: number, to: number): void {
    const run = this.length++;
    this.own[run] = own;
    this.from[run] = from;
    this.to[run] = to;
    this.rows[run] = this.now;
    this.tree[run] = run;
    this.size[run] = to - from + 1;
    let root = run;
    for (let up = this.before; up < this.here; up++) {
      if (this.own[up] !== own || (this.to[up] as number) < from || (this.from[up] as number) > to) continue;
      const other = this.root(up);
      if (other === root) continue;
      // The lower number is the root of both.
      const low = other < root ? other : root;
      const high = other < root ? root : other;
      this.tree[high] = low;
      this.size[low] = (this.size[low] as number) + (this.size[high] as number);
      this.size[high] = 0;
      root = low;
    }
  }

  root(run: number): number {
    const { tree } = this;
    let at = run;
    while (tree[at] !== at) {
      const up = tree[at] as number;
      tree[at] = tree[up] as number;
      at = up;
    }
    return at;
  }
}

/** How wide a hall is, by the middles of its walls. */
export const HALL = 1.4;
const TURN = 6;

/** Ways from one spot over the squares of a plot, in straight legs. */
class HallTree {
  private readonly from: Int32Array;
  private readonly cols: number;
  private readonly holds: (i: number) => boolean;
  /** Squares that a way leads to, and how long it is in squares. */
  readonly ends: { i: number; long: number }[] = [];

  constructor(cols: number, rows: number, holds: (i: number) => boolean, p: number, q: number) {
    this.cols = cols;
    this.holds = holds;
    const n = cols * rows;
    const free = new Uint8Array(n);
    // The middle of a hall keeps this many squares from every wall.
    const keep = 2;
    for (let r = keep; r < rows - keep; r++) {
      for (let k = keep; k < cols - keep; k++) {
        let ok = 1;
        for (let y = -keep; y <= keep && ok; y++) for (let x = -keep; x <= keep; x++) if (!holds((r + y) * cols + k + x)) ok = 0;
        free[r * cols + k] = ok;
      }
    }
    // One state for each square and the way one came into it: 0 along p, 1 along q.
    this.from = new Int32Array(n * 2).fill(-2);
    const cost = new Float64Array(n * 2).fill(Infinity);
    let start = -1;
    let off = 9;
    for (let i = 0; i < n; i++) {
      if (!free[i]) continue;
      const far = Math.hypot(((i % cols) - 0.5) * FINE - p, (((i / cols) | 0) - 0.5) * FINE - q);
      if (far < off) [start, off] = [i, far];
    }
    if (start < 0 || off > 1.2) return;
    const buckets: number[][] = [[start * 2 + 1]];
    cost[start * 2 + 1] = 0;
    this.from[start * 2 + 1] = -1;
    for (let c = 0; c < buckets.length; c++) {
      for (const s of buckets[c] ?? []) {
        if (cost[s] !== c) continue;
        const [i, way] = [s >> 1, s & 1];
        for (const [step, into] of [[1, 0], [-1, 0], [cols, 1], [-cols, 1]] as const) {
          const next = i + step;
          if (!free[next]) continue;
          const to = next * 2 + into;
          const now = c + 1 + (into === way ? 0 : TURN);
          if (now >= (cost[to] as number)) continue;
          cost[to] = now;
          this.from[to] = s;
          (buckets[now] ??= []).push(to);
        }
      }
      buckets[c] ??= [];
    }
    for (let i = 0; i < n; i++) {
      const long = Math.min(cost[i * 2] as number, cost[i * 2 + 1] as number);
      if (long < Infinity) this.ends.push({ i: (cost[i * 2] as number) <= (cost[i * 2 + 1] as number) ? i * 2 : i * 2 + 1, long });
    }
  }

  /** How far one of the ends is from a spot, in metres. */
  off(end: number, p: number, q: number): number {
    return Math.hypot((((end >> 1) % this.cols) - 0.5) * FINE - p, ((((end >> 1) / this.cols) | 0) - 0.5) * FINE - q);
  }

  /** No strip too narrow for anything is left between a hall and a wall beside it. */
  private widened(box: [number, number, number, number]): [number, number, number, number] {
    const out = [...box] as [number, number, number, number];
    const square = (p: number, q: number): number => (Math.floor(q / FINE) + 1) * this.cols + Math.floor(p / FINE) + 1;
    for (const side of [0, 1, 2, 3] as const) {
      const [across, way] = [side % 2, side < 2 ? -1 : 1];
      const [from, to] = [box[1 - across] as number, box[3 - across] as number];
      for (let d = 1; d <= 4; d++) {
        const at = box[side] + way * (d - 0.5) * FINE;
        let any = false;
        for (let t = from + FINE / 2; t < to && !any; t += FINE) any = at > 0 && t > 0 && this.holds(square(...(across === 0 ? ([at, t] as const) : ([t, at] as const))));
        if (any) continue;
        out[side] = box[side] + way * (d - 1 + 0.6) * FINE;
        break;
      }
    }
    return out;
  }

  private readonly known = new Map<number, [p0: number, q0: number, p1: number, q1: number][]>();

  /** The legs of the way to one of its ends, as boxes: the same list each time. */
  legs(end: number): readonly [p0: number, q0: number, p1: number, q1: number][] {
    const known = this.known.get(end) ?? this.legsTo(end);
    this.known.set(end, known);
    return known;
  }

  private legsTo(end: number): [p0: number, q0: number, p1: number, q1: number][] {
    const spot = (s: number): [number, number] => [(((s >> 1) % this.cols) - 0.5) * FINE, ((((s >> 1) / this.cols) | 0) - 0.5) * FINE];
    const out: [number, number, number, number][] = [];
    const half = HALL / 2;
    let [first, last] = [end, end];
    const put = (): void => {
      const [a, b] = [spot(first), spot(last)];
      out.push(this.widened([Math.min(a[0], b[0]) - half, Math.min(a[1], b[1]) - half, Math.max(a[0], b[0]) + half, Math.max(a[1], b[1]) + half]));
    };
    for (let s = end; ; ) {
      const before = this.from[s] as number;
      if (before < 0) break;
      const [a, b, c] = [spot(first), spot(last), spot(before)];
      // A corner: the leg ends here, and the next begins here.
      if (!(Math.abs(a[0] - c[0]) < 1e-9 && Math.abs(b[0] - c[0]) < 1e-9) && !(Math.abs(a[1] - c[1]) < 1e-9 && Math.abs(b[1] - c[1]) < 1e-9)) {
        put();
        first = last;
      }
      last = before;
      s = before;
    }
    put();
    return out;
  }
}
