import type { PropKind } from '../../content/props.ts';
import type { Colour } from '../../core/colour.ts';
import type { MeshData, Point } from '../../sim/city/mesh.ts';
import { CARD_AT, THING_AT } from './pictures.ts';
import { Shape, type Skin } from './shape.ts';

/** What stands in parks and gardens: things to play and train on, courts, flowers, hedges. The same rules as in `models.ts`. */

type ParkKind = Extract<PropKind, 'flowers' | 'swing' | 'slide' | 'climber' | 'seesaw' | 'spring' | 'bars' | 'stepper' | 'table' | 'parkLamp' | 'goal' | 'hoop' | 'net' | 'fountain' | 'statue' | 'grave' | 'hedge' | 'stoneWall' | 'tap'>;

const paint = (tint: Colour): Skin => ({ region: THING_AT.white, tint });
const [RED, YELLOW, BLUE, GREEN, CREAM] = [paint([186, 84, 74]), paint([222, 180, 92]), paint([98, 126, 164]), paint([104, 142, 104]), paint([232, 226, 208])];
const STEEL: Skin = { region: THING_AT.steel };
const BLACK: Skin = { region: THING_AT.black };
const WOOD: Skin = { region: THING_AT.slats };
const NET: Skin = { region: CARD_AT.mesh };
const STONE: Colour = [226, 222, 214];

/** A thin bar from one spot to another, as two flat pieces across each other. */
function bar(s: Shape, a: Point, b: Point, half: number, skin: Skin): void {
  const flat = Math.abs(a[1] - b[1]) < Math.hypot(a[0] - b[0], a[2] - b[2]);
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const long = Math.hypot(dx, dz) || 1;
  const side: Point = Math.hypot(dx, dz) < 0.05 ? [1, 0, 0] : [-dz / long, 0, dx / long];
  const other: Point = flat ? [0, 1, 0] : [side[2], 0, -side[0]];
  for (const [u, toward] of [[side, other], [other, side]] as const) {
    for (const way of [1, -1]) {
      const at = (p: Point, k: number): Point => [p[0] + u[0] * half * k, p[1] + u[1] * half * k, p[2] + u[2] * half * k];
      s.quad([at(a, -1), at(b, -1), at(b, 1), at(a, 1)], [toward[0] * way, toward[1] * way + 0.01, toward[2] * way], skin);
    }
  }
}

function flowers(which: number): MeshData {
  const s = new Shape('cards', true);
  const region = which === 0 ? CARD_AT.flowersA : CARD_AT.flowersB;
  for (const [x, z, turn] of [[0, -0.22, 0.1], [0.05, 0.2, -0.12], [-0.3, 0, 1.4], [0.3, 0, 1.75]] as const) {
    const [c, q] = [Math.cos(turn) * 0.61, Math.sin(turn) * 0.61];
    s.quad([[x - c, 0.53, z - q], [x + c, 0.53, z + q], [x + c, 0, z + q], [x - c, 0, z - q]], [0, 0.4, 1], { region });
  }
  // Seen from above they are leaves and blossoms too.
  for (const [z, y] of [[-0.2, 0.36], [0.16, 0.4]] as const) s.quad([[-0.6, y, z - 0.26], [0.6, y, z - 0.26], [0.6, y - 0.03, z + 0.26], [-0.6, y - 0.03, z + 0.26]], [0, 1, 0], { region });
  return s.done();
}

/** Two seats on ropes from a beam. */
function swing(): MeshData {
  const s = new Shape('things');
  for (const x of [-1.6, 1.6]) for (const z of [-0.65, 0.65]) bar(s, [x, 0, z], [x * 0.94, 2.25, 0], 0.045, BLUE);
  s.box([-1.56, 2.2, -0.05], [1.56, 2.3, 0.05], BLUE);
  for (const [x, lean] of [[-0.7, 0.12], [0.7, -0.05]] as const) {
    for (const k of [-0.2, 0.2]) bar(s, [x + k, 2.2, 0], [x + k, 0.5, lean], 0.012, BLACK);
    s.box([x - 0.24, 0.45, lean - 0.1], [x + 0.24, 0.49, lean + 0.1], RED);
  }
  return s.done();
}

