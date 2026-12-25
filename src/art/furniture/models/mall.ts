import type { MALL_PIECES } from '../../../content/pieces/mall.ts';
import type { PictureId } from '../pictures.ts';
import type { Shape } from '../shape.ts';
import { type Build, cupboard, table } from './kit.ts';
import { figure, register, wheels } from './shop.ts';

/** A counter with something to see under glass, and a shelf over it on posts. */
const kiosk = (front: PictureId, over: (s: Shape, w: number, d: number, h: number) => void): Build => (s, w, d, h) => {
  s.box(-d / 2, 0.1, -w / 2, d / 2, 0.92, w / 2, { all: 'paint', front, back: front, top: null }).box(-d / 2 + 0.04, 0, -w / 2 + 0.04, d / 2 - 0.04, 0.1, w / 2 - 0.04, { all: 'black', top: null });
  s.box(-d / 2 - 0.0, 0.92, -w / 2, d / 2, 0.96, w / 2, { all: 'white', top: 'paint' });
  over(s, w, d, h);
  return s;
};
const posts = (s: Shape, w: number, d: number, y0: number, y1: number, skin: PictureId = 'steel'): void => {
  for (const x of [-d / 2 + 0.06, d / 2 - 0.09]) for (const z of [-w / 2 + 0.04, w / 2 - 0.07]) s.box(x, y0, z, x + 0.03, y1, z + 0.03, { all: skin, top: null });
};
const jar = (s: Shape, x: number, z: number, y: number, ink: PictureId): void => void s.round(x, z, y, y + 0.17, 0.075, 0.075, 7, ink, null).round(x, z, y + 0.17, y + 0.21, 0.08, 0.05, 7, 'steel');
const GAY = ['red', 'gold', 'leaf', 'sky'] as const;
const stall = (more: (s: Shape, w: number, d: number, h: number) => void): Build => (s, w, d, h) => {
  s.box(-d / 2 + 0.03, 0, -w / 2, d / 2 - 0.05, 0.9, w / 2, { all: 'paint', front: 'panels', back: 'black', top: null }).box(-d / 2, 0.9, -w / 2, d / 2, 0.94, w / 2, { all: 'steel' });
  more(s, w, d, h);
  return s;
};

