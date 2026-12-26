import type { WORKS_PIECES } from '../../../content/pieces/works.ts';
import { STORES, type Stores } from '../../../content/works.ts';
import type { PictureId } from '../pictures.ts';
import type { Shape } from '../shape.ts';
import { type Build, cupboard } from './kit.ts';
import { board, wheels } from './shop.ts';
import { sheet } from './ward.ts';

/** Two frames, beams, and on every level two pallets side by side. */
const rack = (kind: Stores, levels: readonly number[]): Build => (s, w, d, h) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.04) - 0.04, 0, z * (w / 2 - 0.04) - 0.04, x * (d / 2 - 0.04) + 0.04, h, z * (w / 2 - 0.04) + 0.04, { all: 'upright', top: null });
  for (const [i, y] of levels.entries()) {
    if (y > 0) for (const x of [-1, 1]) s.box(x * (d / 2 - 0.03) - 0.03, y - 0.13, -w / 2 + 0.08, x * (d / 2 - 0.03) + 0.03, y, w / 2 - 0.08, { all: 'paint', ends: null });
    // Not all of them are as full.
    const top = y + 1.06 - (i === levels.length - 1 ? 0.06 : 0);
    s.box(-d / 2 + 0.06, y, -w / 2 + 0.1, d / 2 - 0.06, top, w / 2 - 0.1, { front: `load-${kind}`, back: `load-${kind}`, ends: `pile-${kind}`, top: 'cartons-top' });
  }
  return s;
};
const onPallet = (kind: Stores): Build => (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: `pile-${kind}`, top: kind === 'chemicals' ? 'drum-lid' : 'cartons-top' });

/** A wheel that stands upright, seen from both sides. */
const wheel = (s: Shape, x: number, z: number, r: number, picture: PictureId = 'wheel', thick = 0.2): Shape => {
  const inner = z > 0 ? -thick : thick;
  s.box(x - r * 0.72, 0.02, Math.min(z, z + inner), x + r * 0.72, r * 2 - 0.05, Math.max(z, z + inner), { all: 'tarmac', ends: null });
  const side = z + Math.sign(z) * 0.004;
  return sheet(s, [x - r, r * 2, side], [x + r, r * 2, side], [x + r, 0, side], [x - r, 0, side], picture, true);
};

interface Body {
  waist: number;
  hood: number;
  boot: number;
  slope: number;
  rear: number;
}
/** A car with its nose to the front. `up` is how high its wheels hang over the floor. */
const car = ({ waist, hood, boot, slope, rear }: Body, up = 0): Build => (s, w, d, h) => s.moved([0, up, 0], () => {
  const [nose, tail, low] = [d / 2, -d / 2, 0.2];
  // The lower half: each side in two pictures, from a bumper to the middle.
  for (const z of [1, -1]) {
    const side = (z * w) / 2;
    if (z > 0) s.quad([tail, waist, side], [0, waist, side], [0, low, side], [tail, low, side], 'side-tail-left', true).quad([0, waist, side], [nose, waist, side], [nose, low, side], [0, low, side], 'side-nose-right', true);
    else s.quad([nose, waist, side], [0, waist, side], [0, low, side], [nose, low, side], 'side-nose-left', true).quad([0, waist, side], [tail, waist, side], [tail, low, side], [0, low, side], 'side-tail-right', true);
  }
  s.quad([nose, waist, w / 2], [nose, waist, -w / 2], [nose, low, -w / 2], [nose, low, w / 2], 'car-nose', true).quad([tail, waist, -w / 2], [tail, waist, w / 2], [tail, low, w / 2], [tail, low, -w / 2], 'car-tail', true);
  s.quad([tail, waist, w / 2], [tail, waist, -w / 2], [nose, waist, -w / 2], [nose, waist, w / 2], 'paint');
  s.quad([nose, low, w / 2], [nose, low, -w / 2], [tail, low, -w / 2], [tail, low, w / 2], 'black');
  // The cabin, narrower at the top.
  const [a, b, c, e] = [nose - hood, nose - hood - slope, tail + boot + rear, tail + boot];
  const [wide, slim] = [w / 2 - 0.05, w / 2 - 0.19];
  for (const z of [1, -1]) {
    const [p, q] = z > 0 ? [[c, e], [b, a]] as const : [[b, a], [c, e]] as const;
    s.quad([p[0], h - up, z * slim], [q[0], h - up, z * slim], [q[1], waist, z * wide], [p[1], waist, z * wide], 'car-panes', true);
  }
  s.quad([b, h - up, slim], [b, h - up, -slim], [a, waist, -wide], [a, waist, wide], 'pane').quad([c, h - up, -slim], [c, h - up, slim], [e, waist, wide], [e, waist, -wide], 'pane');
  s.quad([c, h - up, slim], [c, h - up, -slim], [b, h - up, -slim], [b, h - up, slim], 'paint');
  for (const x of [nose - 0.78, tail + 0.74]) for (const z of [-1, 1]) wheel(s, x, z * (w / 2), 0.31);
});
const SALOON: Body = { waist: 0.86, hood: 1.05, boot: 0.75, slope: 0.55, rear: 0.45 };