/** Steps up one end, and down the other on a sheet of steel. */
function slide(): MeshData {
  const s = new Shape('things');
  for (const z of [-0.3, 0.3]) {
    bar(s, [-1.55, 0, z], [-0.95, 1.45, z], 0.035, YELLOW);
    bar(s, [-0.6, 0, z], [-0.6, 2.05, z], 0.035, YELLOW);
    bar(s, [-0.95, 1.45, z], [-0.95, 2.05, z], 0.035, YELLOW);
  }
  for (let n = 1; n < 5; n++) s.box([-1.5 + n * 0.12, n * 0.28, -0.3], [-1.4 + n * 0.12, n * 0.28 + 0.04, 0.3], STEEL);
  s.box([-0.95, 1.41, -0.3], [-0.55, 1.46, 0.3], RED);
  const [top, low, end] = [[-0.55, 1.46], [1.2, 0.28], [1.65, 0.24]] as const;
  for (const [[x0, y0], [x1, y1]] of [[top, low], [low, end]] as const) {
    s.quad([[x0, y0, -0.26], [x1, y1, -0.26], [x1, y1, 0.26], [x0, y0, 0.26]], [0.5, 1, 0], { region: THING_AT.steel, tint: [240, 242, 244] });
    s.quad([[x0, y0, -0.26], [x1, y1, -0.26], [x1, y1, 0.26], [x0, y0, 0.26]], [-0.5, -1, 0], STEEL);
    for (const z of [-0.26, 0.26]) for (const way of [1, -1]) s.quad([[x0, y0 + 0.18, z], [x1, y1 + 0.18, z], [x1, y1, z], [x0, y0, z]], [0, 0, way], RED);
  }
  bar(s, [1.1, 0, 0], [1.1, 0.3, 0], 0.05, STEEL);
  return s.done();
}

/** A tower with a roof, a net to climb and a bridge to a second one. */
function climber(): MeshData {
  const s = new Shape('things');
  const tower = (x: number, z: number, floor: number, roof: Skin | null): void => {
    for (const u of [-0.55, 0.55]) for (const v of [-0.55, 0.55]) s.box([x + u - 0.05, 0, z + v - 0.05], [x + u + 0.05, roof ? floor + 1.5 : floor + 0.8, z + v + 0.05], WOOD);
    s.box([x - 0.6, floor - 0.06, z - 0.6], [x + 0.6, floor, z + 0.6], WOOD, WOOD, true);
    for (const v of [-0.55, 0.55]) for (const way of [1, -1]) s.quad([[x - 0.5, floor + 0.7, z + v], [x + 0.5, floor + 0.7, z + v], [x + 0.5, floor + 0.1, z + v], [x - 0.5, floor + 0.1, z + v]], [0, 0, way], way * v > 0 ? BLUE : GREEN);
    if (!roof) return;
    const [y0, y1] = [floor + 1.45, floor + 2.1];
    const ring = [[-0.75, -0.75], [0.75, -0.75], [0.75, 0.75], [-0.75, 0.75]] as const;
    ring.forEach(([u, v], i) => {
      const [p, q] = ring[(i + 1) % 4] as readonly [number, number];
      s.quad([[x, y1, z], [x, y1, z], [x + p, y0, z + q], [x + u, y0, z + v]], [u + p, 1.2, v + q], roof);
    });
  };
  tower(-0.85, -0.3, 1.25, RED);
  tower(0.9, 0.3, 0.85, null);
  // The bridge between them.
  s.quad([[-0.3, 1.22, -0.35], [0.35, 0.86, -0.1], [0.35, 0.86, 0.35], [-0.3, 1.22, 0.2]], [0, 1, 0], WOOD);
  s.quad([[-0.3, 1.2, -0.35], [0.35, 0.84, -0.1], [0.35, 0.84, 0.35], [-0.3, 1.2, 0.2]], [0, -1, 0], WOOD);
  s.use('cards', true);
  s.quad([[-1.35, 1.25, 0.3], [-0.35, 1.25, 0.3], [-0.35, 0, 1.15], [-1.35, 0, 1.15]], [0, 0.7, 1], NET);
  return s.done();
}

