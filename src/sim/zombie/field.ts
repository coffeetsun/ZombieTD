import type { Steps } from '../../core/steps.ts';
import { joins, STEP } from '../city/levels.ts';
import type { WalkMap } from '../city/walk.ts';

/**
 * The ways of many to one place: how far it is from every square around it, worked out once from the place outward.
 * Whoever wants to go there only looks which square beside them is nearer. It is made in steps, and those near the
 * place can set off before it reaches those further away.
 */
export interface Field {
  /** Metres of the way from a spot, or Infinity where there is none or it has not come so far yet. */
  cost(x: number, z: number, level: 0 | 1): number;
  /** Where to go from a spot: some steps on along the way. Null where there is none. */
  ahead(x: number, z: number, level: 0 | 1): { x: number; z: number; level: 0 | 1 } | null;
  /** The state of the map that it was made from. */
  readonly version: number;
  /** All of it is there. */
  done: boolean;
}

/** A place to go to, or a way on to it: `cost` is what lies behind, in metres. */
export interface Source {
  x: number;
  z: number;
  level: 0 | 1;
  cost: number;
}

/** Centimetres of room beside the middle of a square that one of them needs. */
export const PASS = 25;
/** What a square costs, straight and slantwise, and more where it is narrow: in tenths of its side. */
const [STRAIGHT, SLANT, NARROW, NARROW_BELOW] = [10, 14, 5, 45] as const;
/** Metres that a door that is shut counts for: whatever is open goes first. */
const SHUT = 26;
/** Metres through a door that is shut, from square to square. */
const DEEP = 0.8;
/** Squares looked at between two stops. */
const EACH = 1000;
/** Costs are sorted into this many baskets, one after the other and around again. No step costs as much. */
const BASKETS = 1024;
/** Squares that one looks ahead. */
const FAR = 6;

/** `shut` are the squares that shut doors close, on the level `doorsOn`. */
export function* fieldSteps(map: WalkMap, shut: Uint8Array | null, sources: readonly Source[], middle: { x: number; z: number }, reach: number, share?: (field: Field) => void, doorsOn: 0 | 1 = 0): Steps<Field> {
  const field = new Flow(map, middle, reach);
  // Whoever is in a hurry may look at it while it grows.
  share?.(field);
  yield* field.fill(shut, doorsOn, sources);
  return field;
}

class Flow implements Field {
  readonly version: number;
  done = false;
  private readonly map: WalkMap;
  private readonly c0: number;
  private readonly r0: number;
  private readonly wide: number;
  private readonly high: number;
  /** Tenths of a square's side to go, by square and then by those of the deck, or a huge number. */
  private readonly far: Uint32Array;
  private readonly size: number;

  constructor(map: WalkMap, { x, z }: { x: number; z: number }, reach: number) {
    this.map = map;
    this.version = map.version;
    const { cell, originX, originZ, width, height } = map;
    this.c0 = Math.max(0, Math.floor((x - reach - originX) / cell));
    this.r0 = Math.max(0, Math.floor((z - reach - originZ) / cell));
    this.wide = Math.max(0, Math.min(width - 1, Math.floor((x + reach - originX) / cell)) - this.c0 + 1);
    this.high = Math.max(0, Math.min(height - 1, Math.floor((z + reach - originZ) / cell)) - this.r0 + 1);
    this.size = this.wide * this.high;
    this.far = new Uint32Array(this.size * (map.decks ? 2 : 1)).fill(NONE);
  }

  *fill(shut: Uint8Array | null, doorsOn: 0 | 1, sources: readonly Source[]): Steps<void> {
    const { map, wide, high, size, far, c0, r0 } = this;
    const { decks, width, cell, clear } = map;
    const door = Math.min(BASKETS - 64, Math.round((SHUT / DEEP) * STRAIGHT));
    let entries = new Int32Array(4096);
    let nexts = new Int32Array(4096);
    let used = 0;
    const heads = new Int32Array(BASKETS).fill(-1);
    let waiting = 0;
    const push = (node: number, cost: number): void => {
      if (cost >= (far[node] as number)) return;
      far[node] = cost;
      if (used === entries.length) {
        const [more, links] = [new Int32Array(used * 2), new Int32Array(used * 2)];
        more.set(entries);
        links.set(nexts);
        [entries, nexts] = [more, links];
      }
      const basket = cost % BASKETS;
      entries[used] = node;
      nexts[used] = heads[basket] as number;
      heads[basket] = used++;
      waiting++;
    };
    // Those that begin late go in when their turn comes: no step may be longer than there are baskets.
    const late = sources
      .flatMap((s) => {
        const node = this.nodeAt(s.x, s.z, s.level, true);
        return node < 0 ? [] : [{ node, cost: Math.round((s.cost / cell) * STRAIGHT) }];
      })
      .sort((a, b) => b.cost - a.cost);
    let now = late.at(-1)?.cost ?? 0;
    for (let looked = 0; waiting > 0 || late.length > 0; now++) {
      if (waiting === 0) now = Math.max(now, (late.at(-1) as { cost: number }).cost);
      while (late.length > 0 && (late.at(-1) as { cost: number }).cost <= now) {
        const s = late.pop() as { node: number; cost: number };
        push(s.node, s.cost);
      }
      const basket = now % BASKETS;
      while ((heads[basket] as number) >= 0) {
        const at = heads[basket] as number;
        heads[basket] = nexts[at] as number;
        waiting--;
        const node = entries[at] as number;
        // It was found to be nearer meanwhile.
        if (far[node] !== now) continue;
        if (++looked % EACH === 0) yield { done: 0, total: 1 };
        const level = node >= size ? 1 : 0;
        const flat = node - level * size;
        const col = flat % wide;
        const row = (flat - col) / wide;
        const i = (row + r0) * width + col + c0;
        const room = level === 1 && decks ? decks.clear : clear;
        for (let k = 0; k < 8; k++) {
          const [dc, dr] = [DC[k] as number, DR[k] as number];
          if (col + dc < 0 || row + dr < 0 || col + dc >= wide || row + dr >= high) continue;
          const j = i + dr * width + dc;
          if ((room[j] as number) < PASS) continue;
          // Slantwise only where both squares beside the way are free.
          if (k >= 4 && ((room[i + dc] as number) < PASS || (room[i + dr * width] as number) < PASS)) continue;
          if (level === 1 && decks && Math.abs((decks.high[i] as number) - (decks.high[j] as number)) > STEP) continue;
          const price = (k < 4 ? STRAIGHT : SLANT) + ((room[j] as number) < NARROW_BELOW ? NARROW : 0) + (level === doorsOn && shut !== null && shut[j] === 1 ? door : 0);
          push(node + dr * wide + dc, now + price);
        }
        if (decks && joins(map, i)) {
          const twin = level === 1 ? flat : flat + size;
          if (((level === 1 ? clear : decks.clear)[i] as number) >= PASS) push(twin, now + 1);
        }
      }
    }
    this.done = true;
  }

