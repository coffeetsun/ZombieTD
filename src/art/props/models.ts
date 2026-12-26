import { CAR_BODIES, type PropKind, TREE_SHAPES } from '../../content/props.ts';
import { type SurfaceId, tileIndex } from '../../content/surfaces.ts';
import type { Colour } from '../../core/colour.ts';
import { createRng } from '../../core/rng.ts';
import { type Brush, MeshBuilder, type MeshData, plain, type Point, SURFACE } from '../../sim/city/mesh.ts';
import { CAR_AT, CARD_AT, type Region, ROOF_AT, THING_AT } from './pictures.ts';

/** Models stand on the ground at their middle and face along x. z is to their right. Metres. */

/** Which of a kind's models a variant uses, and how many models there are. */
export const MODELS: Record<PropKind, number> = { lamp: 1, tree: TREE_SHAPES.length, bush: 1, car: CAR_BODIES.length, bin: 1, bench: 1, busStop: 1, bicycle: 1, hydrant: 1, bollard: 1, vending: 1, tank: 2, acUnit: 1, vent: 1, railing: 1, plant: 1, hatch: 1, skylight: 1, duct: 1 };

const WHITE: Colour = [255, 255, 255];

interface Skin {
  region?: Region;
  tint?: Colour;
  /** Takes the colour of the one it belongs to. */
  painted?: boolean;
}

class Shape {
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

const regionMiddle = ([x, y, w, h]: Region = [0, 0, 96, 96]): [number, number] => [(x + w / 2) / 96, (y + h / 2) / 96];

const STEEL: Skin = { region: THING_AT.steel };
const BLACK: Skin = { region: THING_AT.black };
const PALE: Skin = { region: THING_AT.white, tint: [214, 214, 212] };

function lamp(): MeshData {
  const s = new Shape('things');
  const pole: Skin = { region: THING_AT.steel, tint: [170, 176, 182] };
  s.round(0, 0, 0, 0.9, 0.12, 0.1, 6, pole, null);
  s.round(0, 0, 0.9, 7.8, 0.075, 0.05, 5, pole, null);
  s.box([-0.05, 7.72, -0.04], [1.7, 7.82, 0.04], pole);
  s.box([1.1, 7.62, -0.14], [1.9, 7.74, 0.14], { region: THING_AT.steel, tint: [140, 146, 152] });
  s.quad([[1.15, 7.6, -0.12], [1.85, 7.6, -0.12], [1.85, 7.6, 0.12], [1.15, 7.6, 0.12]], [0, -1, 0], { region: THING_AT.lens });
  return s.done();
}

/** How each kind of tree is built: its trunk, and a crown of so many cards around a middle. */
const TREES = {
  round: { trunk: 2.3, thick: 0.17, middle: 4.4, wide: 2.0, high: 1.9, cards: 13, size: 2.5, tile: 'leaf' },
  needle: { trunk: 1.5, thick: 0.13, middle: 4.4, wide: 1.05, high: 3.0, cards: 13, size: 1.9, tile: 'needle' },
  broad: { trunk: 2.6, thick: 0.2, middle: 4.5, wide: 2.6, high: 1.3, cards: 15, size: 2.5, tile: 'leaf' },
  column: { trunk: 1.1, thick: 0.13, middle: 4.3, wide: 0.75, high: 3.6, cards: 14, size: 1.55, tile: 'leaf' },
  spreading: { trunk: 3.1, thick: 0.24, middle: 4.9, wide: 4.1, high: 0.85, cards: 19, size: 2.6, tile: 'leaf' },
} as const;

const BARK: Colour = [196, 206, 214];

function tree(which: number): MeshData {
  const shape = TREE_SHAPES[which] as (typeof TREE_SHAPES)[number];
  if (shape === 'palm') return palm();
  if (shape === 'twin') return twin();
  const { trunk, thick, middle, wide, high, cards, size, tile } = TREES[shape];
  const s = new Shape('bark');
  s.round(0, 0, 0, trunk + 0.8, thick, thick * 0.6, 5, { region: [0, 0, 20, 96], tint: BARK }, null);
  for (const [a, up] of [[0.6, 0.5], [2.9, 0.9], [4.8, 0.2]] as const) {
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const foot: Point = [0, trunk - 0.2 + up * 0.4, 0];
    const end: Point = [dx * wide * 0.55, trunk + 1 + up * 0.6, dz * wide * 0.55];
    s.quad([[foot[0] - dz * 0.06, foot[1], foot[2] + dx * 0.06], [end[0] - dz * 0.03, end[1], end[2] + dx * 0.03], [end[0] + dz * 0.03, end[1], end[2] - dx * 0.03], [foot[0] + dz * 0.06, foot[1], foot[2] - dx * 0.06]], [0, 1, 0], { region: [0, 0, 10, 60], tint: BARK });
  }
  s.use(tile, true);
  crown(s, middle, wide, high, cards, size, which);
  return s.done();
}

/** A stem from one spot to another, seen from all sides. */
function stem(s: Shape, from: Point, to: Point, r0: number, r1: number): void {
  const ring = ([x, y, z]: Point, r: number, i: number): Point => [x + r * Math.cos((i * 2 * Math.PI) / 5), y, z + r * Math.sin((i * 2 * Math.PI) / 5)];
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / 5;
    s.quad([ring(to, r1, i + 1), ring(to, r1, i), ring(from, r0, i), ring(from, r0, i + 1)], [Math.cos(a), 0, Math.sin(a)], { region: [0, 0, 20, 96], tint: BARK });
  }
}