function seesaw(): MeshData {
  const s = new Shape('things');
  s.box([-0.12, 0, -0.18], [0.12, 0.42, 0.18], STEEL);
  s.quad([[-1.45, 0.2, -0.11], [1.45, 0.76, -0.11], [1.45, 0.76, 0.11], [-1.45, 0.2, 0.11]], [0, 1, 0], RED);
  s.quad([[-1.45, 0.13, -0.11], [1.45, 0.69, -0.11], [1.45, 0.69, 0.11], [-1.45, 0.13, 0.11]], [0, -1, 0], RED);
  for (const way of [1, -1]) s.quad([[-1.45, 0.2, 0.11 * way], [1.45, 0.76, 0.11 * way], [1.45, 0.69, 0.11 * way], [-1.45, 0.13, 0.11 * way]], [0, 0, way], RED);
  for (const [x, y] of [[-1.05, 0.28], [1.05, 0.68]] as const) bar(s, [x, y, -0.2], [x, y + 0.24, 0.2], 0.03, YELLOW);
  return s.done();
}

/** An animal, or a boat, on a thick spring. */
function spring(which: number): MeshData {
  const s = new Shape('things');
  const [body, seat] = which === 0 ? [YELLOW, RED] : [GREEN, CREAM];
  s.round(0, 0, 0, 0.4, 0.13, 0.13, 6, BLACK, null);
  s.box([-0.4, 0.4, -0.13], [0.34, 0.66, 0.13], body, seat, true);
  if (which === 0) {
    s.box([0.28, 0.6, -0.1], [0.54, 0.98, 0.1], body);
    s.box([0.5, 0.74, -0.08], [0.68, 0.9, 0.08], CREAM);
  } else s.box([0.34, 0.5, -0.1], [0.62, 0.76, 0.1], body);
  bar(s, [0.24, 0.84, -0.26], [0.24, 0.84, 0.26], 0.025, BLACK);
  return s.done();
}

/** Two bars to pull oneself up on, one higher. */
function bars(): MeshData {
  const s = new Shape('things');
  for (const [x, y] of [[-1.25, 2.3], [0.05, 2.3], [1.25, 1.7]] as const) s.box([x - 0.05, 0, -0.05], [x + 0.05, y, 0.05], GREEN);
  bar(s, [-1.25, 2.24, 0], [0.05, 2.24, 0], 0.025, STEEL);
  bar(s, [0.05, 1.62, 0], [1.25, 1.62, 0], 0.025, STEEL);
  return s.done();
}

/** Two foot plates that swing under two handles. */
function stepper(): MeshData {
  const s = new Shape('things');
  s.box([-0.55, 0, -0.06], [0.55, 0.08, 0.06], STEEL);
  s.box([-0.06, 0, -0.06], [0.06, 1.25, 0.06], GREEN);
  for (const [z, way] of [[-0.22, 1], [0.22, -1]] as const) {
    bar(s, [0, 1.15, z], [way * 0.3, 0.24, z], 0.03, STEEL);
    bar(s, [0, 1.15, z], [way * -0.22, 1.6, z], 0.03, YELLOW);
    s.box([way * 0.3 - 0.17, 0.2, z - 0.07], [way * 0.3 + 0.17, 0.25, z + 0.07], BLACK);
  }
  bar(s, [0, 1.15, -0.24], [0, 1.15, 0.24], 0.04, STEEL);
  return s.done();
}

/** A table with a bench at each side, in one piece. */
function table(): MeshData {
  const s = new Shape('things');
  s.box([-0.9, 0.7, -0.38], [0.9, 0.76, 0.38], WOOD, WOOD, true);
  for (const z of [-0.72, 0.52]) s.box([-0.9, 0.42, z], [0.9, 0.47, z + 0.24], WOOD, WOOD, true);
  for (const x of [-0.6, 0.6]) {
    s.box([x - 0.04, 0.34, -0.7], [x + 0.04, 0.42, 0.7], BLACK);
    for (const way of [1, -1]) bar(s, [x, 0, 0.55 * way], [x, 0.7, 0.25 * way], 0.04, BLACK);
  }
  return s.done();
}

/** Lower than the lamps of streets, with its light all round. */
function parkLamp(): MeshData {
  const s = new Shape('things');
  const pole: Skin = { region: THING_AT.black, tint: [226, 232, 238] };
  s.round(0, 0, 0, 0.5, 0.1, 0.07, 6, pole, null);
  s.round(0, 0, 0.5, 3.1, 0.045, 0.04, 5, pole, null);
  s.round(0, 0, 3.1, 3.5, 0.12, 0.17, 6, { region: THING_AT.lens }, null);
  s.round(0, 0, 3.5, 3.62, 0.23, 0.05, 6, pole);
  return s.done();
}

