import type { SCHOOL_PIECES } from '../../../content/pieces/school.ts';
import type { PictureId } from '../pictures.ts';
import type { Shape } from '../shape.ts';
import { type Build, cupboard, table } from './kit.ts';
import { board, wheels } from './shop.ts';

/** A top on legs of steel, with a shelf under it for books. */
const pupils = (s: Shape, w: number, d: number, h: number): Shape =>
  s.box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-d / 2 + 0.03, h - 0.16, -w / 2 + 0.05, d / 2 - 0.08, h - 0.14, w / 2 - 0.05, { all: 'steel' }).legs(d, w, h - 0.03, 0.03, 'steel');
const pupilChair: Build = (s, w, d, h) => {
  const seat = h * 0.56;
  return s.box(-d / 2 + 0.03, seat - 0.03, -w / 2 + 0.02, d / 2, seat, w / 2 - 0.02, { all: 'paint' }).box(-d / 2, h * 0.76, -w / 2 + 0.02, -d / 2 + 0.03, h, w / 2 - 0.02, { all: 'paint' })
    .box(-d / 2, seat, -w / 2 + 0.03, -d / 2 + 0.025, h, -w / 2 + 0.055, { all: 'steel' }).box(-d / 2, seat, w / 2 - 0.055, -d / 2 + 0.025, h, w / 2 - 0.03, { all: 'steel' }).legs(d, w, seat - 0.03, 0.026, 'steel');
};
/** The lines of a court: its edge, its middle with a ring, and a box at both ends. */
const court: Build = (s, w, d) => {
  const y = 0.012;
  const line = (x0: number, z0: number, x1: number, z1: number): void => void s.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], 'paint');
  const [x, z, t] = [d / 2, w / 2, 0.06];
  // Stretches no longer than their picture.
  const long = (from: number, to: number, put: (a: number, b: number) => void): void => {
    const n = Math.ceil((to - from) / 1.9);
    for (let i = 0; i < n; i++) put(from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n);
  };
  for (const e of [-x, x - t]) long(-z, z, (a, b) => line(e, a, e + t, b));
  for (const e of [-z, -t / 2, z - t]) long(-x, x, (a, b) => line(a, e, b, e + t));
  for (const side of [-1, 1]) {
    const far = side * (z - w * 0.22);
    line(-d * 0.18, Math.min(side * z, far), -d * 0.18 + t, Math.max(side * z, far));
    line(d * 0.18 - t, Math.min(side * z, far), d * 0.18, Math.max(side * z, far));
    long(-d * 0.18, d * 0.18, (a, b) => line(a, far, b, far + t));
  }
  const r = d * 0.13;
  for (let i = 0; i < 16; i++) {
    const p = (k: number, at: number): [number, number, number] => [Math.cos((k * Math.PI) / 8) * at, y, Math.sin((k * Math.PI) / 8) * at];
    s.quad(p(i, r - t), p(i + 1, r - t), p(i + 1, r), p(i, r), 'paint');
  }
  return s;
};
const books: readonly PictureId[] = ['red', 'sky', 'gold', 'leaf', 'pale', 'brown'];

