/** Cutting a drawn thing from the flat magenta it stands on. Plain arithmetic: colours in, colours and how solid each spot is out. */
export interface Cut {
  /** Four numbers a pixel. */
  rgba: Uint8ClampedArray;
  /** What the thing fills: left, top, right, bottom. */
  box: readonly [number, number, number, number];
}

/** So far from the colour behind it a spot is still that colour, and so far it is all of the thing. */
const [NOTHING, WHOLE] = [38, 150];
/** Pixels from what is cut away in which the magenta may shine through. */
const EDGE = 4;
/** So solid counts as there. */
const THERE = 40;

const median = (list: number[]): number => list.sort((a, b) => a - b)[list.length >> 1] as number;

/** `rgb` has three numbers a pixel. Says what is wrong with a picture that does not keep to `docs/art/things-brief.md`. */
export function cutOut(rgb: ArrayLike<number>, size: number): Cut | { wrong: string } {
  const of = (i: number, k: number): number => rgb[i * 3 + k] as number;
  // The colour behind it is what most of the frame has: an image model's magenta is seldom the exact one.
  const frame: number[] = [];
  for (let k = 0; k < size; k += 3) frame.push(k, (size - 1) * size + k, k * size, k * size + size - 1);
  const back = [0, 1, 2].map((k) => median(frame.map((i) => of(i, k)))) as [number, number, number];
  if (Math.min(back[0], back[2]) < 190 || back[1] > 80) return { wrong: 'no flat magenta behind it' };
  const off = (i: number): number => Math.hypot(of(i, 0) - back[0], of(i, 1) - back[1], of(i, 2) - back[2]);
  if (frame.filter((i) => off(i) > NOTHING * 1.5).length > frame.length * 0.01) return { wrong: 'goes over the edge' };

  const all = size * size;
  /** Steps from what is cut away, up to `EDGE`; 255 for what lies further in. */
  const deep = new Uint8Array(all).fill(255);
  let front: number[] = [];
  for (let i = 0; i < all; i++) if (off(i) < NOTHING) {
    deep[i] = 0;
    front.push(i);
  }
  for (let step = 1; step <= EDGE; step++) {
    const next: number[] = [];
    for (const i of front) for (const j of [i - 1, i + 1, i - size, i + size]) if (j >= 0 && j < all && deep[j] === 255) {
      deep[j] = step;
      next.push(j);
    }
    front = next;
  }

  const rgba = new Uint8ClampedArray(all * 4);
  let [left, top, right, bottom, count] = [size, size, -1, -1, 0];
  for (let i = 0; i < all; i++) {
    if (deep[i] === 0) continue;
    // Only along its edge is a thing mixed with what is behind it. Pink things keep their pink.
    const edge = (deep[i] as number) <= EDGE;
    const solid = edge ? Math.min(1, (off(i) - NOTHING) / (WHOLE - NOTHING) + 0.05) : 1;
    const own = [0, 1, 2].map((k) => Math.max(0, Math.min(255, (of(i, k) - (back[k] as number) * (1 - solid)) / solid)));
    // What is still more magenta than anything of its own can be is taken out of red and blue alike: along the edge all of it, and further in
    // where it shines through glass or foil, which has as much blue as red. What is pink by itself has more red.
    const [red, green, blue] = own as [number, number, number];
    const over = Math.max(0, Math.min(red, blue) - green - 6) * (edge ? 1 : Math.max(0, Math.min(1, (blue - red + 40) / 25)));
    own[0] = red - over;
    own[2] = blue - over;
    rgba.set([own[0] as number, own[1] as number, own[2] as number, Math.round(solid * 255)], i * 4);
    if (solid * 255 < THERE) continue;
    const [x, y] = [i % size, Math.floor(i / size)];
    [left, top, right, bottom, count] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y), count + 1];
  }
  if (count < all * 0.004) return { wrong: 'nothing on it' };
  return { rgba, box: [left, top, right, bottom] };
}
