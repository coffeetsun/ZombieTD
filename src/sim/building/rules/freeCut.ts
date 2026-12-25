import { HOME_ROOMS } from '../../../content/homes.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Measured, Plot, Rect } from '../plot.ts';
import type { Verdict } from './judge.ts';

/**
 * Cutting a home of any shape: halls are laid first, and what is around them is halved again and again until every
 * room has its share. Most of what comes out is no home, so many are made and judged.
 */
export interface Wanted {
  room: string;
  use: string;
  /** Square metres that it would like. */
  size: number;
}

const FAR = 50;

const CELL = 0.5;
/** How much free floor lies in a box, by squares. */
class Tally {
  private readonly sums: Float64Array;
  private readonly cols: number;
  private readonly rows: number;
  constructor(plot: Plot, halls: readonly Rect[]) {
    this.cols = Math.ceil(plot.wide / CELL) + 1;
    this.rows = Math.ceil(plot.deep / CELL) + 1;
    const wide = this.cols + 1;
    this.sums = new Float64Array(wide * (this.rows + 1));
    for (let r = 0; r < this.rows; r++) {
      let row = 0;
      for (let c = 0; c < this.cols; c++) {
        const [p, q] = [(c + 0.5) * CELL, (r + 0.5) * CELL];
        if (plot.holds(p, q) && !halls.some(({ box }) => p > box[0] && p < box[2] && q > box[1] && q < box[3])) row++;
        this.sums[(r + 1) * wide + c + 1] = (this.sums[r * wide + c + 1] as number) + row;
      }
    }
  }
  in(p0: number, q0: number, p1: number, q1: number): number {
    const c = (p: number): number => Math.max(0, Math.min(this.cols, Math.round(p / CELL)));
    const r = (q: number): number => Math.max(0, Math.min(this.rows, Math.round(q / CELL))) * (this.cols + 1);
    const { sums } = this;
    return ((sums[r(q1) + c(p1)] as number) - (sums[r(q1) + c(p0)] as number) - (sums[r(q0) + c(p1)] as number) + (sums[r(q0) + c(p0)] as number)) * CELL * CELL;
  }
  /** The box without what is empty along its sides. */
  tight([p0, q0, p1, q1]: Box): Box {
    // Slivers count as empty.
    while (p1 - p0 > CELL && this.in(p0, q0, p0 + CELL, q1) < 0.6) p0 += CELL;
    while (p1 - p0 > CELL && this.in(p1 - CELL, q0, p1, q1) < 0.6) p1 -= CELL;
    while (q1 - q0 > CELL && this.in(p0, q0, p1, q0 + CELL) < 0.6) q0 += CELL;
    while (q1 - q0 > CELL && this.in(p0, q1 - CELL, p1, q1) < 0.6) q1 -= CELL;
    return [p0, q0, p1, q1];
  }
}
type Box = readonly [p0: number, q0: number, p1: number, q1: number];

/** How a home is halved: which rooms lie on which side of a line. `skew` gives the first side more or less floor than its rooms ask for. */
type Tree = { leaf: Wanted } | { a: Tree; b: Tree; alongP: boolean; skew: number; corner: boolean };

const wants = (t: Tree): number => ('leaf' in t ? t.leaf.size : wants(t.a) + wants(t.b));
const shareOf = (t: Exclude<Tree, { leaf: Wanted }>): number => {
  const [a, b] = [wants(t.a), wants(t.b)];
  return Math.max(0.05, Math.min(0.95, (a / (a + b)) * (1 + t.skew)));
};

function treeOf(rooms: readonly Wanted[], rng: Rng, long: number): Tree {
  if (rooms.length === 1) return { leaf: rooms[0] as Wanted };
  const count = rng.int(1, rooms.length - 1);
  const [a, b] = [rooms.slice(0, count), rooms.slice(count)];
  return { a: treeOf(a, rng, long), b: treeOf(b, rng, long), alongP: rng.next() < long, skew: 0, corner: rng.next() < 0.6 };
}

const nodesOf = (t: Tree): Exclude<Tree, { leaf: Wanted }>[] => ('leaf' in t ? [] : [t, ...nodesOf(t.a), ...nodesOf(t.b)]);
const leavesOf = (t: Tree): { leaf: Wanted }[] => ('leaf' in t ? [t] : [...leavesOf(t.a), ...leavesOf(t.b)]);

