import type { STATION_PIECES } from '../../../content/pieces/station.ts';
import type { PictureId } from '../pictures.ts';
import { type Build, cupboard } from './kit.ts';
import { board, wheels } from './shop.ts';
import { sheet } from './ward.ts';

/** Bars between two posts. */
const barred = (picture: PictureId): Build => (s, w, d, h) => {
  for (const z of [-1, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.025) - 0.025, d / 2, h, z * (w / 2 - 0.025) + 0.025, { all: 'paint' });
  return sheet(s, [0, h, w / 2 - 0.05], [0, h, -w / 2 + 0.05], [0, 0, -w / 2 + 0.05], [0, 0, w / 2 - 0.05], picture).box(-d / 2, h - 0.05, -w / 2 + 0.05, d / 2, h, w / 2 - 0.05, { all: 'paint', ends: null });
};

/** A lorry in red with lockers down its sides. `cab` is how long its cab is and `axles` where its wheels are, from its nose. */
const engine = (cab: number, axles: readonly number[], roof: number): Build => (s, w, d, h) => {
  const [nose, low] = [d / 2, 0.42];
  const top = h - 0.24;
  // The frame under it all, dark and set in.
  s.box(-d / 2 + 0.15, 0.28, -w / 2 + 0.22, nose - 0.12, low, w / 2 - 0.22, { all: 'black', under: 'black', top: null });
  s.box(nose - cab, low, -w / 2 + 0.03, nose, top, w / 2 - 0.03, { all: 'paint', front: 'engine-face', ends: 'engine-cab', back: 'paint', top: 'paint' });
  const body = d - cab - 0.06;
  const n = Math.max(1, Math.round(body / 2.9));
  for (let i = 0; i < n; i++) {
    const x1 = nose - cab - 0.06 - (i * body) / n;
    s.box(x1 - body / n, low, -w / 2 + 0.03, x1, top - roof, w / 2 - 0.03, { all: 'paint', ends: 'engine-lockers', front: null, back: i === n - 1 ? 'engine-tail' : null, top: 'steel' });
  }
  for (const at of axles) for (const z of [-1, 1]) {
    const [x, r] = [nose - at, 0.47];
    s.box(x - r * 0.72, 0.03, z > 0 ? w / 2 - 0.3 : -w / 2 + 0.02, x + r * 0.72, r * 2 - 0.1, z > 0 ? w / 2 - 0.02 : -w / 2 + 0.3, { all: 'black', ends: 'black', top: null });
    const side = z * (w / 2 + 0.002);
    sheet(s, [x - r, r * 2, side], [x + r, r * 2, side], [x + r, 0, side], [x - r, 0, side], 'tyre', true);
  }
  // Lights that turn, and what lies on the roof.
  s.box(nose - 0.75, top, -w / 2 + 0.3, nose - 0.45, top + 0.18, w / 2 - 0.3, { all: 'beacon', top: 'sky' });
  const [r0, r1] = [-d / 2 + 0.2, nose - cab - 0.3];
  const over = top - roof;
  if (r1 - r0 > 2) {
    for (const z of [-0.18, 0.42]) s.box(r0, over + 0.02, z - 0.03, r1, over + 0.12, z + 0.03, { all: 'steel' });
    for (let x = r0 + 0.2; x < r1; x += 0.36) s.box(x, over + 0.05, -0.18, x + 0.04, over + 0.09, 0.42, { all: 'steel' });
    s.box(r0 + 0.1, over, -w / 2 + 0.2, r0 + 1.6, over + 0.2, -0.36, { all: 'steel' });
  }
  for (const z of [-1, 1]) s.box(nose - 0.3, h * 0.55, z * (w / 2 - 0.02) - 0.04, nose - 0.12, h * 0.55 + 0.34, z * (w / 2 - 0.02) + 0.04, { all: 'black' });
  return s.box(nose - 0.02, 0.3, -w / 2 + 0.06, nose, 0.56, w / 2 - 0.06, { all: 'white' }).box(-d / 2, 0.34, -w / 2 + 0.1, -d / 2 + 0.2, 0.42, w / 2 - 0.1, { all: 'steel' });
};

