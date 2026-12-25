import type { HOTEL_PIECES } from '../../../content/pieces/hotel.ts';
import type { PictureId } from '../pictures.ts';
import type { Shape } from '../shape.ts';
import { type Build, cupboard, table } from './kit.ts';
import { board, wheels } from './shop.ts';

/** A bed against its padded board. */
const slept = (cover: PictureId): Build => (s, w, d, h) =>
  s.box(-d / 2, 0.1, -w / 2, -d / 2 + 0.09, h, w / 2, { all: 'paint', front: 'buttoned' })
    .box(-d / 2 + 0.09, 0.08, -w / 2 + 0.03, d / 2, 0.32, w / 2 - 0.03, { all: 'oak', top: null })
    .box(-d / 2 + 0.09, 0.32, -w / 2 + 0.01, d / 2 - 0.02, 0.6, w / 2 - 0.01, { all: 'white', top: cover });
const water = (s: Shape, w: number, d: number): Shape => {
  // A rim of tiles, and the water a little under it as far as the eye can tell.
  const [x, z, y] = [d / 2, w / 2, 0.03];
  const rim = 0.3;
  for (const e of [-1, 1]) {
    const n = Math.ceil(w / 1.8);
    for (let i = 0; i < n; i++) {
      const [a, b] = [-z + (w * i) / n, -z + (w * (i + 1)) / n];
      s.box(e > 0 ? x - rim : -x, 0, a, e > 0 ? x : -x + rim, y, b, { all: 'paint', ends: null });
    }
    const m = Math.ceil((d - rim * 2) / 1.8);
    for (let i = 0; i < m; i++) {
      const [a, b] = [-x + rim + ((d - rim * 2) * i) / m, -x + rim + ((d - rim * 2) * (i + 1)) / m];
      s.box(a, 0, e > 0 ? z - rim : -z, b, y, e > 0 ? z : -z + rim, { all: 'paint', front: null, back: null });
    }
  }
  const [nw, nd] = [Math.ceil((w - rim * 2) / 2.8), Math.ceil((d - rim * 2) / 2)];
  for (let i = 0; i < nw; i++) for (let k = 0; k < nd; k++) {
    const at = (a: number, n: number, all: number): number => -all / 2 + rim + ((all - rim * 2) * a) / n;
    s.quad([at(k, nd, d), 0.012, at(i, nw, w)], [at(k, nd, d), 0.012, at(i + 1, nw, w)], [at(k + 1, nd, d), 0.012, at(i + 1, nw, w)], [at(k + 1, nd, d), 0.012, at(i, nw, w)], 'waves', true);
  }
  return s;
};