/** What a home can do without, the first of these first. */
const SPARE = ['closet', 'utility', 'dining', 'bath', 'bedroom'];
function without(tree: Tree): Tree | null {
  const uses = leavesOf(tree).map((l) => l.leaf);
  const gone = SPARE.flatMap((use) => {
    const list = uses.filter((l) => l.use === use);
    return list.length > (use === 'bath' || use === 'bedroom' ? 1 : 0) ? [list.at(-1) as Wanted] : [];
  })[0];
  const strip = (t: Tree, room: string): Tree | null => {
    if ('leaf' in t) return t.leaf.room === room ? null : t;
    const [a, b] = [strip(t.a, room), strip(t.b, room)];
    return a && b ? { ...t, a, b } : (a ?? b);
  };
  if (gone) return strip(tree, gone.room);
  // At last it is one room with a bathroom.
  const main = leavesOf(tree).find((l) => l.leaf.use === 'living' || l.leaf.use === 'open');
  if (!main) return null;
  main.leaf = { ...main.leaf, use: 'studio' };
  let left: Tree | null = tree;
  for (const l of uses) if (left && (l.use === 'bedroom' || l.use === 'kitchen')) left = strip(left, l.room);
  return left;
}

/** The boxes of a tree of rooms. `halls` lie over everything else. */
function layOut(plot: Plot, tree: Tree, halls: readonly Rect[]): Rect[] {
  const tally = new Tally(plot, halls);
  const out: Rect[] = [];
  const halve = (t: Tree, box: Box): void => {
    if ('leaf' in t) {
      const edge = (v: number, most: number): number => (v <= 0.01 ? -FAR : v >= most - 0.01 ? FAR : v);
      out.push({ room: t.leaf.room, use: t.leaf.use, box: [edge(box[0], plot.wide), edge(box[1], plot.deep), edge(box[2], plot.wide), edge(box[3], plot.deep)] });
      return;
    }
    const near = tally.tight(box);
    const { alongP } = t;
    const [from, to] = alongP ? [near[0], near[2]] : [near[1], near[3]];
    const goal = tally.in(...near) * shareOf(t);
    let [low, high] = [from, to];
    for (let i = 0; i < 6; i++) {
      const at = (low + high) / 2;
      const under = alongP ? tally.in(near[0], near[1], at, near[3]) : tally.in(near[0], near[1], near[2], at);
      if (under < goal) low = at;
      else high = at;
    }
    const wanted = (low + high) / 2;
    // Along a corner of the walls, when there is one about there.
    const corner = t.corner ? (alongP ? plot.turnsP : plot.turnsQ).filter((v) => Math.abs(v - wanted) < (to - from) * 0.2 && v > from + 0.8 && v < to - 0.8).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))[0] : undefined;
    const at = corner ?? plot.free(Math.round(wanted * 20) / 20, alongP ? 'p' : 'q');
    halve(t.a, alongP ? [box[0], box[1], at, box[3]] : [box[0], box[1], box[2], at]);
    halve(t.b, alongP ? [at, box[1], box[2], box[3]] : [box[0], at, box[2], box[3]]);
  };
  halve(tree, [0, 0, plot.wide, plot.deep]);
  return [...out, ...halls];
}

/** Gives what a stair or a hall cuts off from its room to the room beside it, or makes a closet of it. */
function mended(plot: Plot, rects: readonly Rect[], halls: readonly Rect[]): Rect[] {
  const out = rects.slice(0, rects.length - halls.length);
  for (const { box, size, beside } of plot.apart(rects)) {
    const next = [...beside].filter(([name]) => name !== 'entry' && name !== 'landing' && !name.startsWith('nook')).sort((a, b) => b[1] - a[1])[0];
    const other = next && out.find((r) => r.room === next[0]);
    const edge = (v: number, most: number): number => (v <= 0.3 ? -FAR : v >= most - 0.3 ? FAR : v);
    const whole: Box = [edge(box[0], plot.wide), edge(box[1], plot.deep), edge(box[2], plot.wide), edge(box[3], plot.deep)];
    if (size < 5) out.push({ room: `nook${out.length}`, use: 'closet', box: whole });
    else if (other) out.push({ room: other.room, use: other.use, box: whole });
  }
  return [...out, ...halls];
}

/** What a search is told: rooms to choose from, halls to choose from, and who says how good it is. */
export interface Search {
  rooms: () => readonly Wanted[];
  /** Another hall, near the last one or anywhere. */
  halls: (before: readonly Rect[] | null) => readonly Rect[];
  finish?: (rects: Rect[]) => Rect[];
  judge: (m: Measured) => Verdict;
}