/** A stem that parts in two, each with a crown of its own, one higher than the other. */
function twin(): MeshData {
  const s = new Shape('bark');
  const fork: Point = [0.05, 1.5, 0];
  stem(s, [0, 0, 0], fork, 0.19, 0.15);
  stem(s, fork, [0.75, 3.7, 0.2], 0.13, 0.07);
  stem(s, fork, [-0.65, 4.9, -0.25], 0.13, 0.06);
  s.use('leaf', true);
  crown(s, 3.8, 1.35, 1.25, 9, 2.0, 11, [1.0, 0.25]);
  crown(s, 5.2, 1.3, 1.5, 9, 2.0, 12, [-0.95, -0.3]);
  return s.done();
}

/** A bare stem that leans a little, and long leaves that rise from its top and hang down. */
function palm(): MeshData {
  const s = new Shape('bark');
  const top: Point = [0.55, 6.1, 0.1];
  stem(s, [0, 0, 0], [0.12, 3, 0], 0.17, 0.12);
  stem(s, [0.12, 3, 0], top, 0.12, 0.1);
  s.use('cards', true);
  const luck = createRng(77);
  const [x, y, w, h] = CARD_AT.frond;
  for (let n = 0; n < 13; n++) {
    const a = n * 2.39996;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    // The young ones in the middle stand up, the old ones hang.
    const rise = 1.1 - (n / 12) * 1.5 + luck.next() * 0.15;
    const at = (out: number, up: number, side: number): Point => [top[0] + dx * out - dz * side, top[1] + up - Math.abs(side) * 0.25, top[2] + dz * out + dx * side];
    const [mid, end] = [[1.35, rise * 0.75], [2.55, rise * 0.75 - 1.05]] as const;
    const shade = 200 + Math.round((1 - n / 12) * 55);
    const skin = (from: number): Skin => ({ region: [x + from, y, w / 2, h], tint: [shade, shade, shade], painted: true });
    const first = s.mesh.corners;
    s.quad([at(0, 0, -0.35), at(mid[0], mid[1], -0.4), at(mid[0], mid[1], 0.4), at(0, 0, 0.35)], [0, 1, 0], skin(0));
    s.quad([at(mid[0], mid[1], -0.4), at(end[0], end[1], -0.35), at(end[0], end[1], 0.35), at(mid[0], mid[1], 0.4)], [0, 1, 0], skin(w / 2));
    for (let k = first; k < s.mesh.corners; k++) s.mesh.lean(k, [dx * 0.5, 0.85, dz * 0.5]);
  }
  return s.done();
}

