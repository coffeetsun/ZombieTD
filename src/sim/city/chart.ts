import { runAll, type Steps } from '../../core/steps.ts';
import { JOIN, STEP } from './levels.ts';
import type { WalkMap } from './walk.ts';

/** The person's own room, in centimetres from the middle of a square. */
export const PASSES = 30;
/** Blocks of this many squares a side. */
export const BLOCK = 8;

/**
 * The walk map seen from further away: in each block of 4 by 4 m, on each level, the pieces of ground that hang
 * together. Two pieces side by side with a way between them are linked, so whatever can be walked can be walked here.
 */
export class Chart {
  /** For each square its piece within its block, from 1; 0 where nobody can stand. The second is for decks. */
  readonly label: readonly [Uint8Array, Uint8Array];
  /** Blocks across, and blocks on one level. */
  readonly across: number;
  readonly blocks: number;
  /** The number of the first piece of each block, first all of the ground, then all of the decks. */
  readonly start: Int32Array;
  count = 0;
  /** For each piece the block it is in, with `blocks` added on a deck, and the square that stands for it. */
  readonly blockOf: number[] = [];
  readonly heart: number[] = [];
  private readonly squares: number[] = [];
  private region = new Int32Array(0);
  /** Of each region of linked pieces, how many squares it has and the first of its pieces. */
  readonly size: number[] = [];
  readonly first: number[] = [];
  largest = 0;
  readonly map: WalkMap;

  constructor(map: WalkMap) {
    this.map = map;
    this.label = [new Uint8Array(map.clear.length), new Uint8Array(map.decks ? map.clear.length : 0)];
    this.across = Math.ceil(map.width / BLOCK);
    this.blocks = this.across * Math.ceil(map.height / BLOCK);
    this.start = new Int32Array(this.blocks * 2 + 1);
  }

  *steps(): Steps<void> {
    const total = this.blocks * 2;
    for (const level of [0, 1] as const) {
      for (let b = 0; b < this.blocks; b++) {
        if (b % 500 === 0) yield { done: level * this.blocks + b, total };
        this.start[level * this.blocks + b] = this.count;
        if (level === 0 || this.map.decks) this.split(b, level);
      }
    }
    this.start[total] = this.count;
    yield { done: total, total };
    yield* this.join(total);
  }

  /** Finds the pieces of one block. */
  private split(b: number, level: 0 | 1): void {
    const { width, height, clear: ground, decks, cost: price } = this.map;
    const clear = level === 1 && decks ? decks.clear : ground;
    const cost = level === 1 && decks ? decks.cost : price;
    const label = this.label[level];
    const [c0, r0] = [(b % this.across) * BLOCK, Math.floor(b / this.across) * BLOCK];
    const [c1, r1] = [Math.min(width, c0 + BLOCK), Math.min(height, r0 + BLOCK)];
    let free = 0;
    for (let r = r0; r < r1; r++) for (let i = r * width + c0; i < r * width + c1; i++) if ((clear[i] as number) >= PASSES) free++;
    if (free === 0) return;
    if (level === 0 && free === (c1 - c0) * (r1 - r0)) return this.whole(b, c0, r0, c1, r1, free);
    let name = 0;
    for (let r = r0; r < r1; r++) {
      for (let c = c0; c < c1; c++) {
        const seed = r * width + c;
        if ((clear[seed] as number) < PASSES || label[seed] !== 0) continue;
        name++;
        let tail = 1;
        QUEUE[0] = seed;
        label[seed] = name;
        let [sumC, sumR] = [0, 0];
        for (let head = 0; head < tail; head++) {
          const i = QUEUE[head] as number;
          const col = i % width;
          const row = (i - col) / width;
          sumC += col;
          sumR += row;
          for (let k = 0; k < 4; k++) {
            if (k === 0 ? col === c0 : k === 1 ? col === c1 - 1 : k === 2 ? row === r0 : row === r1 - 1) continue;
            const next = k === 0 ? i - 1 : k === 1 ? i + 1 : k === 2 ? i - width : i + width;
            if (label[next] !== 0 || (clear[next] as number) < PASSES || (level === 1 && !this.level(i, next))) continue;
            label[next] = name;
            QUEUE[tail++] = next;
          }
        }
        // The square that stands for it is easy to walk on and near its middle.
        let [heart, least] = [seed, Infinity];
        for (let n = 0; n < tail; n++) {
          const i = QUEUE[n] as number;
          const col = i % width;
          const off = (col - sumC / tail) ** 2 + ((i - col) / width - sumR / tail) ** 2;
          const say = (cost[i] as number) + off * 0.6;
          if (say < least) [heart, least] = [i, say];
        }
        this.blockOf.push(level * this.blocks + b);
        this.heart.push(heart);
        this.squares.push(tail);
        this.count++;
      }
    }
  }

