import type { WARD_PIECES } from '../../../content/pieces/ward.ts';
import type { PictureId } from '../pictures.ts';
import type { Shape, V } from '../shape.ts';
import { type Build, cupboard } from './kit.ts';
import { board, wheels } from './shop.ts';

/** A picture that is seen from both sides. */
export const sheet = (s: Shape, a: V, b: V, c: V, d: V, picture: PictureId, whole = false): Shape => s.quad(a, b, c, d, picture, whole).quad(b, a, d, c, picture, whole);

/** A bed on wheels with a rail down each side. `up` lifts its head. */
const wardBed = (cover: PictureId, up: number, rails: readonly number[]): Build => (s, w, d) => {
  const [x0, x1] = [-d / 2 + 0.08, d / 2 - 0.06];
  wheels(s.box(-d / 2 + 0.2, 0.16, -w / 2 + 0.16, d / 2 - 0.2, 0.24, w / 2 - 0.16, { all: 'white' }), d - 0.3, w - 0.2, 0.07);
  s.box(-0.35, 0.24, -0.16, 0.35, 0.42, 0.16, { all: 'steel', top: null });
  s.box(x0, 0.42, -w / 2 + 0.06, x1, 0.5, w / 2 - 0.06, { all: 'white', top: null });
  if (up === 0) s.box(x0 + 0.02, 0.5, -w / 2 + 0.05, x1 - 0.02, 0.66, w / 2 - 0.05, { all: 'cloth', top: cover, back: null });
  else {
    // The mattress is bent under whoever sat up in it.
    const bend = x0 + 0.74;
    s.box(bend, 0.5, -w / 2 + 0.05, x1 - 0.02, 0.66, w / 2 - 0.05, { all: 'cloth', top: cover, back: null });
    const [hx, hy] = [x0 + 0.1, 0.62 + up];
    s.quad([hx, hy, w / 2 - 0.05], [hx, hy, -w / 2 + 0.05], [bend, 0.66, -w / 2 + 0.05], [bend, 0.66, w / 2 - 0.05], cover);
    s.quad([hx - 0.1, hy - 0.05, -w / 2 + 0.05], [hx - 0.1, hy - 0.05, w / 2 - 0.05], [bend - 0.14, 0.5, w / 2 - 0.05], [bend - 0.14, 0.5, -w / 2 + 0.05], 'white');
    for (const z of [-1, 1]) {
      const at = z * (w / 2 - 0.05);
      sheet(s, [hx - 0.1, hy - 0.05, at], [hx, hy, at], [bend, 0.66, at], [bend - 0.14, 0.5, at], 'cloth');
    }
  }
  s.box(-d / 2, 0.42, -w / 2 + 0.03, -d / 2 + 0.05, 1.02, w / 2 - 0.03, { all: 'paint', front: 'bed-end', back: 'bed-end' });
  s.box(d / 2 - 0.05, 0.42, -w / 2 + 0.03, d / 2, 0.92, w / 2 - 0.03, { all: 'paint', front: 'bed-end', back: 'bed-end' });
  for (const z of rails) {
    const at = z * (w / 2 - 0.02);
    sheet(s, [-0.55, 0.92, at], [0.5, 0.92, at], [0.5, 0.52, at], [-0.55, 0.52, at], 'bed-rail', true);
  }
  return s;
};
const pole = (s: Shape, x: number, z: number, y0: number, y1: number, r = 0.015): Shape => s.box(x - r, y0, z - r, x + r, y1, z + r, { all: 'steel' });
const star = (s: Shape, r: number, y = 0.06): Shape => {
  s.box(-r, y, -0.02, r, y + 0.03, 0.02, { all: 'steel' }).box(-0.02, y, -r, 0.02, y + 0.03, r, { all: 'steel' });
  for (const [x, z] of [[-r, 0], [r, 0], [0, -r], [0, r]] as const) s.box(x - 0.025, 0, z - 0.025, x + 0.025, y, z + 0.025, { all: 'black', top: null });
  return s;
};
/** Cloth on hooks in a rail. */
const hanging: Build = (s, w, d, h) => sheet(s, [0, h - 0.06, w / 2], [0, h - 0.06, -w / 2], [0, 0, -w / 2], [0, 0, w / 2], 'folds-wide', w > 1).box(-0.02, h - 0.05, -w / 2, 0.02, h, w / 2, { all: 'steel' }).box(-d / 2, 0, 0, d / 2, 0.01, 0.01, { all: 'steel' });
/** A bench with cupboards under it. */
const bench = (s: Shape, w: number, d: number, h: number): Shape => s.box(-d / 2, 0, -w / 2, d / 2 - 0.03, h - 0.04, w / 2, { all: 'paint', front: 'bench-front', top: null }).box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'iron' });

