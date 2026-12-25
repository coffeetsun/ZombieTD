import type { FOOD_PIECES } from '../../../content/pieces/food.ts';
import type { SHOP_PIECES } from '../../../content/pieces/shop.ts';
import type { WORK_PIECES } from '../../../content/pieces/work.ts';
import type { PictureId } from '../pictures.ts';
import type { Shape } from '../shape.ts';
import { type Build, cupboard } from './kit.ts';

/** A counter: a front, and a top that stands out over it. */
const counter = (s: Shape, d: number, z0: number, z1: number, h: number, front: PictureId = 'panels', top: PictureId = 'paint'): Shape =>
  s.box(-d / 2 + 0.03, 0, z0, d / 2 - 0.04, h - 0.05, z1, { all: 'paint', front, back: 'black', top: null }).box(-d / 2, h - 0.05, z0, d / 2, h, z1, { all: top, under: null });
/** What one types the price into: its screen looks at whoever stands behind. */
export const register = (s: Shape, z: number, y: number): Shape =>
  s.box(-0.2, y, z - 0.2, 0.16, y + 0.1, z + 0.2, { all: 'black', top: 'till-keys' }).box(-0.02, y + 0.1, z - 0.05, 0.04, y + 0.18, z + 0.05, { all: 'black' })
    .box(-0.03, y + 0.16, z - 0.19, 0.05, y + 0.42, z + 0.19, { all: 'black', back: 'till-screen' }).box(0.05, y + 0.28, z - 0.08, 0.07, y + 0.38, z + 0.08, { all: 'black', front: 'till-screen' });
const legs4 = (s: Shape, d: number, w: number, y: number, skin: PictureId = 'steel'): Shape => s.legs(d, w, y, 0.04, skin, 0.02);
export const wheels = (s: Shape, d: number, w: number, r = 0.05): Shape => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.05) - r, 0, z * (w / 2 - 0.05) - 0.02, x * (d / 2 - 0.05) + r, r * 2, z * (w / 2 - 0.05) + 0.02, { all: 'black', top: null });
  return s;
};
/** Somebody without a face, to hang clothes on. */
export const figure = (skirt: 'legs' | 'dress' | 'coat'): Build => (s, _w, _d, h) => {
  s.round(0, 0, 0, 0.03, 0.2, 0.2, 8, 'steel').round(0, 0, 0.03, 0.2, 0.02, 0.02, 4, 'steel', null);
  if (skirt === 'legs') for (const z of [-0.09, 0.09]) s.box(-0.08, 0.12, z - 0.075, 0.08, 0.88, z + 0.075, { all: 'black', top: null });
  if (skirt === 'dress') s.round(0, 0, 0.5, 1.0, 0.27, 0.13, 8, 'cloth', null).round(0, 0, 0.12, 0.5, 0.05, 0.06, 5, 'pale', null);
  if (skirt === 'coat') s.box(-0.13, 0.55, -0.22, 0.15, 1.02, 0.22, { all: 'cloth' }).box(-0.07, 0.12, -0.15, 0.07, 0.55, -0.02, { all: 'black', top: null }).box(-0.07, 0.12, 0.02, 0.07, 0.55, 0.15, { all: 'black', top: null });
  s.box(-0.11, skirt === 'dress' ? 0.96 : 0.86, -0.19, 0.12, 1.46, 0.19, { all: 'cloth' });
  for (const z of [-1, 1]) s.box(-0.06, skirt === 'dress' ? 1.1 : 0.84, z * 0.24 - 0.05, 0.07, 1.42, z * 0.24 + 0.05, { all: skirt === 'dress' ? 'pale' : 'cloth' });
  if (skirt === 'coat') s.box(0.12, 1.1, -0.06, 0.155, 1.46, 0.06, { all: 'white' });
  return s.round(0, 0, 1.46, 1.54, 0.05, 0.05, 5, 'pale', null).round(0, 0, 1.54, h - 0.04, 0.085, 0.1, 7, 'pale', null).round(0, 0, h - 0.04, h, 0.1, 0.05, 7, 'pale');
};
/** One of the three rows of clothes, by the finish. */
const rail = (f: number): PictureId => `garments-${((f % 3) + 1) as 1 | 2 | 3}`;
/** A thing on a rack of steel. */
const steelUnit = (top: PictureId): Build => (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, h - 0.04, w / 2, { all: 'paint', front: 'steel-under', top: null }).box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint', top });
const caseOf = (front: PictureId): Build => (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.03, w / 2, { all: 'paint', front, top: null }).box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'steel', top: 'case-top' });
const seatOf = (skin: PictureId, back: boolean): Build => (s, w, d, h) => {
  s.box(-d / 2 + 0.02, 0.42, -w / 2, d / 2, 0.47, w / 2, { all: skin }).legs(d - 0.02, w, 0.42, 0.035, 'iron', 0.01);
  if (!back) return s;
  for (const z of [-1, 1]) s.box(-d / 2, 0.47, z * (w / 2 - 0.02) - 0.02, -d / 2 + 0.035, h, z * (w / 2 - 0.02) + 0.02, { all: 'iron' });
  return s.box(-d / 2, h - 0.24, -w / 2 + 0.02, -d / 2 + 0.03, h, w / 2 - 0.02, { all: skin });
};
const top4 = (skin: PictureId): Build => (s, w, d, h) => s.box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: skin, under: null }).legs(d, w, h - 0.04, 0.05, 'iron');
const onFoot = (skin: PictureId, sides: number): Build => (s, w, _, h) => (sides === 4 ? s.box(-w / 2, h - 0.04, -w / 2, w / 2, h, w / 2, { all: skin }) : s.round(0, 0, h - 0.04, h, w / 2, w / 2, sides, skin)).round(0, 0, 0.03, h - 0.04, 0.03, 0.03, 5, 'iron', null).round(0, 0, 0, 0.03, 0.22, 0.18, 7, 'iron');
/** A wall of things: a board with a picture. */
export const board = (front: PictureId, frame: PictureId = 'paint'): Build => (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: frame, front, back: null });

