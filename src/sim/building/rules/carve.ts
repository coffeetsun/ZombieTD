import { type Seg, type Shape, segsOf, sizeOf } from '../../../core/planar.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Steps } from '../../../core/steps.ts';
import type { Use } from '../cut.ts';
import { type Pane, Plot } from '../plot.ts';
import { type Ground, groundOf } from '../room.ts';
import { around, pieces } from './blocks.ts';
import { type Block, hasWay } from './shops.ts';

/** Small rooms cut out of the blocks of a floor before those are let: toilets, and whoever looks after the house. */

const STOP = { done: 0, total: 1 };

/** A piece of a floor that says itself what each spot of it is for. */
export interface Part {
  ground: Ground;
  lines: Seg[];
  use(x: number, z: number): Use;
}

/** One room, or two side by side. */
export interface Wanted {
  uses: readonly string[];
  /** Metres: the least, and how much more it may be. */
  wide: readonly [number, number];
  deep: readonly [number, number];
  /** Square metres of all of it: as it should be, and at most. */
  want: number;
  most: number;
  /** Blocks smaller than this are left whole. */
  floor: number;
}
export const TWO_TOILETS: Wanted = { uses: ['toilet', 'toilet'], wide: [3.8, 1.6], deep: [2.4, 1.8], want: 14, most: 24, floor: 60 };
export const ONE_TOILET: Wanted = { uses: ['toilet'], wide: [1.7, 0.7], deep: [1.9, 0.9], want: 3.8, most: 9, floor: 24 };

/** Two rooms by the landing, or one, away from the windows, and the blocks without them. */
export function* carveOff(blocks: readonly Block[], { uses, wide, deep, want, most, floor }: Wanted, turn: number, isWay: (x: number, z: number) => boolean, panes: readonly Pane[], rng: Rng, plots: Map<Block, Plot>): Steps<{ blocks: Block[]; part: Part } | null> {
  const two = uses.length > 1;
  let best: { b: Block; box: readonly [number, number, number, number]; plot: Plot; cost: number } | null = null;
  for (const b of blocks) {
    if (!hasWay(b) || b.plot.size < floor) continue;
    // A floor asks for these many times, and a plot is long in the making.
    const plot = plots.get(b) ?? new Plot(b.shape, turn, isWay, panes, b.plot.size > 220);
    plots.set(b, plot);
    const often = plot.size > 400 ? 1 : 4;
    for (let i = 0; i < 14; i++) {
      if (i % often === 0) yield STOP;
      const [w, d] = [wide[0] + rng.next() * wide[1], deep[0] + rng.next() * deep[1]];
      const from = i % 2 === 0 ? plot.from : plot.to - w;
      const at_ = i < 6 ? from : plot.from + (plot.to - plot.from - w) * rng.next();
      if (at_ < plot.from - 0.1 || at_ + w > plot.to + 0.1) continue;
      // Right up to a side wall that is near.
      const [p0, p1] = [at_ < 1.6 ? -60 : at_, plot.wide - at_ - w < 1.6 ? 300 : at_ + w];
      const box = [p0, -60, p1, plot.step + d] as const;
      const m = plot.measure([{ room: 'rest', use: 'office', box: [-60, -60, 300, 300] }, { room: 'wc', use: 'toilet', box }]);
      const [rest, own] = [m.rooms.findIndex((r) => r.room === 'rest'), m.rooms.findIndex((r) => r.room === 'wc')];
      if (rest < 0 || own < 0 || (m.front[rest] as number) < 1.8 || (m.loose[rest] as number) > 1 || (m.square[own] as number) < (two ? 2 : 1.4) || (m.front[own] as number) < (two ? 3.4 : 1.4)) continue;
      if ((m.size[own] as number) > most || (m.loose[own] as number) > 0.4) continue;
      const cost = (m.glass[own] as number) * 3 + Math.abs((m.size[own] as number) - want) * 0.3 + (m.loose[own] as number) * 9 + (1 - (m.filled[rest] as number)) * 5 + rng.next() - Math.min(3, b.plot.size / 80);
      if (best === null || cost < best.cost) best = { b, box, plot, cost };
    }
  }
  if (!best) return null;
  yield STOP;
  const { b, box: [p0, , p1, q1], plot } = best;
  const inside = (x: number, z: number): boolean => {
    const [p, q] = plot.toOwn(x, z);
    return p > p0 && p < p1 && q < q1;
  };
  const box = around([[Math.max(-1, p0), -1], [Math.min(plot.wide + 1, p1), -1], [Math.min(plot.wide + 1, p1), q1], [Math.max(-1, p0), q1]].map(([p, q]) => plot.fromOwn(p as number, q as number)));
  const cut = pieces(b.shape, box, (x, z) => (inside(x, z) ? 1 : 0));
  const own = cut.filter((c) => c.name === 1).sort((p, q) => sizeOf(q.shape) - sizeOf(p.shape))[0];
  const rest = cut.filter((c) => c !== own && sizeOf(c.shape) > 1).map((c): Block => ({ shape: c.shape as Shape, plot: new Plot(c.shape, turn, isWay, [], true) }));
  if (!own) return null;
  const middle = (Math.max(0, p0) + Math.min(plot.wide, p1)) / 2;
  const wall: Seg[] = two ? [[...plot.fromOwn(middle, -1), ...plot.fromOwn(middle, q1 + 0.01)] as Seg] : [];
  return {
    blocks: [...blocks.filter((o) => o !== b), ...rest],
    part: { ground: groundOf(own.shape), lines: [...segsOf(own.shape), ...clipped(own.shape, wall)], use(x, z) {
      const second = two && plot.toOwn(x, z)[0] > middle;
      return { use: uses[second ? 1 : 0] as string, name: `${uses[0]} ${second ? 'b' : 'a'}`, keep: true };
    } },
  };
}
const clipped = (shape: Shape, walls: readonly Seg[]): Seg[] => walls.flatMap(([ax, az, bx, bz]) => {
  const g = groundOf(shape);
  // As much of the line as lies inside.
  const n = 40;
  const on = Array.from({ length: n + 1 }, (_, i) => [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n] as const);
  const held = on.filter(([x, z]) => g.has(x, z));
  return held.length < 2 ? [] : ([[ax, az, bx, bz]] as Seg[]);
});
