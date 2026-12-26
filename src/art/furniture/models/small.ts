import type { SMALL_PIECES } from '../../../content/pieces/small.ts';
import type { PictureId } from '../pictures.ts';
import { type Build, cupboard } from './kit.ts';
import { wheels } from './shop.ts';
import { sheet } from './ward.ts';

/** A boat on two trestles, wide in its middle, with benches across. */
const boat: Build = (s, w, d, h) => {
  for (const x of [-1, 1]) s.box(x * d * 0.27 - 0.05, 0, -w / 2 + 0.16, x * d * 0.27 + 0.05, 0.62, w / 2 - 0.16, { all: 'oak', front: null, back: null }).box(x * d * 0.27 - 0.05, 0.56, -w / 2 + 0.1, x * d * 0.27 + 0.05, 0.62, w / 2 - 0.1, { all: 'oak' });
  // The hull, from the stern to a point at the bow.
  const [low, half] = [0.62, w / 2];
  const line = [[-d / 2, half * 0.72], [-d * 0.1, half], [d * 0.25, half * 0.82], [d / 2, 0.02]] as const;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[a, p], [b, q]] = [line[i] as readonly [number, number], line[i + 1] as readonly [number, number]];
    for (const side of [1, -1]) sheet(s, side > 0 ? [a, h, p] : [b, h, -q], side > 0 ? [b, h, q] : [a, h, -p], side > 0 ? [b, low + 0.1, q * 0.5] : [a, low + 0.1, -p * 0.5], side > 0 ? [a, low + 0.1, p * 0.5] : [b, low + 0.1, -q * 0.5], 'boat-side');
    s.quad([a, low + 0.14, p * 0.55], [a, low + 0.14, -p * 0.55], [b, low + 0.14, -q * 0.55], [b, low + 0.14, q * 0.55], 'wood');
  }
  sheet(s, [-d / 2, h, half * 0.72], [-d / 2, h, -half * 0.72], [-d / 2, low + 0.1, -half * 0.36], [-d / 2, low + 0.1, half * 0.36], 'boat-side');
  for (const x of [-0.28, 0.08]) s.box(x * d - 0.12, h - 0.2, -half * 0.86, x * d + 0.12, h - 0.15, half * 0.86, { all: 'oak' });
  return s;
};