export const STATION_MODELS: Record<keyof typeof STATION_PIECES, Build> = {
  'bars-cell': barred('cell-bars'),
  'bars-open': barred('cell-door'),
  'wall-cell': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint' }),
  'bunk-cell': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.4, w / 2, { all: 'top-stone' }).box(-d / 2 + 0.02, 0.4, -w / 2 + 0.03, d / 2 - 0.02, 0.5, w / 2 - 0.03, { all: 'cloth' }).box(-d / 2 + 0.05, 0.5, -w / 2 + 0.1, -d / 2 + 0.4, h - 0.02, w / 2 - 0.1, { all: 'white' }).box(d / 2 - 0.5, 0.5, -w / 2 + 0.06, d / 2 - 0.1, h, w / 2 - 0.06, { all: 'pale' }),
  'toilet-steel': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, -d / 2 + 0.2, h, w / 2, { all: 'steel', top: 'top-basin' }).box(-d / 2 + 0.2, 0, -w / 2 + 0.05, d / 2, 0.4, w / 2 - 0.05, { all: 'steel', top: 'top-basin' }),
  'bench-wait': (s, w, d, h) => {
    for (const x of [-d / 2 + 0.06, -d / 2 + 0.2, -d / 2 + 0.34]) s.box(x, 0.4, -w / 2, x + 0.12, 0.44, w / 2, { all: 'paint' });
    for (const y of [h - 0.12, h - 0.28]) s.box(-d / 2, y, -w / 2, -d / 2 + 0.03, y + 0.11, w / 2, { all: 'paint' });
    for (const z of [-1, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.12) - 0.025, -d / 2 + 0.05, h, z * (w / 2 - 0.12) + 0.025, { all: 'iron' }).box(-d / 2 + 0.05, 0.34, z * (w / 2 - 0.12) - 0.025, d / 2, 0.4, z * (w / 2 - 0.12) + 0.025, { all: 'iron' }).box(d / 2 - 0.07, 0, z * (w / 2 - 0.12) - 0.025, d / 2 - 0.02, 0.34, z * (w / 2 - 0.12) + 0.025, { all: 'iron' });
    return s;
  },
  'rack-guns': cupboard('guns', 'paint'),
  'cupboard-rounds': cupboard('rounds', 'paint'),
  'rail-vests': (s, w, d, h) => {
    s.quad([0.06, h - 0.34, w / 2 - 0.04], [0.06, h - 0.34, -w / 2 + 0.04], [0.06, h - 1.4, -w / 2 + 0.04], [0.06, h - 1.4, w / 2 - 0.04], 'vests', true).quad([-0.1, h - 0.34, -w / 2 + 0.04], [-0.1, h - 0.34, w / 2 - 0.04], [-0.1, h - 1.4, w / 2 - 0.04], [-0.1, h - 1.4, -w / 2 + 0.04], 'vests', true);
    for (const z of [-1, 1]) s.box(-0.03, 0.05, z * (w / 2 - 0.02) - 0.02, 0.01, h, z * (w / 2 - 0.02) + 0.02, { all: 'paint' }).box(-d / 2, 0, z * (w / 2 - 0.02) - 0.02, d / 2, 0.05, z * (w / 2 - 0.02) + 0.02, { all: 'paint' });
    return s.box(-d / 2 + 0.06, h - 0.31, -w / 2, d / 2 - 0.06, h - 0.29, w / 2, { all: 'paint' }).box(-0.12, h - 0.29, -w / 2 + 0.04, 0.12, h, w / 2 - 0.04, { all: 'black', front: 'helmets', back: 'helmets' });
  },
  'rack-shields': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.14, w / 2, { all: 'paint' }).box(-d / 2, 0.6, -w / 2, -d / 2 + 0.04, 0.66, w / 2, { all: 'paint' });
    for (const [i, x] of [-0.16, -0.02, 0.12].entries()) s.box(x, 0.1, -w / 2 + 0.06 + i * 0.12, x + 0.03, h - i * 0.03, -w / 2 + 0.6 + i * 0.12, { all: 'black', front: 'shield', back: 'shield' });
    return s;
  },
  'shelf-evidence': cupboard('evidence', 'paint'),
  'desk-radio': (s, w, d, h) => {
    s.box(-d / 2, 0.7, -w / 2, d / 2, 0.74, w / 2, { all: 'paint' }).legs(d, w, 0.7, 0.05, 'iron').box(-d / 2, 0.74, -w / 2, -d / 2 + 0.34, h, w / 2, { all: 'black', front: 'switches' });
    return s.round(0.1, -0.3, 0.74, 0.76, 0.07, 0.06, 6, 'black').round(0.1, -0.3, 0.76, 1.02, 0.01, 0.01, 4, 'steel', null).box(0.08, 1.0, -0.33, 0.18, 1.06, -0.27, { all: 'black' }).box(0.0, 0.74, 0.1, 0.3, 0.755, 0.5, { all: 'white', top: 'papers' });
  },
  'board-cases': board('cases', 'oak'),
  'mirror-wide': board('mirror-dark'),
  'table-bolted': (s, w, d, h) => s.box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-0.08, 0.02, -0.08, 0.08, h - 0.05, 0.08, { all: 'iron', top: null }).box(-0.25, 0, -0.25, 0.25, 0.02, 0.25, { all: 'iron' }),
  'desk-high': (s, w, d, h) => s.box(-d / 2 + 0.1, 0, -w / 2, d / 2 - 0.04, h - 0.04, w / 2, { all: 'paint', front: 'panels', back: 'white', top: null }).box(d / 2 - 0.36, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-d / 2, 0.76, -w / 2, d / 2 - 0.3, 0.8, w / 2, { all: 'oak' }).box(-0.26, 0.8, -0.5, -0.21, 1.14, -0.02, { all: 'black', back: 'monitor' }).box(-0.3, 0.8, 0.26, -0.08, 0.82, 0.56, { all: 'white', top: 'papers' }),
  'post-measure': board('measure'),
  'flag-pole': (s, w, _, h) => s.round(0, 0, 0, 0.06, w / 2, w / 2 - 0.05, 8, 'iron').round(0, 0, 0.06, h - 0.05, 0.02, 0.018, 5, 'brass', null).round(0, 0, h - 0.05, h, 0.035, 0.01, 6, 'gold').box(-0.05, h - 1.15, -0.03, 0.07, h - 0.1, 0.12, { all: 'cloth' }),
  'bike-police': (s, w, _, h) => sheet(s, [0, h, w / 2], [0, h, -w / 2], [0, 0, -w / 2], [0, 0, w / 2], 'bicycle', true).box(-0.22, h - 0.08, -w / 2 + 0.42, 0.22, h - 0.05, -w / 2 + 0.46, { all: 'black' }).box(-0.08, h - 0.2, 0.18, 0.08, h - 0.14, 0.42, { all: 'black' }).box(-0.2, 0.56, 0.42, 0.2, 0.86, w / 2 - 0.04, { all: 'paint' }),

  'engine-fire': engine(2.0, [1.35, 5.7], 0.1),
  'engine-short': engine(1.9, [1.25, 4.5], 0.12),
  'engine-small': engine(1.45, [0.85, 3.3], 0.1),
  'rack-gear': cupboard('turnout', 'paint'),
  'rack-hoses': cupboard('hose-rolls', 'paint'),
  'rack-air': cupboard('cylinders', 'paint'),
  'reel-hose': (s, w, d, h) => s.box(-d / 2, 0.02, -w / 2, d / 2, h - 0.02, w / 2, { all: 'red', front: 'coil', back: null }),
  'ladder-wall': (s, w, d, h) => s.quad([d / 2 - 0.02, h - 0.02, w / 2], [d / 2 - 0.02, h - 0.02, -w / 2], [d / 2 - 0.02, 0.02, -w / 2], [d / 2 - 0.02, 0.02, w / 2], 'rungs', true).box(-d / 2, 0, -w / 2 + 0.4, d / 2 - 0.04, 0.04, -w / 2 + 0.44, { all: 'iron' }).box(-d / 2, 0, w / 2 - 0.44, d / 2 - 0.04, 0.04, w / 2 - 0.4, { all: 'iron' }).box(-d / 2, h - 0.04, -w / 2 + 0.4, d / 2 - 0.04, h, -w / 2 + 0.44, { all: 'iron' }).box(-d / 2, h - 0.04, w / 2 - 0.44, d / 2 - 0.04, h, w / 2 - 0.4, { all: 'iron' }),
  generator: (s, w, d, h) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.02) - 0.02, 0, z * (w / 2 - 0.02) - 0.02, x * (d / 2 - 0.02) + 0.02, h, z * (w / 2 - 0.02) + 0.02, { all: 'iron' });
    for (const x of [-1, 1]) s.box(x * (d / 2 - 0.02) - 0.02, h - 0.04, -w / 2, x * (d / 2 - 0.02) + 0.02, h, w / 2, { all: 'iron' });
    return s.box(-d / 2 + 0.05, 0.08, -w / 2 + 0.05, d / 2 - 0.05, 0.42, w / 2 - 0.05, { all: 'black', front: 'grille' }).box(-d / 2 + 0.06, 0.42, -w / 2 + 0.08, d / 2 - 0.06, h - 0.08, w / 2 - 0.2, { all: 'paint' });
  },
  cones: (s, w, _, h) => s.box(-w / 2, 0, -w / 2, w / 2, 0.04, w / 2, { all: 'black' }).round(0, 0, 0.04, h * 0.5, 0.15, 0.1, 8, 'paint', null).round(0, 0, h * 0.5, h * 0.66, 0.1, 0.08, 8, 'white', null).round(0, 0, h * 0.66, h, 0.08, 0.025, 8, 'paint', 'black'),
  'pole-slide': (s, w, _, h) => s.round(0, 0, 0, 0.05, w / 2, w / 2, 12, 'red', 'rubber').round(0, 0, 0.05, h, 0.045, 0.045, 7, 'brass', 'brass'),
  'boots-row': (s, w, d, h) => {
    for (let i = 0; i < 6; i++) {
      const z = -w / 2 + 0.1 + i * 0.2;
      s.box(-0.06, 0, z - 0.06, 0.05, h - (i % 3) * 0.02, z + 0.05, { all: 'paint', top: 'black' }).box(0.05, 0, z - 0.06, d / 2, 0.11, z + 0.05, { all: 'paint' });
    }
    return s;
  },
  'tool-chest': (s, w, d, h) => wheels(s, d, w, 0.06).box(-d / 2, 0.12, -w / 2, d / 2 - 0.02, h, w / 2, { all: 'paint', front: 'chest', top: 'rubber' }),
  'lamp-alarm': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, -d / 2 + 0.05, h, w / 2, { all: 'white' }).round(0.02, 0, 0.05, h - 0.05, 0.08, 0.06, 7, 'red'),
};