export const SHOP_MODELS: Record<keyof typeof SHOP_PIECES, Build> = {
  'till-counter': (s, w, d) => {
    counter(s, d, -w / 2, w / 2, 0.82);
    register(s, w / 4, 0.82);
    return s.box(0.02, 0.82, -w / 2 + 0.1, 0.22, 0.95, -w / 2 + 0.42, { all: 'black', front: 'cosmetics-ledge', top: 'snacks-ledge' }).box(-0.2, 0.82, -0.12, 0.0, 0.84, 0.06, { all: 'steel' });
  },
  'till-small': (s, w, d) => register(counter(s, d, -w / 2, w / 2, 0.8, 'slats'), 0.08, 0.8),
  checkout: (s, w, d) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.78, 0.02, { all: 'paint', front: 'panels', top: 'steel' });
    s.quad([-d / 2 + 0.05, 0.79, 0], [-d / 2 + 0.05, 0.79, -w / 2 + 0.04], [0.55, 0.79, -w / 2 + 0.04], [0.55, 0.79, 0], 'belt', true);
    register(s, 0.02 - 0.24, 0.8);
    s.box(0.62, 0.78, -w / 2 + 0.02, 0.66, 0.95, 0, { all: 'steel' });
    // Somebody sits between the belt and the next lane.
    s.round(0.15, w / 2 - 0.2, 0, 0.5, 0.05, 0.05, 5, 'iron', null).round(0.15, w / 2 - 0.2, 0.5, 0.56, 0.17, 0.17, 8, 'black');
    return s.box(-d / 2 + 0.12, 0.78, -w / 2, -d / 2 + 0.16, 1.3, -w / 2 + 0.04, { all: 'steel' }).box(-d / 2 + 0.04, 1.1, -w / 2, -d / 2 + 0.24, 1.3, -w / 2 + 0.05, { all: 'glow' });
  },
  'counter-plain': (s, w, d, h) => counter(s, d, -w / 2, w / 2, h, 'panels', 'oak'),
  'counter-phones': caseOf('case-phones'),
  'counter-jewels': caseOf('case-jewels'),
  'counter-fabric': (s, w, d, h) => counter(s, d, -w / 2, w / 2, h - 0.1, 'folded-1', 'paint').box(-0.2, h - 0.1, -0.7, 0.05, h, 0.1, { all: 'sky' }).box(-0.1, h - 0.1, 0.3, 0.2, h - 0.02, 0.75, { all: 'red' }),
  baskets: (s, w, d, h) => {
    for (let i = 0; i < 4; i++) s.box(-d / 2 + 0.02, i * 0.13, -w / 2 + 0.02, d / 2 - 0.02, i * 0.13 + 0.11, w / 2 - 0.02, { all: 'paint', top: i === 3 ? 'soil' : null });
    return s.box(-0.02, h - 0.03, -w / 2, 0.02, h, w / 2, { all: 'black' }).box(-d / 2, 0.47, -w / 2, d / 2, 0.5, w / 2, { all: 'paint', top: null });
  },
  trolleys: (s, w, d, h) => {
    for (let i = 0; i < 4; i++) {
      const [a, b] = [-d / 2 + i * 0.26, -d / 2 + i * 0.26 + 0.86];
      for (const z of [-1, 1]) s.quad([a, h - 0.08, z * (w / 2 - 0.02)], [b, h - 0.16, z * (w / 2 - 0.02)], [b - 0.05, 0.45, z * (w / 2 - 0.05)], [a + 0.12, 0.5, z * (w / 2 - 0.05)], 'wires', true);
      s.quad([b, h - 0.16, w / 2 - 0.02], [b, h - 0.16, -w / 2 + 0.02], [b - 0.05, 0.45, -w / 2 + 0.05], [b - 0.05, 0.45, w / 2 - 0.05], 'wires', true);
      s.box(a - 0.02, h - 0.05, -w / 2, a + 0.03, h, w / 2, { all: i === 0 ? 'red' : 'black' });
      for (const z of [-1, 1]) s.box(a + 0.08, 0.05, z * (w / 2 - 0.04) - 0.015, b - 0.06, 0.09, z * (w / 2 - 0.04) + 0.015, { all: 'steel' }).box(a + 0.08, 0.09, z * (w / 2 - 0.04) - 0.015, a + 0.12, h - 0.05, z * (w / 2 - 0.04) + 0.015, { all: 'steel' });
    }
    return wheels(s, d - 0.1, w, 0.04);
  },
  queue: (s, w, _, h) => {
    for (const z of [-1, 1]) s.round(0, z * (w / 2 - 0.14), 0, 0.04, 0.15, 0.14, 8, 'brass').round(0, z * (w / 2 - 0.14), 0.04, h, 0.025, 0.025, 5, 'brass');
    return s.quad([0, h - 0.05, w / 2 - 0.14], [0, h - 0.05, -w / 2 + 0.14], [0, h - 0.13, -w / 2 + 0.14], [0, h - 0.13, w / 2 - 0.14], 'cloth').quad([0.004, h - 0.05, -w / 2 + 0.14], [0.004, h - 0.05, w / 2 - 0.14], [0.004, h - 0.13, w / 2 - 0.14], [0.004, h - 0.13, -w / 2 + 0.14], 'cloth');
  },

  chiller: (s, w, d, h, f) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: f % 2 ? 'cold-beer' : 'cold-bottles' }),
  'chiller-open': (s, w, d, h, f) => {
    const pic = f % 2 ? 'cold-meat' : 'cold-dairy';
    s.box(-d / 2, 0, -w / 2, d / 2, 0.42, w / 2, { all: 'paint', front: 'paint', top: 'cold-tray' }).box(-d / 2, 0.42, -w / 2 + 0.04, -d / 2 + 0.35, h - 0.22, w / 2 - 0.04, { all: 'paint', front: pic, top: null });
    for (const z of [-1, 1]) s.box(-d / 2, 0.42, z > 0 ? w / 2 - 0.04 : -w / 2, d / 2 - 0.2, h - 0.22, z > 0 ? w / 2 : -w / 2 + 0.04, { all: 'paint' });
    s.box(-d / 2, h - 0.22, -w / 2, d / 2 - 0.2, h, w / 2, { all: 'paint', under: 'glow' });
    return s.box(d / 2 - 0.05, 0.4, -w / 2, d / 2, 0.5, w / 2, { all: 'black' });
  },
  'freezer-chest': (s, w, d, h) => s.box(-d / 2 + 0.02, 0.06, -w / 2 + 0.02, d / 2 - 0.02, h - 0.06, w / 2 - 0.02, { all: 'paint', front: 'paint', top: null }).box(-d / 2, h - 0.06, -w / 2, d / 2, h, w / 2, { all: 'steel', top: 'ice-top' }).box(-d / 2 + 0.05, 0, -w / 2 + 0.05, d / 2 - 0.05, 0.06, w / 2 - 0.05, { all: 'black', top: null }),
  'freezer-ice': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'offer', top: 'ice-top' }).box(-d / 2, h - 0.03, -w / 2, -d / 2 + 0.03, h, w / 2, { all: 'black' }),
  'fruit-stand': (s, w, d, h) => stand(s, w, d, h, 'fruit-top'),
  'greens-stand': (s, w, d, h) => stand(s, w, d, h, 'greens-top'),
  'sign-aisle': (s, w, d, h, f) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: `aisle-${((f % 9) + 1) as 1}`, back: `aisle-${((f % 9) + 1) as 1}` }).box(-0.01, h, -w / 2 + 0.1, 0.01, h + 0.001, w / 2 - 0.1, { all: 'steel' }),
  'sale-sign': board('offer', 'white'),
  'sale-stand': (s, w, d, h) => s.quad([-0.02, h, w / 2], [-0.02, h, -w / 2], [d / 2, 0.02, -w / 2], [d / 2, 0.02, w / 2], 'offer', true).quad([-0.02, h, -w / 2], [-0.02, h, w / 2], [-d / 2, 0.02, w / 2], [-d / 2, 0.02, -w / 2], 'offer', true),
  'sale-bin': (s, w, d, h) => {
    s.box(-d / 2 + 0.03, 0.22, -w / 2 + 0.03, d / 2 - 0.03, h - 0.08, w / 2 - 0.03, { all: 'wires', top: 'heaped' }).box(-0.12, h - 0.08, -0.2, 0.14, h, 0.1, { all: 'sky' }).box(-0.2, h - 0.08, 0.12, 0.05, h - 0.02, 0.32, { all: 'red' });
    s.box(-d / 2, h - 0.12, -w / 2, d / 2, h - 0.08, w / 2, { all: 'paint', top: null });
    return legs4(s, d, w, h - 0.12, 'paint');
  },

  'rail-straight': (s, w, d, h, f) => {
    s.box(-d / 2 + 0.05, 0.3, -w / 2 + 0.08, d / 2 - 0.05, h - 0.09, w / 2 - 0.08, { all: 'cloth', front: rail(f), back: rail(f + 1), top: 'hangers', ends: 'cloth' });
    s.box(-0.015, h - 0.03, -w / 2, 0.015, h, w / 2, { all: 'steel' });
    for (const z of [-1, 1]) s.box(-0.015, 0.05, z * (w / 2 - 0.015) - 0.015, 0.015, h, z * (w / 2 - 0.015) + 0.015, { all: 'steel' }).box(-d / 2, 0, z * (w / 2 - 0.02) - 0.02, d / 2, 0.05, z * (w / 2 - 0.02) + 0.02, { all: 'black' });
    return s;
  },
  'rail-round': (s, w, _, h, f) => {
    const [a, b] = [rail(f), rail(f + 1)];
    const r = w / 2 - 0.02;
    for (let i = 0; i < 8; i++) {
      const at = (k: number, y: number): [number, number, number] => [r * Math.cos((k * Math.PI) / 4), y, r * Math.sin((k * Math.PI) / 4)];
      s.quad(at(i + 1, h - 0.1), at(i, h - 0.1), at(i, 0.32), at(i + 1, 0.32), i % 2 ? a : b);
    }
    return s.round(0, 0, h - 0.12, h - 0.1, r, r, 8, 'cloth').round(0, 0, h - 0.05, h - 0.02, r + 0.02, r + 0.02, 8, 'steel', null).round(0, 0, 0, h, 0.03, 0.03, 5, 'steel').round(0, 0, 0, 0.05, 0.34, 0.3, 8, 'black');
  },
  'rail-wall': (s, w, d, h, f) => {
    for (const [y0, y1, k] of [[0.12, 0.98, 0], [1.1, h - 0.06, 1]] as const) {
      s.box(-d / 2 + 0.04, y0, -w / 2 + 0.05, d / 2 - 0.02, y1 - 0.04, w / 2 - 0.05, { all: 'cloth', front: rail(f + k), top: 'hangers', back: null });
      s.box(-0.015, y1 - 0.02, -w / 2, 0.015, y1, w / 2, { all: 'steel' });
    }
    for (const z of [-1, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.02) - 0.02, d / 2, h, z * (w / 2 - 0.02) + 0.02, { all: 'oak' });
    return s.box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'oak' });
  },
  'table-folded': (s, w, d, h) => {
    s.box(-d / 2, 0.7, -w / 2, d / 2, 0.76, w / 2, { all: 'paint' }).box(-d / 2 + 0.06, 0.2, -w / 2 + 0.06, d / 2 - 0.06, 0.24, w / 2 - 0.06, { all: 'paint', top: 'piles-top' });
    legs4(s, d, w, 0.7, 'paint');
    return s.box(-d / 2 + 0.06, 0.76, -w / 2 + 0.06, d / 2 - 0.06, h - 0.06, w / 2 - 0.06, { all: 'folded-ledge', top: 'piles-top' }).box(-0.12, h - 0.06, -0.3, 0.16, h, 0.02, { all: 'red' }).box(-0.12, h - 0.06, 0.2, 0.16, h - 0.01, 0.5, { all: 'sky' });
  },
  dummy: figure('legs'),
  'dummy-dress': figure('dress'),
  'dummy-coat': figure('coat'),
  cubicle: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, -d / 2 + 0.04, h, w / 2, { all: 'white', front: 'mirror-tall' });
    for (const z of [-1, 1]) s.box(-d / 2 + 0.04, 0, z > 0 ? w / 2 - 0.05 : -w / 2, d / 2, h, z > 0 ? w / 2 : -w / 2 + 0.05, { all: 'oak' });
    s.quad([d / 2 - 0.06, h - 0.05, w / 2 - 0.05], [d / 2 - 0.06, h - 0.05, -0.12], [d / 2 - 0.06, 0.12, -0.12], [d / 2 - 0.06, 0.12, w / 2 - 0.05], 'drapes', true).quad([d / 2 - 0.065, h - 0.05, -0.12], [d / 2 - 0.065, h - 0.05, w / 2 - 0.05], [d / 2 - 0.065, 0.12, w / 2 - 0.05], [d / 2 - 0.065, 0.12, -0.12], 'drapes', true);
    return s.box(d / 2 - 0.08, h - 0.05, -w / 2 + 0.05, d / 2 - 0.04, h - 0.02, w / 2 - 0.05, { all: 'steel' }).box(-d / 2 + 0.04, 0.42, -w / 2 + 0.05, -d / 2 + 0.4, 0.47, 0, { all: 'oak' });
  },
  'mirror-stand': (s, w, d, h) => s.box(-0.04, 0.08, -w / 2, 0.02, h, w / 2, { all: 'paint', front: 'mirror-tall' }).box(-d / 2, 0, -w / 2 + 0.03, d / 2, 0.08, -w / 2 + 0.08, { all: 'paint' }).box(-d / 2, 0, w / 2 - 0.08, d / 2, 0.08, w / 2 - 0.03, { all: 'paint' }),
  'hat-stand': (s, w, _, h) => {
    s.round(0, 0, 0, 0.04, 0.22, 0.2, 8, 'paint').round(0, 0, 0.04, h, 0.025, 0.025, 5, 'paint');
    const hats = ['cloth', 'red', 'pale', 'black', 'sky', 'brown'] as const;
    for (let i = 0; i < 9; i++) {
      const [a, y] = [(i % 3) * 2.09 + Math.floor(i / 3) * 1.05, 0.55 + Math.floor(i / 3) * 0.42];
      const [x, z] = [Math.cos(a) * (w / 2 - 0.12), Math.sin(a) * (w / 2 - 0.12)];
      s.round(x, z, y, y + 0.02, 0.12, 0.12, 7, hats[i % 6] as PictureId).round(x, z, y + 0.02, y + 0.11, 0.075, 0.06, 6, hats[i % 6] as PictureId);
    }
    return s;
  },

  'book-table': (s, w, d, h) => {
    s.box(-d / 2, 0.66, -w / 2, d / 2, 0.72, w / 2, { all: 'paint', top: 'covers-top' });
    legs4(s, d, w, 0.66, 'paint');
    const inks = ['red', 'sky', 'pale', 'leaf', 'brown', 'oak'] as const;
    for (let i = 0; i < 8; i++) {
      const [x, z, y] = [i % 2 ? 0.2 : -0.22, -w / 2 + 0.2 + (i >> 1) * 0.3, 0.72 + 0.05 + ((i * 5) % 4) * 0.045];
      s.box(x - 0.11, 0.72, z - 0.09, x + 0.11, Math.min(h, y), z + 0.09, { all: 'white', top: inks[i % 6] as PictureId });
    }
    return s;
  },
  'cards-spinner': (s, w, _, h) => s.round(0, 0, 0, 0.04, 0.2, 0.18, 7, 'paint').round(0, 0, 0.04, h, 0.02, 0.02, 4, 'paint').round(0, 0, 0.5, h - 0.06, w / 2 - 0.02, w / 2 - 0.02, 5, 'cards', 'paint'),
  'gift-table': (s, w, d, h) => {
    s.box(-d / 2, 0.66, -w / 2, d / 2, 0.72, w / 2, { all: 'paint', top: 'gifts-top' });
    legs4(s, d, w, 0.66, 'paint');
    return s.box(-0.25, 0.72, -0.45, 0, h - 0.06, -0.15, { all: 'red' }).box(0.02, 0.72, 0.05, 0.22, h - 0.1, 0.3, { all: 'sky' }).round(-0.2, 0.3, 0.72, h, 0.07, 0.03, 6, 'leaf').box(0.05, 0.72, -0.35, 0.25, 0.82, -0.1, { all: 'gold' });
  },

  'tool-wall': board('pegs'),
  'timber-rack': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.03) - 0.03, d / 2, h, z * (w / 2 - 0.03) + 0.03, { all: 'paint' });
    s.box(-d / 2, 0.02, -w / 2 + 0.06, -d / 2 + 0.05, h - 0.1, w / 2 - 0.06, { all: 'paint' });
    s.quad([-d / 2 + 0.1, h - 0.12, w / 2 - 0.07], [-d / 2 + 0.1, h - 0.12, -w / 2 + 0.07], [d / 2 - 0.12, 0.02, -w / 2 + 0.07], [d / 2 - 0.12, 0.02, w / 2 - 0.07], 'planks', true);
    return s.box(-d / 2 + 0.05, h - 0.16, -w / 2 + 0.06, -d / 2 + 0.14, h - 0.12, w / 2 - 0.06, { all: 'oak' });
  },
  ladders: (s, w, d, h) => s.quad([-d / 2 + 0.03, h, w / 2], [-d / 2 + 0.03, h, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], 'rungs', true),
  'sacks-stack': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.1, w / 2, { all: 'oak' }).box(-d / 2 + 0.03, 0.1, -w / 2 + 0.03, d / 2 - 0.03, h - 0.2, w / 2 - 0.03, { all: 'sacking', top: 'paint' }).box(-d / 2 + 0.06, h - 0.2, -w / 2 + 0.1, d / 2 - 0.08, h, w / 2 - 0.3, { all: 'sacking', top: 'paint' }),
  'garden-tools': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.5, w / 2, { all: 'paint', top: 'soil' }).quad([0, h, w / 2], [0, h, -w / 2], [0, 0.4, -w / 2], [0, 0.4, w / 2], 'handles', true),

  'screen-wall': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.5, w / 2, { all: 'paint', front: 'media-1' }).box(-d / 2, 0.5, -w / 2, -d / 2 + 0.12, h, w / 2, { all: 'paint', front: 'screens' }),
  'phone-table': (s, w, d, h) => {
    s.box(-d / 2, h - 0.12, -w / 2, d / 2, h - 0.05, w / 2, { all: 'paint', top: 'phones-top' }).box(-d / 2 + 0.12, 0, -w / 2 + 0.1, d / 2 - 0.12, h - 0.12, w / 2 - 0.1, { all: 'paint', top: null });
    for (const z of [-0.45, 0, 0.45]) s.quad([-0.04, h, z + 0.09], [-0.04, h, z - 0.09], [0.06, h - 0.05, z - 0.09], [0.06, h - 0.05, z + 0.09], 'monitor', true);
    return s;
  },
  'gadget-wall': board('pegs-packs'),

  'ball-cage': (s, w, d, h) => {
    s.box(-d / 2 + 0.04, 0.1, -w / 2 + 0.04, d / 2 - 0.04, 0.12, w / 2 - 0.04, { all: 'black' });
    const inks = ['red', 'pale', 'sky', 'gold', 'white', 'leaf'] as const;
    for (let i = 0; i < 18; i++) {
      const [x, z, y] = [-0.22 + (i % 3) * 0.22, -0.22 + (Math.floor(i / 3) % 3) * 0.22, 0.14 + Math.floor(i / 9) * 0.4];
      s.round(x, z, y, y + 0.1, 0.06, 0.11, 6, inks[(i * 5) % 6] as PictureId, null).round(x, z, y + 0.1, y + 0.2, 0.11, 0.05, 6, inks[(i * 5) % 6] as PictureId);
    }
    for (const z of [-1, 1]) s.quad([(-z * d) / 2, h, (z * w) / 2], [(z * d) / 2, h, (z * w) / 2], [(z * d) / 2, 0.05, (z * w) / 2], [(-z * d) / 2, 0.05, (z * w) / 2], 'wires', true);
    s.quad([d / 2, h, w / 2], [d / 2, h, -w / 2], [d / 2, 0.05, -w / 2], [d / 2, 0.05, w / 2], 'wires', true).quad([-d / 2, h, -w / 2], [-d / 2, h, w / 2], [-d / 2, 0.05, w / 2], [-d / 2, 0.05, -w / 2], 'wires', true);
    return legs4(s, d, w, h, 'paint');
  },
  'sport-wall': board('rackets'),
  boards: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.1, w / 2, { all: 'paint' }).box(-d / 2, 1.2, -w / 2, -d / 2 + 0.06, 1.26, w / 2, { all: 'paint' });
    const inks = ['red', 'sky', 'white', 'gold', 'leaf'] as const;
    for (let i = 0; i < 5; i++) {
      const z = -w / 2 + 0.12 + i * 0.215;
      s.quad([-d / 2 + 0.08, h - (i % 2) * 0.2, z + 0.09], [-d / 2 + 0.08, h - (i % 2) * 0.2, z - 0.09], [d / 2 - 0.08, 0.1, z - 0.09], [d / 2 - 0.08, 0.1, z + 0.09], inks[i] as PictureId);
    }
    return s;
  },

  aquaria: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.18, w / 2, { all: 'paint' }).box(-d / 2, 0.18, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'tanks', top: 'black' }),
  'pet-cages': cupboard('cages', 'paint'),
  'pet-beds': (s, w, d, h) => {
    const skins = ['cloth', 'pale', 'brown'] as const;
    skins.forEach((skin, i) => s.round(0, i % 2 ? 0.05 : -0.04, i * 0.23, i * 0.23 + 0.22, Math.min(w, d) / 2 - 0.02 - i * 0.03, Math.min(w, d) / 2 - 0.05 - i * 0.03, 9, skin, i === 2 ? 'white' : skin));
    return s.box(-0.01, h - 0.03, -0.01, 0.01, h, 0.01, { all: 'white' });
  },

  'barber-chair': (s, w, d, h) => {
    s.round(0, 0, 0, 0.05, 0.27, 0.25, 9, 'steel').round(0, 0, 0.05, 0.42, 0.06, 0.06, 6, 'steel', null).box(-0.24, 0.42, -0.24, 0.3, 0.56, 0.24, { all: 'cloth' });
    s.box(-0.34, 0.52, -0.23, -0.2, h - 0.2, 0.23, { all: 'cloth' }).box(-0.34, h - 0.17, -0.12, -0.24, h, 0.12, { all: 'cloth' });
    for (const z of [-1, 1]) s.box(-0.2, 0.7, z * (w / 2 - 0.04) - 0.04, 0.22, 0.76, z * (w / 2 - 0.04) + 0.04, { all: 'black' }).box(-0.1, 0.5, z * (w / 2 - 0.06) - 0.02, -0.04, 0.7, z * (w / 2 - 0.06) + 0.02, { all: 'steel' });
    return s.box(0.3, 0.16, -0.17, d / 2, 0.2, 0.17, { all: 'steel' }).box(0.26, 0.18, -0.02, 0.32, 0.44, 0.02, { all: 'steel' });
  },
  'mirror-station': (s, w, d, h) => {
    s.box(-d / 2, 0.55, -w / 2, -d / 2 + 0.05, h, w / 2, { all: 'paint', front: 'salon-mirror' }).box(-d / 2, 0.74, -w / 2, d / 2, 0.8, w / 2, { all: 'paint' }).box(-d / 2, 0, -w / 2 + 0.08, d / 2 - 0.05, 0.74, -w / 2 + 0.42, { all: 'paint', front: 'drawers-small' });
    return s.box(-0.06, 0.8, 0.1, 0.04, 0.95, 0.16, { all: 'sky' }).box(-0.06, 0.8, 0.2, 0.03, 0.92, 0.27, { all: 'red' }).box(-0.05, 0.8, 0.32, 0.03, 0.99, 0.37, { all: 'gold' }).box(-0.05, 0.8, -0.4, 0.1, 0.84, -0.18, { all: 'black' });
  },
  'wash-chair': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, -d / 2 + 0.45, h - 0.12, w / 2, { all: 'white' }).box(-d / 2, h - 0.12, -w / 2, -d / 2 + 0.5, h, w / 2, { all: 'white', top: 'top-basin' });
    return s.box(-0.14, 0.4, -0.26, d / 2 - 0.12, 0.52, 0.26, { all: 'cloth' }).box(-0.2, 0.48, -0.26, -0.06, h - 0.1, 0.26, { all: 'cloth' }).box(-0.05, 0, -0.18, 0.3, 0.4, 0.18, { all: 'black', top: null }).box(d / 2 - 0.14, 0.2, -0.22, d / 2, 0.4, 0.22, { all: 'cloth' });
  },
  'dryer-chair': (s, w, d, h) => {
    s.box(-0.28, 0.3, -0.26, 0.28, 0.48, 0.26, { all: 'cloth' }).box(-0.36, 0.3, -0.26, -0.24, 1.05, 0.26, { all: 'cloth' }).box(-0.2, 0, -0.2, 0.2, 0.3, 0.2, { all: 'black', top: null });
    for (const z of [-1, 1]) s.box(-0.24, 0.48, z * (w / 2 - 0.05) - 0.05, 0.26, 0.64, z * (w / 2 - 0.05) + 0.05, { all: 'cloth' });
    return s.box(-d / 2, 0, -0.03, -d / 2 + 0.05, h - 0.08, 0.03, { all: 'steel' }).round(-0.1, 0, 1.18, h - 0.12, 0.23, 0.22, 9, 'paint', null).round(-0.1, 0, h - 0.12, h, 0.22, 0.1, 9, 'paint').box(-d / 2, h - 0.12, -0.03, -0.1, h - 0.07, 0.03, { all: 'steel' });
  },
  'nail-table': (s, w, d) => {
    s.box(-d / 2, 0.68, -w / 2, d / 2, 0.73, w / 2, { all: 'paint' }).legs(d, w, 0.68, 0.04, 'steel');
    return s.box(-0.1, 0.73, -0.14, 0.14, 0.78, 0.14, { all: 'white' }).box(-d / 2 + 0.02, 0.73, -w / 2 + 0.03, -d / 2 + 0.1, 0.92, w / 2 - 0.03, { all: 'paint', front: 'polishes' }).box(-0.12, 0.73, 0.3, -0.08, 0.95, 0.34, { all: 'steel' }).box(-0.12, 0.9, 0.14, -0.06, 0.95, 0.34, { all: 'glow' });
  },
  'salon-trolley': (s, w, d, h) => {
    for (const y of [0.12, 0.42, 0.7]) s.box(-d / 2, y, -w / 2, d / 2, y + 0.1, w / 2, { all: 'paint', top: 'polishes' });
    return wheels(s.legs(d, w, h - 0.06, 0.02, 'steel', 0), d, w, 0.03).box(-0.05, 0.8, -0.1, 0.02, h, -0.04, { all: 'sky' }).box(0.02, 0.8, 0.04, 0.08, h - 0.03, 0.1, { all: 'red' });
  },
  'barber-pole': (s, w, _, h) => s.round(0, 0, 0, 0.12, w / 2, w / 2 - 0.02, 8, 'steel').round(0, 0, 0.12, h - 0.14, w / 2 - 0.05, w / 2 - 0.05, 8, 'stripes', null).round(0, 0, h - 0.14, h, w / 2 - 0.01, 0.05, 8, 'steel'),
  'massage-table': (s, w, d, h) => s.box(-d / 2, h - 0.14, -w / 2, d / 2, h - 0.02, w / 2, { all: 'cloth' }).box(-d / 2 + 0.7, h - 0.02, -w / 2 - 0, d / 2 - 0.2, h, w / 2, { all: 'white' }).box(-d / 2 + 0.05, h - 0.02, -0.18, -d / 2 + 0.35, h + 0.0, 0.18, { all: 'white' }).legs(d, w, h - 0.14, 0.05, 'oak', 0.08),

  'garment-rail': (s, w, d, h) => {
    s.box(-d / 2 + 0.06, 0.42, -w / 2 + 0.05, d / 2 - 0.06, h - 0.1, w / 2 - 0.05, { all: 'pane', front: 'bagged', back: 'bagged', top: 'hangers' });
    s.box(-0.02, h - 0.04, -w / 2, 0.02, h, w / 2, { all: 'steel' });
    for (const z of [-1, 1]) s.box(-0.02, 0, z * (w / 2 - 0.02) - 0.02, 0.02, h, z * (w / 2 - 0.02) + 0.02, { all: 'steel' }).box(-d / 2, 0, z * (w / 2 - 0.02) - 0.02, d / 2, 0.04, z * (w / 2 - 0.02) + 0.02, { all: 'black' });
    return s;
  },
  press: (s, w, d) => {
    s.box(-d / 2 + 0.06, 0, -0.25, d / 2 - 0.12, 0.8, 0.25, { all: 'paint', front: 'vents' }).box(-d / 2 + 0.04, 0.8, -w / 2, d / 2, 0.9, w / 2, { all: 'cloth', top: 'white' });
    return s.quad([-d / 2 + 0.06, 1.2, w / 2 - 0.05], [-d / 2 + 0.06, 1.2, -w / 2 + 0.05], [d / 2 - 0.2, 1.0, -w / 2 + 0.05], [d / 2 - 0.2, 1.0, w / 2 - 0.05], 'steel').box(-d / 2, 0.8, -0.06, -d / 2 + 0.08, 1.2, 0.06, { all: 'black' }).box(-0.2, 0.9, -0.3, 0.2, 0.93, 0.35, { all: 'sky' });
  },

  treadmill: (s, w, d, h) => {
    s.box(-d / 2, 0.05, -w / 2 + 0.05, d / 2 - 0.2, 0.18, w / 2 - 0.05, { all: 'paint', top: 'rubber' }).box(d / 2 - 0.35, 0.05, -w / 2, d / 2, 0.28, w / 2, { all: 'paint' });
    for (const z of [-1, 1]) s.box(d / 2 - 0.3, 0.28, z * (w / 2 - 0.04) - 0.03, d / 2 - 0.22, h - 0.12, z * (w / 2 - 0.04) + 0.03, { all: 'paint' }).box(d / 2 - 0.75, 0.92, z * (w / 2 - 0.04) - 0.025, d / 2 - 0.22, 0.97, z * (w / 2 - 0.04) + 0.025, { all: 'black' });
    return s.box(d / 2 - 0.32, h - 0.25, -w / 2, d / 2 - 0.2, h, w / 2, { all: 'black', back: 'till-screen' });
  },
  'cross-trainer': (s, w, d, h) => {
    s.box(-d / 2, 0, -0.05, d / 2, 0.1, 0.05, { all: 'black' }).box(-d / 2, 0, -w / 2, -d / 2 + 0.08, 0.06, w / 2, { all: 'black' }).box(d / 2 - 0.08, 0, -w / 2, d / 2, 0.06, w / 2, { all: 'black' }).round(-d / 2 + 0.42, 0, 0.1, 0.7, 0.3, 0.3, 9, 'paint');
    for (const z of [-1, 1]) s.box(-0.25, 0.28 + (z > 0 ? 0.12 : 0), z * 0.2 - 0.08, 0.35, 0.33 + (z > 0 ? 0.12 : 0), z * 0.2 + 0.08, { all: 'black' }).box(0.3, 0.3, z * (w / 2 - 0.04) - 0.02, 0.35, h - 0.05, z * (w / 2 - 0.04) + 0.02, { all: 'steel' });
    return s.box(0.42, 0.1, -0.04, 0.5, 1.35, 0.04, { all: 'paint' }).box(0.38, 1.3, -0.16, 0.46, 1.52, 0.16, { all: 'black', back: 'till-screen' });
  },
  'weights-rack': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.2, w / 2, { all: 'paint', front: 'dumbbells', top: 'black' }).box(-d / 2, h - 0.2, -w / 2, -d / 2 + 0.2, h, w / 2, { all: 'black', front: 'dumbbells' }),
  'bench-press': (s, w, d, h) => {
    s.box(-d / 2 + 0.35, 0.36, -0.15, d / 2, 0.46, 0.15, { all: 'red' }).box(d / 2 - 0.2, 0, -0.16, d / 2 - 0.14, 0.36, 0.16, { all: 'black' }).box(-d / 2 + 0.5, 0, -0.16, -d / 2 + 0.56, 0.36, 0.16, { all: 'black' });
    for (const z of [-1, 1]) s.box(-d / 2 + 0.3, 0, z * 0.42 - 0.03, -d / 2 + 0.36, h - 0.18, z * 0.42 + 0.03, { all: 'paint' }).quad([-d / 2 + 0.1, h, z * (w / 2 - 0.12)], [-d / 2 + 0.55, h, z * (w / 2 - 0.12)], [-d / 2 + 0.55, h - 0.45, z * (w / 2 - 0.12)], [-d / 2 + 0.1, h - 0.45, z * (w / 2 - 0.12)], 'plates', true).quad([-d / 2 + 0.55, h, z * (w / 2 - 0.13)], [-d / 2 + 0.1, h, z * (w / 2 - 0.13)], [-d / 2 + 0.1, h - 0.45, z * (w / 2 - 0.13)], [-d / 2 + 0.55, h - 0.45, z * (w / 2 - 0.13)], 'plates', true);
    return s.box(-d / 2 + 0.31, h - 0.24, -w / 2, -d / 2 + 0.34, h - 0.21, w / 2, { all: 'steel' });
  },
  'weight-tower': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.04) - 0.04, -d / 2 + 0.08, h, z * (w / 2 - 0.04) + 0.04, { all: 'paint' });
    s.box(-d / 2, h - 0.08, -w / 2, 0.3, h, -w / 2 + 0.08, { all: 'paint' }).box(-d / 2, h - 0.08, w / 2 - 0.08, 0.3, h, w / 2, { all: 'paint' }).box(0.2, h - 0.08, -w / 2, 0.28, h, w / 2, { all: 'paint' });
    s.box(-d / 2 + 0.02, 0.05, -0.18, -d / 2 + 0.28, 1.1, 0.18, { all: 'black', front: 'vents' }).box(-d / 2 + 0.14, 1.1, -0.01, -d / 2 + 0.16, h - 0.08, 0.01, { all: 'steel' }).box(0.23, 1.62, -0.01, 0.25, h - 0.08, 0.01, { all: 'steel' });
    return s.box(0.21, 1.58, -0.42, 0.25, 1.62, 0.42, { all: 'steel' }).box(0.05, 0.42, -0.2, 0.45, 0.52, 0.2, { all: 'red' }).box(0.22, 0, -0.05, 0.3, 0.42, 0.05, { all: 'black' });
  },
  'mat-gym': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'cloth' }),
  'boxing-bag': (s, _w, _d, h) => s.round(0, 0, 0, 0.1, 0.33, 0.3, 9, 'black').round(0, 0, 0.1, 0.5, 0.05, 0.05, 6, 'steel', null).round(0, 0, 0.5, h - 0.1, 0.18, 0.19, 9, 'cloth', null).round(0, 0, h - 0.1, h, 0.19, 0.1, 9, 'cloth').round(0, 0, 1.2, 1.26, 0.195, 0.195, 9, 'black', null),

  'bank-counter': (s, w, d, h) => {
    counter(s, d, -w / 2, w / 2, 1.08, 'panels', 'pale');
    s.quad([0, h, w / 2], [0, h, -w / 2], [0, 1.08, -w / 2], [0, 1.08, w / 2], 'bank-glass', true).quad([-0.004, h, -w / 2], [-0.004, h, w / 2], [-0.004, 1.08, w / 2], [-0.004, 1.08, -w / 2], 'bank-glass', true);
    for (const z of [-1, 1]) s.box(-0.02, 1.08, z * (w / 2 - 0.02) - 0.02, 0.02, h, z * (w / 2 - 0.02) + 0.02, { all: 'paint' });
    return s.box(-0.02, h - 0.03, -w / 2, 0.02, h, w / 2, { all: 'paint' }).box(-0.3, 1.08, -0.4, -0.22, 1.42, 0, { all: 'black', back: 'monitor' });
  },
  'cash-machine': cupboard('cash', 'paint'),
  safe: cupboard('vault', 'paint'),
  'ticket-post': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.04, w / 2, { all: 'black' }).box(-0.06, 0.04, -0.06, 0.06, 0.8, 0.06, { all: 'paint' }).box(-0.12, 0.8, -w / 2, 0.12, h, w / 2, { all: 'paint', front: 'till-screen' }),
  'post-counter': (s, w, d) => {
    counter(s, d, -w / 2, w / 2, 1.04, 'panels', 'pale');
    return s.box(-0.2, 1.04, -0.6, 0.14, 1.1, -0.2, { all: 'steel' }).box(-0.18, 1.1, -0.56, 0.12, 1.3, -0.26, { all: 'crate' }).box(-0.2, 1.04, 0.16, -0.12, 1.4, 0.56, { all: 'black', back: 'monitor' }).box(0, 1.04, 0.3, 0.12, 1.12, 0.44, { all: 'red' });
  },
  'writing-desk': (s, w, d) => s.box(-d / 2, 0.98, -w / 2, d / 2, 1.02, w / 2, { all: 'paint' }).legs(d, w, 0.98, 0.05, 'steel').box(-d / 2 + 0.02, 1.02, -0.2, -d / 2 + 0.1, 1.1, 0.2, { all: 'white' }),

  pallet: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.14, w / 2, { all: 'oak' }).box(-d / 2 + 0.03, 0.14, -w / 2 + 0.03, d / 2 - 0.03, h - 0.3, w / 2 - 0.03, { all: 'stacked', top: 'crate' });
    return s.box(-d / 2 + 0.06, h - 0.3, -w / 2 + 0.06, d / 2 - 0.3, h, 0.1, { all: 'crate' });
  },
  'roll-cage': (s, w, d, h) => {
    s.box(-d / 2 + 0.04, 0.16, -w / 2 + 0.04, d / 2 - 0.06, h - 0.55, w / 2 - 0.04, { all: 'stacked', top: 'crate' }).box(-d / 2, 0.1, -w / 2, d / 2, 0.16, w / 2, { all: 'paint' });
    for (const z of [-1, 1]) s.quad([(-z * d) / 2, h, (z * w) / 2], [(z * d) / 2, h, (z * w) / 2], [(z * d) / 2, 0.16, (z * w) / 2], [(-z * d) / 2, 0.16, (z * w) / 2], 'wires', true);
    return wheels(s.quad([-d / 2, h, -w / 2], [-d / 2, h, w / 2], [-d / 2, 0.16, w / 2], [-d / 2, 0.16, -w / 2], 'wires', true), d, w);
  },
  'hand-truck': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-0.16, 0.05, z * 0.18 - 0.02, -0.12, h, z * 0.18 + 0.02, { all: 'paint' }).round(-0.16, z * 0.2, 0, 0.22, 0.11, 0.11, 8, 'black');
    for (const y of [0.4, 0.75, h - 0.03]) s.box(-0.16, y, -0.18, -0.12, y + 0.03, 0.18, { all: 'paint' });
    return s.box(-0.14, 0.02, -w / 2 + 0.05, d / 2, 0.05, w / 2 - 0.05, { all: 'steel' });
  },
  'crates-drinks': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'bottled', top: 'soil' }),
  'cold-rack': (s, w, d, h) => {
    for (const y of [0.12, 0.62, 1.12, 1.6]) {
      s.box(-d / 2, y, -w / 2, d / 2, y + 0.03, w / 2, { all: 'paint' });
      s.box(-d / 2 + 0.05, y + 0.03, -w / 2 + 0.05, d / 2 - 0.05, y + 0.3, w / 2 - 0.4, { all: 'white', front: y > 1 ? 'cold-dairy' : 'cold-meat' }).box(-d / 2 + 0.08, y + 0.03, w / 2 - 0.34, d / 2 - 0.08, y + 0.22, w / 2 - 0.06, { all: y > 1 ? 'crate' : 'sky' });
    }
    return s.legs(d, w, h, 0.03, 'steel', 0);
  },
  'meat-rail': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-0.03, 0, z * (w / 2 - 0.03) - 0.03, 0.03, h, z * (w / 2 - 0.03) + 0.03, { all: 'steel' }).box(-d / 2, 0, z * (w / 2 - 0.03) - 0.03, d / 2, 0.05, z * (w / 2 - 0.03) + 0.03, { all: 'steel' });
    s.box(-0.03, h - 0.05, -w / 2, 0.03, h, w / 2, { all: 'steel' });
    for (const z of [-0.45, 0, 0.45]) s.cross(0.5, h - 0.05, 0.24, 'carcass', 0, z);
    return s;
  },
};
/** Crates that lean towards whoever comes by. */
const stand = (s: Shape, w: number, d: number, h: number, top: PictureId): Shape => {
  s.quad([-d / 2, h, w / 2], [-d / 2, h, -w / 2], [d / 2, 0.55, -w / 2], [d / 2, 0.55, w / 2], top, true);
  s.quad([d / 2, 0.55, w / 2], [d / 2, 0.55, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], 'crates');
  for (const z of [-1, 1]) s.quad([(-z * d) / 2, z > 0 ? h : 0.55, (z * w) / 2], [(z * d) / 2, z > 0 ? 0.55 : h, (z * w) / 2], [(z * d) / 2, 0, (z * w) / 2], [(-z * d) / 2, 0, (z * w) / 2], 'paint');
  return s.quad([-d / 2, h, -w / 2], [-d / 2, h, w / 2], [-d / 2, 0, w / 2], [-d / 2, 0, -w / 2], 'paint');
};