/** A long box in pieces, so that none is longer than its picture. */
function hull(s: Shape, x0: number, x1: number, y0: number, y1: number, w: number, side: PictureId, first: PictureId = side): Shape {
  const n = Math.max(1, Math.round((x1 - x0) / 2.94));
  for (let i = 0; i < n; i++) {
    const [a, b] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n];
    s.box(a, y0, -w / 2, b, y1, w / 2, { all: 'paint', front: null, back: null, ends: i === n - 1 ? first : side });
  }
  return s;
}

const drum = (s: Shape, x: number, z: number, y: number, h: number, r: number): Shape => s.round(x, z, y, y + h, r, r, 9, 'drum-side', 'drum-lid');
const lamp = (s: Shape, x: number, z: number, h: number): Shape => s.round(x, z, h - 0.34, h - 0.1, 0.02, 0.02, 4, 'steel', null).round(x, z, h - 0.1, h, 0.045, 0.045, 6, 'red');

type LoadPiece = `rack-${Stores}` | `rack-${Stores}-low` | `pallet-${Stores}`;
const LOADS = Object.fromEntries(STORES.flatMap((k): [string, Build][] => [[`rack-${k}`, rack(k, [0, 1.55, 3.1])], [`rack-${k}-low`, rack(k, [0, 1.45])], [`pallet-${k}`, onPallet(k)]])) as Record<LoadPiece, Build>;