export const WARD_MODELS: Record<keyof typeof WARD_PIECES, Build> = {
  'bed-ward': wardBed('ward-made', 0, [-1, 1]),
  'bed-ward-up': wardBed('ward-thrown', 0.48, [1]),
  'bed-ward-bare': wardBed('ward-bare', 0, []),
  'cot-ward': (s, w, d, h) => {
    wheels(s, d - 0.1, w - 0.1, 0.05);
    s.box(-d / 2 + 0.02, 0.4, -w / 2 + 0.02, d / 2 - 0.02, 0.5, w / 2 - 0.02, { all: 'cloth', top: 'ward-made' });
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.02) - 0.02, 0.1, z * (w / 2 - 0.02) - 0.02, x * (d / 2 - 0.02) + 0.02, h, z * (w / 2 - 0.02) + 0.02, { all: 'white' });
    for (const z of [-1, 1]) sheet(s, [-d / 2 + 0.02, h - 0.04, z * (w / 2 - 0.02)], [d / 2 - 0.02, h - 0.04, z * (w / 2 - 0.02)], [d / 2 - 0.02, 0.44, z * (w / 2 - 0.02)], [-d / 2 + 0.02, 0.44, z * (w / 2 - 0.02)], 'bars', true);
    for (const x of [-1, 1]) sheet(s, [x * (d / 2 - 0.02), h - 0.04, w / 2], [x * (d / 2 - 0.02), h - 0.04, -w / 2], [x * (d / 2 - 0.02), 0.44, -w / 2], [x * (d / 2 - 0.02), 0.44, w / 2], 'bars');
    return s;
  },
  stretcher: (s, w, d, h) => {
    wheels(s, d - 0.3, w - 0.06, 0.08).box(-d / 2 + 0.25, 0.2, -w / 2 + 0.08, d / 2 - 0.25, 0.26, w / 2 - 0.08, { all: 'steel' });
    for (const x of [-0.5, 0.5]) s.box(x - 0.03, 0.26, -0.12, x + 0.03, 0.72, 0.12, { all: 'steel', top: null });
    s.box(-d / 2, 0.72, -w / 2, d / 2, 0.76, w / 2, { all: 'steel' }).box(-d / 2 + 0.03, 0.76, -w / 2 + 0.04, d / 2 - 0.03, 0.86, w / 2 - 0.04, { all: 'cloth' }).box(-d / 2 + 0.06, 0.86, -0.2, -d / 2 + 0.36, 0.93, 0.2, { all: 'white' });
    for (const x of [-0.2, 0.45]) s.box(x, 0.86, -w / 2 + 0.03, x + 0.06, 0.875, w / 2 - 0.03, { all: 'black' });
    return s.box(-d / 2 + 0.02, h - 0.04, -w / 2 + 0.06, -d / 2 + 0.05, h, w / 2 - 0.06, { all: 'steel' });
  },
  'locker-bed': (s, w, d, h) => wheels(s, d, w, 0.035).box(-d / 2, 0.07, -w / 2, d / 2 - 0.02, h - 0.03, w / 2, { all: 'paint', front: 'drawers-small', top: null }).box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'oak' }),
  'table-over': (s, w, d, h) => s.box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-0.03, 0.06, -w / 2 + 0.03, 0.03, h - 0.03, -w / 2 + 0.09, { all: 'steel' }).box(-d / 2, 0.02, -w / 2 + 0.03, d / 2, 0.06, -w / 2 + 0.08, { all: 'steel' }).box(-0.02, 0.02, -w / 2 + 0.05, 0.02, 0.06, w / 2 - 0.1, { all: 'steel' }),
  'panel-bed': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'panel-ward', back: null }),
  'drip-stand': (s, w, _, h) => {
    pole(star(s, w / 2 - 0.03), 0, 0, 0.09, h);
    s.box(-0.015, h - 0.04, -0.16, 0.015, h - 0.02, 0.16, { all: 'steel' });
    s.box(-0.03, h - 0.34, 0.08, 0.03, h - 0.06, 0.18, { all: 'jug' }).box(-0.025, h - 0.28, -0.17, 0.025, h - 0.06, -0.09, { all: 'white' });
    return s.box(-0.05, 1.02, -0.07, 0.07, 1.24, 0.07, { all: 'paint', front: 'vitals' });
  },
  'monitor-stand': (s, w, _, h) => {
    pole(star(s, w / 2 - 0.03), 0, 0, 0.09, h - 0.3, 0.02).box(-0.12, 0.72, -0.17, 0.12, 0.75, 0.17, { all: 'steel' }).box(-0.12, 0.75, -0.12, 0.08, 0.88, 0.12, { all: 'white' });
    return s.box(-0.06, h - 0.34, -0.21, 0.08, h, 0.21, { all: 'paint', front: 'vitals' });
  },
  'curtain-ward': hanging,
  'curtain-drawn': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.05, w / 2, { all: 'curtain', top: null }).box(-0.02, h - 0.05, -w / 2, 0.02, h, w / 2, { all: 'steel' }),
  'screen-fold': (s, w, d, h) => {
    // Three leaves in a zigzag, on feet.
    const at = (i: number): [number, number] => [i % 2 === 0 ? -d / 2 + 0.03 : d / 2 - 0.03, -w / 2 + 0.02 + (i * (w - 0.04)) / 3];
    for (let i = 0; i < 3; i++) {
      const [[x0, z0], [x1, z1]] = [at(i), at(i + 1)];
      sheet(s, [x1, h, z1], [x0, h, z0], [x0, 0.14, z0], [x1, 0.14, z1], 'curtain', true);
    }
    for (let i = 0; i < 4; i++) pole(s, ...at(i), 0, h, 0.018);
    return s;
  },
  wheelchair: (s, w, d, h) => {
    for (const z of [-1, 1]) {
      const at = z * (w / 2 - 0.03);
      sheet(s, [-d / 2 + 0.02, 0.6, at], [-d / 2 + 0.62, 0.6, at], [-d / 2 + 0.62, 0, at], [-d / 2 + 0.02, 0, at], 'spokes', true);
      s.box(d / 2 - 0.32, 0, at - 0.02, d / 2 - 0.16, 0.16, at + 0.02, { all: 'black' }).box(-d / 2 + 0.26, 0.66, z * (w / 2 - 0.09) - 0.03, d / 2 - 0.3, 0.7, z * (w / 2 - 0.09) + 0.03, { all: 'black' }).box(-d / 2 + 0.2, 0.2, z * (w / 2 - 0.09) - 0.012, -d / 2 + 0.23, h, z * (w / 2 - 0.09) + 0.012, { all: 'steel' }).box(-d / 2 + 0.04, h - 0.03, z * (w / 2 - 0.09) - 0.015, -d / 2 + 0.23, h, z * (w / 2 - 0.09) + 0.015, { all: 'black' });
      s.box(d / 2 - 0.14, 0.1, z * 0.13 - 0.08, d / 2, 0.12, z * 0.13 + 0.08, { all: 'steel' });
    }
    return s.box(-d / 2 + 0.23, 0.44, -w / 2 + 0.1, d / 2 - 0.3, 0.49, w / 2 - 0.1, { all: 'cloth' }).box(-d / 2 + 0.21, 0.5, -w / 2 + 0.1, -d / 2 + 0.25, h - 0.06, w / 2 - 0.1, { all: 'cloth' });
  },
  walker: (s, w, d, h) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) pole(s, x * (d / 2 - 0.02), z * (w / 2 - 0.02), 0, h, 0.014);
    for (const z of [-1, 1]) s.box(-d / 2, h - 0.03, z * (w / 2 - 0.02) - 0.018, d / 2, h, z * (w / 2 - 0.02) + 0.018, { all: 'black' }).box(-d / 2, 0.42, z * (w / 2 - 0.02) - 0.012, d / 2, 0.445, z * (w / 2 - 0.02) + 0.012, { all: 'steel' });
    return s.box(d / 2 - 0.03, 0.62, -w / 2, d / 2, 0.645, w / 2, { all: 'steel' }).box(d / 2 - 0.03, 0.42, -w / 2, d / 2, 0.445, w / 2, { all: 'steel' });
  },
  'cart-red': (s, w, d, h) => wheels(s, d, w, 0.05).box(-d / 2, 0.1, -w / 2, d / 2 - 0.02, h - 0.12, w / 2, { all: 'paint', front: 'drawers-red' }).box(-d / 2, h - 0.12, -w / 2, d / 2, h - 0.09, w / 2, { all: 'white' }).box(-d / 2 + 0.05, h - 0.09, -w / 2 + 0.05, d / 2 - 0.12, h, 0.08, { all: 'paint', front: 'vitals' }),
  'cart-linen': (s, w, d, h) => wheels(s, d, w, 0.06).box(-d / 2, 0.12, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'linen-stack', back: 'linen-stack' }),
  'cart-meals': (s, w, d, h) => wheels(s, d, w, 0.06).box(-d / 2, 0.12, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'trays' }).box(-d / 2 + 0.1, 0.7, w / 2, d / 2 - 0.1, 0.73, w / 2 + 0.02, { all: 'black' }),
  'fridge-medicine': cupboard('cooler-front', 'paint'),
  'cupboard-glass': cupboard('glazed-front', 'paint'),
  'ticket-stand': (s, w, d, h) => s.box(-0.13, 0, -0.15, 0.13, 0.03, 0.15, { all: 'iron' }).box(-0.05, 0.03, -0.06, 0.05, 0.62, 0.06, { all: 'steel', top: null }).box(-d / 2, 0.62, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'ticket-face' }),
  'board-ways': board('ways'),
  'rail-hand': (s, w, d, h) => s.box(-d / 2 + 0.03, 0, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-d / 2, 0.03, -w / 2 + 0.1, -d / 2 + 0.03, h - 0.03, -w / 2 + 0.16, { all: 'steel' }).box(-d / 2, 0.03, w / 2 - 0.16, -d / 2 + 0.03, h - 0.03, w / 2 - 0.1, { all: 'steel' }),
  'gel-post': (s, w, _, h) => s.round(0, 0, 0, 0.03, w / 2, w / 2 - 0.02, 8, 'iron').round(0, 0, 0.03, h - 0.3, 0.015, 0.015, 4, 'steel', null).box(-0.05, h - 0.34, -0.06, 0.05, h - 0.06, 0.06, { all: 'paint' }).box(-0.02, h - 0.06, -0.02, 0.08, h, 0.02, { all: 'sky' }),

  'xray-table': (s, w, d, h) => {
    // Wide is along the table: a column behind it holds the tube over it.
    s.box(-d / 2 + 0.3, 0, -w / 2 + 0.5, d / 2 - 0.1, 0.6, w / 2 - 0.5, { all: 'paint', top: null }).box(-d / 2 + 0.2, 0.6, -w / 2, d / 2, 0.76, w / 2, { all: 'paint', top: null });
    s.quad([d / 2, 0.77, -w / 2], [d / 2, 0.77, w / 2], [-d / 2 + 0.2, 0.77, w / 2], [-d / 2 + 0.2, 0.77, -w / 2], 'xray-top', true);
    s.box(-d / 2, 0, -0.1, -d / 2 + 0.18, h, 0.14, { all: 'white' }).box(-d / 2 + 0.18, h - 0.4, -0.06, 0.2, h - 0.26, 0.1, { all: 'steel' });
    s.box(-0.02, h - 0.72, -0.16, 0.36, h - 0.4, 0.2, { all: 'paint' }).box(0.05, h - 0.84, -0.08, 0.28, h - 0.72, 0.12, { all: 'black' });
    return s.box(0.36, h - 0.62, -0.14, 0.39, h - 0.5, 0.18, { all: 'black', front: 'scan-image' });
  },
  'xray-stand': (s, w, d, h) => s.box(-d / 2, 0, -0.28, d / 2, 0.05, 0.28, { all: 'iron' }).box(-d / 2 + 0.02, 0.05, -0.05, -d / 2 + 0.14, h, 0.05, { all: 'white' }).box(-d / 2 + 0.14, h - 0.86, -w / 2 + 0.04, d / 2 - 0.08, h - 0.1, w / 2 - 0.04, { all: 'paint', front: 'xray-plate' }).box(-d / 2 + 0.14, h - 0.4, -w / 2, d / 2 - 0.02, h - 0.36, -w / 2 + 0.04, { all: 'steel' }).box(-d / 2 + 0.14, h - 0.4, w / 2 - 0.04, d / 2 - 0.02, h - 0.36, w / 2, { all: 'steel' }),
  'screen-lead': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'lead-pane', back: 'lead-pane' }),
  'light-box': board('films', 'steel'),
  'desk-scan': (s, w, d) => {
    s.box(-d / 2, 0.71, -w / 2, d / 2, 0.75, w / 2, { all: 'paint' }).legs(d, w, 0.71, 0.05, 'steel');
    for (const [z, front] of [[-0.36, 'scan-image'], [0.24, 'monitor']] as const) s.box(-0.16, 0.8, z - 0.27, -0.12, 1.2, z + 0.27, { all: 'black', front }).box(-0.2, 0.75, z - 0.05, -0.08, 0.84, z + 0.05, { all: 'black' });
    return s.box(0.06, 0.75, -0.3, 0.24, 0.775, 0.22, { all: 'black', top: 'till-keys' });
  },

  'table-theatre': (s, w, d, h) => s.box(-0.36, 0, -0.24, 0.36, 0.1, 0.24, { all: 'steel' }).box(-0.15, 0.1, -0.13, 0.15, h - 0.16, 0.13, { all: 'steel', top: null }).box(-d / 2, h - 0.16, -w / 2 + 0.03, d / 2, h - 0.12, w / 2 - 0.03, { all: 'steel' }).box(-d / 2 + 0.01, h - 0.12, -w / 2, -d / 2 + 0.36, h - 0.02, w / 2, { all: 'black' }).box(-d / 2 + 0.38, h - 0.12, -w / 2, 0.24, h - 0.02, w / 2, { all: 'cloth' }).box(0.26, h - 0.12, -w / 2, d / 2 - 0.01, h - 0.02, w / 2, { all: 'black' }).box(-d / 2 + 0.06, h - 0.02, -0.14, -d / 2 + 0.3, h, 0.14, { all: 'white' }),
  'lamp-theatre': (s, w, d, h) => {
    s.round(0, 0, h - 0.06, h, 0.13, 0.13, 8, 'paint').round(0, 0, 0.36, h - 0.06, 0.03, 0.03, 5, 'steel', null).box(-0.03, 0.34, -w / 2 + 0.36, 0.03, 0.39, w / 2 - 0.26, { all: 'steel' });
    for (const [z, r] of [[-w / 2 + d / 2, d / 2 - 0.02], [w / 2 - 0.28, 0.27]] as const) {
      s.round(0, z, 0.06, 0.2, r, r * 0.72, 10, 'paint').box(-0.02, 0.18, z - 0.02, 0.02, 0.36, z + 0.02, { all: 'steel' });
      // Seen from below, and from the side as a bright rim.
      s.round(0, z, 0.0, 0.06, r * 0.92, r, 10, 'glow', null);
    }
    return s;
  },
  'machine-breath': (s, w, d, h) => wheels(s, d, w, 0.06).box(-d / 2, 0.12, -w / 2, d / 2 - 0.08, h - 0.1, w / 2, { all: 'paint', front: 'breath' }).box(-d / 2, 0.72, -w / 2, d / 2, 0.75, w / 2, { all: 'steel' }).box(-d / 2 + 0.05, h - 0.1, -0.2, -d / 2 + 0.12, h, 0.2, { all: 'black' }).round(d / 2 - 0.14, w / 2 - 0.1, 0.75, 0.98, 0.05, 0.06, 7, 'jug'),
  'table-tools': (s, w, d, h) => wheels(s.legs(d, w, h - 0.05, 0.03, 'steel', 0), d, w, 0.04).box(-d / 2, h - 0.06, -w / 2, d / 2, h - 0.01, w / 2, { all: 'cloth', top: 'tools-laid' }).box(-d / 2 + 0.02, 0.3, -w / 2 + 0.02, d / 2 - 0.02, 0.33, w / 2 - 0.02, { all: 'steel' }).box(-0.12, 0.33, -0.3, 0.1, 0.5, 0.1, { all: 'white' }),
  'sink-scrub': (s, w, d, h) => {
    s.box(-d / 2, 0.55, -w / 2, d / 2, 0.88, w / 2, { all: 'steel', top: 'basin-long' }).box(-d / 2, 0.88, -w / 2, -d / 2 + 0.05, h, w / 2, { all: 'steel' });
    for (const z of [-0.4, 0, 0.4]) s.box(-d / 2 + 0.05, 1.1, z - 0.02, -d / 2 + 0.26, 1.13, z + 0.02, { all: 'iron' }).box(-d / 2 + 0.23, 1.04, z - 0.02, -d / 2 + 0.26, 1.1, z + 0.02, { all: 'iron' });
    s.box(-d / 2 + 0.05, 1.22, -0.24, -d / 2 + 0.12, 1.4, -0.14, { all: 'white' });
    return s.box(-d / 2, 0, -w / 2 + 0.06, -d / 2 + 0.3, 0.55, -w / 2 + 0.12, { all: 'steel', top: null }).box(-d / 2, 0, w / 2 - 0.12, -d / 2 + 0.3, 0.55, w / 2 - 0.06, { all: 'steel', top: null });
  },

  'bench-lab': bench,
  'bench-flasks': (s, w, d, h) => {
    bench(s, w, d, 0.92);
    for (const z of [-1, 1]) s.box(-d / 2 + 0.02, 0.92, z * (w / 2 - 0.03) - 0.02, -d / 2 + 0.2, h, z * (w / 2 - 0.03) + 0.02, { all: 'steel' });
    s.box(-d / 2 + 0.02, 1.2, -w / 2, -d / 2 + 0.22, 1.22, w / 2, { all: 'steel' });
    s.box(-d / 2 + 0.02, h - 0.02, -w / 2, -d / 2 + 0.22, h, w / 2, { all: 'steel' });
    s.quad([-d / 2 + 0.17, h - 0.03, w / 2 - 0.03], [-d / 2 + 0.17, h - 0.03, -w / 2 + 0.03], [-d / 2 + 0.17, 0.93, -w / 2 + 0.03], [-d / 2 + 0.17, 0.93, w / 2 - 0.03], 'flask-shelf', true).quad([-d / 2 + 0.05, h - 0.03, -w / 2 + 0.03], [-d / 2 + 0.05, h - 0.03, w / 2 - 0.03], [-d / 2 + 0.05, 0.93, w / 2 - 0.03], [-d / 2 + 0.05, 0.93, -w / 2 + 0.03], 'flask-shelf', true);
    return s.box(0, 0.92, 0.2, 0.2, 1.06, 0.44, { all: 'white' }).box(0.02, 0.92, -0.5, 0.18, 0.95, -0.2, { all: 'white', top: 'papers' });
  },
  'hood-lab': cupboard('hood-front', 'paint'),
  microscope: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.04, w / 2, { all: 'black' }).box(-d / 2, 0.04, -0.03, -d / 2 + 0.07, 0.28, 0.03, { all: 'paint' }).box(-d / 2, 0.22, -0.035, 0.05, 0.29, 0.035, { all: 'paint' }).box(-0.02, 0.13, -0.05, 0.1, 0.15, 0.05, { all: 'black' }).box(0.0, 0.17, -0.02, 0.04, 0.22, 0.02, { all: 'steel' }).box(-0.08, 0.29, -0.025, -0.03, h, 0.025, { all: 'black' }),
  flasks: (s, w, _, h) => {
    for (const [i, z] of [-0.13, 0, 0.13].entries()) s.round(0, z, 0, h * (i === 1 ? 0.55 : 0.4), i === 1 ? 0.07 : 0.05, 0.025, 7, 'paint', null).round(0, z, h * (i === 1 ? 0.55 : 0.4), h * (i === 1 ? 1 : 0.7), 0.02, 0.02, 5, 'jug');
    return s.box(-0.07, 0, -w / 2, 0.07, 0.01, w / 2, { all: 'white' });
  },
  centrifuge: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, h * 0.7, w / 2, { all: 'paint' }).round(0, 0, h * 0.7, h, w / 2 - 0.03, w / 2 - 0.08, 9, 'white', 'steel').box(d / 2 - 0.02, 0.06, -0.14, d / 2, 0.16, 0.14, { all: 'black', front: 'till-screen' }),

  'drawers-cold': cupboard('cold-doors', 'steel'),
  'table-steel-long': (s, w, d, h) => s.box(-0.3, 0, -0.18, 0.3, 0.08, 0.18, { all: 'steel' }).box(-0.12, 0.08, -0.1, 0.12, h - 0.1, 0.1, { all: 'steel', top: null }).box(-d / 2, h - 0.1, -w / 2, d / 2, h - 0.03, w / 2, { all: 'steel' }).box(-d / 2, h - 0.03, -w / 2, d / 2, h, -w / 2 + 0.03, { all: 'steel' }).box(-d / 2, h - 0.03, w / 2 - 0.03, d / 2, h, w / 2, { all: 'steel' }).box(-d / 2, h - 0.03, -w / 2, -d / 2 + 0.03, h, w / 2, { all: 'steel' }).box(d / 2 - 0.3, h - 0.03, -0.1, d / 2 - 0.1, h - 0.02, 0.1, { all: 'black' }),
  'washer-hall': cupboard('drum', 'steel'),
  'press-roll': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.2, h, w / 2, { all: 'paint', front: 'roller' }).box(d / 2 - 0.2, 0.7, -w / 2 + 0.16, d / 2, 0.73, w / 2 - 0.16, { all: 'white' }).box(d / 2 - 0.03, 0.5, -w / 2 + 0.3, d / 2 - 0.01, 0.72, w / 2 - 0.5, { all: 'white' }),
  'cart-sacks': (s, w, d, h) => wheels(s, d, w, 0.05).box(-d / 2, 0.12, -w / 2, d / 2, h - 0.08, w / 2, { all: 'white', front: 'sacks', back: 'sacks' }).box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'steel', under: 'steel' }),

  'bars-walk': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.02, w / 2, { all: 'rubber' });
    for (const x of [-1, 1]) {
      s.box(x * (d / 2 - 0.05) - 0.025, h - 0.05, -w / 2, x * (d / 2 - 0.05) + 0.025, h, w / 2, { all: 'paint' });
      for (const z of [-1, 0, 1]) pole(s, x * (d / 2 - 0.05), z * (w / 2 - 0.2), 0, h - 0.05, 0.02);
    }
    return s;
  },
  'ball-large': (s, w, _, h) => s.round(0, 0, 0, h * 0.2, w * 0.2, w * 0.4, 9, 'paint', null).round(0, 0, h * 0.2, h * 0.5, w * 0.4, w * 0.5, 9, 'paint', null).round(0, 0, h * 0.5, h * 0.8, w * 0.5, w * 0.4, 9, 'paint', null).round(0, 0, h * 0.8, h, w * 0.4, w * 0.18, 9, 'paint'),
};