export const FOOD_MODELS: Record<keyof typeof FOOD_PIECES, Build> = {
  'table-two': top4('paint'),
  'table-dine': top4('paint'),
  'table-cloth': (s, w, d, h) => s.box(-d / 2, h - 0.26, -w / 2, d / 2, h, w / 2, { all: 'cloth' }).round(0, 0, 0, h - 0.26, 0.06, 0.06, 6, 'oak', null).round(0, 0, 0, 0.04, 0.28, 0.24, 7, 'oak').box(-0.12, h, -0.12, 0.12, h + 0.001, 0.12, { all: 'white' }),
  'table-bistro': onFoot('paint', 10),
  'table-long': top4('paint'),
  'table-high': onFoot('paint', 8),
  'table-grill': (s, w, d, h) => s.box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'grill-top' }).box(-0.22, 0.3, -0.22, 0.22, h - 0.05, 0.22, { all: 'steel', top: null }).legs(d, w, h - 0.05, 0.06, 'paint'),
  'chair-dine': seatOf('paint', true),
  'chair-metal': seatOf('paint', true),
  'chair-pad': (s, w, d, h) => s.box(-d / 2 + 0.04, 0.38, -w / 2, d / 2, 0.48, w / 2, { all: 'cloth' }).legs(d, w, 0.38, 0.04, 'oak', 0.02).box(-d / 2, 0.44, -w / 2, -d / 2 + 0.07, h, w / 2, { all: 'cloth' }),
  'stool-bar': (s, w, _, h) => s.round(0, 0, h - 0.07, h, w / 2, w / 2, 9, 'cloth').round(0, 0, 0.03, h - 0.07, 0.03, 0.03, 5, 'steel', null).round(0, 0, 0, 0.03, w / 2, w / 2 - 0.02, 9, 'steel').round(0, 0, 0.26, 0.28, 0.14, 0.14, 8, 'steel'),
  'stool-round': (s, w, _, h) => s.round(0, 0, h - 0.07, h, w / 2, w / 2, 9, 'cloth').round(0, 0, 0.03, h - 0.07, 0.035, 0.035, 5, 'steel', null).round(0, 0, 0, 0.03, 0.15, 0.13, 8, 'steel'),
  booth: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, -d / 2 + 0.16, h - 0.04, w / 2, { all: 'cloth' }).box(-d / 2 + 0.16, 0.1, -w / 2, d / 2, 0.46, w / 2, { all: 'cloth', top: 'cushions' }).box(-d / 2 + 0.16, 0, -w / 2, d / 2 - 0.06, 0.1, w / 2, { all: 'black', top: null }).box(-d / 2 - 0, h - 0.04, -w / 2, -d / 2 + 0.18, h, w / 2, { all: 'oak' }),

  'bar-counter': (s, w, d, h) => s.box(-d / 2 + 0.1, 0, -w / 2, d / 2 - 0.16, h - 0.06, w / 2, { all: 'paint', front: 'slats', back: 'bar-under', top: null }).box(-d / 2, h - 0.06, -w / 2, d / 2, h, w / 2, { all: 'paint', under: 'paint' }).box(d / 2 - 0.12, 0.18, -w / 2, d / 2 - 0.08, 0.22, w / 2, { all: 'brass', under: 'brass' }),
  'back-bar': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.8, w / 2, { all: 'paint', front: 'bar-under' }).box(-d / 2, 0.8, -w / 2, -d / 2 + 0.24, h, w / 2, { all: 'paint', front: 'bar-lit' }),
  'noodle-counter': (s, w, d, h) => {
    s.box(-d / 2 + 0.06, 0, -w / 2, d / 2 - 0.2, 0.7, w / 2, { all: 'paint', front: 'slats', back: 'steel', top: null }).box(-d / 2 + 0.12, 0.7, -w / 2, d / 2, 0.76, w / 2, { all: 'paint', under: 'paint' }).box(-d / 2, 0.76, -w / 2, -d / 2 + 0.18, 1.02, w / 2, { all: 'paint', back: 'steel' });
    // What stands there for everybody.
    s.box(-d / 2 + 0.02, 1.02, -0.5, -d / 2 + 0.12, h, -0.42, { all: 'red' }).box(-d / 2 + 0.02, 1.02, -0.38, -d / 2 + 0.12, h - 0.03, -0.31, { all: 'black' }).box(-d / 2 + 0.02, 1.02, 0.3, -d / 2 + 0.14, h - 0.04, 0.42, { all: 'oak' });
    return s.round(0.1, 0.2, 0.76, 0.83, 0.06, 0.1, 8, 'red', 'gold').round(0.1, -0.35, 0.76, 0.86, 0.04, 0.045, 6, 'pane');
  },
  'board-lean': (s, w, d, h) => s.box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'paint', under: 'paint' }).box(-d / 2 + 0.04, 0, -w / 2 + 0.1, -d / 2 + 0.1, h - 0.05, -w / 2 + 0.16, { all: 'iron', top: null }).box(-d / 2 + 0.04, 0, w / 2 - 0.16, -d / 2 + 0.1, h - 0.05, w / 2 - 0.1, { all: 'iron', top: null }),
  'cafe-counter': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.36, w / 2, { all: 'paint', front: 'slats', top: null }).box(-d / 2 + 0.1, 0.36, -w / 2 + 0.02, d / 2 - 0.02, h - 0.04, w / 2 - 0.02, { all: 'pane', front: 'case-cakes', back: 'steel', top: null }).box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'case-top' }),
  'cafe-till': (s, w, d) => register(counter(s, d, -w / 2, w / 2, 0.86, 'slats', 'oak'), -0.18, 0.86).round(0.12, 0.3, 0.86, 1.1, 0.07, 0.08, 7, 'pane', 'brown').box(-0.2, 0.86, 0.2, 0, 0.9, 0.42, { all: 'white' }),
  'bread-case': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.42, w / 2, { all: 'paint', front: 'slats', top: null }).box(-d / 2 + 0.05, 0.42, -w / 2 + 0.02, d / 2 - 0.02, h - 0.04, w / 2 - 0.02, { all: 'pane', front: 'case-cakes', back: 'case-cakes', top: null }).box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'case-top' }),
  'bread-island': (s, w, d, h) => {
    s.box(-d / 2, 0.66, -w / 2, d / 2, 0.72, w / 2, { all: 'paint', top: 'bread-top' }).legs(d, w, 0.66, 0.07, 'paint').box(-d / 2 + 0.05, 0.22, -w / 2 + 0.05, d / 2 - 0.05, 0.26, w / 2 - 0.05, { all: 'paint', top: 'bread-top' });
    return s.box(-0.2, 0.72, -0.55, 0.2, h - 0.1, 0.55, { all: 'paint', top: 'bread-top', front: 'bread-ledge' }).round(0, 0.35, h - 0.1, h, 0.1, 0.06, 7, 'brown').round(0, 0.05, h - 0.1, h - 0.02, 0.09, 0.05, 7, 'gold');
  },
  'tray-stand': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.8, w / 2, { all: 'paint', front: 'vents' });
    for (let i = 0; i < 5; i++) s.box(-d / 2 + 0.03, 0.8 + i * 0.03, -w / 2 + 0.02, d / 2 - 0.03, 0.82 + i * 0.03, w / 2 - 0.02, { all: i % 2 ? 'brown' : 'oak' });
    return s.box(-0.1, 0.95, -0.06, 0.1, h, 0.06, { all: 'steel' });
  },
  'fast-counter': (s, w, d) => register(register(counter(s, d, -w / 2, w / 2, 0.88, 'panels', 'steel'), -0.4, 0.88), 0.4, 0.88),
  'order-post': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.04, w / 2, { all: 'black' }).box(-0.08, 0.04, -w / 2 + 0.04, 0.06, h, w / 2 - 0.04, { all: 'paint', front: 'kiosk' }),
  'tray-bin': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.12, w / 2, { all: 'paint', front: 'cupboard' }).box(-d / 2 + 0.05, h - 0.12, -w / 2 + 0.03, d / 2 - 0.05, h, w / 2 - 0.03, { all: 'brown' }).box(d / 2 - 0.004, h - 0.4, -0.16, d / 2 + 0.0, h - 0.22, 0.16, { all: 'black' }),
  'soda-fountain': (s, w, d) => counter(s, d, -w / 2, w / 2, 0.88, 'bar-under', 'steel').box(-d / 2 + 0.05, 0.88, -w / 2 + 0.03, 0.12, 1.55, w / 2 - 0.03, { all: 'paint', front: 'spouts' }),

  'menu-board': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'menu', back: null }),
  'menu-strips': (s, w, _, h) => s.quad([0, h, w / 2], [0, h, -w / 2], [0, 0, -w / 2], [0, 0, w / 2], 'strips', true),
  chalkboard: board('chalk'),
  'lantern-red': (s, w, _, h) => s.round(0, 0, 0.03, h * 0.5, w * 0.36, w * 0.5, 8, 'lantern', null).round(0, 0, h * 0.5, h - 0.04, w * 0.5, w * 0.34, 8, 'lantern', 'black').round(0, 0, h - 0.04, h, 0.08, 0.06, 6, 'black').round(0, 0, 0, 0.03, 0.07, 0.08, 6, 'black', null),
  'lamp-shade': (s, w, _, h) => s.round(0, 0, 0.02, h * 0.55, w / 2, w * 0.18, 9, 'paint', 'paint').round(0, 0, 0, 0.04, w * 0.24, w * 0.24, 8, 'glow').round(0, 0, h * 0.55, h, 0.012, 0.012, 4, 'black'),
  noren: (s, w, _, h) => s.quad([0.005, h, w / 2], [0.005, h, -w / 2], [0.005, 0, -w / 2], [0.005, 0, w / 2], 'cloths', true),
  'fish-lucky': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.65, w / 2, { all: 'paint', front: 'cupboard' }).box(-d / 2 + 0.03, 0.65, -w / 2 + 0.03, d / 2 - 0.03, h - 0.04, w / 2 - 0.03, { all: 'water', front: 'sea' }).box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'black' }),
  jukebox: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.16, w / 2, { all: 'paint', front: 'music' }).box(-d / 2, h - 0.16, -w / 2 + 0.1, d / 2 - 0.03, h - 0.06, w / 2 - 0.1, { all: 'gold' }).box(-d / 2, h - 0.06, -w / 2 + 0.22, d / 2 - 0.06, h, w / 2 - 0.22, { all: 'red' }),
  darts: (s, w, d, h) => s.quad([d / 2 - 0.02, h, w / 2], [d / 2 - 0.02, h, -w / 2], [d / 2 - 0.02, 0, -w / 2], [d / 2 - 0.02, 0, w / 2], 'dartboard', true),
  'pool-table': (s, w, d, h) => {
    s.box(-d / 2, 0.58, -w / 2, d / 2, h - 0.03, w / 2, { all: 'paint', top: 'baize', under: 'black' });
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.16) - 0.07, 0, z * (w / 2 - 0.18) - 0.07, x * (d / 2 - 0.16) + 0.07, 0.58, z * (w / 2 - 0.18) + 0.07, { all: 'paint', top: null });
    return s.box(-0.2, h - 0.03, -0.75, -0.17, h, 0.6, { all: 'pale' });
  },
  arcade: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.2, h, w / 2, { all: 'paint', front: 'game' }).box(d / 2 - 0.2, 0, -w / 2, d / 2, 0.9, w / 2, { all: 'paint', top: 'till-keys' }),
  condiments: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.04, w / 2, { all: 'paint' }).box(-0.03, 0.04, -0.1, 0.03, h - 0.03, -0.05, { all: 'black' }).box(-0.03, 0.04, -0.03, 0.03, h, 0.03, { all: 'red' }).box(-0.03, 0.04, 0.05, 0.03, h - 0.06, 0.1, { all: 'white' }),
  bowls: (s, _w, _d, h) => s.round(-0.05, -0.08, 0, h - 0.02, 0.05, 0.095, 8, 'paint', 'gold').round(0.06, 0.1, 0, h - 0.03, 0.04, 0.07, 8, 'paint', 'leaf').box(0.02, 0, -0.15, 0.035, 0.012, 0.06, { all: 'oak' }),
  glasses: (s, _w, _d, h) => s.round(0, -0.09, 0, h, 0.035, 0.045, 6, 'paint', 'white').round(0.03, 0.03, 0, h - 0.04, 0.035, 0.04, 6, 'paint').round(-0.04, 0.1, 0, h - 0.01, 0.03, 0.04, 6, 'paint', 'gold'),
  'tap-tower': (s, w, _, h) => {
    s.box(-0.04, 0, -0.05, 0.04, h - 0.1, 0.05, { all: 'paint' }).box(-0.05, h - 0.12, -w / 2, 0.05, h - 0.05, w / 2, { all: 'paint' });
    for (const [z, skin] of [[-0.13, 'red'], [0, 'black'], [0.13, 'gold']] as const) s.box(0.05, h - 0.2, z - 0.015, 0.08, h - 0.08, z + 0.015, { all: 'steel' }).box(0.04, h - 0.05, z - 0.02, 0.08, h, z + 0.02, { all: skin });
    return s.box(-0.02, 0, -w / 2, 0.1, 0.015, w / 2, { all: 'black' });
  },
  'coffee-machine': (s, w, d, h) => {
    s.box(-d / 2, 0.08, -w / 2, d / 2 - 0.2, h - 0.03, w / 2, { all: 'paint', front: 'paint' }).box(-d / 2, h - 0.16, -w / 2, d / 2 - 0.04, h - 0.03, w / 2, { all: 'paint', under: 'black' }).box(-d / 2, 0, -w / 2, d / 2, 0.08, w / 2, { all: 'steel', top: 'black' });
    for (const z of [-0.18, 0.18]) s.box(d / 2 - 0.16, h - 0.22, z - 0.05, d / 2 - 0.08, h - 0.16, z + 0.05, { all: 'black' }).round(d / 2 - 0.12, z, 0.08, 0.15, 0.03, 0.04, 6, 'white', 'brown');
    return s.box(-0.15, h - 0.03, -0.25, 0.1, h, 0.2, { all: 'white' });
  },

  range: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.1, w / 2, { all: 'paint', front: 'range-front', top: 'range-top' }).box(-d / 2, h - 0.1, -w / 2, -d / 2 + 0.04, h, w / 2, { all: 'paint' }).round(0.16, -0.38, h - 0.1, h, 0.12, 0.13, 8, 'steel', 'gold').round(-0.14, 0.4, h - 0.1, h - 0.01, 0.14, 0.15, 8, 'steel', 'brown'),
  'range-hood': (s, w, d, h) => s.quad([-d / 2 + 0.3, h, w / 2 - 0.2], [-d / 2 + 0.3, h, -w / 2 + 0.2], [d / 2, 0.14, -w / 2], [d / 2, 0.14, w / 2], 'paint').quad([-d / 2, h, -w / 2 + 0.2], [-d / 2 + 0.3, h, -w / 2 + 0.2], [d / 2, 0.14, -w / 2], [-d / 2, 0.14, -w / 2], 'paint').quad([-d / 2 + 0.3, h, w / 2 - 0.2], [-d / 2, h, w / 2 - 0.2], [-d / 2, 0.14, w / 2], [d / 2, 0.14, w / 2], 'paint')
    .quad([-d / 2, h, w / 2 - 0.2], [-d / 2, h, -w / 2 + 0.2], [-d / 2 + 0.3, h, -w / 2 + 0.2], [-d / 2 + 0.3, h, w / 2 - 0.2], 'steel').box(-d / 2, 0, -w / 2, d / 2, 0.14, w / 2, { all: 'paint', top: null, under: 'black' }),
  'noodle-boiler': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.12, w / 2, { all: 'paint', front: 'vents', top: 'boil-top' }).box(-d / 2, h - 0.12, -w / 2, -d / 2 + 0.05, h, w / 2, { all: 'paint' }).box(0.05, h - 0.12, -0.2, 0.3, h - 0.09, -0.17, { all: 'black' }).box(0.05, h - 0.12, 0.14, 0.3, h - 0.09, 0.17, { all: 'black' }),
  fryer: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.18, w / 2, { all: 'paint', front: 'cupboard', top: 'fry-top' }).box(-d / 2, h - 0.18, -w / 2, -d / 2 + 0.08, h, w / 2, { all: 'paint' }).box(0.1, h - 0.18, -0.14, 0.36, h - 0.14, -0.1, { all: 'black' }),
  griddle: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.18, w / 2, { all: 'paint', front: 'steel-under', top: 'plate-top' }).box(-d / 2, h - 0.18, -w / 2, -d / 2 + 0.03, h, w / 2, { all: 'paint' }).box(0.1, h - 0.18, 0.2, 0.32, h - 0.16, 0.28, { all: 'steel' }),
  'deck-oven': cupboard('ovens', 'paint'),
  'steel-table': steelUnit('cook-top'),
  'sink-steel': (s, w, d, h) => steelUnit('sinks-top')(s, w, d, 0.9, 0).box(-d / 2, 0.9, -w / 2, -d / 2 + 0.03, 1.1, w / 2, { all: 'paint' }).box(-d / 2 + 0.05, 0.9, -0.02, -d / 2 + 0.09, h, 0.02, { all: 'steel' }).box(-d / 2 + 0.05, h - 0.04, -0.02, 0.05, h, 0.02, { all: 'steel' }),
  'fridge-steel': cupboard('fridge-doors', 'paint'),
  dishwasher: cupboard('dish-front', 'paint'),
  'dish-shelf': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'crockery', back: null, top: 'crockery' }),
  mixer: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.12, w / 2, { all: 'paint' }).box(-d / 2, 0.12, -0.14, -0.05, h, 0.14, { all: 'paint' }).box(-0.05, h - 0.32, -0.14, d / 2, h - 0.02, 0.14, { all: 'paint' }).round(0.12, 0, 0.42, 0.84, 0.13, 0.2, 9, 'steel', 'pale').round(0.12, 0, 0.84, h - 0.32, 0.03, 0.03, 5, 'steel', null),
  'bread-rack': (s, w, d, h) => s.box(-d / 2 + 0.03, 0.1, -w / 2 + 0.03, d / 2 - 0.03, h - 0.03, w / 2 - 0.03, { all: 'black', front: 'loaves', back: 'loaves', ends: 'loaves', top: 'bread-top' }).legs(d, w, h, 0.03, 'steel', 0),
  'stock-pot': (s, w, _, h) => s.round(0, 0, 0, h - 0.04, w / 2 - 0.04, w / 2 - 0.04, 9, 'paint').round(0, 0, h - 0.04, h, w / 2 - 0.02, 0.05, 9, 'paint').box(-0.02, h * 0.6, -w / 2, 0.02, h * 0.66, w / 2, { all: 'black' }),
};