  /** Most blocks are open ground and need no looking. */
  private whole(b: number, c0: number, r0: number, c1: number, r1: number, squares: number): void {
    const { width, cost } = this.map;
    const [col, row] = [(c0 + c1) >> 1, (r0 + r1) >> 1];
    let [heart, least] = [row * width + col, (cost[row * width + col] as number)];
    for (let r = r0; r < r1; r++) {
      this.label[0].fill(1, r * width + c0, r * width + c1);
      for (let c = c0; c < c1; c++) {
        const price = cost[r * width + c] as number;
        if (price >= least) continue;
        const say = price + ((c - col) ** 2 + (r - row) ** 2) * 0.6;
        if (say < least) [heart, least] = [r * width + c, say];
      }
    }
    this.blockOf.push(b);
    this.heart.push(heart);
    this.squares.push(squares);
    this.count++;
  }

  /** Whether two squares of a deck are at about the same height. */
  level(a: number, b: number): boolean {
    const high = this.map.decks?.high;
    return high !== undefined && Math.abs((high[a] as number) - (high[b] as number)) <= STEP;
  }

  /** Finds which pieces hang together. */
  private *join(total: number): Steps<void> {
    this.region = new Int32Array(this.count).fill(-1);
    const queue = new Int32Array(this.count);
    let looked = 0;
    for (let start = 0; start < this.count; start++) {
      if (this.region[start] !== -1) continue;
      const id = this.size.length;
      let [tail, squares] = [1, 0];
      queue[0] = start;
      this.region[start] = id;
      for (let head = 0; head < tail; head++) {
        if (looked++ % 1500 === 1499) yield { done: total, total };
        const piece = queue[head] as number;
        squares += this.squares[piece] as number;
        this.links(piece, false, (next) => {
          if (this.region[next] !== -1) return;
          this.region[next] = id;
          queue[tail++] = next;
        });
      }
      this.size.push(squares);
      this.first.push(start);
      if (squares > (this.size[this.largest] as number)) this.largest = id;
    }
  }

  /** The piece that a square belongs to, or -1. */
  pieceAt(i: number, level: 0 | 1): number {
    const name = this.label[level][i];
    if (!name) return -1;
    const { width } = this.map;
    const col = i % width;
    const b = Math.floor((i - col) / width / BLOCK) * this.across + Math.floor(col / BLOCK);
    return (this.start[level * this.blocks + b] as number) + name - 1;
  }

  levelOf(piece: number): 0 | 1 {
    return (this.blockOf[piece] as number) >= this.blocks ? 1 : 0;
  }

  regionOf(piece: number): number {
    return this.region[piece] as number;
  }

  regionAt(i: number, level: 0 | 1): number {
    const piece = this.pieceAt(i, level);
    return piece < 0 ? -1 : (this.region[piece] as number);
  }

  /** Every square of the ground in a region. */
  *squaresOf(region: number, each: (i: number) => void): Steps<void> {
    const { width, height } = this.map;
    const label = this.label[0];
    const total = this.start[this.blocks] as number;
    for (let piece = 0; piece < total; piece++) {
      if (piece % 1000 === 999) yield { done: piece, total };
      if (this.region[piece] !== region) continue;
      const b = this.blockOf[piece] as number;
      const name = piece - (this.start[b] as number) + 1;
      const [c0, r0] = [(b % this.across) * BLOCK, Math.floor(b / this.across) * BLOCK];
      for (let r = r0; r < Math.min(height, r0 + BLOCK); r++) for (let i = r * width + c0; i < r * width + Math.min(width, c0 + BLOCK); i++) if (label[i] === name) each(i);
    }
  }