export const MALL_MODELS: Record<keyof typeof MALL_PIECES, Build> = {
  'bench-mall': (s, w, d, h) => {
    for (const z of [-w / 2 + 0.12, w / 2 - 0.36]) s.box(-d / 2 + 0.06, 0, z, d / 2 - 0.06, h - 0.08, z + 0.24, { all: 'black', top: null });
    return s.box(-d / 2, h - 0.08, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'slatted' });
  },
  'bench-planter': (s, w, d, h) => {
    // A tub in the middle, and a seat at each end of it.
    const tub = 0.5;
    s.box(-d / 2, 0, -tub, d / 2, 0.62, tub, { all: 'white', top: 'soil' }).box(-d / 2 - 0.0, 0.6, -tub, d / 2, 0.64, tub, { all: 'white', top: 'soil' });
    for (const e of [-1, 1]) {
      const [a, b] = e < 0 ? [-w / 2, -tub] : [tub, w / 2];
      s.box(-d / 2 + 0.12, 0.38, a, d / 2 - 0.12, 0.46, b, { all: 'paint', top: 'slatted' }).box(-d / 2 + 0.2, 0, e < 0 ? a + 0.1 : b - 0.3, d / 2 - 0.2, 0.38, e < 0 ? a + 0.3 : b - 0.1, { all: 'black', top: null });
    }
    return s.cross(0.6, h, 0.58, 'leaves').cross(0.62, h - 0.5, 0.42, 'blooms');
  },
  'planter-round': (s, w, _d, h) => s.round(0, 0, 0, 0.62, w * 0.36, w * 0.48, 12, 'paint', 'soil').cross(0.56, h, 0.66, 'leaves').round(0, 0, 0.6, 1.1, 0.04, 0.03, 5, 'brown', null),
  'bin-twin': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.05, w / 2, { all: 'paint', front: 'bin-holes', back: 'bin-holes' }).box(-d / 2 - 0.0, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'black' }),
  'map-stand': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.06, w / 2, { all: 'black' });
    return s.box(-0.06, 0.06, -w / 2 + 0.02, 0.06, h, w / 2 - 0.02, { all: 'paint', front: 'map-floors', back: 'map-floors' });
  },
  'screen-post': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.08, w / 2, { all: 'black' }).box(-0.08, 0.08, -w / 2 + 0.01, 0.08, h, w / 2 - 0.01, { all: 'paint', front: 'screen-lady', back: 'screen-lady' }),
  'kiosk-sweets': kiosk('sweets-front', (s, w, d, h) => {
    for (let i = 0; i < 7; i++) for (const x of [-0.26, 0.26]) jar(s, x, -w / 2 + 0.2 + i * 0.25, 0.96, GAY[(i + (x > 0 ? 1 : 0)) % 4] as PictureId);
    s.box(-0.12, 0.96, -w / 2 + 0.1, 0.12, 1.16, w / 2 - 0.1, { all: 'oak' });
    for (let i = 0; i < 7; i++) jar(s, 0, -w / 2 + 0.2 + i * 0.25, 1.16, GAY[(i + 2) % 4] as PictureId);
    void d;
    void h;
  }),
  'kiosk-phones': kiosk('cases-front', (s, w, d, h) => {
    // A board of covers over the counter, to be seen from both sides.
    s.box(-0.05, 0.96, -w / 2 + 0.06, 0.05, h, w / 2 - 0.06, { all: 'paint', front: 'cases-front', back: 'cases-front' });
    for (const z of [-0.6, -0.2, 0.2, 0.6]) for (const x of [-d / 2 + 0.16, d / 2 - 0.2]) s.box(x, 0.96, z - 0.05, x + 0.06, 1.1, z + 0.05, { all: 'black', front: 'screen', back: 'screen' });
  }),
  'kiosk-juice': kiosk('fruit-front', (s, w, d, h) => {
    posts(s, w, d, 0.96, h - 0.2);
    // A little roof of stripes.
    s.quad([d / 2 + 0.0, h - 0.3, w / 2], [d / 2, h - 0.3, -w / 2], [0, h, -w / 2], [0, h, w / 2], 'awning-gay', true).quad([-d / 2, h - 0.3, -w / 2], [-d / 2, h - 0.3, w / 2], [0, h, w / 2], [0, h, -w / 2], 'awning-gay', true);
    s.box(-d / 2, h - 0.34, -w / 2, d / 2, h - 0.3, w / 2, { all: 'white' });
    for (const [z, ink] of [[-0.62, 'gold'], [-0.36, 'red'], [-0.1, 'leaf']] as const) s.round(-0.2, z, 0.96, 1.06, 0.09, 0.09, 7, 'black').round(-0.2, z, 1.06, 1.34, 0.08, 0.1, 7, ink);
    for (let i = 0; i < 5; i++) s.round(0.2, 0.2 + i * 0.13, 0.96, 1.08, 0.06, 0.04, 6, i % 2 ? 'gold' : 'red');
    s.box(-0.3, 0.96, 0.4, 0, 1.22, 0.8, { all: 'steel' });
  }),
  'photo-booth': cupboard('booth-photo', 'paint', 'white'),
  capsules: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'capsule-front', top: 'white' }).box(-d / 2, 0, -0.01, d / 2 + 0.002, h, 0.01, { all: 'black', top: null }),
  'ride-rocket': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.2, w / 2, { all: 'black', top: 'steel' }).round(0, 0, 0.2, 0.42, 0.08, 0.06, 6, 'steel', null);
    s.box(-0.5, 0.42, -0.2, 0.3, 0.72, 0.2, { all: 'white' }).box(0.3, 0.46, -0.15, 0.5, 0.68, 0.15, { all: 'paint' }).box(0.5, 0.52, -0.08, 0.62, 0.62, 0.08, { all: 'gold' });
    s.box(-0.34, 0.72, -0.18, -0.26, 1.02, 0.18, { all: 'paint' }).box(0.1, 0.72, -0.14, 0.14, 0.92, 0.14, { all: 'pane' });
    for (const z of [-0.33, 0.2]) s.box(-0.58, 0.36, z, -0.2, 0.44, z + 0.13, { all: 'paint' });
    s.box(-0.56, 0.72, -0.03, -0.36, h - 0.4, 0.03, { all: 'paint' });
    return s.box(d / 2 - 0.16, 0.2, w / 2 - 0.16, d / 2 - 0.02, 1.0, w / 2 - 0.02, { all: 'paint', front: 'till-keys' }).round(d / 2 - 0.09, w / 2 - 0.09, 1, 1.14, 0.07, 0.05, 7, 'glow');
  },
  'ride-car': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.16, w / 2, { all: 'black', top: 'steel' });
    s.box(-0.5, 0.26, -0.28, 0.5, 0.56, 0.28, { all: 'paint' }).box(-0.5, 0.56, -0.28, -0.36, 0.86, 0.28, { all: 'paint' }).box(0.1, 0.56, -0.26, 0.14, 0.8, 0.26, { all: 'pane' });
    for (const x of [-0.32, 0.32]) for (const z of [-0.33, 0.27]) s.box(x - 0.12, 0.16, z, x + 0.12, 0.4, z + 0.06, { all: 'black' });
    for (const z of [-0.18, 0.18]) s.box(0.5, 0.4, z - 0.05, 0.52, 0.5, z + 0.05, { all: 'gold' });
    return s.round(0.04, 0, 0.56, 0.66, 0.02, 0.1, 7, 'black').box(-d / 2 + 0.02, 0.16, w / 2 - 0.12, -d / 2 + 0.14, h, w / 2 - 0.0, { all: 'paint' });
  },
  'mat-play': (s, w, d) => s.quad([-d / 2, 0.014, -w / 2], [-d / 2, 0.014, w / 2], [d / 2, 0.014, w / 2], [d / 2, 0.014, -w / 2], 'mat-road', true),
  'slide-small': (s, w, d, h) => {
    // Steps at the back, a place to sit, and down.
    for (let i = 0; i < 3; i++) s.box(-d / 2 + i * 0.16, 0, -w / 2 + 0.06, -d / 2 + 0.16 + i * 0.16, 0.24 + i * 0.22, w / 2 - 0.06, { all: 'gold' });
    s.box(-d / 2 + 0.42, 0, -w / 2 + 0.04, -d / 2 + 0.7, 0.72, w / 2 - 0.04, { all: 'sky' });
    for (const z of [-w / 2, w / 2 - 0.05]) s.box(-d / 2 + 0.36, 0.5, z, -d / 2 + 0.7, h, z + 0.05, { all: 'paint' });
    s.quad([-d / 2 + 0.7, 0.72, -w / 2 + 0.06], [-d / 2 + 0.7, 0.72, w / 2 - 0.06], [d / 2, 0.08, w / 2 - 0.06], [d / 2, 0.08, -w / 2 + 0.06], 'paint');
    for (const z of [-w / 2 + 0.03, w / 2 - 0.03]) s.quad([-d / 2 + 0.7, 0.9, z], [d / 2, 0.24, z], [d / 2, 0, z], [-d / 2 + 0.7, 0.62, z], 'paint').quad([d / 2, 0.24, z], [-d / 2 + 0.7, 0.9, z], [-d / 2 + 0.7, 0.62, z], [d / 2, 0, z], 'paint');
    return s;
  },
  'blocks-soft': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.4, 0, { all: 'red' }).box(-d / 2 + 0.06, 0, 0.02, d / 2 - 0.04, 0.38, w / 2, { all: 'sky' }).box(-d / 2 + 0.12, 0.4, -0.24, d / 2 - 0.16, h, 0.2, { all: 'gold' }),
  'banner-long': (s, w, _d, h) => {
    s.box(-0.015, h - 0.04, -w / 2, 0.015, h, w / 2, { all: 'steel' });
    return s.quad([0.01, h - 0.04, w / 2], [0.01, h - 0.04, -w / 2], [0.01, 0, -w / 2], [0.01, 0, w / 2], 'banner-face', true).quad([-0.01, h - 0.04, -w / 2], [-0.01, h - 0.04, w / 2], [-0.01, 0, w / 2], [-0.01, 0, -w / 2], 'banner-face', true);
  },

  'stall-counter': stall((s, w, d, h) => {
    // What there is today, under a pane that leans to whoever looks.
    s.quad([-0.14, 0.955, w / 2 - 0.04], [-0.14, 0.955, -w / 2 + 0.04], [d / 2 - 0.08, 0.955, -w / 2 + 0.04], [d / 2 - 0.08, 0.955, w / 2 - 0.04], 'dishes-glass', true).quad([-0.14, 0.955, -w / 2 + 0.04], [-0.14, 0.955, w / 2 - 0.04], [d / 2 - 0.08, 0.955, w / 2 - 0.04], [d / 2 - 0.08, 0.955, -w / 2 + 0.04], 'dishes-glass', true);
    s.box(-0.02, h - 0.04, -w / 2, d / 2 - 0.02, h, w / 2, { all: 'steel' });
    for (const z of [-w / 2, w / 2 - 0.03]) s.box(d / 2 - 0.05, 0.94, z, d / 2 - 0.02, h - 0.04, z + 0.03, { all: 'steel', top: null }).box(-0.02, 0.94, z, 0.01, h - 0.04, z + 0.03, { all: 'steel', top: null });
    for (let i = 0; i < 4; i++) s.round(-d / 2 + 0.1, -0.4 + i * 0.1, 0.94, 1.02 + (i % 2) * 0.05, 0.06, 0.07, 7, 'white');
  }),
  'stall-till': stall((s, w) => {
    register(s, 0.04, 0.94);
    s.box(0.08, 0.94, -w / 2 + 0.06, 0.26, 1.02, -w / 2 + 0.24, { all: 'black' });
  }),
  'wok-range': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.84, w / 2, { all: 'paint', front: 'steel-under', top: 'black' }).box(-d / 2, 0.84, -w / 2, -d / 2 + 0.05, h, w / 2, { all: 'steel' });
    for (const [i, z] of [-0.42, 0, 0.42].entries()) {
      s.round(0.02, z, 0.84, 0.88, 0.17, 0.17, 9, 'black').round(0.02, z, 0.88, 1.0, 0.1, 0.19, 10, 'black', i === 1 ? 'gold' : 'steel');
      s.box(0.2, 0.96, z - 0.015, 0.36, 0.99, z + 0.015, { all: 'oak' });
    }
    return s;
  },
  'menu-pictures': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'menu-dishes', back: null }),
  'table-court': (s, w, d, h) => s.box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-0.04, 0.03, -w / 2 + 0.2, 0.04, h - 0.04, -w / 2 + 0.28, { all: 'steel', top: null }).box(-0.04, 0.03, w / 2 - 0.28, 0.04, h - 0.04, w / 2 - 0.2, { all: 'steel', top: null })
    .box(-0.26, 0, -w / 2 + 0.18, 0.26, 0.03, -w / 2 + 0.3, { all: 'black' }).box(-0.26, 0, w / 2 - 0.3, 0.26, 0.03, w / 2 - 0.18, { all: 'black' }),
  'table-court-round': (s, w, _d, h) => s.round(0, 0, h - 0.04, h, w / 2, w / 2, 12, 'paint').round(0, 0, 0.03, h - 0.04, 0.04, 0.04, 6, 'steel', null).round(0, 0, 0, 0.03, 0.24, 0.2, 9, 'black'),
  'chair-court': (s, w, d, h) => {
    s.box(-d / 2 + 0.04, 0.42, -w / 2, d / 2, 0.46, w / 2, { all: 'paint' }).legs(d, w, 0.42, 0.03, 'steel', 0.03);
    return s.quad([-d / 2, h, w / 2 - 0.02], [-d / 2, h, -w / 2 + 0.02], [-d / 2 + 0.07, 0.46, -w / 2 + 0.02], [-d / 2 + 0.07, 0.46, w / 2 - 0.02], 'paint').quad([-d / 2 - 0.0, h, -w / 2 + 0.02], [-d / 2, h, w / 2 - 0.02], [-d / 2 + 0.04, 0.46, w / 2 - 0.02], [-d / 2 + 0.04, 0.46, -w / 2 + 0.02], 'paint');
  },
  'chair-high': (s, w, d, h) => s.legs(d, w, 0.6, 0.035, 'paint', 0).box(-d / 2 + 0.06, 0.56, -w / 2 + 0.05, d / 2 - 0.1, 0.6, w / 2 - 0.05, { all: 'paint' }).box(-d / 2 + 0.04, 0.6, -w / 2 + 0.05, -d / 2 + 0.08, h, w / 2 - 0.05, { all: 'paint' }).box(0.02, 0.76, -w / 2, d / 2, 0.79, w / 2, { all: 'white' }),
  'tray-return': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, h - 0.04, w / 2, { all: 'paint', front: 'trays-in', top: null }).box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'white' });
    for (let i = 0; i < 3; i++) s.box(-0.2, h + i * 0.02 - 0.02, -0.5, 0.18, h + i * 0.02, 0, { all: i % 2 ? 'red' : 'brown' });
    return s;
  },

  'counter-beauty': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, 0.9, w / 2, { all: 'paint', front: 'beauty-front', top: null }).box(-d / 2, 0.9, -w / 2, d / 2, 0.93, w / 2, { all: 'white', top: 'beauty-top' });
    return s.round(-0.05, w / 2 - 0.3, 0.93, 1.02, 0.03, 0.02, 6, 'brass').round(-0.05, -w / 2 + 0.24, 0.93, 1.2, 0.03, 0.03, 6, 'brass').box(-0.07, 1.02, w / 2 - 0.44, -0.04, h, w / 2 - 0.16, { all: 'brass', front: 'pane' });
  },
  'island-beauty': (s, w, d, h) => {
    // Four counters round a place to stand.
    const [x, z, t] = [d / 2, w / 2, 0.44];
    for (const e of [-1, 1]) {
      const [a, b] = e < 0 ? [-x, -x + t] : [x - t, x];
      s.box(a, 0, -z, b, 0.9, z, { all: 'paint', front: e > 0 ? 'beauty-front' : 'black', back: e < 0 ? 'beauty-front' : 'black', top: null });
      s.box(a, 0.9, -z, b, 0.93, z, { all: 'white', top: 'beauty-top' });
      const [p, q] = e < 0 ? [-z, -z + t] : [z - t, z];
      s.box(-x + t, 0, p, x - t, 0.9, q, { all: 'paint', ends: 'panels', top: null }).box(-x + t, 0.9, p, x - t, 0.93, q, { all: 'white' });
      s.round(0, e * (z - t / 2), 0.93, 1.06, 0.1, 0.06, 7, e < 0 ? 'gold' : 'red').round(e * (x - t / 2), 0.5, 0.93, 1.02, 0.03, 0.02, 6, 'brass').box(e * (x - t / 2) - 0.015, 1.02, 0.36, e * (x - t / 2) + 0.015, 1.36, 0.64, { all: 'brass', front: 'pane', back: 'pane' });
    }
    return s.round(0, 0, 0, 0.5, 0.03, 0.03, 5, 'steel', null).round(0, 0, 0.5, 0.56, 0.17, 0.17, 8, 'black').round(0, 0, h - 0.02, h, 0.001, 0.001, 3, 'steel');
  },
  'case-glass': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.03, w / 2, { all: 'paint', front: 'case-inside', back: 'case-inside', top: null }).box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'steel', top: 'case-top' }),
  'case-tall': cupboard('case-high', 'paint'),
  'podium-dummies': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.18, w / 2, { all: 'white' }).box(-d / 2 + 0.03, 0.03, -w / 2 - 0.0, d / 2 + 0.002, 0.06, w / 2, { all: 'black', top: null });
    s.moved([0.12, 0.18, -0.5], (o) => void figure('dress')(o, 0.5, 0.5, h - 0.18, 0)).moved([-0.1, 0.18, 0.5], (o) => void figure('coat')(o, 0.5, 0.5, h - 0.18, 0));
    return s.box(0.18, 0.18, -0.12, 0.44, 0.4, 0.2, { all: 'brown' }).box(0.28, 0.4, -0.02, 0.34, 0.5, 0.1, { all: 'black' });
  },
  'rail-four': (s, w, d, h) => {
    s.round(0, 0, 0, h, 0.03, 0.03, 6, 'steel');
    for (const e of [-1, 1]) {
      s.box(e < 0 ? -d / 2 : 0, h - 0.09, -0.015, e < 0 ? 0 : d / 2, h - 0.06, 0.015, { all: 'steel' }).box(-0.015, h - 0.09, e < 0 ? -w / 2 : 0, 0.015, h - 0.06, e < 0 ? 0 : w / 2, { all: 'steel' });
      // Clothes on each arm, seen from the side.
      const [a, b] = e < 0 ? [-d / 2 + 0.04, -0.12] : [0.12, d / 2 - 0.04];
      s.box(a, 0.42, -0.2, b, h - 0.1, 0.2, { all: 'cloth', ends: 'garments-1', top: 'cloth' });
      const [p, q] = e < 0 ? [-w / 2 + 0.04, -0.22] : [0.22, w / 2 - 0.04];
      s.box(-0.2, 0.42, p, 0.2, h - 0.1, q, { all: 'cloth', front: 'garments-2', back: 'garments-2', top: 'cloth' });
    }
    return wheels(s, 0.5, 0.5, 0.04);
  },
  'plinth-bags': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.45, w / 2, { all: 'paint' }).box(-d / 2 + 0.24, 0.45, -w / 2 + 0.24, d / 2 - 0.24, 0.82, w / 2 - 0.24, { all: 'white' });
    const bag = (x: number, z: number, y: number, ink: PictureId): void => void s.box(x - 0.07, y, z - 0.14, x + 0.07, y + 0.2, z + 0.14, { all: ink }).box(x - 0.01, y + 0.2, z - 0.08, x + 0.01, y + 0.31, z - 0.06, { all: ink }).box(x - 0.01, y + 0.2, z + 0.06, x + 0.01, y + 0.31, z + 0.08, { all: ink }).box(x - 0.01, y + 0.29, z - 0.08, x + 0.01, y + 0.31, z + 0.08, { all: ink });
    bag(0, 0, h - 0.32, 'red');
    for (const [x, z, ink] of [[0.42, -0.24, 'brown'], [0.42, 0.24, 'black'], [-0.42, -0.24, 'sky'], [-0.42, 0.24, 'gold']] as const) bag(x, z, 0.45, ink);
    return s;
  },
  'table-shoes': (s, w, d, h) => table('paint', 0.05, 0.05)(s, w, d, h - 0.04, 0).box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'shoes-out' }).box(-d / 2 + 0.08, 0.24, -w / 2 + 0.06, d / 2 - 0.08, 0.27, w / 2 - 0.06, { all: 'paint', top: 'shoes-out' }),
  'table-laid': (s, w, d, h) => {
    table('paint', 0.05, 0.07)(s, w, d, 0.75, 0).quad([-d / 2, 0.755, -w / 2], [-d / 2, 0.755, w / 2], [d / 2, 0.755, w / 2], [d / 2, 0.755, -w / 2], 'plates-laid', true);
    for (const z of [-0.55, 0, 0.55]) for (const x of [-0.12, 0.14]) s.round(x, z + 0.2, 0.755, 0.88, 0.02, 0.035, 6, 'pane');
    return s.round(0, 0, 0.755, 0.86, 0.05, 0.07, 7, 'white', 'soil').cross(0.84, h, 0.24, 'blooms');
  },
};