/** A large box that cools or airs a building, 3 m long, on feet, with two fans in its top. */
function plant(): MeshData {
  const s = new Shape('roofs');
  const [low, high] = [0.18, 1.62];
  for (const x of [-1.3, 1.18]) for (const z of [-0.7, 0.58]) s.box([x, 0, z], [x + 0.12, low, z + 0.12], { region: ROOF_AT.duct, tint: [120, 124, 130] });
  for (const side of [1, -1]) {
    const z = 0.78 * side;
    s.quad([[-1.5 * side, high, z], [0, high, z], [0, low, z], [-1.5 * side, low, z]], [0, 0, side], { region: ROOF_AT.louvres });
    s.quad([[0, high, z], [1.5 * side, high, z], [1.5 * side, low, z], [0, low, z]], [0, 0, side], { region: ROOF_AT.panels });
    s.quad([[1.5 * side, high, 0.78 * side], [1.5 * side, high, -0.78 * side], [1.5 * side, low, -0.78 * side], [1.5 * side, low, 0.78 * side]], [side, 0, 0], { region: ROOF_AT.end });
  }
  s.quad([[-1.5, high, -0.78], [1.5, high, -0.78], [1.5, high, 0.78], [-1.5, high, 0.78]], [0, 1, 0], { region: [52, 78, 18, 12], tint: [214, 218, 220] });
  for (const x of [-0.72, 0.72]) {
    s.round(x, 0, high, high + 0.22, 0.6, 0.58, 8, { region: ROOF_AT.duct }, null);
    s.quad([[x - 0.42, high + 0.2, -0.42], [x + 0.42, high + 0.2, -0.42], [x + 0.42, high + 0.2, 0.42], [x - 0.42, high + 0.2, 0.42]], [0, 1, 0], { region: ROOF_AT.fan });
  }
  return s.done();
}

/** A pitched lantern of glass on an upstand, 3 m long. */
function skylight(): MeshData {
  const s = new Shape('roofs');
  s.box([-1.5, 0, -0.8], [1.5, 0.32, 0.8], { region: ROOF_AT.duct, tint: [196, 200, 204] });
  for (const side of [1, -1]) {
    for (let n = 0; n < 5; n++) {
      const [a, b] = [-1.45 + n * 0.58, -1.45 + (n + 1) * 0.58];
      s.quad([[a, 0.78, 0], [b, 0.78, 0], [b, 0.32, 0.76 * side], [a, 0.32, 0.76 * side]], [0, 1, side], { region: ROOF_AT.pane });
    }
    s.outline([[1.45 * side, 0.78, 0], [1.45 * side, 0.32, 0.76], [1.45 * side, 0.32, -0.76]], [side, 0, 0], (p) => [(87 + p[2] * 10) / 96, (74 - (p[1] - 0.32) * 40) / 96]);
  }
  return s.done();
}

/** 3 m of duct on low feet. */
function duct(): MeshData {
  const s = new Shape('roofs');
  for (const x of [-1.2, 1.1]) s.box([x, 0, -0.26], [x + 0.1, 0.24, 0.26], { region: [52, 92, 4, 1] });
  for (const [a, b] of [[-1.5, 0], [0, 1.5]] as const) s.box([a, 0.24, -0.32], [b, 0.8, 0.32], { region: ROOF_AT.duct }, { region: ROOF_AT.duct, tint: [226, 230, 232] });
  return s.done();
}

/** Cards of leaves on an egg around the middle. Their light is that of the egg, so the crown looks round and not like paper. */
function crown(s: Shape, middle: number, wide: number, high: number, cards: number, size: number, salt: number, [ox, oz]: readonly [number, number] = [0, 0]): void {
  const luck = createRng(40 + salt);
  for (let n = 0; n < cards; n++) {
    // Spread evenly over the egg, from its top down.
    const y = 1 - ((n + 0.5) / cards) * 1.75;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = n * 2.39996 + luck.next() * 0.5;
    const out: Point = [Math.cos(a) * r, y, Math.sin(a) * r];
    const at: Point = [ox + out[0] * wide * 0.62, middle + y * high * 0.72, oz + out[2] * wide * 0.62];
    // The card leans half way between lying on the egg and standing up.
    const lean: Point = [out[0], (out[1] * 0.75 + 0.25) * Math.min(1, wide / high), out[2]];
    const long = Math.hypot(...lean) || 1;
    const normal = lean.map((v) => v / long) as [number, number, number];
    const side = Math.hypot(normal[0], normal[2]) < 0.05 ? [1, 0, 0] : [normal[2] / Math.hypot(normal[0], normal[2]), 0, -normal[0] / Math.hypot(normal[0], normal[2])];
    const up = [side[1] as number * normal[2] - (side[2] as number) * normal[1], (side[2] as number) * normal[0] - (side[0] as number) * normal[2], (side[0] as number) * normal[1] - (side[1] as number) * normal[0]];
    const sign = (up[1] as number) < 0 ? -1 : 1;
    const half = (size / 2) * (0.85 + luck.next() * 0.3);
    const corner = (u: number, v: number): Point => [0, 1, 2].map((k) => (at[k] as number) + (side[k] as number) * u * half + (up[k] as number) * v * half * sign).map((v2, k) => (k === 1 ? Math.max(0, v2) : v2)) as [number, number, number];
    const shade = 0.78 + 0.22 * ((y + 0.75) / 1.75);
    const tint = Math.round(255 * shade);
    const first = s.mesh.corners;
    s.quad([corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)], normal, { tint: [tint, tint, tint], painted: true });
    for (let k = first; k < s.mesh.corners; k++) s.mesh.lean(k, [out[0] * 0.8, out[1] * 0.8 + 0.7, out[2] * 0.8]);
  }
}