/** Posts, a beam and a net behind them: 3 m wide, or 7.3 m. */
function goal(which: number): MeshData {
  const s = new Shape('things');
  const [half, high, deep] = which === 0 ? [1.5, 2, 0.9] : [3.66, 2.44, 1.6];
  for (const x of [-half, half]) s.box([x - 0.05, 0, -0.05], [x + 0.05, high, 0.05], CREAM);
  s.box([-half, high - 0.1, -0.05], [half, high, 0.05], CREAM);
  s.use('cards', true);
  const n = Math.max(2, Math.round(half));
  for (let i = 0; i < n; i++) {
    const [a, b] = [-half + (i * 2 * half) / n, -half + ((i + 1) * 2 * half) / n];
    s.quad([[a, high, 0], [b, high, 0], [b, 0, -deep], [a, 0, -deep]], [0, 1, 1], NET);
  }
  for (const x of [-half, half]) s.quad([[x, high, 0], [x, high, 0], [x, 0, -deep], [x, 0, 0]], [x, 0, 0], NET);
  return s.done();
}

/** A post with an arm, a board and a ring. The board looks along x. */
function hoop(): MeshData {
  const s = new Shape('things');
  s.box([-0.08, 0, -0.08], [0.08, 2.9, 0.08], STEEL);
  bar(s, [0, 2.85, 0], [1.05, 3.2, 0], 0.05, STEEL);
  s.box([1.05, 2.9, -0.9], [1.1, 3.95, 0.9], CREAM);
  s.quad([[1.105, 3.55, 0.3], [1.105, 3.55, -0.3], [1.105, 3.1, -0.3], [1.105, 3.1, 0.3]], [1, 0, 0], RED);
  s.quad([[1.108, 3.5, 0.25], [1.108, 3.5, -0.25], [1.108, 3.15, -0.25], [1.108, 3.15, 0.25]], [1, 0, 0], CREAM);
  for (let i = 0; i < 8; i++) {
    const at = (k: number): Point => [1.36 + 0.23 * Math.cos((k * Math.PI) / 4), 3.05, 0.23 * Math.sin((k * Math.PI) / 4)];
    const [a, b] = [at(i), at(i + 1)];
    for (const way of [1, -1]) s.quad([[a[0], 3.07, a[2]], [b[0], 3.07, b[2]], [b[0], 3.02, b[2]], [a[0], 3.02, a[2]]], [way * ((a[0] + b[0]) / 2 - 1.36), 0, way * (a[2] + b[2])], RED);
  }
  s.use('cards', true).round(1.36, 0, 2.62, 3.03, 0.12, 0.23, 6, NET, null);
  return s.done();
}

/** The net of a tennis court, 12.8 m from post to post. */
function net(): MeshData {
  const s = new Shape('things');
  for (const x of [-6.4, 6.4]) s.round(x, 0, 0, 1.08, 0.05, 0.05, 5, GREEN);
  s.box([-6.4, 0.95, -0.02], [6.4, 1.02, 0.02], CREAM);
  s.use('cards', true);
  for (let i = 0; i < 10; i++) s.quad([[-6.4 + i * 1.28, 0.95, 0], [-5.12 + i * 1.28, 0.95, 0], [-5.12 + i * 1.28, 0.05, 0], [-6.4 + i * 1.28, 0.05, 0]], [0, 0, 1], { region: CARD_AT.mesh, tint: [90, 96, 92] });
  return s.done();
}