const copyOf = (t: Tree): Tree => ('leaf' in t ? { leaf: t.leaf } : { ...t, a: copyOf(t.a), b: copyOf(t.b) });

/** Looks for a home by changing one thing after the other, for so many steps. Null when nothing came of it. */
export function search(plot: Plot, rng: Rng, { rooms, halls, finish = (r) => r, judge }: Search, steps: number): { rects: Rect[]; cost: number } | null {
  const order = [...rooms()];
  for (let i = order.length - 1; i > 0; i--) {
    const k = rng.int(0, i);
    [order[i], order[k]] = [order[k] as Wanted, order[i] as Wanted];
  }
  const make = (t: Tree, h: readonly Rect[]): { tree: Tree; hall: readonly Rect[]; rects: Rect[]; verdict: Verdict } => {
    let rects = finish(layOut(plot, t, h));
    let m = plot.measure(rects);
    if (m.loose.some((v) => v > 0.4)) {
      rects = finish(mended(plot, rects, h));
      m = plot.measure(rects);
    }
    return { tree: t, hall: h, rects, verdict: judge(m) };
  };
  let now = make(treeOf(order, rng, (plot.wide * plot.wide) / (plot.wide * plot.wide + plot.deep * plot.deep)), halls(null));
  let best = now;
  let still = 0;
  for (let i = 1; i < steps; i++) {
    let tree = copyOf(now.tree);
    let { hall } = now;
    const luck = rng.next();
    const [nodes, leaves] = [nodesOf(tree), leavesOf(tree)];
    if (best.verdict.flaw !== null && still > 45) {
      // It does not come right with so many rooms.
      tree = without(copyOf(best.tree)) ?? tree;
      still = 0;
      now = best = make(tree, hall);
      continue;
    }
    if (luck < 0.3 && nodes.length > 0) {
      const node = rng.pick(nodes);
      node.skew = Math.max(-0.6, Math.min(0.9, node.skew + (rng.next() - 0.5) * 0.5));
    } else if (luck < 0.42 && nodes.length > 0) {
      const node = rng.pick(nodes);
      node.alongP = !node.alongP;
    } else if (luck < 0.62 && leaves.length > 1) {
      const [a, b] = [rng.pick(leaves), rng.pick(leaves)];
      [a.leaf, b.leaf] = [b.leaf, a.leaf];
    } else if (luck < 0.7 && nodes.length > 0) {
      const node = rng.pick(nodes);
      [node.a, node.b] = [node.b, node.a];
    } else if (luck < 0.75 && nodes.length > 0) {
      const node = rng.pick(nodes);
      node.corner = !node.corner;
    } else hall = halls(rng.next() < 0.7 ? hall : null);
    const next = make(tree, hall);
    // Sometimes a step back, or it would stay in the first hollow it finds.
    if (next.verdict.cost < now.verdict.cost + 1.5 * (1 - i / steps)) now = next;
    if (next.verdict.cost < best.verdict.cost - 0.05) [best, still] = [next, 0];
    else if (++still > 40 && best.verdict.flaw === null) break;
  }
  return best.verdict.flaw === null ? { rects: best.rects, cost: best.verdict.cost } : null;
}

const like = (use: string): number => {
  const [, from, to] = (HOME_ROOMS[use] as (typeof HOME_ROOMS)[string]).size;
  return (from + to) / 2;
};

/** So much floor shared out between rooms: small ones stay about as they are, large ones take what is left. */
export function share(size: number, uses: readonly string[]): Wanted[] {
  const small = (use: string): boolean => like(use) < 9;
  const sum = (list: readonly string[]): number => list.reduce((s, u) => s + like(u), 0);
  const scale = Math.max(0.55, (size - sum(uses.filter(small))) / Math.max(1, sum(uses.filter((u) => !small(u)))));
  return uses.map((use, i) => ({ room: use === 'open' || use === 'living' ? 'living' : `${use}${i}`, use, size: small(use) ? like(use) * Math.min(1.5, Math.max(0.85, Math.sqrt(scale))) : like(use) * scale }));
}

/** The rooms of a home on one floor. `kitchen` says whether it has a room of its own. */
export const programme = (size: number, kitchen: boolean, beds: number, more: readonly string[]): Wanted[] =>
  share(size, [kitchen ? 'living' : 'open', ...(kitchen ? ['kitchen'] : []), 'bath', ...Array.from({ length: beds }, () => 'bedroom'), ...more]);
