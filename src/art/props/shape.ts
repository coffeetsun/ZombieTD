import { type SurfaceId, tileIndex } from '../../content/surfaces.ts';
import type { Colour } from '../../core/colour.ts';
import { type Brush, MeshBuilder, type MeshData, plain, type Point, SURFACE } from '../../sim/city/mesh.ts';
import type { Region } from './pictures.ts';

/** Flat pieces, boxes and round things with pieces of a tile on them, of which the models of street things are made. */

const WHITE: Colour = [255, 255, 255];

export interface Skin {
  region?: Region;
  tint?: Colour;
  /** Takes the colour of the one it belongs to. */
  painted?: boolean;
}

export class Shape {
  readonly mesh = new MeshBuilder();
  private tile: SurfaceId;
  private cutout: boolean;

  constructor(tile: SurfaceId, cutout = false) {
    this.tile = tile;
    this.cutout = cutout;
  }

  use(tile: SurfaceId, cutout = false): this {
    this.tile = tile;
    this.cutout = cutout;
    return this;
  }

  private brush({ tint = WHITE, painted = false }: Skin): Brush {
    return { ...plain(tileIndex(this.tile), tint), more: [painted ? 1 : 0, 0, this.cutout ? SURFACE.cutout : SURFACE.plain, 0] };
  }

  /** Four corners, beginning at the picture's top left and going round it to the right. */
  quad(points: readonly [Point, Point, Point, Point], toward: Point, skin: Skin = {}): this {
    const [x, y, w, h] = skin.region ?? [0, 0, 96, 96];
    this.mesh.brush = this.brush(skin);
    this.mesh.face(points, toward, (_, i) => [(x + (i === 1 || i === 2 ? w : 0)) / 96, (y + (i >= 2 ? h : 0)) / 96]);
    return this;
  }

  /** Any flat shape, with its picture laid over the box around it, seen from the side. */
  outline(points: readonly Point[], toward: Point, uv: (p: Point) => readonly [number, number], skin: Skin = {}): this {
    this.mesh.brush = this.brush(skin);
    this.mesh.face(points, toward, (p) => uv(p));
    return this;
  }

  /** A box with one skin on its sides and one on its top. */
  box([x0, y0, z0]: Point, [x1, y1, z1]: Point, sides: Skin, top: Skin = sides, under = false): this {
    this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], [0, 0, 1], sides);
    this.quad([[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], [0, 0, -1], sides);
    this.quad([[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], [1, 0, 0], sides);
    this.quad([[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], [-1, 0, 0], sides);
    this.quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], top);
    if (under) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], top);
    return this;
  }

  /** An upright round thing with so many sides, that may narrow. */
  round(x: number, z: number, y0: number, y1: number, r0: number, r1: number, sides: number, skin: Skin, top: Skin | null = skin): this {
    const at = (i: number, r: number, y: number): Point => [x + r * Math.cos((i * 2 * Math.PI) / sides), y, z + r * Math.sin((i * 2 * Math.PI) / sides)];
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.5) * 2 * Math.PI) / sides;
      this.quad([at(i + 1, r1, y1), at(i, r1, y1), at(i, r0, y0), at(i + 1, r0, y0)], [Math.cos(a), 0, Math.sin(a)], skin);
    }
    if (top) this.outline(Array.from({ length: sides }, (_, i) => at(i, r1, y1)), [0, 1, 0], () => regionMiddle(top.region), top);
    return this;
  }

  done(): MeshData {
    return this.mesh.done();
  }
}

export const regionMiddle = ([x, y, w, h]: Region = [0, 0, 96, 96]): [number, number] => [(x + w / 2) / 96, (y + h / 2) / 96];