function bush(): MeshData {
  const s = new Shape('leaf', true);
  crown(s, 0.42, 0.6, 0.5, 6, 1.15, 9);
  return s.done();
}

function car(which: number): MeshData {
  const { long, wide, high, waist, hood, boot, slope, rear } = CAR_BODIES[which] as (typeof CAR_BODIES)[number];
  const s = new Shape('car');
  const [front, back, half] = [long / 2, -long / 2, wide / 2];
  const low = 0.24;
  const paint: Skin = { region: CAR_AT.paint, painted: true };
  const dark: Skin = { region: CAR_AT.dark };
  const nose = waist - 0.12;
  const [w0, w1] = [front - hood, back + boot];
  const roof = half * 0.86;
  const [r0, r1] = [w0 - slope, w1 + rear];
  // The dark under it, which no light reaches.
  s.quad([[back - 0.05, 0.05, -half - 0.05], [front + 0.05, 0.05, -half - 0.05], [front + 0.05, 0.05, half + 0.05], [back - 0.05, 0.05, half + 0.05]], [0, 1, 0], dark);
  for (const side of [1, -1]) {
    const z = half * side;
    // From each bumper to the middle. The picture is cut where the car is shorter, never squeezed.
    for (const [end, region] of [[front, CAR_AT.front], [back, CAR_AT.rear]] as const) {
      const way = end > 0 ? -1 : 1;
      const uv = (p: Point): [number, number] => [(region[0] + Math.min(69.5, Math.abs(p[0] - end) * 32)) / 96, (region[1] + 0.3 + ((waist - p[1]) / (waist - low)) * 19.2) / 96];
      const top = end > 0 ? nose : waist;
      s.outline([[0, low, z], [end, low, z], [end, top, z], [end + way * (end > 0 ? hood : 0.02), waist, z], [0, waist, z]], [0, 0, side], uv, { painted: true });
    }
    // Glass between the pillars.
    const inner = roof * side;
    const uv = (p: Point): [number, number] => [Math.min(95.5, Math.max(0.5, 48 + (p[0] - (w0 + w1) / 2) * 32 * Math.min(1, 3 / (w0 - w1)))) / 96, (76.5 + ((high - 0.05 - p[1]) / (high - waist)) * 15) / 96];
    s.outline([[w1, waist, z], [r1, high - 0.05, inner], [r0, high - 0.05, inner], [w0, waist, z]], [0, 0.3, side], uv, { painted: true });
    for (const x of [front - 0.78, back + 0.76]) {
      const r = 0.32;
      const rim = Array.from({ length: 8 }, (_, i): Point => [x + r * Math.cos((i * Math.PI) / 4 + 0.39), r + r * Math.sin((i * Math.PI) / 4 + 0.39), z + 0.02 * side]);
      s.outline(rim, [0, 0, side], (p) => [(CAR_AT.wheel[0] + 10 + ((p[0] - x) / r) * 9.6) / 96, (CAR_AT.wheel[1] + 10 - ((p[1] - r) / r) * 9.6) / 96]);
    }
  }
  s.quad([[front, nose, half], [front, nose, -half], [front, low, -half], [front, low, half]], [1, 0, 0], { region: CAR_AT.nose, painted: true });
  s.quad([[back, waist, -half], [back, waist, half], [back, low, half], [back, low, -half]], [-1, 0, 0], { region: CAR_AT.tail, painted: true });
  s.quad([[w0, waist, -half], [w0, waist, half], [front, nose, half], [front, nose, -half]], [0, 1, 0], paint);
  if (boot > 0.2) s.quad([[back, waist, -half], [back, waist, half], [w1, waist, half], [w1, waist, -half]], [0, 1, 0], paint);
  s.quad([[r0, high - 0.05, -roof], [r0, high - 0.05, roof], [w0, waist, half], [w0, waist, -half]], [1, 1, 0], { region: CAR_AT.pane });
  s.quad([[r1, high - 0.05, roof], [r1, high - 0.05, -roof], [w1, waist, -half], [w1, waist, half]], [-1, 1, 0], { region: CAR_AT.pane });
  // The roof bulges a little, so that it catches the light.
  const rim = [[r1, -roof], [r0, -roof], [r0, roof], [r1, roof]] as const;
  const crownOf = rim.map(([x, z]): Point => [x * 0.86 + ((r0 + r1) / 2) * 0.14, high, z * 0.84]);
  rim.forEach(([x, z], i) => {
    const [x2, z2] = rim[(i + 1) % 4] as readonly [number, number];
    s.quad([[x, high - 0.05, z], [x2, high - 0.05, z2], crownOf[(i + 1) % 4] as Point, crownOf[i] as Point], [0, 1, 0], paint);
  });
  s.quad(crownOf as unknown as [Point, Point, Point, Point], [0, 1, 0], paint);
  // Mirrors.
  for (const side of [1, -1]) s.box([w0 - 0.28, waist, side > 0 ? half : -half - 0.14], [w0 - 0.16, waist + 0.13, side > 0 ? half + 0.14 : -half], paint);
  return s.done();
}