  /** How many squares can be reached from this one. */
  sizeAt(i: number, level: 0 | 1): number {
    return this.size[this.regionAt(i, level)] ?? 0;
  }

  /** Every piece next to one, some more than once. Those that touch only by a corner come with `corners`. */
  links(piece: number, corners: boolean, each: (piece: number) => void): void {
    const { width, height, decks } = this.map;
    const b = this.blockOf[piece] as number;
    const level = b >= this.blocks ? 1 : 0;
    const flat = b - level * this.blocks;
    const label = this.label[level];
    const name = piece - (this.start[b] as number) + 1;
    const [c0, r0] = [(flat % this.across) * BLOCK, Math.floor(flat / this.across) * BLOCK];
    const [c1, r1] = [Math.min(width, c0 + BLOCK) - 1, Math.min(height, r0 + BLOCK) - 1];
    const side = (from: number, step: number, count: number, over: number, block: number): void => {
      let last = 0;
      for (let n = 0, i = from; n < count; n++, i += step) {
        if (label[i] !== name) continue;
        const other = label[i + over] as number;
        if (other === 0 || other === last || (level === 1 && !this.level(i, i + over))) continue;
        last = other;
        each((this.start[block] as number) + other - 1);
      }
    };
    const [wide, tall] = [c1 - c0 + 1, r1 - r0 + 1];
    if (c0 > 0) side(r0 * width + c0, width, tall, -1, b - 1);
    if (c1 < width - 1) side(r0 * width + c1, width, tall, 1, b + 1);
    if (r0 > 0) side(r0 * width + c0, 1, wide, -width, b - this.across);
    if (r1 < height - 1) side(r1 * width + c0, 1, wide, width, b + this.across);
    if (corners) {
      for (const [c, dc] of [[c0, -1], [c1, 1]] as const) {
        for (const [r, dr] of [[r0, -1], [r1, 1]] as const) {
          if (c + dc < 0 || c + dc >= width || r + dr < 0 || r + dr >= height) continue;
          const i = r * width + c;
          const far = i + dr * width + dc;
          if (label[i] !== name || label[far] === 0 || label[i + dc] === 0 || label[i + dr * width] === 0) continue;
          if (level === 1 && !(this.level(i, far) && this.level(i, i + dc) && this.level(i, i + dr * width))) continue;
          each((this.start[b + dr * this.across + dc] as number) + (label[far] as number) - 1);
        }
      }
    }
    if (!decks) return;
    const twin = level === 1 ? flat : flat + this.blocks;
    if (this.start[twin] === this.start[twin + 1]) return;
    let last = 0;
    for (let r = r0; r <= r1; r++) {
      for (let i = r * width + c0; i <= r * width + c1; i++) {
        const other = this.label[level === 1 ? 0 : 1][i] as number;
        if (label[i] !== name || other === 0 || other === last || !((decks.high[i] as number) >= 0 && (decks.high[i] as number) < JOIN)) continue;
        last = other;
        each((this.start[twin] as number) + other - 1);
      }
    }
  }
}

const QUEUE = new Int32Array(BLOCK * BLOCK);

const known = new WeakMap<WalkMap, { version: number; chart: Chart }>();

/** Worked out once for a map, and again after it was changed. */
export function* chartSteps(map: WalkMap): Steps<Chart> {
  const found = known.get(map);
  // A map may change while this is worked out: then it is known to be of before.
  const { version } = map;
  if (found?.version === version) return found.chart;
  const chart = new Chart(map);
  yield* chart.steps();
  known.set(map, { version, chart });
  return chart;
}

export const chartOf = (map: WalkMap): Chart => runAll(chartSteps(map));

/** What is known of one map is so of another that is the same as yet: nobody has to work it out again. */
export function alikeAs(map: WalkMap, other: WalkMap): void {
  const found = known.get(other);
  if (found && found.version === other.version && map.version === other.version) known.set(map, found);
}
/** Whether the chart of a map is as new as the map. */
export const isCharted = (map: WalkMap): boolean => known.get(map)?.version === map.version;
