import type { BLOCK_PIECES } from '../../../content/pieces/block.ts';
import { type Build, cupboard, table } from './kit.ts';

export const BLOCK_MODELS: Record<keyof typeof BLOCK_PIECES, Build> = {
  'washer-coin': cupboard('coin-washer', 'paint'),
  'dryer-stack': cupboard('dryer', 'paint'),
  'table-folding': (s, w, d, h) => table()(s, w, d, h, 0).box(-d / 2 + 0.05, 0.22, -w / 2 + 0.06, d / 2 - 0.05, 0.26, w / 2 - 0.06, { all: 'wood' }).box(-0.2, 0.26, -0.5, 0.15, 0.44, -0.1, { all: 'white' }).box(-0.22, h, 0.3, 0.1, h + 0.1, 0.66, { all: 'water' }).box(-0.2, h + 0.1, 0.33, 0.08, h + 0.17, 0.63, { all: 'white' }),
  'laundry-cart': (s, w, d, h) => {
    s.box(-d / 2, 0.24, -w / 2, d / 2, h - 0.06, w / 2, { all: 'cloth', top: 'white', under: 'black' });
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.06) - 0.03, 0, z * (w / 2 - 0.06) - 0.03, x * (d / 2 - 0.06) + 0.03, 0.24, z * (w / 2 - 0.06) + 0.03, { all: 'black', top: null });
    return s.box(-0.18, h - 0.06, -0.25, 0.16, h, 0.18, { all: 'pale' });
  },
  'drinks-machine': cupboard('drinks', 'paint'),
  'bike-rack': (s, w, d, h) => {
    // Four of them, nose to the wall, held by a bar.
    const each = w / 4;
    for (let i = 0; i < 4; i++) {
      const z = -w / 2 + each * (i + 0.5);
      const [a, b] = i % 2 === 0 ? [-d / 2 + 0.03, d / 2 - 0.03] : [d / 2 - 0.1, -d / 2 + 0.04];
      s.quad([a, h, z], [b, h, z], [b, 0, z], [a, 0, z], 'bicycle', true);
      s.box((a + b) / 2 + (a < b ? 0.3 : -0.36), h - 0.08, z - 0.22, (a + b) / 2 + (a < b ? 0.36 : -0.3), h - 0.04, z + 0.22, { all: 'black' }).box((a + b) / 2 + (a < b ? -0.4 : 0.16), h - 0.2, z - 0.08, (a + b) / 2 + (a < b ? -0.16 : 0.4), h - 0.14, z + 0.08, { all: 'black' });
    }
    for (const x of [-0.42, 0.36]) s.box(x, 0.3, -w / 2, x + 0.05, 0.35, w / 2, { all: 'steel' }).box(x, 0, -w / 2, x + 0.05, 0.3, -w / 2 + 0.05, { all: 'steel' }).box(x, 0, w / 2 - 0.05, x + 0.05, 0.3, w / 2, { all: 'steel' });
    return s;
  },
  cage: (s, w, d, h) => {
    s.box(-d / 2 + 0.06, 0.02, -w / 2 + 0.08, d / 2 - 0.16, h - 0.5, w / 2 - 0.08, { all: 'crate', front: 'heap', top: 'crate' });
    s.quad([d / 2, h, w / 2], [d / 2, h, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], 'mesh', true);
    for (const z of [-1, 1]) s.quad([(-z * d) / 2, h, (z * w) / 2], [(z * d) / 2, h, (z * w) / 2], [(z * d) / 2, 0, (z * w) / 2], [(-z * d) / 2, 0, (z * w) / 2], 'mesh', true);
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.02) - 0.02, 0, z * (w / 2 - 0.02) - 0.02, x * (d / 2 - 0.02) + 0.02, h, z * (w / 2 - 0.02) + 0.02, { all: 'paint' });
    return s;
  },
  'water-tank': (s, w, _, h) => {
    s.box(-w / 2 + 0.1, 0, -w / 2 + 0.1, w / 2 - 0.1, 0.12, w / 2 - 0.1, { all: 'iron' }).round(0, 0, 0.12, h - 0.16, w / 2 - 0.02, w / 2 - 0.02, 14, 'paint', null).round(0, 0, h - 0.16, h, w / 2 - 0.02, w * 0.22, 14, 'paint', 'paint');
    for (const y of [0.55, 1.15]) s.round(0, 0, y, y + 0.05, w / 2, w / 2, 14, 'steel', null);
    return s.quad([w / 2 - 0.005, 1.5, 0.25], [w / 2 - 0.005, 1.5, -0.1], [w / 2 - 0.005, 0.7, -0.1], [w / 2 - 0.005, 0.7, 0.25], 'dial', true).round(0.2, 0.3, h - 0.1, h, 0.06, 0.06, 6, 'steel').box(w / 2 - 0.1, 0.2, -0.05, w / 2, 0.3, 0.05, { all: 'red' });
  },
  pump: (s, w, d, h) => {
    s.box(-d / 2 + 0.04, 0, -w / 2, d / 2 - 0.04, 0.12, w / 2, { all: 'iron' }).box(-0.16, 0.12, -w / 2 + 0.05, 0.18, 0.5, 0.12, { all: 'paint', front: 'vents' }).round(0.02, w / 2 - 0.24, 0.12, 0.62, 0.17, 0.17, 9, 'steel', 'paint');
    s.box(-0.05, 0.62, w / 2 - 0.3, 0.09, h, w / 2 - 0.18, { all: 'red' }).box(-0.05, h - 0.12, -0.2, 0.09, h, w / 2 - 0.18, { all: 'red' });
    return s.box(-d / 2, 0.55, -w / 2 + 0.1, -d / 2 + 0.12, h, -0.1, { all: 'paint', front: 'monitor' });
  },
  'switch-board': cupboard('switches', 'paint'),
  pipes: (s, w, d, h) => {
    const skins = ['paint', 'steel', 'paint'] as const;
    skins.forEach((skin, i) => s.box(-d / 2 + 0.02, 0.04 + i * 0.18, -w / 2, -d / 2 + 0.02 + 0.09 + i * 0.02, 0.13 + i * 0.18 + i * 0.02, w / 2, { all: skin, under: skin }));
    for (const z of [-0.35, 0.35]) s.box(-d / 2, 0, w * z - 0.02, d / 2, h, w * z + 0.02, { all: 'iron' });
    return s.round(-d / 2 + 0.1, 0, 0.16, 0.36, 0.07, 0.07, 6, 'red');
  },
  'table-chess': (s, w, _, h) => {
    // A stone table on one foot, and four stools that nobody carries away.
    s.round(0, 0, 0, 0.06, 0.24, 0.22, 10, 'concrete').round(0, 0, 0.06, h - 0.07, 0.13, 0.13, 10, 'concrete', null).round(0, 0, h - 0.07, h, 0.44, 0.46, 14, 'terrazzo', 'terrazzo');
    s.box(-0.24, h, -0.24, 0.24, h + 0.006, 0.24, { all: 'terrazzo', top: 'chessboard' });
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const off = w / 2 - 0.19;
      s.round(x * off, z * off, 0, 0.38, 0.12, 0.12, 9, 'concrete', null).round(x * off, z * off, 0.38, 0.45, 0.18, 0.19, 10, 'terrazzo', 'terrazzo');
    }
    return s;
  },
  'bench-block': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-d / 2 + 0.05, 0, z * (w / 2 - 0.24) - 0.12, d / 2 - 0.05, h - 0.09, z * (w / 2 - 0.24) + 0.12, { all: 'concrete', top: null });
    return s.box(-d / 2, h - 0.09, -w / 2, d / 2, h, w / 2, { all: 'terrazzo', under: 'terrazzo' });
  },
  'board-block': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-0.03, 0, z * (w / 2 - 0.05) - 0.03, 0.03, h, z * (w / 2 - 0.05) + 0.03, { all: 'steel' });
    return s.box(-d / 2 + 0.03, 0.75, -w / 2 + 0.1, d / 2 - 0.03, h - 0.08, w / 2 - 0.1, { all: 'paint', front: 'board-block', back: 'board-block' }).box(-d / 2, h - 0.08, -w / 2, d / 2, h, w / 2, { all: 'paint' });
  },
  'column-block': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.14, w / 2, { all: 'concrete', top: null }).box(-d / 2, 0.14, -w / 2, d / 2, h, w / 2, { all: 'paint' }),
  'bin-large': (s, w, d, h) => {
    s.box(-d / 2 + 0.06, 0.12, -w / 2 + 0.05, d / 2 - 0.05, h - 0.14, w / 2 - 0.05, { all: 'paint', front: 'bin-front', top: null });
    s.quad([-d / 2, h, w / 2], [-d / 2, h, -w / 2], [d / 2, h - 0.14, -w / 2], [d / 2, h - 0.14, w / 2], 'paint').box(-d / 2, h - 0.16, -w / 2, d / 2, h - 0.12, w / 2, { all: 'paint', top: null });
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.14) - 0.05, 0, z * (w / 2 - 0.14) - 0.03, x * (d / 2 - 0.14) + 0.05, 0.12, z * (w / 2 - 0.14) + 0.03, { all: 'black', top: null });
    return s;
  },
  'bins-sorted': cupboard('sorted', 'paint'),
  'table-tennis': (s, w, d, h) => {
    s.box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'black', top: 'court' });
    for (const z of [-1, 1]) for (const x of [-1, 1]) s.box(x * (d / 2 - 0.25) - 0.03, 0, z * (w / 2 - 0.5) - 0.03, x * (d / 2 - 0.25) + 0.03, h - 0.04, z * (w / 2 - 0.5) + 0.03, { all: 'iron', top: null });
    s.quad([-d / 2, h + 0.15, 0], [d / 2, h + 0.15, 0], [d / 2, h, 0], [-d / 2, h, 0], 'net', true);
    return s.box(0.2, h, 0.8, 0.36, h + 0.02, 0.92, { all: 'red' }).box(-0.3, h, -0.95, -0.14, h + 0.02, -0.83, { all: 'red' });
  },
  'chairs-stacked': (s, w, d, h) => {
    for (let i = 0; i < 6; i++) s.box(-d / 2 + 0.06, 0.4 + i * 0.07, -w / 2 + 0.02, d / 2 - 0.02 - i * 0.012, 0.44 + i * 0.07, w / 2 - 0.02, { all: 'paint' });
    s.legs(d - 0.04, w, 0.4, 0.03, 'steel', 0.01);
    for (let i = 0; i < 3; i++) s.box(-d / 2 + i * 0.05, 0.8 + i * 0.09, -w / 2 + 0.03, -d / 2 + 0.03 + i * 0.05, h - 0.2 + i * 0.1, w / 2 - 0.03, { all: 'paint' });
    return s;
  },
};