export const HOTEL_MODELS: Record<keyof typeof HOTEL_PIECES, Build> = {
  'bed-hotel': slept('made-double'),
  'bed-hotel-single': slept('made-single'),
  'bed-king': slept('made-king'),
  'bedside-lamp': (s, w, d, h) => s.box(-d / 2, 0.1, -w / 2, d / 2, 0.55, w / 2, { all: 'paint', front: 'drawers-small' }).legs(d, w, 0.1, 0.04, 'black').round(-0.06, 0, 0.55, 0.76, 0.05, 0.03, 6, 'brass').round(-0.06, 0, 0.74, h, 0.15, 0.1, 8, 'shade', 'glow'),
  'desk-room': (s, w, d, h) => table('paint', 0.08, 0.05)(s, w, d, h, 0).box(d / 2 - 0.03, h - 0.14, -0.3, d / 2 - 0.005, h - 0.08, 0.3, { all: 'brass' }),
  'rack-luggage': (s, w, d, h) => {
    for (const z of [-w / 2 + 0.08, w / 2 - 0.08]) s.quad([-d / 2, h, z - 0.02], [-d / 2, h, z + 0.02], [d / 2, 0, z + 0.02], [d / 2, 0, z - 0.02], 'paint').quad([-d / 2, h, z + 0.02], [-d / 2, h, z - 0.02], [d / 2, 0, z - 0.02], [d / 2, 0, z + 0.02], 'paint').quad([d / 2, h, z + 0.02], [d / 2, h, z - 0.02], [-d / 2, 0, z - 0.02], [-d / 2, 0, z + 0.02], 'paint').quad([d / 2, h, z - 0.02], [d / 2, h, z + 0.02], [-d / 2, 0, z + 0.02], [-d / 2, 0, z - 0.02], 'paint');
    for (const z of [-0.28, 0, 0.28]) s.box(-d / 2, h - 0.03, z - 0.05, d / 2, h, z + 0.05, { all: 'black' });
    return s;
  },
  suitcase: (s, w, d, h) => {
    s.box(-d / 2, 0.05, -w / 2, d / 2, h - 0.12, w / 2, { all: 'paint' }).box(-0.02, h - 0.12, -0.14, 0.02, h, -0.11, { all: 'steel' }).box(-0.02, h - 0.12, 0.11, 0.02, h, 0.14, { all: 'steel' }).box(-0.02, h - 0.03, -0.14, 0.02, h, 0.14, { all: 'black' });
    for (const y of [0.18, 0.44]) s.box(-d / 2 - 0.004, y, -w / 2 - 0.004, d / 2 + 0.004, y + 0.025, w / 2 + 0.004, { all: 'black', top: null });
    return wheels(s, d - 0.06, w - 0.06, 0.03);
  },
  minibar: cupboard('minibar-front', 'paint'),
  'wardrobe-room': cupboard('open-wardrobe', 'paint'),
  'safe-small': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, 0.26, w / 2, { all: 'oak' }).box(-d / 2, 0.26, -w / 2, d / 2 - 0.02, h, w / 2, { all: 'paint' }).box(d / 2 - 0.02, 0.38, -0.08, d / 2, 0.5, 0.08, { all: 'black', front: 'till-keys' }),
  'television-wall': board('screen', 'black'),
  'mirror-long': board('mirror-tall', 'paint'),
  'picture-wide': board('landscape-wide', 'paint'),
  'lamp-wall': (s, _w, d, h) => s.box(-d / 2, 0.04, -0.05, -d / 2 + 0.03, 0.2, 0.05, { all: 'paint' }).box(-d / 2 + 0.03, 0.08, -0.015, 0.02, 0.11, 0.015, { all: 'paint' }).round(0.02, 0, 0.1, h, 0.08, 0.06, 7, 'shade', 'glow'),
  'phone-room': (s, w, d) => s.box(-d / 2, 0, -w / 2, d / 2, 0.05, w / 2, { all: 'paint', top: 'till-keys' }).box(-0.03, 0.05, -w / 2, 0.03, 0.12, w / 2, { all: 'paint' }),
  'tray-tea': (s, w, d) => s.box(-d / 2, 0, -w / 2, d / 2, 0.02, w / 2, { all: 'paint' }).round(-0.02, -0.08, 0.02, 0.18, 0.07, 0.05, 7, 'steel', 'black').round(0.04, 0.06, 0.02, 0.08, 0.03, 0.04, 6, 'white', 'brown').round(-0.05, 0.13, 0.02, 0.08, 0.03, 0.04, 6, 'white', 'brown'),
  'tray-left': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.02, w / 2, { all: 'paint' }).round(-0.03, -0.09, 0.02, 0.04, 0.1, 0.12, 8, 'white').round(-0.03, -0.09, 0.04, 0.045, 0.06, 0.05, 6, 'brown').round(0.06, 0.12, 0.02, h, 0.03, 0.035, 6, 'pane').box(0.06, 0.02, -0.06, 0.08, 0.03, 0.08, { all: 'steel' }),

  vanity: (s, w, d, h) => {
    s.box(-d / 2, 0.3, -w / 2, d / 2 - 0.02, h - 0.05, w / 2, { all: 'paint', front: 'unit', top: null }).box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'white', top: 'top-stone' });
    s.round(0.02, 0, h, h + 0.005, 0.17, 0.17, 9, 'white', 'water').box(-d / 2 + 0.05, h, -0.02, -d / 2 + 0.09, h + 0.2, 0.02, { all: 'steel' }).box(-d / 2 + 0.05, h + 0.16, -0.02, -0.06, h + 0.2, 0.02, { all: 'steel' });
    for (const [z, c] of [[0.3, 'sky'], [0.36, 'gold'], [0.42, 'leaf']] as const) s.box(-d / 2 + 0.08, h, z - 0.02, -d / 2 + 0.12, h + 0.1, z + 0.02, { all: c });
    return s.box(-d / 2 + 0.04, h, -w / 2 + 0.05, 0.02, h + 0.06, -w / 2 + 0.24, { all: 'white' }).box(-d / 2, 0.06, -w / 2 + 0.05, d / 2 - 0.1, 0.12, w / 2 - 0.05, { all: 'white' });
  },
  'shower-glass': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.06, w / 2, { all: 'white', top: 'tray' });
    s.quad([d / 2, h, w / 2], [d / 2, h, -w / 2], [d / 2, 0.06, -w / 2], [d / 2, 0.06, w / 2], 'booth-door', true).quad([d / 2 - 0.02, h, -w / 2], [d / 2 - 0.02, h, w / 2], [d / 2 - 0.02, 0.06, w / 2], [d / 2 - 0.02, 0.06, -w / 2], 'booth-door', true);
    for (const [x, z] of [[d / 2 - 0.03, -w / 2], [d / 2 - 0.03, w / 2 - 0.03], [-d / 2, w / 2 - 0.03]] as const) s.box(x, 0.06, z, x + 0.03, h, z + 0.03, { all: 'steel', top: null });
    s.box(-d / 2, h - 0.03, w / 2 - 0.03, d / 2, h, w / 2, { all: 'steel' }).box(d / 2 - 0.03, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'steel' });
    return s.box(-d / 2 + 0.02, 0.9, -0.02, -d / 2 + 0.05, h - 0.1, 0.02, { all: 'steel' }).box(-d / 2 + 0.02, h - 0.12, -0.02, -d / 2 + 0.26, h - 0.09, 0.02, { all: 'steel' }).round(-d / 2 + 0.26, 0, h - 0.16, h - 0.12, 0.1, 0.05, 8, 'steel');
  },
  'robe-hook': (s, w, d, h) => {
    s.box(-d / 2, h - 0.06, -w / 2, -d / 2 + 0.03, h, w / 2, { all: 'steel' });
    return s.quad([0, h - 0.02, w / 2], [0, h - 0.02, -w / 2], [0.02, 0, -w / 2], [0.02, 0, w / 2], 'robe', true).quad([-0.03, h - 0.02, -w / 2], [-0.03, h - 0.02, w / 2], [-0.02, 0, w / 2], [-0.02, 0, -w / 2], 'robe', true);
  },

  'desk-grand': (s, w, d, h) => {
    s.box(d / 2 - 0.26, 0.1, -w / 2, d / 2 - 0.02, h - 0.06, w / 2, { all: 'paint', back: 'oak', top: null }).box(d / 2 - 0.28, 0, -w / 2, d / 2 - 0.04, 0.1, w / 2, { all: 'brass', top: null }).box(d / 2 - 0.36, h - 0.06, -w / 2, d / 2, h, w / 2, { all: 'white', top: 'top-stone' });
    // Panels with a line of brass around each.
    for (let i = 0; i < 4; i++) {
      const z = -w / 2 + 0.1 + (i * (w - 0.1)) / 4;
      for (const y of [0.2, h - 0.2]) s.box(d / 2 - 0.02, y, z, d / 2 - 0.012, y + 0.02, z + (w - 0.1) / 4 - 0.1, { all: 'brass', back: null });
    }
    s.box(-d / 2, 0.71, -w / 2, d / 2 - 0.26, 0.75, w / 2, { all: 'oak' });
    for (const z of [-1, 1]) s.box(-d / 2, 0, z > 0 ? w / 2 - 0.06 : -w / 2, d / 2 - 0.26, h - 0.06, z > 0 ? w / 2 : -w / 2 + 0.06, { all: 'paint' });
    for (const z of [-0.8, 0.8]) s.box(0.06, 0.85, z - 0.24, 0.1, 1.12, z + 0.24, { all: 'black', back: 'work-screen' }).box(-0.24, 0.75, z - 0.18, -0.12, 0.77, z + 0.18, { all: 'black', top: 'till-keys' });
    // The bell that one rings.
    return s.round(d / 2 - 0.18, 0.1, h, h + 0.05, 0.05, 0.02, 8, 'brass').box(d / 2 - 0.28, h, -0.5, d / 2 - 0.08, h + 0.02, -0.24, { all: 'white', top: 'papers' });
  },
  'rack-keys': board('keys-wall', 'paint'),
  'cart-luggage': (s, w, d, h) => {
    wheels(s, d, w, 0.07).box(-d / 2, 0.14, -w / 2, d / 2, 0.2, w / 2, { all: 'paint', top: 'red' });
    for (const x of [-d / 2 + 0.03, d / 2 - 0.06]) for (const z of [-w / 2 + 0.03, w / 2 - 0.06]) s.box(x, 0.2, z, x + 0.03, h - 0.1, z + 0.03, { all: 'paint', top: null });
    for (const z of [-w / 2 + 0.03, w / 2 - 0.06]) s.box(-d / 2 + 0.03, h - 0.13, z, d / 2 - 0.03, h - 0.1, z + 0.03, { all: 'paint' });
    s.box(-0.02, h - 0.1, -w / 2 + 0.03, 0.02, h - 0.06, w / 2 - 0.03, { all: 'paint' });
    return s.box(-0.2, 0.2, -0.42, 0.18, 0.66, 0.05, { all: 'brown' }).box(-0.14, 0.2, 0.12, 0.16, 0.5, 0.42, { all: 'sky' }).box(-0.12, 0.66, -0.36, 0.12, 0.88, -0.02, { all: 'red' });
  },
  'table-vase': (s, w, d, h) => {
    s.round(0, 0, 0, 0.06, 0.3, 0.26, 9, 'paint').round(0, 0, 0.06, 0.7, 0.07, 0.07, 7, 'paint', null).round(0, 0, 0.7, 0.75, w / 2, d / 2, 12, 'paint');
    return s.round(0, 0, 0.75, 1.02, 0.08, 0.13, 8, 'white', 'soil').cross(0.98, h, 0.42, 'leaves').cross(1.05, h - 0.06, 0.3, 'blooms');
  },
  'rug-grand': (s, w, d) => s.quad([-d / 2, 0.012, -w / 2], [-d / 2, 0.012, w / 2], [d / 2, 0.012, w / 2], [d / 2, 0.012, -w / 2], 'rug-hotel', true),
  chandelier: (s, w, _d, h) => {
    s.box(-0.015, 0.4, -0.015, 0.015, h, 0.015, { all: 'paint' }).round(0, 0, 0.36, 0.42, 0.5, 0.5, 10, 'paint').round(0, 0, 0.2, 0.36, 0.28, 0.48, 10, 'glow', null);
    s.cross(-0.02, 0.4, w * 0.48, 'drops');
    for (let i = 0; i < 6; i++) s.round(Math.cos((i * Math.PI) / 3) * 0.42, Math.sin((i * Math.PI) / 3) * 0.42, 0.42, 0.52, 0.03, 0.02, 5, 'glow');
    return s;
  },

  buffet: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.86, w / 2, { all: 'paint', top: null, front: 'panelling' }).box(-d / 2 - 0.0, 0.86, -w / 2, d / 2, 0.9, w / 2, { all: 'white', top: 'food-buffet' });
    s.box(-0.05, h - 0.03, -w / 2 + 0.05, 0.25, h, w / 2 - 0.05, { all: 'steel' });
    for (const z of [-w / 2 + 0.06, w / 2 - 0.09]) s.box(0.08, 0.9, z, 0.11, h - 0.03, z + 0.03, { all: 'steel' });
    for (let i = 0; i < 5; i++) s.round(-d / 2 + 0.12, -0.2 + i * 0.1, 0.9, 1, 0.035, 0.04, 6, 'white');
    return s;
  },

  'cart-rooms': (s, w, d, h) => {
    wheels(s, d, w, 0.06).box(-d / 2, 0.12, -w / 2 + 0.3, d / 2, 0.98, w / 2, { all: 'steel', front: 'cart-side', back: 'cart-side' });
    // A sack for what is washed, soap in a box, towels on the top.
    s.box(-d / 2 + 0.03, 0.2, -w / 2, d / 2 - 0.03, 1.05, -w / 2 + 0.3, { all: 'cloth', top: 'black' });
    for (let i = 0; i < 3; i++) s.box(-0.16, 0.98 + i * 0.08, 0.1, 0.16, 1.06 + i * 0.08, 0.5, { all: i % 2 ? 'sky' : 'white' });
    return s.box(-0.14, 0.98, -0.24, 0.14, 1.1, 0.02, { all: 'oak', top: 'polishes' }).box(-0.02, h - 0.12, w / 2 - 0.05, 0.02, h, w / 2, { all: 'steel' });
  },
  'rack-towels': cupboard('sheets-tall', 'paint'),
  'machine-ice': cupboard('ice-front', 'paint'),

  'pool-long': water,
  'pool-short': water,
  lounger: (s, w, d) => {
    s.box(-d / 2 + 0.62, 0.3, -w / 2, d / 2, 0.36, w / 2, { all: 'paint', top: 'stripes' }).legs(d - 0.1, w, 0.3, 0.05, 'paint');
    return s.quad([-d / 2, 0.7, -w / 2], [-d / 2, 0.7, w / 2], [-d / 2 + 0.64, 0.36, w / 2], [-d / 2 + 0.64, 0.36, -w / 2], 'stripes').quad([-d / 2, 0.66, w / 2], [-d / 2, 0.66, -w / 2], [-d / 2 + 0.64, 0.32, -w / 2], [-d / 2 + 0.64, 0.32, w / 2], 'paint').box(d / 2 - 0.5, 0.36, -0.24, d / 2 - 0.14, 0.42, 0.24, { all: 'white' });
  },
  'rail-pool': (s, w, d, h) => {
    for (const z of [-w / 2, w / 2 - 0.04]) s.box(-d / 2, 0, z, -d / 2 + 0.04, h, z + 0.04, { all: 'steel' }).box(-d / 2, h - 0.04, z, d / 2, h, z + 0.04, { all: 'steel' }).box(d / 2 - 0.04, 0, z, d / 2, h, z + 0.04, { all: 'steel' });
    return s;
  },
};