function busStop(): MeshData {
  const s = new Shape('things');
  for (const x of [-1.45, 1.45]) for (const z of [0.5, -0.45]) s.box([x - 0.03, 0, z - 0.03], [x + 0.03, 2.3, z + 0.03], STEEL);
  s.box([-1.6, 2.3, -0.65], [1.6, 2.42, 0.6], { region: THING_AT.steel, tint: [150, 158, 164] }, { region: THING_AT.white, tint: [176, 180, 182] }, true);
  s.quad([[-1.42, 2.1, 0.5], [1.42, 2.1, 0.5], [1.42, 0.35, 0.5], [-1.42, 0.35, 0.5]], [0, 0, -1], { region: THING_AT.glass });
  s.box([-1.0, 0.42, 0.12], [0.9, 0.48, 0.46], { region: THING_AT.slats });
  for (const x of [-0.8, 0.7]) s.box([x, 0, 0.24], [x + 0.06, 0.42, 0.34], BLACK);
  s.quad([[-1.4, 1.85, 0.47], [-0.85, 1.85, 0.47], [-0.85, 1.05, 0.47], [-1.4, 1.05, 0.47]], [0, 0, -1], { region: THING_AT.timetable });
  s.box([1.72, 0, -0.42], [1.78, 2.9, -0.36], STEEL);
  s.box([1.72, 2.25, -0.68], [1.78, 2.95, -0.12], { region: THING_AT.busSign });
  return s.done();
}

function bench(): MeshData {
  const s = new Shape('things');
  s.box([-0.8, 0.41, -0.18], [0.8, 0.46, 0.26], { region: THING_AT.slats });
  s.quad([[-0.8, 0.88, -0.27], [0.8, 0.88, -0.27], [0.8, 0.52, -0.2], [-0.8, 0.52, -0.2]], [0, 0, 1], { region: THING_AT.slats });
  s.quad([[0.8, 0.88, -0.29], [-0.8, 0.88, -0.29], [-0.8, 0.52, -0.22], [0.8, 0.52, -0.22]], [0, 0, -1], { region: THING_AT.slats });
  for (const x of [-0.68, 0.62]) {
    s.box([x, 0, -0.2], [x + 0.06, 0.41, -0.14], BLACK);
    s.box([x, 0, 0.16], [x + 0.06, 0.41, 0.22], BLACK);
    s.box([x, 0.46, -0.27], [x + 0.06, 0.86, -0.22], BLACK);
  }
  return s.done();
}

const card = (region: Region, long: number, high: number, painted: boolean): MeshData =>
  new Shape('cards', true).quad([[-long / 2, high, 0], [long / 2, high, 0], [long / 2, 0, 0], [-long / 2, 0, 0]], [0, 0, 1], { region, painted }).done();

function tank(which: number): MeshData {
  const s = new Shape('things');
  const legs: Skin = { region: THING_AT.steel, tint: [150, 156, 162] };
  for (const x of [-0.8, 0.74]) for (const z of [-0.8, 0.74]) s.box([x, 0, z], [x + 0.08, 0.7, z + 0.08], legs);
  if (which === 0) s.box([-1, 0.7, -1], [1, 2.3, 1], { region: THING_AT.tank }, { region: THING_AT.white, tint: [206, 206, 200] });
  else {
    s.round(0, 0, 0.7, 2.4, 1, 1, 10, { region: THING_AT.tank, tint: [222, 226, 230] }, null);
    s.round(0, 0, 2.4, 2.75, 1.02, 0.12, 10, { region: THING_AT.white, tint: [190, 194, 198] });
  }
  s.box([-0.06, 0, 1.0], [0.06, 1.2, 1.1], legs);
  return s.done();
}

