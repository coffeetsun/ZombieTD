import type { Pt } from './tileGeometry.ts';

/** How near a joint must lie to a line to be on it, and how near two ends to be one, in units of a tile. */
const [ON, SAME] = [4, 3];

interface Chain {
  /** The pieces in order, and how far along the chain each begins. */
  pieces: { index: number; from: number; long: number }[];
  line: Pt[];
}

const off = ([ax, ay]: Pt, [bx, by]: Pt): number => Math.hypot(ax - bx, ay - by);
const lengthOf = (line: readonly Pt[]): number => line.slice(1).reduce((sum, p, i) => sum + off(p, line[i] as Pt), 0);

/** How far along a line a spot lies, or null when it is not on it. */
function along(line: readonly Pt[], [x, y]: Pt): number | null {
  let [best, at, gone] = [ON, null as number | null, 0];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1] as Pt, line[i] as Pt];
    const long = off(a, b);
    const t = long === 0 ? 0 : Math.max(0, Math.min(long, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / long));
    const far = long === 0 ? off(a, [x, y]) : Math.hypot(a[0] + ((b[0] - a[0]) * t) / long - x, a[1] + ((b[1] - a[1]) * t) / long - y);
    if (far < best) [best, at] = [far, gone + t];
    gone += long;
  }
  return at;
}

/** Pieces that go on into each other at the edge of a tile, put together. */
function chainsOf(lines: readonly (readonly Pt[])[]): Chain[] {
  const left = new Set(lines.keys());
  const chains: Chain[] = [];
  for (const first of lines.keys()) {
    if (!left.delete(first)) continue;
    const order = [first];
    for (let grown = true; grown; ) {
      grown = false;
      for (const i of left) {
        const [head, tail] = [(lines[order[0] as number] as Pt[])[0] as Pt, (lines[order.at(-1) as number] as Pt[]).at(-1) as Pt];
        const line = lines[i] as Pt[];
        if (off(line[0] as Pt, tail) < SAME) order.push(i);
        else if (off(line.at(-1) as Pt, head) < SAME) order.unshift(i);
        else continue;
        left.delete(i);
        grown = true;
      }
    }
    let from = 0;
    const pieces = order.map((index) => {
      const long = lengthOf(lines[index] as Pt[]);
      from += long;
      return { index, from: from - long, long };
    });
    chains.push({ pieces, line: order.flatMap((i) => lines[i] as Pt[]) });
  }
  return chains;
}

/**
 * Which fractions of a road its pieces lie between, from joints that are known to be so far along it: two of them on one
 * piece, or on pieces that hang together, tell all of it. One tells it where another piece has said how long the road is.
 * Null for a piece that nothing can be told of.
 */
export function locate(lines: readonly (readonly Pt[])[], joints: readonly { at: number; spot: Pt }[]): ([number, number] | null)[] {
  const out: ([number, number] | null)[] = lines.map(() => null);
  const open: { chain: Chain; known: { at: number; s: number } }[] = [];
  let scale: number | null = null;
  const tell = (chain: Chain, at: number, s: number, by: number): void => {
    const fraction = (d: number): number => Math.max(0, Math.min(1, at + (d - s) * by));
    for (const { index, from, long } of chain.pieces) if (long > 0) out[index] = [fraction(from), fraction(from + long)];
  };
  for (const chain of chainsOf(lines)) {
    const on = joints.flatMap(({ at, spot }) => {
      const s = along(chain.line, spot);
      return s === null ? [] : [{ at, s }];
    }).sort((a, b) => a.at - b.at);
    const [first, last] = [on[0], on.at(-1)];
    if (!first || !last) continue;
    // Two that are near each other would tell the rest of a long line badly.
    if (last.at - first.at > 0.02 && last.s - first.s > 20) {
      const by = (last.at - first.at) / (last.s - first.s);
      scale ??= by;
      tell(chain, first.at, first.s, by);
    } else open.push({ chain, known: first });
  }
  if (scale !== null) for (const { chain, known } of open) tell(chain, known.at, known.s, scale);
  return out;
}

/** The same for a piece of a line that is known from end to end. */
export function partOfLine(whole: readonly Pt[], piece: readonly Pt[]): [number, number] | null {
  const [a, b] = [along(whole, piece[0] as Pt), along(whole, piece.at(-1) as Pt)];
  const long = lengthOf(whole);
  return a === null || b === null || b <= a ? null : [a / long, b / long];
}