export const SMALL_MODELS: Record<keyof typeof SMALL_PIECES, Build> = {
  mower: (s, w, d, h) => {
    wheels(s, 0.62, w, 0.1).box(-0.3, 0.12, -w / 2 + 0.05, 0.36, 0.3, w / 2 - 0.05, { all: 'paint' }).box(-0.12, 0.3, -0.13, 0.16, 0.5, 0.13, { all: 'black', top: 'grille' });
    for (const z of [-1, 1]) s.quad([-d / 2, h, z * 0.2 + 0.02], [-d / 2, h, z * 0.2 - 0.02], [-0.24, 0.3, z * 0.2 - 0.02], [-0.24, 0.3, z * 0.2 + 0.02], 'steel').quad([-d / 2, h, z * 0.2 - 0.02], [-d / 2, h, z * 0.2 + 0.02], [-0.24, 0.3, z * 0.2 + 0.02], [-0.24, 0.3, z * 0.2 - 0.02], 'steel');
    return s.box(-d / 2 - 0.0, h - 0.04, -0.24, -d / 2 + 0.05, h, 0.24, { all: 'black' });
  },
  wheelbarrow: (s, w, d, h) => {
    s.quad([-0.3, h, w / 2], [-0.3, h, -w / 2], [-0.16, 0.36, -w / 2 + 0.12], [-0.16, 0.36, w / 2 - 0.12], 'paint').quad([0.42, h - 0.04, -w / 2], [0.42, h - 0.04, w / 2], [0.22, 0.36, w / 2 - 0.12], [0.22, 0.36, -w / 2 + 0.12], 'paint');
    for (const z of [-1, 1]) sheet(s, [-0.3, h, z * w / 2], [0.42, h - 0.04, z * w / 2], [0.22, 0.36, z * (w / 2 - 0.12)], [-0.16, 0.36, z * (w / 2 - 0.12)], 'paint').box(-d / 2, 0.4, z * 0.24 - 0.02, 0.1, 0.44, z * 0.24 + 0.02, { all: 'oak' }).box(-0.22, 0, z * 0.22 - 0.02, -0.18, 0.4, z * 0.22 + 0.02, { all: 'iron' });
    return s.box(-0.16, 0.36, -w / 2 + 0.12, 0.22, 0.38, w / 2 - 0.12, { all: 'paint', top: 'soil' }).box(0.34, 0, -0.05, d / 2, 0.33, 0.05, { all: 'black' });
  },
  'pots-stacked': (s, _, __, h) => s.round(0, -0.14, 0, 0.3, 0.12, 0.16, 8, 'paint', 'soil').round(0, -0.14, 0.24, h, 0.12, 0.16, 8, 'paint', 'soil').round(0.02, 0.16, 0, 0.26, 0.1, 0.13, 8, 'paint', 'soil').round(0.02, 0.16, 0.2, 0.42, 0.1, 0.13, 8, 'paint', 'soil'),
  'shelf-garden': cupboard('garden-shelf', 'paint'),
  sledge: (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.04) - 0.03, d / 2, h, z * (w / 2 - 0.04) + 0.03, { all: 'paint', front: 'steel' });
    for (let y = 0.16; y < h - 0.1; y += 0.22) s.box(-d / 2 + 0.02, y, -w / 2, -d / 2 + 0.06, y + 0.14, w / 2, { all: 'paint' });
    return s;
  },
  'counter-kiosk': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.96, w / 2, { all: 'paint', front: 'kiosk-sweets-row', top: 'white' }).box(-0.06, 0.96, w / 2 - 0.56, 0.2, h, w / 2 - 0.1, { all: 'black', back: 'till-keys' }).box(-0.2, 0.96, -w / 2 + 0.1, 0.24, 1.18, -0.1, { all: 'crate', top: 'kiosk-sweets-row' }),
  'rack-papers': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.12, w / 2, { all: 'paint' }).quad([-d / 2 + 0.04, h, w / 2], [-d / 2 + 0.04, h, -w / 2], [d / 2, 0.12, -w / 2], [d / 2, 0.12, w / 2], 'papers-rack', true);
    return s.quad([-d / 2, h, -w / 2], [-d / 2, h, w / 2], [-d / 2, 0, w / 2], [-d / 2, 0, -w / 2], 'paint');
  },
  'board-key': cupboard('keys-hung', 'paint'),
  transformer: (s, w, d, h) => {
    s.box(-d / 2 + 0.1, 0.12, -w / 2 + 0.1, d / 2 - 0.1, h - 0.4, w / 2 - 0.1, { all: 'paint', front: 'fins-cooling', back: 'fins-cooling' }).box(-d / 2, 0, -w / 2, d / 2, 0.12, w / 2, { all: 'black' });
    for (const z of [-0.5, 0, 0.5]) s.round(0, z, h - 0.4, h, 0.09, 0.05, 6, 'brown', 'steel');
    return s;
  },
  'pump-large': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.14, w / 2, { all: 'black' }).box(-0.26, 0.14, 0.02, 0.26, 0.74, w / 2 - 0.08, { all: 'paint', ends: 'grille' }).round(0, -0.42, 0.14, 0.86, 0.34, 0.34, 9, 'paint', 'steel');
    return s.round(0, -0.42, 0.86, h, 0.1, 0.1, 7, 'steel').box(-0.05, 0.4, -0.1, 0.05, 0.5, 0.06, { all: 'steel' });
  },
  boat,
  'boat-short': boat,
  'rack-oars': cupboard('oars-stood', 'paint'),
  'vests-life': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-0.02, 0, z * (w / 2 - 0.02) - 0.02, 0.02, h, z * (w / 2 - 0.02) + 0.02, { all: 'paint' }).box(-d / 2, 0, z * (w / 2 - 0.02) - 0.02, d / 2, 0.04, z * (w / 2 - 0.02) + 0.02, { all: 'paint' });
    for (const x of [-0.05, 0.05]) sheet(s, [x, h, w / 2], [x, h, -w / 2], [x, h - 1.5, -w / 2], [x, h - 1.5, w / 2], 'vests-row', true);
    return s;
  },
  sandbags: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h * 0.5, w / 2, { all: 'bags-sand' }).box(-d / 2 + 0.1, h * 0.5, -w / 2 + 0.12, d / 2 - 0.1, h, w / 2 - 0.12, { all: 'bags-sand' }),
  'bunk-iron': (s, w, d, h) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.03) - 0.03, 0, z * (w / 2 - 0.03) - 0.03, x * (d / 2 - 0.03) + 0.03, h, z * (w / 2 - 0.03) + 0.03, { all: 'paint' });
    for (const y of [0.36, 1.2]) s.box(-d / 2 + 0.03, y, -w / 2 + 0.03, d / 2 - 0.03, y + 0.05, w / 2 - 0.03, { all: 'paint' }).box(-d / 2 + 0.05, y + 0.05, -w / 2 + 0.05, d / 2 - 0.05, y + 0.17, w / 2 - 0.05, { all: 'pale' });
    return s;
  },
  'figure-cage': (s, w, d, h, f) => s.quad([d / 2, h, w / 2], [d / 2, h, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], `figure-${f % 10}` as PictureId, true),
  'shelf-jars': cupboard('jars-shelf', 'paint'),
  'rack-bottles': cupboard('bottles-laid', 'paint'),
  'boiler-large': (s, w, d, h) => s.box(-d / 2 + 0.24, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'boiler-face' }).box(-d / 2, h - 0.5, -0.14, -d / 2 + 0.24, h - 0.22, 0.14, { all: 'steel' }).box(-d / 2, 0.3, -0.3, -d / 2 + 0.24, 0.42, -0.18, { all: 'red' }),
  'tank-heating': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-d / 2 + 0.06, 0, z * w * 0.34 - 0.06, d / 2 - 0.06, 0.2, z * w * 0.34 + 0.06, { all: 'black' });
    return s.box(-d / 2, 0.2, -w / 2, d / 2, h - 0.08, w / 2, { all: 'paint', front: 'panels' }).box(-0.1, h - 0.08, -0.4, 0.1, h, -0.2, { all: 'steel' });
  },
  'generator-large': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.2, w / 2, { all: 'paint', front: 'generator-side', back: 'generator-side', ends: 'grille' }).round(0, w / 2 - 0.4, h - 0.2, h, 0.1, 0.1, 7, 'iron', 'black'),
  'bar-home': (s, w, d, h) => s.box(-d / 2 + 0.06, 0, -w / 2 + 0.05, d / 2 - 0.1, h - 0.05, w / 2 - 0.05, { all: 'paint', front: 'back-bar-small' }).box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'paint' }),
  'railway-toy': (s, w, d, h) => {
    s.box(-d / 2, 0.72, -w / 2, d / 2, 0.8, w / 2, { all: 'oak', top: 'rails-toy' }).legs(d, w, 0.72, 0.07, 'oak');
    return s.box(-0.12, 0.8, -0.14, 0.12, 0.96, 0.14, { all: 'red', top: 'brown' }).box(0.14, 0.8, 0.24, 0.34, h, 0.42, { all: 'white', top: 'brown' }).box(-0.5, 0.8, -0.3, -0.42, 0.9, 0.1, { all: 'black' });
  },
};