  /** The square of a spot. With `near`, the free one that is nearest to it when it is none itself. */
  private nodeAt(x: number, z: number, level: 0 | 1, near = false): number {
    const { map } = this;
    if (level === 1 && !map.decks) return -1;
    const [col, row] = [Math.floor((x - map.originX) / map.cell) - this.c0, Math.floor((z - map.originZ) / map.cell) - this.r0];
    const room = level === 1 && map.decks ? map.decks.clear : map.clear;
    const node = (c: number, r: number): number => (c < 0 || r < 0 || c >= this.wide || r >= this.high ? -1 : level * this.size + r * this.wide + c);
    const free = (c: number, r: number): boolean => node(c, r) >= 0 && (room[(r + this.r0) * map.width + c + this.c0] as number) >= PASS;
    if (!near || free(col, row)) return node(col, row);
    let [best, off] = [-1, Infinity];
    for (let r = row - 4; r <= row + 4; r++) for (let c = col - 4; c <= col + 4; c++) {
      if (!free(c, r)) continue;
      const far = Math.hypot(c - col, r - row);
      if (far < off) [best, off] = [node(c, r), far];
    }
    return best;
  }

  cost(x: number, z: number, level: 0 | 1): number {
    const node = this.nodeAt(x, z, level);
    const far = node < 0 ? NONE : (this.far[node] as number);
    return far === NONE ? Infinity : (far / STRAIGHT) * this.map.cell;
  }

  ahead(x: number, z: number, level: 0 | 1): { x: number; z: number; level: 0 | 1 } | null {
    const { far, wide, size, map } = this;
    let node = this.nodeAt(x, z, level);
    if (node < 0) return null;
    let steps: number = FAR;
    if ((far[node] as number) === NONE) {
      // Pushed a little aside: first onto the best square around, and no further, or they press against the corner between.
      node = this.lowest(node, true);
      if (node < 0) return null;
      steps = 0;
    }
    const began = node >= size ? 1 : 0;
    for (let n = 0; n < steps && (far[node] as number) > 0; n++) {
      const next = this.lowest(node, false);
      if (next < 0) break;
      node = next;
      // Where the way goes up or down a ramp one has to be on it first.
      if ((node >= size ? 1 : 0) !== began) break;
    }
    const on = node >= size ? 1 : 0;
    const flat = node - on * size;
    const col = flat % wide;
    return { x: map.originX + (col + this.c0 + 0.5) * map.cell, z: map.originZ + ((flat - col) / wide + this.r0 + 0.5) * map.cell, level: on };
  }

  /** The square beside this one that is nearest to the target, or -1 when none is nearer. */
  private lowest(node: number, any: boolean): number {
    const { far, wide, high, size, map } = this;
    const level = node >= size ? 1 : 0;
    const flat = node - level * size;
    const col = flat % wide;
    const row = (flat - col) / wide;
    const room = level === 1 && map.decks ? map.decks.clear : map.clear;
    const i = (row + this.r0) * map.width + col + this.c0;
    let [best, least] = [-1, any ? NONE : (far[node] as number)];
    for (let k = 0; k < 8; k++) {
      const [dc, dr] = [DC[k] as number, DR[k] as number];
      if (col + dc < 0 || row + dr < 0 || col + dc >= wide || row + dr >= high) continue;
      const next = node + dr * wide + dc;
      const cost = far[next] as number;
      if (cost >= least) continue;
      if (!any && k >= 4 && ((room[i + dc] as number) < PASS || (room[i + dr * map.width] as number) < PASS)) continue;
      [best, least] = [next, cost];
    }
    if (map.decks && far.length > size) {
      const twin = level === 1 ? flat : flat + size;
      if ((far[twin] as number) < least && joins(map, i)) best = twin;
    }
    return best;
  }
}

const NONE = 0xffffffff;
const DC = [1, -1, 0, 0, 1, 1, -1, -1] as const;
const DR = [0, 0, 1, -1, 1, -1, 1, -1] as const;