export const WORKS_MODELS: Record<keyof typeof WORKS_PIECES, Build> = {
  ...LOADS,
  'pallets-empty': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'pallet-side', top: 'pallet-top' }),
  forklift: (s, w, d, h) => {
    const nose = d / 2 - 1.05;
    s.box(-d / 2, 0.16, -w / 2, nose - 0.12, 0.72, w / 2, { all: 'paint', back: 'grille' }).box(-d / 2, 0.72, -w / 2 + 0.06, -d / 2 + 0.62, 1.12, w / 2 - 0.06, { all: 'paint' });
    s.box(-0.62, 0.72, -0.24, -0.16, 0.94, 0.24, { all: 'black' }).box(-0.68, 0.94, -0.24, -0.58, 1.36, 0.24, { all: 'black' });
    // The cage over whoever drives, the mast and the forks.
    for (const x of [-d / 2 + 0.55, nose - 0.24]) for (const z of [-1, 1]) s.box(x - 0.03, 0.72, z * (w / 2 - 0.09) - 0.03, x + 0.03, h - 0.06, z * (w / 2 - 0.09) + 0.03, { all: 'iron', top: null });
    s.box(-d / 2 + 0.5, h - 0.06, -w / 2 + 0.05, nose - 0.18, h, w / 2 - 0.05, { all: 'iron', under: 'iron' });
    for (const z of [-0.34, 0.34]) s.box(nose - 0.1, 0.06, z - 0.05, nose + 0.02, h - 0.12, z + 0.05, { all: 'steel' }).box(nose + 0.02, 0.05, z - 0.07, d / 2, 0.1, z + 0.07, { all: 'iron' });
    s.box(nose + 0.01, 0.1, -0.46, nose + 0.05, 0.86, 0.46, { all: 'iron' }).box(nose - 0.42, 1.08, -0.16, nose - 0.36, 1.13, 0.16, { all: 'black' });
    for (const x of [-d / 2 + 0.38, nose - 0.4]) for (const z of [-1, 1]) wheel(s, x, z * (w / 2), 0.26, 'wheel', 0.18);
    return s;
  },
  'jack-pallet': (s, w, d, h) => {
    for (const z of [-0.2, 0.2]) s.box(-d / 2 + 0.3, 0.06, z - 0.08, d / 2, 0.14, z + 0.08, { all: 'paint' });
    return wheels(s.box(-d / 2 + 0.12, 0.05, -w / 2 + 0.04, -d / 2 + 0.34, 0.52, w / 2 - 0.04, { all: 'paint' }).box(-d / 2 + 0.16, 0.52, -0.025, -d / 2 + 0.21, h - 0.1, 0.025, { all: 'iron' }).box(-d / 2, h - 0.12, -0.16, -d / 2 + 0.2, h, 0.16, { all: 'black' }), d - 0.2, w - 0.1, 0.05);
  },
  charger: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.06, h, w / 2, { all: 'paint', front: 'knobs-panel' }).box(d / 2 - 0.06, 0.3, w / 2 - 0.2, d / 2, 0.86, w / 2 - 0.12, { all: 'black' }),
  wrapper: (s, w, d, h) => {
    s.round(0.25, 0, 0, 0.09, w / 2, w / 2, 14, 'iron', 'rubber');
    s.box(-d / 2, 0, -0.24, -d / 2 + 0.32, h, 0.24, { all: 'paint', front: 'steel' }).box(-d / 2 + 0.32, 0.9, -0.14, -d / 2 + 0.52, 1.42, 0.14, { all: 'white' });
    return s.box(-0.24, 0.09, -0.5, 0.72, 1.4, 0.5, { all: 'pile-parcels', top: 'cartons-top' });
  },
  'lines-floor': (s, w, d) => s.flat(d, w, 0.012, 'lines-lane'),
  'post-guard': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.06) - 0.06, d / 2, h, z * (w / 2 - 0.06) + 0.06, { all: 'paint' });
    return s.box(-0.04, h * 0.5, -w / 2 + 0.12, 0.04, h * 0.86, w / 2 - 0.12, { all: 'paint', ends: null });
  },
  'fence-mesh': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.025) - 0.025, d / 2, h, z * (w / 2 - 0.025) + 0.025, { all: 'paint' });
    return sheet(s, [0, h, w / 2 - 0.05], [0, h, -w / 2 + 0.05], [0, 0.05, -w / 2 + 0.05], [0, 0.05, w / 2 - 0.05], 'grid-steel', true);
  },
  'glass-inner': board('pane-inner', 'white'),
  'board-safety': board('signs-safety'),
  'board-shifts': board('plan-shifts'),
  'bin-scrap': (s, w, d, h) => s.box(-d / 2, 0.08, -w / 2, d / 2, h, w / 2, { all: 'skip-side', top: 'scraps' }).box(-d / 2 + 0.1, 0, -w / 2 + 0.15, d / 2 - 0.1, 0.08, w / 2 - 0.15, { all: 'black', top: null }),
  'panel-control': cupboard('knobs-panel', 'paint'),
  compressor: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.08, w / 2, { all: 'iron' });
    // A tank that lies, and the motor on it.
    s.box(-d / 2 + 0.06, 0.12, -w / 2 + 0.08, d / 2 - 0.06, 0.66, w / 2 - 0.08, { all: 'paint' }).box(-d / 2 + 0.14, 0.66, -w / 2 + 0.16, d / 2 - 0.12, h, 0.1, { all: 'iron', front: 'grille', back: 'grille' });
    return s.round(0, w / 2 - 0.3, 0.66, h - 0.06, 0.18, 0.18, 8, 'paint', 'black');
  },
  'drum-oil': (s, w, _, h) => drum(s, 0, 0, 0, h, w / 2 - 0.01),
  conveyor: (s, w, d, h) => s.box(-d / 2, h - 0.16, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'belt-top', under: 'black' }).legs(d, w, h - 0.16, 0.07, 'iron', 0.02),
  'stack-timber': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'planks-side', top: 'planks-side', ends: 'planks-end' }),
  'stack-steel': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'sheets-side', top: 'steel' }),
  'stack-pipes': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'pipes-side', ends: 'pipe-ends' });
    for (const z of [-0.9, 0.9]) for (const x of [-1, 1]) s.box(x * (d / 2) - 0.03, 0, z - 0.04, x * (d / 2) + (x > 0 ? 0 : 0.03), h, z + 0.04, { all: 'iron', top: null });
    return s;
  },
  'stack-cement': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'bags-cement', top: 'sacking' }),
  'stack-bricks': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'bricks-pile' }),
  'rack-bars': cupboard('bars-steel', 'paint'),

  lathe: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.1, 0.72, w / 2, { all: 'paint', front: null }).box(-d / 2, 0.72, -w / 2, d / 2 - 0.34, h, w / 2, { all: 'paint', front: null }).quad([d / 2 - 0.1, h, w / 2], [d / 2 - 0.1, h, -w / 2], [d / 2 - 0.1, 0, -w / 2], [d / 2 - 0.1, 0, w / 2], 'lathe-front', true).box(d / 2 - 0.1, 0.5, 0.3, d / 2, 0.62, 0.42, { all: 'black' }),
  'press-metal': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.26, h, w / 2, { all: 'paint', front: 'press-front', ends: 'machine-side' }).box(d / 2 - 0.26, 0.55, -w / 2 + 0.3, d / 2, 0.98, w / 2 - 0.3, { all: 'iron', top: 'steel' }),
  'bench-weld': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.84, w / 2, { all: 'paint', front: 'weld-front', top: 'steel' }).box(-d / 2, 0.84, -w / 2, -d / 2 + 0.05, h, w / 2, { all: 'iron' });
    return s.box(-0.2, 0.84, 0.3, 0.12, 0.99, 0.62, { all: 'iron' }).box(0, 0.84, -0.5, 0.05, 1.12, -0.45, { all: 'red' }).box(-0.1, 1.08, -0.55, 0.2, 1.13, -0.4, { all: 'brass' });
  },
  'press-print': (s, w, d, h) => {
    const each = (w - 0.9) / 2;
    for (const i of [0, 1]) s.box(-d / 2, 0, -w / 2 + i * each, d / 2 - 0.12, 1.5, -w / 2 + (i + 1) * each - 0.03, { all: 'paint', front: 'print-side', back: 'print-side', top: 'steel' });
    s.box(-d / 2 + 0.2, 0, w / 2 - 0.86, d / 2 - 0.3, 0.86, w / 2, { all: 'white', top: 'plan-sheet' }).box(-d / 2, 0, w / 2 - 0.9, -d / 2 + 0.16, h, w / 2, { all: 'paint', front: 'knobs-panel' });
    return lamp(s, -d / 2 + 0.2, -w / 2 + 0.2, h).box(-0.2, 1.5, -w / 2 + 0.4, 0.2, 1.66, w / 2 - 1.1, { all: 'iron' });
  },
  guillotine: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, 0.05, h, w / 2, { all: 'paint', front: 'cutter-front' }).box(0.05, 0.72, -w / 2 + 0.05, d / 2, 0.84, w / 2 - 0.05, { all: 'steel' }).box(0.05, 0, -0.2, 0.35, 0.72, 0.2, { all: 'paint', top: null }),
  vat: (s, w, d, h) => {
    const r = Math.min(w, d) / 2 - 0.02;
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) s.box(x * r * 0.62 - 0.05, 0, z * r * 0.62 - 0.05, x * r * 0.62 + 0.05, 0.42, z * r * 0.62 + 0.05, { all: 'iron', top: null });
    s.round(0, 0, 0.38, 0.5, r * 0.5, r, 12, 'vat-side', null).round(0, 0, 0.5, h - 0.3, r, r, 12, 'vat-side', null).round(0, 0, h - 0.3, h - 0.1, r, r * 0.4, 12, 'steel').round(0, 0, h - 0.1, h, 0.1, 0.1, 6, 'iron');
    return s.box(r - 0.06, 0.9, -0.2, r + 0.0, 1.5, 0.2, { all: 'paint', front: 'knobs-panel' });
  },
  'oven-tunnel': (s, w, d, h) => {
    const [a, b] = [-w / 2 + 0.55, w / 2 - 0.55];
    s.box(-d / 2, 0, a, d / 2, h, 0, { all: 'paint', front: 'tunnel-front', back: 'tunnel-front', top: 'steel' }).box(-d / 2, 0, 0, d / 2, h, b, { all: 'paint', front: 'tunnel-front', back: 'tunnel-front', top: 'steel' });
    for (const [z0, z1] of [[-w / 2, a], [b, w / 2]] as const) s.box(-0.36, 0.78, z0, 0.36, 0.9, z1, { all: 'steel', top: 'belt-top' }).box(-0.3, 0, (z0 + z1) / 2 - 0.05, 0.3, 0.78, (z0 + z1) / 2 + 0.05, { all: 'iron', top: null });
    return s;
  },
  'bench-sew': (s, w, d, h) => s.box(-d / 2, 0.72, -w / 2, d / 2, 0.76, w / 2, { all: 'paint' }).legs(d, w, 0.72, 0.05, 'iron').box(-0.14, 0.76, -0.4, 0.1, 1.1, 0.3, { all: 'white', front: 'sew-front', back: 'sew-front' }).round(-0.2, 0.48, 0.76, h, 0.07, 0.03, 6, 'cloth').box(0.02, 0.76, 0.32, 0.26, 0.82, 0.56, { all: 'cloth' }),
  'table-cutting': (s, w, d, h) => s.box(-d / 2, 0.84, -w / 2, d / 2, 0.9, w / 2, { all: 'paint', top: 'cloth-laid' }).legs(d, w, 0.84, 0.08, 'iron').round(-0.3, w / 2 - 0.4, 0.9, h, 0.12, 0.12, 8, 'cloth'),
  'rack-cloth': cupboard('cloth-rolls', 'paint'),
  moulder: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 1.62, 0, { all: 'paint', front: 'moulder-side', back: 'machine-long' }).box(-d / 2 + 0.1, 0, 0, d / 2 - 0.1, 1.1, w / 2, { all: 'paint', front: 'machine-long', back: 'machine-long', ends: 'machine-side' });
    // A funnel for what is melted, over the barrel.
    s.box(-0.18, 1.1, 0.1, 0.18, 1.42, w / 2 - 0.3, { all: 'steel' });
    return lamp(s.round(0, 0.7, 1.42, 1.62, 0.1, 0.13, 8, 'iron', null).round(0, 0.7, 1.62, h, 0.13, 0.36, 8, 'steel', 'white'), -d / 2 + 0.2, -w / 2 + 0.2, 1.96);
  },
  'bench-solder': (s, w, d, h) => s.box(-d / 2, 0.72, -w / 2, d / 2, 0.76, w / 2, { all: 'paint', top: 'white' }).legs(d, w, 0.72, 0.05, 'steel').box(-d / 2, 0.76, -w / 2, -d / 2 + 0.22, h, w / 2, { all: 'white', front: 'solder-front' }).box(-0.06, 0.76, 0.2, 0.18, 0.79, 0.5, { all: 'leaf' }).box(-0.02, 0.76, -0.5, 0.12, 0.9, -0.36, { all: 'black' }),
  'placer-parts': (s, w, d, h) => lamp(s.box(-d / 2, 0, -w / 2, d / 2, h - 0.34, w / 2, { all: 'paint', front: 'placer-front', back: 'placer-front', ends: 'machine-side' }), -d / 2 + 0.2, w / 2 - 0.2, h),
  'saw-table': (s, w, d, h) => s.box(-d / 2 + 0.2, 0, -0.42, d / 2 - 0.2, 0.84, 0.42, { all: 'paint', front: 'machine-side', back: 'machine-side' }).box(-d / 2, 0.84, -w / 2, d / 2, 0.88, w / 2, { all: 'steel', top: 'saw-top' }).box(-0.2, 0.88, -0.01, 0.2, 1.03, 0.01, { all: 'steel' }).box(-0.26, h - 0.08, -0.04, 0.24, h, 0.04, { all: 'red' }).box(-0.34, 0.88, -0.02, -0.28, h, 0.02, { all: 'iron' }),
  'saw-band': cupboard('band-front', 'paint'),
  planer: (s, w, d, h) => s.box(-d / 2 + 0.12, 0, -0.5, d / 2 - 0.12, 0.8, 0.5, { all: 'paint', front: 'machine-side', back: 'machine-side' }).box(-d / 2, 0.8, -w / 2, d / 2, 0.88, w / 2, { all: 'steel' }).box(-d / 2 + 0.05, 0.98, -0.36, d / 2 - 0.05, h, 0.36, { all: 'paint', ends: 'black' }).box(-0.28, 0.88, -0.86, 0.12, 0.96, 0.9, { all: 'planks-side' }),

  'car-saloon': car(SALOON),
  'car-hatch': car({ waist: 0.9, hood: 0.85, boot: 0.12, slope: 0.55, rear: 0.3 }),
  'car-boxy': car({ waist: 0.92, hood: 0.5, boot: 0.04, slope: 0.28, rear: 0.08 }),
  'car-tall': car({ waist: 1.02, hood: 0.95, boot: 0.15, slope: 0.5, rear: 0.25 }),
  'car-van': car({ waist: 1.06, hood: 0.35, boot: 0.02, slope: 0.45, rear: 0.04 }),
  'car-lifted': (s, w, _, h, f) => {
    for (const z of [-1, 1]) {
      s.box(-0.16, 0, z * (w / 2 - 0.13) - 0.13, 0.16, 2.72, z * (w / 2 - 0.13) + 0.13, { all: 'brass' }).box(-0.4, 0, z * (w / 2 - 0.2) - 0.2, 0.4, 0.04, z * (w / 2 - 0.2) + 0.2, { all: 'iron' });
      for (const x of [-0.9, 0.9]) s.box(Math.min(0, x), 1.5, z * (w / 2 - 0.55) - 0.05, Math.max(0, x), 1.58, z * (w / 2 - 0.55) + 0.05, { all: 'iron', under: 'iron' });
      s.box(-0.08, 1.48, Math.min(z * (w / 2 - 0.2), z * (w / 2 - 0.62)), 0.08, 1.6, Math.max(z * (w / 2 - 0.2), z * (w / 2 - 0.62)), { all: 'iron', under: 'iron' });
    }
    return car(SALOON, 1.6)(s, 1.78, 4.4, h - 0.06, f);
  },
  'lift-car': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-0.16, 0, z * (w / 2 - 0.13) - 0.13, 0.16, h, z * (w / 2 - 0.13) + 0.13, { all: 'paint' }).box(-0.4, 0, z * (w / 2 - 0.2) - 0.2, 0.4, 0.05, z * (w / 2 - 0.2) + 0.2, { all: 'iron' }).box(-d / 2, 0.1, z * (w / 2 - 0.32) - 0.05, d / 2, 0.18, z * (w / 2 - 0.32) + 0.05, { all: 'iron' });
    return s.box(-0.08, h - 0.12, -w / 2 + 0.26, 0.08, h, w / 2 - 0.26, { all: 'iron', ends: null, under: 'iron' });
  },
  'pit-inspection': (s, w, d) => {
    s.quad([-d / 2, 0.01, w / 2], [-d / 2, 0.01, -w / 2], [d / 2, 0.01, -w / 2], [d / 2, 0.01, w / 2], 'brass');
    return s.quad([-d / 2 + 0.1, 0.012, w / 2 - 0.12], [-d / 2 + 0.1, 0.012, -w / 2 + 0.12], [d / 2 - 0.1, 0.012, -w / 2 + 0.12], [d / 2 - 0.1, 0.012, w / 2 - 0.12], 'black');
  },
  'rack-tyres': cupboard('tyres', 'paint'),
  'changer-tyres': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.2, 0.62, w / 2, { all: 'paint', front: 'machine-side' }).box(-d / 2, 0.62, -0.1, -d / 2 + 0.2, h, 0.1, { all: 'paint' }).box(-d / 2 + 0.1, h - 0.14, -0.06, 0.12, h - 0.02, 0.06, { all: 'iron' }).round(0.05, 0, 0.62, 0.84, 0.36, 0.36, 10, 'tarmac', 'wheel').box(0.04, 0.84, -0.03, 0.1, h - 0.14, 0.03, { all: 'steel' }),
  'crane-engine': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-d / 2, 0.04, z * (w / 2 - 0.06) - 0.05, d / 2, 0.14, z * (w / 2 - 0.06) + 0.05, { all: 'paint' });
    s.box(-d / 2, 0.04, -w / 2 + 0.06, -d / 2 + 0.12, 0.14, w / 2 - 0.06, { all: 'paint' }).box(-d / 2 + 0.04, 0.14, -0.06, -d / 2 + 0.16, h - 0.1, 0.06, { all: 'paint' }).box(-d / 2 + 0.04, h - 0.14, -0.05, d / 2 - 0.3, h, 0.05, { all: 'paint' });
    // What it holds: an engine on a chain.
    return s.box(d / 2 - 0.42, 1.12, -0.012, d / 2 - 0.4, h - 0.14, 0.012, { all: 'steel' }).box(d / 2 - 0.76, 0.62, -0.26, d / 2 - 0.1, 1.12, 0.26, { all: 'iron', front: 'grille', ends: 'grille' });
  },
  lorry: (s, w, d, h) => {
    const [nose, back] = [d / 2, d / 2 - 1.95];
    s.box(back, 0.5, -w / 2 + 0.04, nose, h - 0.4, w / 2 - 0.04, { all: 'paint', front: 'lorry-face', ends: 'lorry-cab' });
    hull(s, -d / 2, back - 0.12, 0.92, h, w, 'lorry-side');
    s.quad([-d / 2, h, -w / 2], [-d / 2, h, w / 2], [-d / 2, 0.92, w / 2], [-d / 2, 0.92, -w / 2], 'lorry-doors', true).quad([back - 0.12, h, w / 2], [back - 0.12, h, -w / 2], [back - 0.12, 0.92, -w / 2], [back - 0.12, 0.92, w / 2], 'paint');
    s.box(-d / 2 + 0.1, 0.56, -0.5, back, 0.92, 0.5, { all: 'iron', top: null }).box(nose - 0.04, 0.34, -w / 2 + 0.06, nose, 0.52, w / 2 - 0.06, { all: 'black' });
    for (const x of [nose - 1.05, -d / 2 + 1.6]) for (const z of [-1, 1]) wheel(s, x, z * (w / 2 - 0.05), 0.47, 'tyre', 0.34);
    for (const z of [-1, 1]) s.box(nose - 0.24, h * 0.5, z * (w / 2 - 0.02) - 0.02, nose - 0.1, h * 0.5 + 0.36, z * (w / 2 - 0.02) + 0.02, { all: 'black' });
    return s;
  },
  bus: (s, w, d, h) => {
    hull(s, -d / 2, d / 2, 0.36, h - 0.06, w, 'bus-side', 'bus-door');
    s.quad([d / 2, h - 0.06, w / 2], [d / 2, h - 0.06, -w / 2], [d / 2, 0.36, -w / 2], [d / 2, 0.36, w / 2], 'bus-face', true).quad([-d / 2, h - 0.06, -w / 2], [-d / 2, h - 0.06, w / 2], [-d / 2, 0.36, w / 2], [-d / 2, 0.36, -w / 2], 'bus-face', true);
    s.box(-d / 2 + 1, h - 0.06, -0.6, 0, h, 0.6, { all: 'white' }).box(-d / 2 + 0.2, 0.2, -w / 2 + 0.2, d / 2 - 0.2, 0.36, w / 2 - 0.2, { all: 'black', top: null });
    for (const x of [d / 2 - 2.3, -d / 2 + 2.2]) for (const z of [-1, 1]) wheel(s, x, z * (w / 2 - 0.004), 0.47, 'tyre', 0.3);
    return s;
  },
  'pump-fuel': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.12, w / 2, { all: 'white' }).box(-d / 2 + 0.05, 0.12, -w / 2 + 0.06, d / 2 - 0.05, h, w / 2 - 0.06, { all: 'paint', front: 'pump-front', back: 'pump-front' }).box(-0.03, 0.5, w / 2 - 0.05, 0.03, 1.3, w / 2, { all: 'black' }),
  'tank-fuel': (s, w, d, h) => {
    for (const z of [-0.6, 0.6]) s.box(-d / 2 + 0.1, 0, z - 0.06, d / 2 - 0.1, 0.4, z + 0.06, { all: 'iron', top: null });
    const [y0, y1] = [0.36, h - 0.1];
    // A tank that lies: flat ends, and sides that lean in above and below.
    s.box(-d / 2, y0 + 0.28, -w / 2, d / 2, y1 - 0.28, w / 2, { all: 'paint', top: null });
    for (const [a, b, u, v] of [[y1 - 0.28, y1, d / 2, d / 4]] as const) for (const x of [-1, 1]) s.quad([x * v, b, x * (w / 2)], [x * v, b, -x * (w / 2)], [x * u, a, -x * (w / 2)], [x * u, a, x * (w / 2)], 'paint');
    s.quad([-d / 4, y1, w / 2], [-d / 4, y1, -w / 2], [d / 4, y1, -w / 2], [d / 4, y1, w / 2], 'paint').box(-d / 4, y0, -w / 2, d / 4, y0 + 0.28, w / 2, { all: 'paint', top: null });
    for (const z of [-1, 1]) sheet(s, [-d / 4, y1, (z * w) / 2], [d / 4, y1, (z * w) / 2], [d / 2, y1 - 0.28, (z * w) / 2], [-d / 2, y1 - 0.28, (z * w) / 2], 'paint');
    return s.round(0, 0, y1, h, 0.12, 0.12, 7, 'iron').box(d / 2 - 0.02, 0.5, 0.5, d / 2, 0.7, 0.7, { all: 'red' });
  },
  'cans-fuel': cupboard('cans-red', 'paint'),
  'brush-wash': (s, w, _, h) => s.round(0, 0, 0, 0.08, 0.3, 0.3, 8, 'iron').round(0, 0, 0.08, h - 0.16, w / 2 - 0.02, w / 2 - 0.02, 9, 'bristles').round(0, 0, h - 0.16, h, 0.1, 0.1, 6, 'steel'),
  'board-keys': board('keys-board'),

  'stall-cow': (s, w, d, h) => {
    for (const z of [-1, 1]) {
      for (const y of [h - 0.06, h * 0.62]) s.box(-d / 2, y, z * (w / 2 - 0.025) - 0.025, d / 2 - 0.3, y + 0.05, z * (w / 2 - 0.025) + 0.025, { all: 'paint' });
      for (const x of [-d / 2 + 0.03, d / 2 - 0.34]) s.box(x - 0.03, 0, z * (w / 2 - 0.025) - 0.025, x + 0.03, h, z * (w / 2 - 0.025) + 0.025, { all: 'paint' });
    }
    return s.box(-d / 2, 0, -w / 2 + 0.05, d / 2, 0.06, w / 2 - 0.05, { all: 'straw' }).box(-d / 2, 0, -w / 2 + 0.05, -d / 2 + 0.32, 0.5, w / 2 - 0.05, { all: 'steel', top: 'hay' }).box(-d / 2, 0.86, -w / 2 + 0.05, -d / 2 + 0.05, 0.92, w / 2 - 0.05, { all: 'paint' });
  },
  trough: (s, w, d, h) => s.box(-d / 2, 0.12, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'hay' }).legs(d, w, 0.12, 0.08, 'iron'),
  'bales-hay': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h * 0.66, w / 2, { all: 'hay' }).box(-d / 2, h * 0.66, -w / 2 + 0.1, d / 2 - 0.1, h, 0.3, { all: 'hay' }),
  tractor: (s, w, d, h) => {
    const nose = d / 2;
    s.box(0.1, 0.62, -0.32, nose, 1.35, 0.32, { all: 'paint', front: 'grille', ends: 'machine-side' }).box(-0.95, 0.5, -0.45, 0.1, 0.9, 0.45, { all: 'iron' });
    s.box(-0.72, 0.9, -0.24, -0.3, 1.1, 0.24, { all: 'black' }).box(-0.8, 1.1, -0.24, -0.7, 1.5, 0.24, { all: 'black' }).box(-0.02, 1.32, -0.16, 0.04, 1.38, 0.16, { all: 'black' });
    for (const x of [-0.95, 0.12]) for (const z of [-1, 1]) s.box(x - 0.03, 0.9, z * 0.5 - 0.03, x + 0.03, h - 0.08, z * 0.5 + 0.03, { all: 'paint', top: null });
    s.box(-1.05, h - 0.08, -0.62, 0.22, h, 0.62, { all: 'paint', under: 'paint' }).round(0.8, 0.22, 1.35, 2.0, 0.04, 0.04, 5, 'iron');
    for (const z of [-1, 1]) {
      wheel(s, -d / 2 + 0.76, z * (w / 2 - 0.02), 0.74, 'tyre', 0.42);
      wheel(s, nose - 0.5, z * (w / 2 - 0.18), 0.42, 'tyre', 0.26);
    }
    return s;
  },
  'bench-plants': (s, w, d, h) => {
    s.box(-d / 2, 0.68, -w / 2, d / 2, 0.8, w / 2, { all: 'paint', top: 'seedlings-top' }).legs(d, w, 0.68, 0.06, 'steel');
    for (const x of [-0.32, 0, 0.32]) sheet(s, [x, h, w / 2], [x, h, -w / 2], [x, 0.8, -w / 2], [x, 0.8, w / 2], 'plants-row', true);
    return s;
  },
  'bench-seedlings': (s, w, d, h) => s.box(-d / 2, 0.68, -w / 2, d / 2, 0.8, w / 2, { all: 'paint', top: 'seedlings-top' }).legs(d, w, 0.68, 0.06, 'steel').box(-d / 2 + 0.05, h - 0.03, w / 2 - 0.09, d / 2 - 0.05, h, w / 2 - 0.05, { all: 'steel' }).box(-d / 2 + 0.05, 0.8, w / 2 - 0.09, -d / 2 + 0.09, h, w / 2 - 0.05, { all: 'steel' }),
  'ladder-tank': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(d / 2 - 0.05, 0, z * (w / 2 - 0.03) - 0.03, d / 2, h, z * (w / 2 - 0.03) + 0.03, { all: 'paint' });
    for (let y = 0.25; y < h - 0.1; y += 0.3) s.box(d / 2 - 0.04, y, -w / 2 + 0.05, d / 2 - 0.01, y + 0.03, w / 2 - 0.05, { all: 'paint', ends: null });
    return s;
  },
  'hatch-tank': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.06, h, w / 2, { all: 'paint', front: 'hatch-round' }).box(d / 2 - 0.06, 0.6, -0.04, d / 2, 0.68, 0.04, { all: 'red' }),
};