export const WORK_MODELS: Record<keyof typeof WORK_PIECES, Build> = {
  'desk-office': (s, w, d, h) => s.box(-d / 2, h - 0.03, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-d / 2 + 0.04, 0.05, -w / 2 + 0.03, d / 2 - 0.05, h - 0.03, -w / 2 + 0.44, { all: 'white', front: 'drawers-small', top: null }).box(-d / 2 + 0.04, 0, w / 2 - 0.08, d / 2 - 0.05, h - 0.03, w / 2 - 0.04, { all: 'steel', top: null }).box(-d / 2 + 0.03, 0.3, -w / 2 + 0.44, -d / 2 + 0.05, h - 0.03, w / 2 - 0.08, { all: 'white' }),
  'desk-front': (s, w, d, h) => counter(s, d - 0.24, -w / 2, w / 2, 0.76, 'panels', 'pale').box(d / 2 - 0.24, 0, -w / 2, d / 2 - 0.02, h - 0.04, w / 2, { all: 'paint', front: 'panels', back: 'white', top: null }).box(d / 2 - 0.3, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'oak' }).box(-0.2, 0.76, -0.4, -0.14, 1.08, 0.02, { all: 'black', back: 'monitor', front: 'black' }).box(-0.15, 0.76, 0.3, 0.05, 0.8, 0.58, { all: 'white' }),
  'filing-cabinet': cupboard('files-front', 'paint'),
  copier: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.1, w / 2, { all: 'paint', front: 'copy' }).box(-d / 2, h - 0.1, -w / 2, d / 2 - 0.1, h, w / 2, { all: 'paint' }).box(-0.12, h - 0.35, w / 2 - 0.02, 0.14, h - 0.33, w / 2, { all: 'white' }),
  'water-cooler': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.92, w / 2, { all: 'paint' }).round(0, 0, 0.92, h - 0.04, 0.12, 0.13, 8, 'jug', null).round(0, 0, h - 0.04, h, 0.13, 0.08, 8, 'jug').box(d / 2 - 0.02, 0.62, -0.08, d / 2, 0.68, -0.03, { all: 'red' }).box(d / 2 - 0.02, 0.62, 0.03, d / 2, 0.68, 0.08, { all: 'sky' }),
  whiteboard: board('scribbles'),
  'table-meeting': (s, w, d, h) => s.box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-0.25, 0, -w / 2 + 0.4, 0.25, h - 0.04, -w / 2 + 0.46, { all: 'iron', top: null }).box(-0.25, 0, w / 2 - 0.46, 0.25, h - 0.04, w / 2 - 0.4, { all: 'iron', top: null }),
  divider: (s, w, d, h) => s.box(-d / 2, 0.06, -w / 2, d / 2, h, w / 2, { all: 'cloth', ends: 'steel', top: 'steel' }).box(-0.14, 0, -w / 2 + 0.06, 0.14, 0.03, -w / 2 + 0.12, { all: 'steel' }).box(-0.14, 0, w / 2 - 0.12, 0.14, 0.03, w / 2 - 0.06, { all: 'steel' }),
  locker: cupboard('lockers', 'paint'),
  'bench-locker': (s, w, d, h) => s.box(-d / 2, h - 0.05, -w / 2, -0.02, h, w / 2, { all: 'paint' }).box(0.02, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-d / 2 + 0.04, 0, -w / 2 + 0.14, d / 2 - 0.04, h - 0.05, -w / 2 + 0.19, { all: 'steel' }).box(-d / 2 + 0.04, 0, w / 2 - 0.19, d / 2 - 0.04, h - 0.05, w / 2 - 0.14, { all: 'steel' }),
  'chairs-row': (s, w, d, h) => {
    for (let i = 0; i < 4; i++) {
      const z = -w / 2 + 0.02 + i * 0.5;
      s.box(-d / 2 + 0.12, 0.4, z, d / 2, 0.45, z + 0.46, { all: 'paint' }).quad([-d / 2, h, z + 0.46], [-d / 2, h, z], [-d / 2 + 0.14, 0.45, z], [-d / 2 + 0.14, 0.45, z + 0.46], 'paint').quad([-d / 2, h, z], [-d / 2, h, z + 0.46], [-d / 2 + 0.13, 0.45, z + 0.46], [-d / 2 + 0.13, 0.45, z], 'paint');
    }
    s.box(-0.04, 0.34, -w / 2 + 0.05, 0.02, 0.4, w / 2 - 0.05, { all: 'iron' });
    for (const z of [-1, 1]) s.box(-0.03, 0.04, z * 0.6 - 0.03, 0.01, 0.34, z * 0.6 + 0.03, { all: 'iron' }).box(-d / 2 + 0.08, 0, z * 0.6 - 0.03, d / 2 - 0.05, 0.04, z * 0.6 + 0.03, { all: 'iron' });
    return s;
  },
  urinal: (s, w, d, h) => s.box(-d / 2, 0.06, -w / 2, -d / 2 + 0.1, h - 0.1, w / 2, { all: 'white' }).box(-d / 2, 0, -w / 2 + 0.03, d / 2, 0.24, w / 2 - 0.03, { all: 'white', top: 'top-basin' }).box(-d / 2, h - 0.1, -0.03, -d / 2 + 0.05, h, 0.03, { all: 'steel' }),
  stall: (s, w, d, h) => s.box(-d / 2, 0.15, -w / 2, d / 2, h, w / 2, { all: 'paint', under: 'paint' }).box(-d / 2, 0, w / 2 - 0.05, d / 2, 0.15, w / 2, { all: 'steel', top: null }),
  'screen-info': board('info-screen'),
  'map-wall': board('streets'),

  couch: (s, w, d, h) => s.box(-d / 2, h - 0.2, -w / 2, d / 2, h - 0.08, w / 2, { all: 'cloth' }).box(-d / 2, h - 0.08, -w / 2, -d / 2 + 0.45, h, w / 2, { all: 'white' }).box(-d / 2 + 0.45, h - 0.08, -0.22, d / 2, h - 0.07, 0.22, { all: 'white' }).legs(d, w, h - 0.2, 0.04, 'steel', 0.05).box(-d / 2 + 0.1, 0.2, -w / 2 + 0.06, d / 2 - 0.1, 0.23, w / 2 - 0.06, { all: 'steel' }),
  'medicine-cupboard': cupboard('remedies', 'paint'),
  'dentist-chair': (s, w, d, h) => {
    s.box(-0.3, 0, -0.18, 0.4, 0.12, 0.18, { all: 'white' }).box(-0.06, 0.12, -0.1, 0.16, 0.42, 0.1, { all: 'white', top: null }).box(-0.2, 0.42, -0.28, 0.45, 0.56, 0.28, { all: 'cloth' });
    s.quad([-d / 2 + 0.12, 0.98, 0.26], [-d / 2 + 0.12, 0.98, -0.26], [-0.2, 0.56, -0.26], [-0.2, 0.56, 0.26], 'cloth').quad([-d / 2 + 0.06, 0.9, -0.26], [-d / 2 + 0.06, 0.9, 0.26], [-0.22, 0.44, 0.26], [-0.22, 0.44, -0.26], 'cloth').box(0.45, 0.36, -0.24, d / 2, 0.44, 0.24, { all: 'cloth' });
    return s.round(-0.3, w / 2 - 0.08, 0, h - 0.06, 0.035, 0.03, 6, 'steel').box(-0.33, h - 0.08, -0.12, -0.27, h - 0.04, w / 2 - 0.05, { all: 'steel' }).round(-0.3, -0.12, h - 0.14, h - 0.03, 0.13, 0.08, 8, 'steel', 'steel').round(-0.3, -0.12, h - 0.17, h - 0.14, 0.1, 0.1, 8, 'glow', null).box(0.1, 0.84, w / 2 - 0.36, 0.42, 0.87, w / 2 - 0.02, { all: 'steel', top: 'steel-tray' });
  },
  'trolley-steel': (s, w, d, h) => {
    for (const y of [0.16, h - 0.1]) s.box(-d / 2, y, -w / 2, d / 2, y + 0.03, w / 2, { all: 'paint', top: 'steel-tray' });
    return wheels(s.legs(d, w, h - 0.02, 0.025, 'steel', 0), d, w, 0.04).box(-0.08, h - 0.07, 0.08, 0.02, h, 0.16, { all: 'sky' }).box(-0.12, 0.19, -0.2, 0.1, 0.34, 0.12, { all: 'white' });
  },
  'eye-chart': board('sight'),
  scales: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.08, w / 2, { all: 'paint', top: 'rubber' }).box(-d / 2, 0.08, -0.03, -d / 2 + 0.06, h - 0.12, 0.03, { all: 'steel' }).box(-d / 2, h - 0.12, -w / 2, -d / 2 + 0.1, h, w / 2, { all: 'paint', front: 'dial' }),
};
