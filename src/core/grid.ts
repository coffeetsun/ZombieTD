/** West, north, east and south of a thing, in metres. */
export type Box = readonly [x0: number, z0: number, x1: number, z1: number];

/** A hair, so that nothing on the line between two squares is missed. */
const HAIR = 1e-6;

/** Boxes by the squares they lie in, for finding those near a spot or along a line without looking at them all. */
export class BoxGrid {
  private readonly cell: number;
  private readonly cells = new Map<number, number[]>();

  constructor(boxes: Iterable<Box>, cell = 64) {
    this.cell = cell;
    let n = 0;
    for (const [x0, z0, x1, z1] of boxes) {
      // One with nothing in it ends before it begins, and lies nowhere.
      for (let cx = this.at(x0); cx <= this.at(x1); cx++) {
        for (let cz = this.at(z0); cz <= this.at(z1); cz++) {
          const list = this.cells.get(key(cx, cz));
          if (list) list.push(n);
          else this.cells.set(key(cx, cz), [n]);
        }
      }
      n++;
    }
  }

  private at(v: number): number {
    return Math.floor(v / this.cell);
  }

  /** The places in the list of all boxes that may touch this one, in their order. */
  within([x0, z0, x1, z1]: Box): number[] {
    const found = new Set<number>();
    for (let cx = this.at(x0); cx <= this.at(x1); cx++) this.column(cx, z0, z1, found);
    return [...found].sort((a, b) => a - b);
  }

  /** The same for all that may lie on a line. */
  along(ax: number, az: number, bx: number, bz: number): number[] {
    const found = new Set<number>();
    const [from, to] = [this.at(Math.min(ax, bx) - HAIR), this.at(Math.max(ax, bx) + HAIR)];
    for (let cx = from; cx <= to; cx++) {
      // The part of the line that is in this column.
      let [s, t] = [0, 1];
      if (Math.abs(bx - ax) > HAIR) {
        const [a, b] = [(cx * this.cell - ax) / (bx - ax), ((cx + 1) * this.cell - ax) / (bx - ax)];
        [s, t] = [Math.max(0, Math.min(a, b)), Math.min(1, Math.max(a, b))];
      }
      const [z0, z1] = [az + (bz - az) * s, az + (bz - az) * t];
      this.column(cx, Math.min(z0, z1) - HAIR, Math.max(z0, z1) + HAIR, found);
    }
    return [...found].sort((a, b) => a - b);
  }

  private column(cx: number, z0: number, z1: number, found: Set<number>): void {
    for (let cz = this.at(z0); cz <= this.at(z1); cz++) for (const n of this.cells.get(key(cx, cz)) ?? []) found.add(n);
  }
}

const key = (cx: number, cz: number): number => (cx + 32_768) * 65_536 + cz + 32_768;