/** A round basin with a bowl on a stem, and water in both. */
function fountain(): MeshData {
  const s = new Shape('deck');
  const stone: Skin = { region: [0, 40, 96, 16], tint: STONE };
  s.round(0, 0, 0, 0.5, 1.75, 1.7, 14, stone, null);
  s.round(0, 0, 0, 0.5, 1.45, 1.45, 14, { region: [0, 40, 96, 16], tint: [170, 168, 164] }, null);
  for (let i = 0; i < 14; i++) {
    const at = (k: number, r: number): Point => [r * Math.cos((k * Math.PI) / 7), 0.5, r * Math.sin((k * Math.PI) / 7)];
    s.quad([at(i, 1.45), at(i + 1, 1.45), at(i + 1, 1.7), at(i, 1.7)], [0, 1, 0], { region: [0, 0, 20, 12], tint: STONE });
  }
  s.round(0, 0, 0.3, 1.1, 0.2, 0.14, 8, stone, null);
  s.round(0, 0, 1.1, 1.35, 0.2, 0.62, 10, stone, null);
  s.use('water-a');
  for (const [r, y, n] of [[1.45, 0.36, 14], [0.58, 1.31, 10]] as const) s.outline(Array.from({ length: n }, (_, i): Point => [r * Math.cos((i * 2 * Math.PI) / n), y, r * Math.sin((i * 2 * Math.PI) / n)]), [0, 1, 0], (p) => [0.5 + p[0] / 3, 0.5 + p[2] / 3], { tint: [214, 232, 240] });
  return s.done();
}

/** Shapes piled on a block, that mean nothing in particular. */
function statue(which: number): MeshData {
  const s = new Shape('deck');
  s.box([-0.55, 0, -0.55], [0.55, 0.75, 0.55], { region: [0, 40, 40, 24], tint: STONE });
  s.use('things');
  const bronze: Skin = { region: THING_AT.steel, tint: which === 0 ? [150, 168, 150] : [176, 148, 118] };
  if (which === 0) {
    s.round(0, 0, 0.75, 1.5, 0.22, 0.34, 7, bronze, null);
    s.round(0.05, 0, 1.5, 2.2, 0.34, 0.16, 7, bronze, null);
    s.round(0.05, 0, 2.2, 2.6, 0.16, 0.2, 7, bronze);
  } else {
    s.box([-0.32, 0.75, -0.2], [0.1, 1.9, 0.2], bronze);
    s.box([-0.1, 1.5, -0.32], [0.42, 2.5, 0.1], bronze, bronze, true);
  }
  return s.done();
}

function grave(which: number): MeshData {
  const s = new Shape('deck');
  const stone: Skin = { region: [4, 40, 26, 30], tint: which === 0 ? [206, 206, 204] : which === 1 ? [150, 150, 156] : [224, 214, 200] };
  if (which === 2) s.box([-0.32, 0, -0.22], [0.32, 0.28, 0.22], stone);
  else {
    s.box([-0.36, 0, -0.14], [0.36, 0.14, 0.14], stone);
    s.box([-0.29, 0.14, -0.07], [0.29, which === 0 ? 0.92 : 1.12, 0.07], stone);
  }
  return s.done();
}

/** 2 m of cut leaves. */
function hedge(): MeshData {
  const side: Skin = { region: [20, 28, 56, 36], painted: true };
  return new Shape('leaf').box([-1, 0, -0.32], [1, 1.15, 0.32], side, { region: [16, 20, 60, 20], tint: [255, 255, 255], painted: true }).done();
}

/** 2 m of wall as high as a chest, with a cap. */
function stoneWall(): MeshData {
  return new Shape('deck').box([-1, 0, -0.11], [1, 0.95, 0.11], { region: [0, 32, 64, 30], tint: [214, 206, 194] }).box([-1, 0.95, -0.16], [1, 1.05, 0.16], { region: [0, 0, 64, 6], tint: STONE }).done();
}

/** Water to drink, from a post. */
function tap(): MeshData {
  const s = new Shape('things');
  s.box([-0.12, 0, -0.12], [0.12, 0.85, 0.12], GREEN);
  s.round(0, 0, 0.85, 0.95, 0.12, 0.2, 7, STEEL);
  return s.done();
}

export const PARK: Record<ParkKind, (which: number) => MeshData> = { flowers, swing, slide, climber, seesaw, spring, bars, stepper, table, parkLamp, goal, hoop, net, fountain, statue, grave, hedge, stoneWall, tap };
/** How many models each has. */
export const PARK_MODELS: Record<ParkKind, number> = { flowers: 2, swing: 1, slide: 1, climber: 1, seesaw: 1, spring: 2, bars: 1, stepper: 1, table: 1, parkLamp: 1, goal: 2, hoop: 1, net: 1, fountain: 1, statue: 2, grave: 3, hedge: 1, stoneWall: 1, tap: 1 };
