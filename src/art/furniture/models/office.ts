import type { OFFICE_PIECES } from '../../../content/pieces/office.ts';
import type { PictureId } from '../pictures.ts';
import type { Shape } from '../shape.ts';
import { type Build, cupboard } from './kit.ts';
import { board, wheels } from './shop.ts';

/** A screen on its foot that looks along x, or against it. */
const screen = (s: Shape, x: number, z: number, y: number, way: 1 | -1, wide = 0.25): Shape =>
  s.box(x - 0.02, y + 0.12, z - wide, x + 0.02, y + 0.46, z + wide, way > 0 ? { all: 'black', front: 'work-screen' } : { all: 'black', back: 'work-screen' }).box(x - 0.08, y, z - 0.09, x + 0.08, y + 0.12, z + 0.09, { all: 'black' });
const keys = (s: Shape, x: number, z: number, y: number): Shape => s.box(x - 0.06, y, z - 0.2, x + 0.06, y + 0.02, z + 0.2, { all: 'black', top: 'till-keys' });

/** Desks face to face with a low screen between them, each with what somebody works at. */
const bench = (n: number): Build => (s, w, d, h) => {
  const top = 0.74;
  s.box(-d / 2, top - 0.03, -w / 2, d / 2, top, w / 2, { all: 'paint' });
  for (let i = 0; i <= n; i++) {
    const z = -w / 2 + 0.04 + (i * (w - 0.08)) / n;
    s.box(-d / 2 + 0.05, 0, z - 0.025, d / 2 - 0.05, top - 0.03, z + 0.025, { all: 'white', top: null });
  }
  s.box(-0.015, top, -w / 2 + 0.05, 0.015, h, w / 2 - 0.05, { all: 'cloth' });
  for (let i = 0; i < n; i++) {
    const z = -w / 2 + ((i + 0.5) * w) / n;
    for (const way of [1, -1] as const) {
      screen(s, way * 0.17, z + way * 0.08, top, way);
      keys(s, way * 0.46, z + way * 0.08, top);
      // Some have piles of paper, some a cup.
      if ((i + (way > 0 ? 1 : 0)) % 2 === 0) s.box(way * 0.4 - 0.12, top, z - way * 0.45 - 0.1, way * 0.4 + 0.12, top + 0.05, z - way * 0.45 + 0.1, { all: 'white', top: 'papers' });
      else s.round(way * 0.42, z - way * 0.42, top, top + 0.1, 0.04, 0.045, 6, 'red');
    }
  }
  return s;
};
/** A table on two feet of steel. */
const onFrames = (skin: PictureId, feet: number, thick = 0.05): Build => (s, w, d, h) => {
  s.box(-d / 2, h - thick, -w / 2, d / 2, h, w / 2, { all: skin });
  for (let i = 0; i < feet; i++) {
    const z = feet === 1 ? 0 : -w / 2 + 0.45 + (i * (w - 0.9)) / (feet - 1);
    s.box(-0.04, 0.03, z - 0.04, 0.04, h - thick, z + 0.04, { all: 'iron', top: null }).box(-d / 2 + 0.18, 0, z - 0.05, d / 2 - 0.18, 0.03, z + 0.05, { all: 'iron' });
  }
  return s;
};
const taskChair = (back: number, arms: boolean): Build => (s, w, d, h) => {
  s.box(-0.26, 0.05, -0.03, 0.26, 0.09, 0.03, { all: 'iron' }).box(-0.03, 0.05, -0.26, 0.03, 0.09, 0.26, { all: 'iron' }).round(0, 0, 0.09, 0.42, 0.03, 0.03, 4, 'steel');
  for (const [x, z] of [[-0.25, 0], [0.25, 0], [0, -0.25], [0, 0.25]] as const) s.box(x - 0.025, 0, z - 0.025, x + 0.025, 0.06, z + 0.025, { all: 'black', top: null });
  s.box(-d / 2 + 0.07, 0.42, -w / 2 + 0.05, d / 2 - 0.02, 0.51, w / 2 - 0.05, { all: 'cloth' }).box(-d / 2, back, -w / 2 + 0.07, -d / 2 + 0.07, h, w / 2 - 0.07, { all: 'cloth' });
  if (arms) for (const z of [-1, 1]) s.box(-d / 2 + 0.1, 0.66, z * (w / 2 - 0.03) - 0.03, 0.14, 0.7, z * (w / 2 - 0.03) + 0.03, { all: 'black' }).box(-0.06, 0.48, z * (w / 2 - 0.03) - 0.015, -0.02, 0.66, z * (w / 2 - 0.03) + 0.015, { all: 'iron' });
  return s;
};
const block = (arm: number): Build => (s, w, d, h) => {
  s.box(-d / 2 + 0.05, 0, -w / 2 + 0.05, d / 2 - 0.05, 0.1, w / 2 - 0.05, { all: 'black', top: null }).box(-d / 2, 0.1, -w / 2, d / 2, 0.42, w / 2, { all: 'cloth' }).box(-d / 2 + 0.2, 0.42, -w / 2 + Math.max(arm, 0.02), d / 2 - 0.02, 0.47, w / 2 - Math.max(arm, 0.02), { all: 'cloth' }).box(-d / 2, 0.42, -w / 2, -d / 2 + 0.2, h, w / 2, { all: 'cloth' });
  if (arm > 0) for (const z of [-1, 1]) s.box(-d / 2 + 0.2, 0.42, z > 0 ? w / 2 - arm : -w / 2, d / 2, 0.58, z > 0 ? w / 2 : -w / 2 + arm, { all: 'cloth' });
  return s;
};

