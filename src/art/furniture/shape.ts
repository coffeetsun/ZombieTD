import { insideIndex } from '../../content/surfaces.ts';
import { type PictureId, PLACES } from './pictures.ts';

/**
 * A piece of furniture as plain arrays, lean because there are many: it stands on the floor at its middle, looks along
 * x, and z is to the right of who looks out from it. Metres.
 */
export interface Model {
  /** Three for each corner. */
  positions: Float32Array;
  /** Two for each corner: texels in the tile. */
  texels: Uint8Array;
  /** For each corner the tile's layer in the inside's stack, and whether only what is drawn in the picture is there. */
  layers: Uint8Array;
  cards: Uint8Array;
  indexes: Uint16Array;
}

export type V = readonly [x: number, y: number, z: number];
/** 32 a metre, as everywhere. */
const TEXELS = 32;

/** The six faces of a box, each with its picture. What is left out wears `all`; null is not drawn. */
export interface Skins {
  all?: PictureId;
  front?: PictureId | null;
  back?: PictureId | null;
  top?: PictureId | null;
  /** Both ends. */
  ends?: PictureId | null;
  under?: PictureId | null;
}

export class Shape {
  private readonly positions: number[] = [];
  private readonly texels: number[] = [];
  private readonly layers: number[] = [];
  private readonly cards: number[] = [];
  private readonly indexes: number[] = [];
  /** Where what is drawn now stands in the whole. */
  private off: V = [0, 0, 0];

  /** Four corners from the picture's top left round to the right. A face smaller than its picture shows part of it. */
  quad(a: V, b: V, c: V, d: V, picture: PictureId, whole = false): this {
    const { tile, region: [x, y, w, h], card } = PLACES[picture] as (typeof PLACES)[string];
    const long = (p: V, q: V): number => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const [wide, high] = whole ? [w, h] : [Math.min(w, Math.max(1, Math.round(long(a, b) * TEXELS))), Math.min(h, Math.max(1, Math.round(long(a, d) * TEXELS)))];
    const n = this.positions.length / 3;
    const [ox, oy, oz] = this.off;
    for (const [px, py, pz] of [a, b, c, d]) this.positions.push(px + ox, py + oy, pz + oz);
    this.texels.push(x, y, x + wide, y, x + wide, y + high, x, y + high);
    for (let i = 0; i < 4; i++) {
      this.layers.push(insideIndex(tile));
      this.cards.push(card ? 1 : 0);
    }
    this.indexes.push(n, n + 1, n + 2, n, n + 2, n + 3);
    return this;
  }

  /** From one corner to the other: x to the front, y up, z to the side. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, { all = 'wood', front = all, back = all, top = all, ends = all, under = null }: Skins): this {
    // Whoever looks at the front has the larger z on the left.
    if (front) this.quad([x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1], front, PLACES[front]?.region !== undefined && !PLAIN.has(front));
    if (back) this.quad([x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0], back);
    if (ends) {
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1], ends);
      this.quad([x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0], ends);
    }
    if (top) this.quad([x0, y1, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], top, !PLAIN.has(top));
    if (under) this.quad([x1, y0, z1], [x1, y0, z0], [x0, y0, z0], [x0, y0, z1], under);
    return this;
  }

  /** Four legs under a box of this size, a little in from its corners. */
  legs(d: number, w: number, high: number, thick: number, skin: PictureId, inset = 0.03): this {
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        const [cx, cz] = [x * (d / 2 - inset - thick / 2), z * (w / 2 - inset - thick / 2)];
        this.box(cx - thick / 2, 0, cz - thick / 2, cx + thick / 2, high, cz + thick / 2, { all: skin, top: null });
      }
    }
    return this;
  }

  /** An upright round thing with so many sides, that may narrow. */
  round(x: number, z: number, y0: number, y1: number, r0: number, r1: number, sides: number, skin: PictureId, top: PictureId | null = skin): this {
    const at = (i: number, r: number, y: number): V => [x + r * Math.cos(((i + 0.5) * 2 * Math.PI) / sides), y, z + r * Math.sin(((i + 0.5) * 2 * Math.PI) / sides)];
    for (let i = 0; i < sides; i++) this.quad(at(i + 1, r1, y1), at(i, r1, y1), at(i, r0, y0), at(i + 1, r0, y0), skin);
    if (top) {
      const { tile, region: [tx, ty, w, h] } = PLACES[top] as (typeof PLACES)[string];
      const n = this.positions.length / 3;
      const [rw, rh] = PLAIN.has(top) ? [Math.min(w, r1 * 2 * TEXELS), Math.min(h, r1 * 2 * TEXELS)] : [w, h];
      for (let i = 0; i < sides; i++) {
        const [px, py, pz] = at(i, r1, y1);
        this.positions.push(px + this.off[0], py + this.off[1], pz + this.off[2]);
        this.texels.push(Math.round(tx + rw * (0.5 - 0.5 * Math.sin(((i + 0.5) * 2 * Math.PI) / sides))), Math.round(ty + rh * (0.5 + 0.5 * Math.cos(((i + 0.5) * 2 * Math.PI) / sides))));
        this.layers.push(insideIndex(tile));
        this.cards.push(0);
      }
      for (let i = 1; i + 1 < sides; i++) this.indexes.push(n, n + i, n + i + 1);
    }
    return this;
  }

  /** Two cards that cross, for what has no faces: leaves. */
  cross(y0: number, y1: number, r: number, picture: PictureId, x = 0, z = 0): this {
    const s = r * 0.7071;
    this.quad([x - s, y1, z - s], [x + s, y1, z + s], [x + s, y0, z + s], [x - s, y0, z - s], picture, true);
    return this.quad([x - s, y1, z + s], [x + s, y1, z - s], [x + s, y0, z - s], [x - s, y0, z + s], picture, true);
  }

  /** All that `draw` makes, moved from the middle to another spot. */
  moved(to: V, draw: (s: this) => void): this {
    const was = this.off;
    this.off = to;
    draw(this);
    this.off = was;
    return this;
  }

  /** Lies on the floor. */
  flat(d: number, w: number, y: number, picture: PictureId, x = 0, z = 0): this {
    return this.quad([x - d / 2, y, z + w / 2], [x - d / 2, y, z - w / 2], [x + d / 2, y, z - w / 2], [x + d / 2, y, z + w / 2], picture, true);
  }

  done(): Model {
    return { positions: Float32Array.from(this.positions), texels: Uint8Array.from(this.texels), layers: Uint8Array.from(this.layers), cards: Uint8Array.from(this.cards), indexes: Uint16Array.from(this.indexes) };
  }
}

/** Pictures of what things are made of. Of these a face takes as much as it is large; all others are shown whole. */
const PLAIN: ReadonlySet<PictureId> = new Set<PictureId>(['wood', 'paint', 'cloth', 'steel', 'iron', 'black', 'white', 'oak', 'pale', 'water', 'soil', 'straw', 'red', 'top-stone', 'cushions', 'board', 'basket', 'brass', 'leaf', 'pane', 'gold', 'sky', 'rubber', 'brown', 'glow', 'jug', 'stripes', 'upright', 'tarmac', 'drum-side', 'concrete', 'stone', 'golden', 'bags-sand', 'boat-side', 'gingham', 'tiles-small']);