export const SCHOOL_MODELS: Record<keyof typeof SCHOOL_PIECES, Build> = {
  'desk-pupil': pupils,
  'desk-pupil-small': pupils,
  'desk-pair': pupils,
  'chair-pupil': pupilChair,
  'chair-pupil-small': pupilChair,
  'desk-teacher': (s, w, d, h) => s.box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-d / 2 + 0.04, 0.05, w / 2 - 0.48, d / 2 - 0.04, h - 0.05, w / 2 - 0.04, { all: 'paint', front: 'drawers-small', top: null }).box(-d / 2 + 0.02, 0.2, -w / 2 + 0.05, -d / 2 + 0.05, h - 0.05, w / 2 - 0.48, { all: 'paint' }).box(-d / 2 + 0.04, 0, -w / 2 + 0.03, d / 2 - 0.04, h - 0.05, -w / 2 + 0.08, { all: 'paint', top: null }),
  lectern: (s, w, d, h) => s.box(-d / 2 + 0.06, 0, -w / 2 + 0.05, d / 2 - 0.12, h - 0.16, w / 2 - 0.05, { all: 'paint' }).quad([-d / 2, h - 0.18, -w / 2], [-d / 2, h - 0.18, w / 2], [d / 2, h, w / 2], [d / 2, h, -w / 2], 'paint').quad([-d / 2, h - 0.19, w / 2], [-d / 2, h - 0.19, -w / 2], [d / 2, h - 0.02, -w / 2], [d / 2, h - 0.02, w / 2], 'paint').quad([-0.15, h - 0.115, -0.14], [-0.15, h - 0.115, 0.14], [0.1, h - 0.05, 0.14], [0.1, h - 0.05, -0.14], 'papers', true),
  blackboard: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, 0, h, w / 2, { all: 'paint', front: 'slate', back: null }).box(0, 0, -w / 2 + 0.05, d / 2, 0.03, w / 2 - 0.05, { all: 'paint' }),
  'blackboard-small': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, 0, h, w / 2, { all: 'paint', front: 'slate-small', back: null }).box(0, 0, -w / 2 + 0.05, d / 2, 0.03, w / 2 - 0.05, { all: 'paint' }),
  'work-pupils': board('paintings', 'paint'),
  cubbies: cupboard('cubby', 'paint'),
  'shoes-cubby': cupboard('shoes-many', 'paint'),
  'locker-school': cupboard('lockers-six', 'paint'),
  'coats-school': (s, w, d, h) => {
    s.box(-d / 2, h - 0.12, -w / 2, -d / 2 + 0.03, h, w / 2, { all: 'paint' });
    // Two layers of them, so that they have some thickness.
    for (const x of [-0.02, 0.09]) s.quad([x, h - 0.02, w / 2], [x, h - 0.02, -w / 2], [x, 0, -w / 2], [x, 0, w / 2], 'coats-row', true);
    return s;
  },
  globe: (s, _w, _d, h) => s.round(0, 0, 0, 0.03, 0.09, 0.08, 7, 'oak').round(0, 0, 0.03, 0.1, 0.02, 0.02, 4, 'brass', null).round(0, 0, 0.1, 0.16, 0.05, 0.12, 8, 'paint', null).round(0, 0, 0.16, 0.28, 0.13, 0.13, 8, 'paint', null).round(0, 0, 0.28, h - 0.03, 0.12, 0.05, 8, 'leaf', 'white'),
  trophies: cupboard('cups-gold', 'paint'),

  'bench-science': (s, w, d) => {
    s.box(-d / 2 + 0.05, 0, -w / 2 + 0.05, d / 2 - 0.05, 0.86, w / 2 - 0.05, { all: 'white', front: 'unit', back: 'unit', top: null }).box(-d / 2, 0.86, -w / 2, d / 2, 0.9, w / 2, { all: 'paint' });
    // A basin with its tap in the middle, and two burners.
    s.box(-0.16, 0.9, -0.2, 0.16, 0.905, 0.2, { all: 'steel', top: 'top-basin' }).box(-0.02, 0.9, 0.22, 0.02, 1.2, 0.26, { all: 'steel' }).box(-0.02, 1.16, 0.08, 0.02, 1.2, 0.26, { all: 'steel' });
    for (const z of [-0.8, 0.8]) s.round(0, z, 0.9, 0.93, 0.06, 0.05, 6, 'iron').round(0, z, 0.93, 1.06, 0.018, 0.018, 5, 'brass').round(-0.2, z + 0.24, 0.9, 1.04, 0.06, 0.02, 7, 'sky').box(0.05, 0.9, z - 0.36, 0.27, 0.92, z - 0.16, { all: 'white', top: 'papers' });
    return s;
  },
  'stool-lab': (s, w, d, h) => s.round(0, 0, h - 0.05, h, w / 2, w / 2, 8, 'paint').legs(d - 0.03, w - 0.03, h - 0.05, 0.035, 'paint'),
  skeleton: (s, w, _d, h) => {
    s.box(-0.22, 0, -0.02, 0.22, 0.04, 0.02, { all: 'paint' }).box(-0.02, 0, -0.22, 0.02, 0.04, 0.22, { all: 'paint' }).box(-0.12, 0.04, -0.015, -0.09, h, 0.015, { all: 'paint' }).box(-0.12, h - 0.03, -0.015, 0.02, h, 0.015, { all: 'paint' });
    s.quad([0.02, h - 0.06, w / 2], [0.02, h - 0.06, -w / 2], [0.02, 0.06, -w / 2], [0.02, 0.06, w / 2], 'bones', true).quad([-0.01, h - 0.06, -w / 2], [-0.01, h - 0.06, w / 2], [-0.01, 0.06, w / 2], [-0.01, 0.06, -w / 2], 'bones', true);
    return s;
  },
  'table-art': (s, w, d, h) => s.box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'paint-stains' }).legs(d, w, h - 0.05, 0.06, 'paint'),
  'rack-drying': (s, w, d, h) => wheels(s, d, w, 0.04).box(-d / 2, 0.08, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'sheets-drying', back: 'sheets-drying' }),
  kiln: (s, w, d, h) => s.box(-d / 2 + 0.03, 0, -w / 2 + 0.03, d / 2 - 0.03, 0.12, w / 2 - 0.03, { all: 'iron', top: null }).box(-d / 2, 0.12, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'kiln-front', top: 'steel' }).round(-0.2, 0, h, h + 0.001, 0.08, 0.08, 6, 'black'),
  drums: (s, w, d, h) => {
    // The large one on its side is drawn standing: seen from above it reads best so.
    s.round(0.05, 0, 0.08, 0.5, 0.28, 0.28, 10, 'paint', 'white');
    for (const [x, z, r, y0, y1] of [[-0.28, -0.42, 0.18, 0.5, 0.72], [-0.3, 0.05, 0.16, 0.62, 0.82], [-0.15, 0.48, 0.2, 0.45, 0.68]] as const) s.round(x, z, y0, y1, r, r, 9, 'paint', 'white').round(x, z, 0, y0, 0.02, 0.02, 4, 'steel', null);
    for (const [x, z, y] of [[0.2, -w / 2 + 0.22, h - 0.12], [-0.35, w / 2 - 0.2, h]] as const) s.round(x, z, y - 0.02, y, 0.19, 0.17, 10, 'brass').round(x, z, 0, y - 0.02, 0.015, 0.015, 4, 'steel', null);
    return s.round(-d / 2 + 0.17, 0, 0, 0.5, 0.14, 0.15, 8, 'black');
  },
  'stand-music': (s, w, _d, h) => {
    for (const [x, z] of [[-0.16, -0.1], [-0.16, 0.1], [0.14, 0]] as const) s.quad([0, 0.3, 0.012], [0, 0.3, -0.012], [x, 0, z - 0.012], [x, 0, z + 0.012], 'steel').quad([0, 0.3, -0.012], [0, 0.3, 0.012], [x, 0, z + 0.012], [x, 0, z - 0.012], 'steel');
    s.box(-0.012, 0.28, -0.012, 0.012, 0.95, 0.012, { all: 'steel' });
    return s.quad([-0.1, h, w / 2], [-0.1, h, -w / 2], [0.08, 0.92, -w / 2], [0.08, 0.92, w / 2], 'paint').quad([-0.11, h, -w / 2], [-0.11, h, w / 2], [0.07, 0.92, w / 2], [0.07, 0.92, -w / 2], 'paint').quad([-0.07, h - 0.04, 0.17], [-0.07, h - 0.04, -0.17], [0.075, 0.95, -0.17], [0.075, 0.95, 0.17], 'papers', true);
  },
  'case-strings': (s, w, d, h) => s.round(0, 0, 0, 0.5, w * 0.46, w * 0.42, 8, 'paint', null).round(0, 0, 0.5, 0.72, w * 0.34, w * 0.36, 8, 'paint').round(0, 0, 0.72, h, 0.07, 0.06, 6, 'paint').box(d / 2 - 0.03, 0.35, -0.05, d / 2 - 0.01, 0.42, 0.05, { all: 'brass' }),

  'shelf-library': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.06, w / 2, { all: 'paint', top: null }).box(-d / 2, 0.06, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'books-deep', back: 'books-deep' }),
  'desk-issue': (s, w, d, h) => {
    s.box(d / 2 - 0.3, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'panelling' }).box(-d / 2, 0.7, -w / 2, d / 2 - 0.3, 0.74, w / 2, { all: 'paint' }).box(-d / 2, 0, -w / 2, d / 2 - 0.3, h, -w / 2 + 0.05, { all: 'paint' }).box(-d / 2, 0, w / 2 - 0.05, d / 2 - 0.3, h, w / 2, { all: 'paint' });
    s.box(-0.1, 0.74, -0.3, -0.06, 1.05, 0.1, { all: 'black', back: 'work-screen' });
    for (let i = 0; i < 4; i++) s.box(d / 2 - 0.27, h + i * 0.03, 0.4 - i * 0.01, d / 2 - 0.05, h + 0.03 + i * 0.03, 0.72 - i * 0.02, { all: books[i] as PictureId });
    return s;
  },
  'table-read': (s, w, d, h) => table('paint', 0.05, 0.07)(s, w, d, h, 0).box(-0.03, h, -0.4, 0.03, h + 0.02, 0.4, { all: 'brass' }).box(-0.28, h, 0.42, -0.08, h + 0.03, 0.68, { all: 'red' }).box(0.12, h, -0.7, 0.32, h + 0.02, -0.4, { all: 'white', top: 'papers' }),
  'cart-books': (s, w, d, h) => {
    wheels(s, d, w, 0.05).box(-d / 2, 0.1, -w / 2, d / 2, h, -w / 2 + 0.03, { all: 'paint' }).box(-d / 2, 0.1, w / 2 - 0.03, d / 2, h, w / 2, { all: 'paint' });
    for (const y of [0.16, 0.56]) {
      s.box(-d / 2 + 0.02, y, -w / 2 + 0.03, d / 2 - 0.02, y + 0.02, w / 2 - 0.03, { all: 'paint' });
      for (let i = 0; i < 9; i++) if (i !== 6) s.box(-0.11, y + 0.02, -w / 2 + 0.06 + i * 0.075, 0.11, y + 0.24 + (i % 3) * 0.03, -w / 2 + 0.125 + i * 0.075, { all: books[(i + (y > 0.5 ? 2 : 0)) % 6] as PictureId });
    }
    return s;
  },
  'desk-screens': (s, w, d) => {
    s.box(-d / 2, 0.7, -w / 2, d / 2, 0.74, w / 2, { all: 'paint' });
    for (const z of [-w / 2, -0.02, w / 2 - 0.04]) s.box(-d / 2 + 0.04, 0, z, d / 2 - 0.04, 0.7, z + 0.04, { all: 'white', top: null });
    for (const z of [-0.36, 0.36]) s.box(-0.17, 0.86, z - 0.24, -0.13, 1.2, z + 0.24, { all: 'black', front: 'work-screen' }).box(-0.2, 0.74, z - 0.08, -0.1, 0.86, z + 0.08, { all: 'black' }).box(0.08, 0.74, z - 0.2, 0.2, 0.76, z + 0.2, { all: 'black', top: 'till-keys' });
    return s;
  },
  'row-lecture': (s, w, d, h) => {
    // A long desk in front and the bench that belongs to it, on one frame.
    s.box(d / 2 - 0.36, 0.72, -w / 2, d / 2, 0.76, w / 2, { all: 'paint' }).box(d / 2 - 0.04, 0.3, -w / 2, d / 2, 0.72, w / 2, { all: 'paint' });
    s.box(-d / 2 + 0.05, 0.42, -w / 2 + 0.03, -d / 2 + 0.42, 0.46, w / 2 - 0.03, { all: 'paint' }).box(-d / 2, 0.52, -w / 2 + 0.03, -d / 2 + 0.05, h, w / 2 - 0.03, { all: 'paint' });
    for (const z of [-w / 2 + 0.06, 0, w / 2 - 0.06]) s.box(-d / 2 + 0.02, 0, z - 0.025, d / 2 - 0.05, 0.05, z + 0.025, { all: 'iron' }).box(d / 2 - 0.16, 0.05, z - 0.025, d / 2 - 0.1, 0.72, z + 0.025, { all: 'iron' }).box(-d / 2 + 0.16, 0.05, z - 0.025, -d / 2 + 0.22, 0.42, z + 0.025, { all: 'iron' });
    return s;
  },

  'mat-fall': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'mat-top' }),
  'bars-wall': (s, w, d, h) => s.quad([d / 2, h, w / 2], [d / 2, h, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], 'rungs-wall', true).box(-d / 2, 0, -w / 2, d / 2 - 0.02, h, -w / 2 + 0.05, { all: 'paint', back: null }).box(-d / 2, 0, w / 2 - 0.05, d / 2 - 0.02, h, w / 2, { all: 'paint', back: null }),
  horse: (s, w, d, h) => {
    // A box of steps, narrower towards the top, with leather over it.
    for (let i = 0; i < 4; i++) s.box(-d / 2 + i * 0.05, i * 0.24, -w / 2 + i * 0.05, d / 2 - i * 0.05, i * 0.24 + 0.22, w / 2 - i * 0.05, { all: 'paint' });
    return s.box(-d / 2 + 0.18, 0.96, -w / 2 + 0.16, d / 2 - 0.18, h, w / 2 - 0.16, { all: 'brown' });
  },
  hoop: (s, w, d, h) => {
    s.box(-d / 2, 0.1, -w / 2, -d / 2 + 0.05, h, w / 2, { all: 'paint', front: 'hoop-board', back: null });
    const [x, r] = [-d / 2 + 0.33, 0.22];
    for (let i = 0; i < 8; i++) {
      const [a, b] = [(i * Math.PI) / 4, ((i + 1) * Math.PI) / 4];
      const p = (t: number, y: number): [number, number, number] => [x + Math.cos(t) * r, y, Math.sin(t) * r];
      s.quad(p(a, 0.36), p(b, 0.36), p(b, 0.32), p(a, 0.32), 'red').quad(p(b, 0.36), p(a, 0.36), p(a, 0.32), p(b, 0.32), 'red');
    }
    for (const way of [-0.16, 0.16]) s.quad([x + way, 0.32, 0.18], [x + way, 0.32, -0.18], [x + way * 0.7, 0, -0.12], [x + way * 0.7, 0, 0.12], 'net-hoop', true).quad([x + way, 0.32, -0.18], [x + way, 0.32, 0.18], [x + way * 0.7, 0, 0.12], [x + way * 0.7, 0, -0.12], 'net-hoop', true);
    return s;
  },
  'court-lines': court,
  'court-small': court,
  'bench-gym': (s, w, d, h) => {
    s.box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-0.03, 0.06, -w / 2 + 0.2, 0.03, 0.12, w / 2 - 0.2, { all: 'paint' });
    for (const z of [-w / 2 + 0.25, w / 2 - 0.25]) s.box(-d / 2 + 0.02, 0, z - 0.03, d / 2 - 0.02, h - 0.04, z + 0.03, { all: 'paint', top: null });
    return s;
  },
  'stage-block': (s, w, d, h) => s.box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'paint' }).box(-d / 2 + 0.01, 0, -w / 2 + 0.002, d / 2 - 0.02, h - 0.05, w / 2 - 0.002, { all: 'black', top: null }),

  'counter-trays': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2 - 0.26, 0.86, w / 2, { all: 'paint', front: 'unit-run', top: null }).box(-d / 2, 0.86, -w / 2, d / 2 - 0.26, 0.9, w / 2, { all: 'steel', top: 'trays-hot' });
    // Rails that one pushes a tray along, and glass before the food.
    for (const x of [0.2, 0.28, 0.36]) s.box(x - 0.012, 0.8, -w / 2, x + 0.012, 0.825, w / 2, { all: 'steel' });
    for (const z of [-w / 2 + 0.1, w / 2 - 0.1]) s.box(d / 2 - 0.28, 0.76, z - 0.02, d / 2 - 0.02, 0.8, z + 0.02, { all: 'steel' });
    s.box(-0.02, h - 0.03, -w / 2, 0.2, h, w / 2, { all: 'steel' });
    for (const z of [-w / 2 + 0.02, w / 2 - 0.04]) s.box(0.02, 0.9, z, 0.04, h - 0.03, z + 0.02, { all: 'steel' });
    return s.box(0.24, 0.825, 0.3, 0.4, 0.85, 0.66, { all: 'red' }).box(0.24, 0.825, -0.7, 0.4, 0.85, -0.34, { all: 'sky' });
  },
  'table-canteen': (s, w, d, h) => {
    s.box(-0.38, h - 0.04, -w / 2, 0.38, h, w / 2, { all: 'paint' });
    for (const x of [-1, 1]) s.box(x > 0 ? d / 2 - 0.3 : -d / 2, 0.41, -w / 2, x > 0 ? d / 2 : -d / 2 + 0.3, 0.45, w / 2, { all: 'paint' });
    for (const z of [-w / 2 + 0.3, w / 2 - 0.3]) s.box(-d / 2 + 0.1, 0, z - 0.025, d / 2 - 0.1, 0.04, z + 0.025, { all: 'iron' }).box(-0.05, 0.04, z - 0.025, 0.05, h - 0.04, z + 0.025, { all: 'iron' }).box(-d / 2 + 0.12, 0.04, z - 0.02, -d / 2 + 0.17, 0.41, z + 0.02, { all: 'iron' }).box(d / 2 - 0.17, 0.04, z - 0.02, d / 2 - 0.12, 0.41, z + 0.02, { all: 'iron' });
    return s;
  },

  'table-low': (s, w, d, h) => s.round(0, 0, h - 0.04, h, w / 2, w / 2, 10, 'paint').legs(d - 0.34, w - 0.34, h - 0.04, 0.05, 'oak'),
  'mat-nap': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-d / 2 + 0.02, h, -w / 2 + 0.08, -d / 2 + 0.26, h + 0.03, w / 2 - 0.08, { all: 'white' }).box(-0.1, h, -w / 2 + 0.03, d / 2 - 0.06, h + 0.02, w / 2 - 0.03, { all: 'pale' }),
  'rug-play': (s, w, d) => s.quad([-d / 2, 0.012, -w / 2], [-d / 2, 0.012, w / 2], [d / 2, 0.012, w / 2], [d / 2, 0.012, -w / 2], 'rug-road', true),
  'toilet-low': (s, w, d, h) => s.box(-d / 2, 0.2, -w / 2 + 0.02, -d / 2 + 0.15, h, w / 2 - 0.02, { all: 'white' }).round(0.06, 0, 0, 0.24, 0.1, 0.13, 7, 'white', null).round(0.06, 0, 0.24, 0.29, 0.16, 0.16, 8, 'white', 'sky'),
  'basin-low': (s, w, d) => {
    s.box(-d / 2, 0.36, -w / 2, d / 2, 0.52, w / 2, { all: 'white', top: 'steel' }).box(-d / 2 + 0.06, 0.521, -w / 2 + 0.06, d / 2 - 0.05, 0.523, w / 2 - 0.06, { all: 'water' }).box(-d / 2 + 0.05, 0, -w / 2 + 0.1, -d / 2 + 0.2, 0.36, w / 2 - 0.1, { all: 'white', top: null });
    for (const z of [-0.38, 0, 0.38]) s.box(-d / 2 + 0.02, 0.52, z - 0.02, -d / 2 + 0.06, 0.72, z + 0.02, { all: 'steel' }).box(-d / 2 + 0.02, 0.68, z - 0.02, -d / 2 + 0.2, 0.72, z + 0.02, { all: 'steel' });
    return s;
  },
  'house-play': (s, w, d, h) => {
    s.box(-d / 2 + 0.06, 0, -w / 2 + 0.06, d / 2 - 0.06, 0.85, w / 2 - 0.06, { all: 'paint', top: null });
    s.box(d / 2 - 0.059, 0, -0.42, d / 2 - 0.05, 0.72, 0.0, { all: 'black', back: null }).box(d / 2 - 0.059, 0.36, 0.14, d / 2 - 0.05, 0.68, 0.42, { all: 'pane', back: null });
    // A roof of two slopes, and the gables under it.
    s.quad([0, h, w / 2], [0, h, -w / 2], [d / 2, 0.8, -w / 2], [d / 2, 0.8, w / 2], 'sky').quad([0, h, -w / 2], [0, h, w / 2], [-d / 2, 0.8, w / 2], [-d / 2, 0.8, -w / 2], 'sky');
    for (const z of [-1, 1]) s.quad([-0.01, h - 0.03, z * (w / 2 - 0.06)], [0.01, h - 0.03, z * (w / 2 - 0.06)], z > 0 ? [d / 2 - 0.06, 0.84, z * (w / 2 - 0.06)] : [-d / 2 + 0.06, 0.84, z * (w / 2 - 0.06)], z > 0 ? [-d / 2 + 0.06, 0.84, z * (w / 2 - 0.06)] : [d / 2 - 0.06, 0.84, z * (w / 2 - 0.06)], 'white');
    return s;
  },
  slide: (s, w, d, h) => {
    const x = -d / 2 + 0.5;
    s.box(x - 0.24, h - 0.36, -w / 2 + 0.03, x, h - 0.32, w / 2 - 0.03, { all: 'paint' });
    s.quad([x, h - 0.32, w / 2 - 0.08], [x, h - 0.32, -w / 2 + 0.08], [d / 2, 0.08, -w / 2 + 0.08], [d / 2, 0.08, w / 2 - 0.08], 'paint').quad([x, h - 0.35, -w / 2 + 0.08], [x, h - 0.35, w / 2 - 0.08], [d / 2, 0.05, w / 2 - 0.08], [d / 2, 0.05, -w / 2 + 0.08], 'paint');
    for (const z of [-w / 2 + 0.04, w / 2 - 0.08]) {
      s.box(x - 0.24, 0, z, x - 0.2, h, z + 0.04, { all: 'white' }).box(x - 0.04, 0, z, x, h, z + 0.04, { all: 'white' }).box(x - 0.24, h - 0.04, z, x, h, z + 0.04, { all: 'white' });
      s.quad([x, h - 0.2, z + 0.04], [d / 2, 0.2, z + 0.04], [d / 2, 0.08, z + 0.04], [x, h - 0.32, z + 0.04], 'white').quad([d / 2, 0.2, z], [x, h - 0.2, z], [x, h - 0.32, z], [d / 2, 0.08, z], 'white');
    }
    for (let i = 0; i < 3; i++) s.box(-d / 2 + 0.02 + i * 0.08, 0.16 + i * 0.2, -w / 2 + 0.06, -d / 2 + 0.12 + i * 0.08, 0.2 + i * 0.2, w / 2 - 0.06, { all: 'white' });
    return s;
  },
  blocks: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.24, w / 2, { all: 'paint', top: 'black' });
    for (const [i, [x, z, y]] of ([[-0.14, -0.24, 0.2], [0.1, -0.2, 0.2], [-0.05, 0.02, 0.2], [0.14, 0.1, 0.2], [-0.12, 0.26, 0.2], [0.08, 0.3, 0.2], [0.0, -0.1, h - 0.16]] as const).entries()) s.box(x - 0.08, y, z - 0.08, x + 0.08, y + 0.16, z + 0.08, { all: books[i % 6] as PictureId });
    return s;
  },
};