function vending(): MeshData {
  const s = new Shape('things');
  const side: Skin = { region: THING_AT.white, painted: true };
  s.box([-0.5, 0.04, -0.33], [0.5, 1.83, 0.33], side, side);
  // Its back, which breathes.
  s.quad([[0.5, 1.83, -0.335], [-0.5, 1.83, -0.335], [-0.5, 0.04, -0.335], [0.5, 0.04, -0.335]], [0, 0, -1], { region: THING_AT.machineBack });
  s.quad([[-0.5, 1.83, 0.335], [0.5, 1.83, 0.335], [0.5, 0.04, 0.335], [-0.5, 0.04, 0.335]], [0, 0, 1], { region: THING_AT.vending });
  return s.done();
}

function acUnit(): MeshData {
  const s = new Shape('things');
  const plainSide: Skin = { region: [54, 14, 5, 4] };
  for (const x of [-0.36, 0.3]) s.box([x, 0, -0.2], [x + 0.08, 0.12, 0.2], BLACK);
  s.box([-0.42, 0.12, -0.17], [0.42, 0.8, 0.17], plainSide, { region: THING_AT.white, tint: [205, 208, 208] });
  s.quad([[-0.42, 0.8, 0.172], [0.42, 0.8, 0.172], [0.42, 0.12, 0.172], [-0.42, 0.12, 0.172]], [0, 0, 1], { region: THING_AT.cooler });
  return s.done();
}

function make(kind: PropKind, which: number): MeshData {
  switch (kind) {
    case 'lamp':
      return lamp();
    case 'tree':
      return tree(which);
    case 'bush':
      return bush();
    case 'car':
      return car(which);
    case 'busStop':
      return busStop();
    case 'bench':
      return bench();
    case 'bicycle':
      return card(CARD_AT.bicycle, 1.75, 1.06, true);
    case 'railing':
      return card(CARD_AT.railing, 2, 1.1, false);
    case 'tank':
      return tank(which);
    case 'vending':
      return vending();
    case 'acUnit':
      return acUnit();
    case 'bin':
      return new Shape('things').round(0, 0, 0, 0.86, 0.23, 0.26, 7, { region: THING_AT.bin }, { region: THING_AT.black }).done();
    case 'hydrant':
      return new Shape('things').round(0, 0, 0, 0.62, 0.13, 0.12, 6, { region: THING_AT.hydrant }, null).round(0, 0, 0.62, 0.76, 0.14, 0.04, 6, { region: [83, 14, 4, 4] }).box([-0.05, 0.36, -0.22], [0.05, 0.48, 0.22], { region: [83, 14, 4, 4] }).done();
    case 'bollard':
      return new Shape('things').round(0, 0, 0, 0.8, 0.06, 0.06, 6, { region: THING_AT.steel, tint: [120, 124, 130] }).round(0, 0, 0.58, 0.68, 0.066, 0.066, 6, PALE, null).done();
    case 'plant':
      return plant();
    case 'skylight':
      return skylight();
    case 'duct':
      return duct();
    case 'hatch':
      return new Shape('things').box([-0.5, 0, -0.45], [0.5, 0.4, 0.45], { region: THING_AT.steel, tint: [176, 182, 188] }, { region: THING_AT.white, tint: [186, 190, 192] }).box([-0.54, 0.4, -0.49], [0.54, 0.47, 0.49], STEEL, { region: THING_AT.white, tint: [206, 208, 206] }).box([-0.12, 0.47, 0.3], [0.12, 0.52, 0.36], BLACK).done();
    case 'vent':
      return new Shape('things').round(0, 0, 0, 0.55, 0.12, 0.12, 6, STEEL, null).round(0, 0, 0.5, 0.78, 0.24, 0.18, 7, { region: THING_AT.steel, tint: [196, 200, 204] }).done();
  }
}

/** Every model of a kind. A thing's own is the one at its variant's place, going round. */
export const modelsOf = (kind: PropKind): MeshData[] => Array.from({ length: MODELS[kind] }, (_, i) => make(kind, i));