export const OFFICE_MODELS: Record<keyof typeof OFFICE_PIECES, Build> = {
  'bench-four': bench(2),
  'bench-six': bench(3),
  'desk-corner': (s, w, d, h) => {
    s.box(-d / 2, h - 0.03, -w / 2, -d / 2 + 0.7, h, w / 2, { all: 'paint' }).box(-d / 2 + 0.7, h - 0.03, -w / 2, d / 2, h, -w / 2 + 0.6, { all: 'paint' });
    s.box(-d / 2 + 0.03, 0, w / 2 - 0.08, -d / 2 + 0.66, h - 0.03, w / 2 - 0.03, { all: 'white', top: null }).box(d / 2 - 0.55, 0.04, -w / 2 + 0.06, d / 2 - 0.04, h - 0.03, -w / 2 + 0.5, { all: 'paint', front: 'drawers-small', top: null }).box(-d / 2 + 0.03, 0.3, -w / 2 + 0.04, -d / 2 + 0.05, h - 0.03, w / 2 - 0.08, { all: 'white' });
    return keys(screen(s, -d / 2 + 0.2, 0.1, h, 1, 0.28), -d / 2 + 0.48, 0.1, h).box(0.1, h, -w / 2 + 0.12, 0.38, h + 0.06, -w / 2 + 0.34, { all: 'white', top: 'papers' });
  },
  'desk-boss': (s, w, d, h) => {
    s.box(-d / 2, h - 0.06, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-d / 2 + 0.06, h - 0.001, -0.42, d / 2 - 0.12, h + 0.004, 0.42, { all: 'black', ends: null, front: null, back: null });
    for (const z of [-1, 1]) s.box(-d / 2 + 0.05, 0, z > 0 ? w / 2 - 0.5 : -w / 2 + 0.05, d / 2 - 0.05, h - 0.06, z > 0 ? w / 2 - 0.05 : -w / 2 + 0.5, { all: 'paint', front: 'drawers-small', top: null });
    return s.box(-d / 2 + 0.05, 0.2, -w / 2 + 0.5, -d / 2 + 0.08, h - 0.06, w / 2 - 0.5, { all: 'paint' });
  },
  'desk-high-work': (s, w, d, h) => {
    s.box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'paint' });
    for (const z of [-1, 1]) s.box(-0.04, 0.04, z * (w / 2 - 0.2) - 0.04, 0.04, h - 0.03, z * (w / 2 - 0.2) + 0.04, { all: 'steel', top: null }).box(-d / 2 + 0.05, 0, z * (w / 2 - 0.2) - 0.04, d / 2 - 0.05, 0.04, z * (w / 2 - 0.2) + 0.04, { all: 'steel' });
    return s.box(-0.03, h - 0.12, -w / 2 + 0.2, 0.03, h - 0.03, w / 2 - 0.2, { all: 'steel' });
  },
  'desk-calls': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, -d / 2 + 0.04, h, w / 2, { all: 'cloth', top: 'steel' });
    for (const z of [-1, 1]) s.box(-d / 2 + 0.04, 0, z > 0 ? w / 2 - 0.04 : -w / 2, d / 2 - 0.08, h, z > 0 ? w / 2 : -w / 2 + 0.04, { all: 'cloth', top: 'steel' });
    s.box(-d / 2 + 0.04, 0.71, -w / 2 + 0.04, d / 2, 0.74, w / 2 - 0.04, { all: 'white' });
    keys(screen(s, -0.18, 0.05, 0.74, 1), 0.1, 0.05, 0.74);
    // What they speak into, on its hook.
    return s.box(-d / 2 + 0.04, 1.02, 0.3, -d / 2 + 0.1, 1.2, 0.46, { all: 'black' }).box(-0.05, 0.74, -0.42, 0.16, 0.76, -0.26, { all: 'white', top: 'papers' });
  },
  'desk-guard': (s, w, d, h) => {
    s.box(-d / 2, 0.71, -w / 2, d / 2, 0.75, w / 2, { all: 'paint' }).box(-d / 2 + 0.04, 0, -w / 2 + 0.02, d / 2 - 0.06, 0.71, -w / 2 + 0.42, { all: 'paint', front: 'drawers-small', top: null }).box(-d / 2 + 0.04, 0, w / 2 - 0.08, d / 2 - 0.06, 0.71, w / 2 - 0.02, { all: 'paint', top: null });
    // Four pictures of doors and corridors.
    s.box(-d / 2, 0.75, -0.74, -d / 2 + 0.14, h, 0.74, { all: 'black', front: 'watch-screens' });
    return keys(s, 0.02, 0.1, 0.75).round(0.1, 0.55, 0.75, 0.86, 0.045, 0.05, 6, 'red').box(-0.06, 0.75, -0.7, 0.04, 0.98, -0.62, { all: 'black' });
  },
  'chair-task': taskChair(0.6, false),
  'chair-boss': taskChair(0.52, true),
  pedestal: (s, w, d, h) => wheels(s, d, w, 0.03).box(-d / 2, 0.06, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'drawers-small' }),
  'monitor-two': (s, w, _, h) => {
    for (const z of [-1, 1]) s.box(-0.02, 0.1, z > 0 ? 0.01 : -w / 2, 0.02, h, z > 0 ? w / 2 : -0.01, { all: 'black', front: z > 0 ? 'work-screen' : 'code-screen' });
    return s.box(-0.1, 0, -0.14, 0.1, 0.02, 0.14, { all: 'paint' }).box(-0.05, 0.02, -0.03, -0.02, 0.3, 0.03, { all: 'paint' });
  },
  'phone-desk': (s, w, d) => s.box(-d / 2, 0, -w / 2, d / 2, 0.06, w / 2, { all: 'paint', top: 'till-keys' }).box(-d / 2 + 0.01, 0.06, -w / 2, d / 2 - 0.01, 0.12, -w / 2 + 0.07, { all: 'black' }),
  headset: (s, _w, _d, h) => s.round(0, 0, 0, 0.02, 0.08, 0.07, 7, 'paint').box(-0.01, 0.02, -0.01, 0.01, h - 0.02, 0.01, { all: 'steel' }).box(-0.02, h - 0.02, -0.08, 0.02, h, 0.08, { all: 'paint' }).box(-0.03, h - 0.12, -0.1, 0.03, h - 0.02, -0.06, { all: 'black' }).box(-0.03, h - 0.12, 0.06, 0.03, h - 0.02, 0.1, { all: 'black' }),

  'printer-large': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, h - 0.24, w / 2 - 0.3, { all: 'paint', front: 'copy' }).box(-d / 2 + 0.05, h - 0.24, -w / 2 + 0.03, d / 2 - 0.1, h - 0.06, w / 2 - 0.34, { all: 'paint' }).box(d / 2 - 0.16, h - 0.2, -0.1, d / 2, h, 0.2, { all: 'black', top: 'till-screen' }).box(-d / 2 + 0.06, 0.2, w / 2 - 0.3, d / 2 - 0.12, h - 0.34, w / 2, { all: 'white', front: 'vents' }).box(-0.14, h - 0.34, w / 2 - 0.27, 0.14, h - 0.3, w / 2 - 0.03, { all: 'white', top: 'papers' }),
  plotter: (s, w, d, h) => {
    for (const z of [-1, 1]) wheels(s.box(-0.05, 0.06, z * (w / 2 - 0.12) - 0.04, 0.05, 0.74, z * (w / 2 - 0.12) + 0.04, { all: 'steel', top: null }), d - 0.1, 0.24, 0.03);
    s.box(-0.2, 0.74, -w / 2, 0.2, h, w / 2, { all: 'paint', front: 'plot-front' });
    // The sheet that comes out of it.
    return s.quad([0.2, 0.84, w / 2 - 0.3], [0.2, 0.84, -w / 2 + 0.3], [d / 2 - 0.02, 0.34, -w / 2 + 0.3], [d / 2 - 0.02, 0.34, w / 2 - 0.3], 'plan-sheet', true).quad([0.2, 0.84, -w / 2 + 0.3], [0.2, 0.84, w / 2 - 0.3], [d / 2 - 0.02, 0.34, w / 2 - 0.3], [d / 2 - 0.02, 0.34, -w / 2 + 0.3], 'white');
  },
  shredder: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.16, w / 2, { all: 'pane' }).box(-d / 2, h - 0.16, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-0.02, h - 0.001, -0.14, 0.02, h + 0.004, 0.14, { all: 'black' }).box(-d / 2 + 0.03, 0.02, -w / 2 + 0.03, d / 2 - 0.03, 0.28, w / 2 - 0.03, { all: 'white' }),
  'server-rack': cupboard('servers', 'paint'),
  'cool-unit': cupboard('cool-front', 'paint'),

  'cabinet-low': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.01, h - 0.03, w / 2, { all: 'paint', front: 'tambour-low', top: null }).box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'oak' }),
  'cabinet-high': cupboard('tambour', 'paint'),
  'shelf-mobile': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.06, w / 2, { all: 'steel', top: null }).box(-d / 2, 0.06, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'rolling-end', back: 'rolling-end', ends: 'boxed-files' });
    return s.round(d / 2 + 0.001, 0, 1.0, 1.02, 0.01, 0.01, 4, 'steel');
  },
  'mail-slots': cupboard('pigeonholes', 'paint'),
  'bookcase-law': cupboard('law-books', 'paint'),

  'table-meet-four': onFrames('paint', 1),
  'table-meet-eight': onFrames('paint', 2),
  'table-meet-long': onFrames('paint', 3),
  'table-board': (s, w, d, h) => {
    // A long table with its corners taken off, and a darker band down its middle.
    s.box(-d / 2, h - 0.07, -w / 2 + 0.4, d / 2, h, w / 2 - 0.4, { all: 'paint' });
    for (const z of [-1, 1]) s.box(-d / 2 + 0.22, h - 0.07, z > 0 ? w / 2 - 0.4 : -w / 2, d / 2 - 0.22, h, z > 0 ? w / 2 : -w / 2 + 0.4, { all: 'paint' });
    s.box(-0.18, h, -w / 2 + 0.6, 0.18, h + 0.006, w / 2 - 0.6, { all: 'black' });
    for (const z of [-1.5, 0, 1.5]) s.box(-0.3, 0, z - 0.25, 0.3, h - 0.07, z + 0.25, { all: 'paint', top: null });
    return s;
  },
  'chart-flip': (s, w, d, h) => {
    for (const z of [-1, 1]) s.quad([0.0, h, z * 0.1 + 0.02], [0.0, h, z * 0.1 - 0.02], [d / 2, 0, z * (w / 2 - 0.05) - 0.02], [d / 2, 0, z * (w / 2 - 0.05) + 0.02], 'steel').quad([0.0, h, z * 0.1 - 0.02], [0.0, h, z * 0.1 + 0.02], [d / 2, 0, z * (w / 2 - 0.05) + 0.02], [d / 2, 0, z * (w / 2 - 0.05) - 0.02], 'steel');
    s.box(-d / 2, 0, -0.015, -d / 2 + 0.03, 0.03, 0.015, { all: 'steel' }).quad([-0.02, h - 0.1, -0.015], [-0.02, h - 0.1, 0.015], [-d / 2, 0, 0.015], [-d / 2, 0, -0.015], 'steel');
    return s.quad([0.06, h, w / 2], [0.06, h, -w / 2], [0.16, 0.86, -w / 2], [0.16, 0.86, w / 2], 'chart-page', true).quad([0.05, h, -w / 2], [0.05, h, w / 2], [0.15, 0.86, w / 2], [0.15, 0.86, -w / 2], 'white').box(0.12, 0.82, -w / 2, 0.2, 0.86, w / 2, { all: 'steel' });
  },
  'screen-wall-wide': board('chart-screen', 'black'),
  'box-phone': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, -d / 2 + 0.06, h, w / 2, { all: 'cloth' }).box(-d / 2, h - 0.08, -w / 2, d / 2, h, w / 2, { all: 'black' }).box(-d / 2, 0, -w / 2, d / 2, 0.05, w / 2, { all: 'black' });
    for (const z of [-1, 1]) s.box(-d / 2 + 0.06, 0.05, z > 0 ? w / 2 - 0.05 : -w / 2, d / 2, h - 0.08, z > 0 ? w / 2 : -w / 2 + 0.05, { all: 'cloth' });
    // Its door is all glass: one sees the shelf and the stool.
    s.quad([d / 2, h - 0.08, w / 2 - 0.05], [d / 2, h - 0.08, -w / 2 + 0.05], [d / 2, 0.05, -w / 2 + 0.05], [d / 2, 0.05, w / 2 - 0.05], 'booth-door', true);
    return s.box(-d / 2 + 0.06, 0.95, -w / 2 + 0.05, -d / 2 + 0.36, 0.99, w / 2 - 0.05, { all: 'oak' }).round(0, 0, 0.05, 0.6, 0.03, 0.03, 5, 'iron', null).round(0, 0, 0.6, 0.66, 0.16, 0.16, 8, 'cloth');
  },

  'sofa-block': block(0.16),
  'seat-block': block(0),
  'pantry-run': (s, w, d, h) => {
    s.box(-d / 2, 0.08, -w / 2, d / 2 - 0.02, 0.86, w / 2, { all: 'paint', front: 'unit-run', top: null }).box(-d / 2, 0, -w / 2, d / 2 - 0.06, 0.08, w / 2, { all: 'black', top: null }).box(-d / 2, 0.86, -w / 2, d / 2, 0.9, w / 2, { all: 'white', top: 'top-stone' });
    // A machine for coffee, cups beside it, a kettle and a basin.
    s.box(-d / 2 + 0.08, 0.9, -w / 2 + 0.1, 0.1, h - 0.04, -w / 2 + 0.52, { all: 'black', front: 'coffee-front', top: 'steel' }).box(-d / 2 + 0.12, h - 0.04, -w / 2 + 0.16, 0.0, h, -w / 2 + 0.46, { all: 'white' });
    s.quad([-d / 2 + 0.1, 0.905, w / 2 - 0.1], [-d / 2 + 0.1, 0.905, w / 2 - 0.62], [d / 2 - 0.1, 0.905, w / 2 - 0.62], [d / 2 - 0.1, 0.905, w / 2 - 0.1], 'top-sink', true).box(-d / 2 + 0.05, 0.9, w / 2 - 0.38, -d / 2 + 0.09, 1.16, w / 2 - 0.34, { all: 'steel' }).box(-d / 2 + 0.09, 1.13, w / 2 - 0.38, -d / 2 + 0.24, 1.16, w / 2 - 0.34, { all: 'steel' });
    for (let i = 0; i < 4; i++) s.round(0.02 + (i % 2) * 0.12, -0.24 + (i >> 1) * 0.12, 0.9, 1, 0.035, 0.045, 6, (['red', 'white', 'sky', 'gold'] as const)[i] as PictureId);
    return s.round(-0.04, 0.18, 0.9, 1.08, 0.08, 0.06, 7, 'steel');
  },
  'snacks-machine': cupboard('snack-front', 'paint'),
  'planter-row': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.46, w / 2, { all: 'paint', top: 'soil' });
    for (const [i, z] of [-0.45, 0, 0.45].entries()) s.cross(0.42, h - (i % 2) * 0.12, 0.34, i % 2 ? 'fern' : 'leaves', 0, z);
    return s;
  },

  'desk-lobby': (s, w, d, h) => {
    s.box(d / 2 - 0.24, 0, -w / 2, d / 2 - 0.02, h - 0.05, w / 2, { all: 'paint', front: 'slats', back: 'white', top: null }).box(d / 2 - 0.34, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'white' }).box(-d / 2, 0.71, -w / 2, d / 2 - 0.24, 0.75, w / 2, { all: 'oak' });
    for (const z of [-1, 1]) s.box(-d / 2, 0, z > 0 ? w / 2 - 0.06 : -w / 2, d / 2 - 0.24, h - 0.05, z > 0 ? w / 2 : -w / 2 + 0.06, { all: 'paint' });
    for (const z of [-0.65, 0.55]) keys(screen(s, 0.1, z, 0.75, -1), -0.2, z, 0.75);
    return s.box(-0.1, 0.75, -0.12, 0.1, 0.8, 0.14, { all: 'white', top: 'papers' }).round(d / 2 - 0.17, w / 2 - 0.3, h, h + 0.12, 0.07, 0.09, 7, 'sky').cross(h + 0.1, h + 0.42, 0.18, 'sprig', d / 2 - 0.17, w / 2 - 0.3);
  },
  turnstile: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, h - 0.03, w / 2 - 0.08, { all: 'paint', top: null }).box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2 - 0.08, { all: 'black' });
    s.box(d / 2 - 0.26, h - 0.001, -w / 2 + 0.05, d / 2 - 0.1, h + 0.006, w / 2 - 0.12, { all: 'glow' });
    // Two flaps of glass, drawn back.
    return s.box(-0.2, 0.3, w / 2 - 0.08, 0.2, h - 0.1, w / 2, { all: 'pane' });
  },
  'board-tenants': board('tenants', 'paint'),
  'first-aid': board('red-cross-box', 'paint'),

  'panel-wood': board('panelling', 'paint'),
  'table-drawing': (s, w, d) => {
    for (const z of [-1, 1]) s.box(-0.3, 0, z * (w / 2 - 0.2) - 0.03, 0.3, 0.05, z * (w / 2 - 0.2) + 0.03, { all: 'iron' }).box(-0.03, 0.05, z * (w / 2 - 0.2) - 0.03, 0.03, 0.9, z * (w / 2 - 0.2) + 0.03, { all: 'iron' });
    // The board slopes to whoever draws.
    s.quad([-d / 2 + 0.05, 1.16, w / 2], [-d / 2 + 0.05, 1.16, -w / 2], [d / 2 - 0.03, 0.78, -w / 2], [d / 2 - 0.03, 0.78, w / 2], 'drawing', true).quad([-d / 2 + 0.05, 1.12, -w / 2], [-d / 2 + 0.05, 1.12, w / 2], [d / 2 - 0.03, 0.74, w / 2], [d / 2 - 0.03, 0.74, -w / 2], 'paint');
    s.box(d / 2 - 0.05, 0.74, -w / 2, d / 2 - 0.02, 0.8, w / 2, { all: 'oak' });
    return s.box(-d / 2 + 0.02, 1.0, w / 2 - 0.12, -d / 2 + 0.05, 1.18, w / 2 - 0.09, { all: 'steel' });
  },
  'table-model': (s, w, d, h) => {
    s.box(-d / 2, 0.84, -w / 2, d / 2, 0.9, w / 2, { all: 'paint', top: 'model-ground' }).legs(d, w, 0.84, 0.06, 'paint');
    // Streets of white card, and one tower that they are proud of.
    for (const [x, z, a, b, y] of [[-0.45, -0.45, 0.2, 0.28, 0.12], [-0.45, 0.05, 0.22, 0.2, 0.2], [-0.42, 0.46, 0.26, 0.22, 0.1], [0.42, -0.42, 0.24, 0.24, 0.17], [0.44, 0.06, 0.18, 0.3, 0.09], [0.4, 0.48, 0.24, 0.18, 0.15]] as const) s.box(x - a / 2, 0.9, z - b / 2, x + a / 2, 0.9 + y, z + b / 2, { all: 'white' });
    return s.box(-0.12, 0.9, -0.14, 0.14, h, 0.1, { all: 'sky' });
  },
  'rack-samples': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, -d / 2 + 0.03, h, w / 2, { all: 'paint' });
    const inks: readonly PictureId[] = ['red', 'oak', 'gold', 'leaf', 'pale', 'sky', 'brown', 'white', 'black', 'stripes'];
    for (let r = 0; r < 4; r++) {
      const y = 0.12 + r * 0.4;
      s.box(-d / 2 + 0.03, y - 0.03, -w / 2, d / 2 - r * 0.05, y, w / 2, { all: 'paint' });
      for (let i = 0; i < 5; i++) {
        const z = -w / 2 + 0.12 + i * 0.215;
        s.quad([-d / 2 + 0.05, y + 0.32, z + 0.09], [-d / 2 + 0.05, y + 0.32, z - 0.09], [d / 2 - 0.1 - r * 0.05, y + 0.01, z - 0.09], [d / 2 - 0.1 - r * 0.05, y + 0.01, z + 0.09], inks[(r * 3 + i * 2) % 10] as PictureId);
      }
    }
    return s;
  },
  'rolls-plans': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.55, w / 2, { all: 'paint', top: 'black' });
    for (let i = 0; i < 10; i++) {
      const [x, z] = [-0.12 + (i % 2) * 0.2, -w / 2 + 0.08 + (i >> 1) * 0.13];
      s.round(x, z, 0.5, h - ((i * 7) % 5) * 0.06, 0.03, 0.03, 5, i % 3 === 0 ? 'sky' : 'white');
    }
    return s;
  },
  'board-pins': board('pinned', 'paint'),
  'football-table': (s, w, d, h) => {
    s.box(-d / 2, h - 0.3, -w / 2, d / 2, h - 0.06, w / 2, { all: 'paint', top: 'pitch' }).box(-d / 2, h - 0.06, -w / 2, -d / 2 + 0.06, h, w / 2, { all: 'paint' }).box(d / 2 - 0.06, h - 0.06, -w / 2, d / 2, h, w / 2, { all: 'paint' });
    for (let i = 0; i < 6; i++) {
      const z = -w / 2 + 0.2 + i * 0.2;
      s.box(-d / 2 - 0.0, h - 0.03, z - 0.01, d / 2, h - 0.01, z + 0.01, { all: 'steel' });
      for (const x of [-0.2, 0, 0.2]) s.box(x - 0.015, h - 0.1, z - 0.02, x + 0.015, h, z + 0.02, { all: i % 2 ? 'red' : 'sky' });
    }
    return s.legs(d, w, h - 0.3, 0.08, 'paint');
  },
  'cart-cleaner': (s, w, d, h) => {
    wheels(s, d, w, 0.06).box(-d / 2, 0.12, -w / 2, d / 2, 0.18, w / 2, { all: 'black' });
    s.box(-d / 2 + 0.03, 0.18, -w / 2 + 0.03, -d / 2 + 0.42, 0.94, w / 2 - 0.03, { all: 'paint', top: 'soil' }).box(-0.05, 0.18, -w / 2 + 0.06, 0.4, 0.5, w / 2 - 0.06, { all: 'paint', top: 'water' });
    for (const [x, y, z, ink] of [[-0.02, 0.5, 0.18, 'sky'], [0.1, 0.5, 0.2, 'red'], [0.2, 0.5, 0.18, 'gold']] as const) s.box(x, y, z, x + 0.07, y + 0.2, z + 0.07, { all: ink });
    return s.box(0.36, 0.2, -0.02, 0.39, h, 0.01, { all: 'oak' }).box(0.32, 0.18, -0.12, 0.44, 0.26, 0.1, { all: 'white' });
  },
  'bike-one': (s, w, d, h) => s.quad([0, h, w / 2], [0, h, -w / 2], [0, 0, -w / 2], [0, 0, w / 2], 'bicycle', true).quad([0.005, h, -w / 2], [0.005, h, w / 2], [0.005, 0, w / 2], [0.005, 0, -w / 2], 'bicycle', true).box(-d / 2, h - 0.08, w / 2 - 0.5, d / 2, h - 0.05, w / 2 - 0.46, { all: 'black' }),
};
