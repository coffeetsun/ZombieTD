import type { PUBLIC_PIECES } from '../../../content/pieces/public.ts';
import type { PictureId } from '../pictures.ts';
import type { Shape } from '../shape.ts';
import { type Build, cupboard, table } from './kit.ts';
import { sheet } from './ward.ts';

const pew: Build = (s, w, d, h) => {
  for (const z of [-1, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.03) - 0.03, d / 2 - 0.04, 0.62, z * (w / 2 - 0.03) + 0.03, { all: 'wood' }).box(-d / 2, 0.62, z * (w / 2 - 0.03) - 0.03, -d / 2 + 0.08, h, z * (w / 2 - 0.03) + 0.03, { all: 'wood' });
  return s.box(-d / 2 + 0.06, 0.4, -w / 2 + 0.06, d / 2, 0.45, w / 2 - 0.06, { all: 'wood' }).box(-d / 2, 0.14, -w / 2 + 0.06, -d / 2 + 0.05, h - 0.04, w / 2 - 0.06, { all: 'wood', back: 'pew-back' });
};
/** A thing on a stone or behind glass. */
const SHOWN: readonly PictureId[] = ['show-pot', 'show-mask', 'show-ship'];
const PAINTED: readonly PictureId[] = ['art-hills', 'art-sea', 'art-dusk', 'art-squares'];
const PORTRAITS: readonly PictureId[] = ['art-person', 'art-flowers', 'art-person'];
const framed = (list: readonly PictureId[]): Build => (s, w, d, h, f) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: list[f % list.length] as PictureId, back: null });
/** Seats side by side that tip up. */
const seats: Build = (s, w, d, h) => {
  const n = 4;
  const each = w / n;
  for (let i = 0; i < n; i++) {
    const z = -w / 2 + each * i;
    s.box(-d / 2, 0.42, z + 0.03, -d / 2 + 0.1, h, z + each - 0.03, { all: 'paint', front: 'seat-tip', back: 'black' }).box(-d / 2 + 0.1, 0.36, z + 0.05, d / 2 - 0.04, 0.46, z + each - 0.05, { all: 'paint' });
  }
  for (let i = 0; i <= n; i++) s.box(-d / 2, 0, -w / 2 + each * i - 0.025, d / 2 - 0.08, 0.62, -w / 2 + each * i + 0.025, { all: 'black', top: 'wood' });
  return s;
};
/** Boards on a frame, and curtains drawn to both sides of what is behind. `back` is what one sees there. */
const stage = (back: PictureId, high: number): Build => (s, w, d, h) => {
  s.box(-d / 2, 0, -w / 2, d / 2, high, w / 2, { all: 'black', front: 'wood', top: null });
  const n = Math.max(1, Math.round(w / 2.9));
  for (let i = 0; i < n; i++) {
    const [a, b] = [w / 2 - (w * i) / n, w / 2 - (w * (i + 1)) / n];
    s.quad([-d / 2, high + 0.002, a], [-d / 2, high + 0.002, b], [d / 2, high + 0.002, b], [d / 2, high + 0.002, a], 'boards-stage', true);
    s.quad([-d / 2 + 0.12, h - 0.1, a], [-d / 2 + 0.12, h - 0.1, b], [-d / 2 + 0.12, high, b], [-d / 2 + 0.12, high, a], back, true);
  }
  s.box(-d / 2, high, -w / 2, -d / 2 + 0.1, h, w / 2, { all: 'black', front: null });
  for (const side of [-1, 1]) {
    const [a, b] = [side * (w / 2), side * (w / 2 - w * 0.13)];
    s.box(d * 0.12, high, Math.min(a, b), d * 0.12 + 0.18, h, Math.max(a, b), { all: 'curtain-stage' });
  }
  return s.box(d * 0.12 - 0.02, h - 0.42, -w / 2, d * 0.12 + 0.2, h, w / 2, { all: 'curtain-stage', top: 'black' });
};
const flames = (s: Shape, x: number, y: number, w: number): Shape => sheet(s, [x, y + 0.44, w / 2], [x, y + 0.44, -w / 2], [x, y, -w / 2], [x, y, w / 2], 'candles-lit', true);
const onStone: Build = (s, w, d, h, f) => {
  s.box(-d / 2, 0, -w / 2, d / 2, 1, w / 2, { all: 'paint' }).box(-d / 2 + 0.02, 0.62, w / 2, d / 2, 0.62, w / 2, { all: 'paint' });
  return s.cross(1, h, 0.36, SHOWN[f % SHOWN.length] as PictureId);
};

export const PUBLIC_MODELS: Record<keyof typeof PUBLIC_PIECES, Build> = {
  pew,
  'pew-short': pew,
  'table-altar': (s, w, d) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.98, w / 2, { all: 'paint', front: 'cloth-altar', back: 'cloth-altar', top: 'white' });
    for (const z of [-0.7, 0.7]) s.box(-0.04, 0.98, z - 0.04, 0.04, 1.3, z + 0.04, { all: 'white' }).box(-0.02, 1.3, z - 0.02, 0.02, 1.42, z + 0.02, { all: 'glow' });
    return s.box(-0.16, 0.98, -0.22, 0.16, 1.02, 0.22, { all: 'black', top: 'papers' });
  },
  'cross-wall': (s, w, d, h) => s.box(-d / 2, 0, -0.07, d / 2, h, 0.07, { all: 'paint' }).box(-d / 2 + 0.005, h * 0.62, -w / 2, d / 2 + 0.005, h * 0.62 + 0.14, w / 2, { all: 'paint' }),
  'panels-altar': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'panels-tall' }),
  font: (s, w, _, h) => s.round(0, 0, 0, 0.16, w / 2 - 0.08, w / 2 - 0.12, 8, 'paint').round(0, 0, 0.16, 0.66, 0.15, 0.18, 8, 'paint').round(0, 0, 0.66, h, w / 2 - 0.12, w / 2, 8, 'paint', 'water'),
  'stand-candles': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.04, w / 2, { all: 'iron' }).box(-0.03, 0.04, -0.03, 0.03, 0.84, 0.03, { all: 'paint' }).box(-d / 2, 0.84, -w / 2, d / 2, 0.88, w / 2, { all: 'paint' });
    return flames(flames(s, -0.09, h - 0.44, w - 0.04), 0.1, 0.88 - 0.02, w - 0.04);
  },
  organ: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, -d / 2 + 0.5, h, w / 2, { all: 'paint', front: 'organ-pipes' }).box(-d / 2 + 0.5, 0, -w / 2 + 0.16, 0.12, 0.78, w / 2 - 0.16, { all: 'paint' }).box(-0.08, 0.78, -w / 2 + 0.2, 0.24, 0.92, w / 2 - 0.2, { all: 'paint', top: 'keys-organ' });
    return s.box(d / 2 - 0.3, 0.46, -0.45, d / 2, 0.52, 0.45, { all: 'wood' }).box(d / 2 - 0.28, 0, -0.42, d / 2 - 0.02, 0.46, -0.36, { all: 'wood' }).box(d / 2 - 0.28, 0, 0.36, d / 2 - 0.02, 0.46, 0.42, { all: 'wood' });
  },
  ark: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.05, h - 0.1, w / 2, { all: 'paint', front: 'ark-front' }).box(-d / 2, h - 0.1, -w / 2 - 0.02, d / 2, h, w / 2 + 0.02, { all: 'paint' }),
  'desk-reading': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.16, w / 2, { all: 'paint' }).box(-0.3, 0.16, -w / 2 + 0.2, 0.3, 1, w / 2 - 0.2, { all: 'paint', front: 'panels', back: 'panels' });
    return s.quad([-0.34, 1, w / 2 - 0.16], [-0.34, 1, -w / 2 + 0.16], [0.34, h, -w / 2 + 0.16], [0.34, h, w / 2 - 0.16], 'cloth-altar').box(-0.3, 1, -w / 2 + 0.2, 0.32, 1.02, w / 2 - 0.2, { all: 'paint' });
  },
  niche: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'niche-front' }),
  'steps-pulpit': (s, w, d, h) => {
    const n = 6;
    for (let i = 0; i < n; i++) s.box(-d / 2, 0, -w / 2 + 0.06, d / 2 - (d * i) / n, 0.2 * (i + 1), w / 2 - 0.06, { all: 'paint', back: null, ends: 'panels' });
    for (const z of [-1, 1]) s.box(-d / 2, 1.2, z * (w / 2 - 0.03) - 0.03, -d / 2 + 0.44, h, z * (w / 2 - 0.03) + 0.03, { all: 'paint', ends: 'panels' });
    return s.box(-d / 2, h, -w / 2, -d / 2 + 0.44, h + 0.001, w / 2, { all: 'paint' }).box(-d / 2, 1.2, -w / 2 + 0.06, -d / 2 + 0.05, h, w / 2 - 0.06, { all: 'paint' });
  },
  'rug-prayer': (s, w, d) => s.flat(d, w, 0.014, 'rug-arch'),
  'taps-row': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, -d / 2 + 0.16, h, w / 2, { all: 'paint', front: 'taps-wall' }).box(-d / 2 + 0.16, 0, -w / 2, 0.02, 0.14, w / 2, { all: 'paint', top: 'water' });
    for (const z of [-0.6, 0, 0.6]) s.box(0.1, 0, z - 0.17, d / 2, 0.38, z + 0.17, { all: 'paint', top: 'white' });
    return s;
  },
  'altar-temple': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.1, h - 0.16, w / 2, { all: 'paint', front: 'altar-gold' }).box(-d / 2, h - 0.16, -w / 2 - 0.04, d / 2, h, w / 2 + 0.04, { all: 'paint', front: 'golden' }),
  'table-offerings': (s, w, d) => {
    table('paint')(s, w, d, 0.8, 0);
    s.quad([d / 2 + 0.004, 0.8, w / 2], [d / 2 + 0.004, 0.8, -w / 2], [d / 2 + 0.004, 0.5, -w / 2], [d / 2 + 0.004, 0.5, w / 2], 'cloth-altar');
    return sheet(s, [0, 1.12, w / 2 - 0.08], [0, 1.12, -w / 2 + 0.08], [0, 0.8, -w / 2 + 0.08], [0, 0.8, w / 2 - 0.08], 'offerings', true);
  },
  'cushion-kneel': (s, w, _, h) => s.round(0, 0, 0, h, w / 2 - 0.02, w / 2 - 0.05, 8, 'paint', 'cushion-round'),
  'bell-bowl': (s, w, _, h) => s.box(-0.26, 0, -0.26, 0.26, 0.4, 0.26, { all: 'oak' }).round(0, 0, 0.4, 0.5, 0.29, 0.26, 8, 'red').round(0, 0, 0.5, h, w / 2 - 0.12, w / 2 - 0.02, 10, 'paint', 'black'),
  'burner-incense': (s, w, _, h) => {
    for (const [x, z] of [[-0.2, -0.2], [-0.2, 0.2], [0.24, 0]] as const) s.box(x - 0.05, 0, z - 0.05, x + 0.05, 0.34, z + 0.05, { all: 'paint' });
    return s.round(0, 0, 0.3, 0.72, w / 2 - 0.12, w / 2, 9, 'paint', 'soil').cross(0.72, h, 0.22, 'incense-smoke');
  },
  'house-shrine': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.62, w / 2, { all: 'stone' }).box(-d / 2 + 0.08, 0.62, -w / 2 + 0.16, d / 2 - 0.16, 1.5, w / 2 - 0.16, { all: 'wood', front: 'shrine-doors' });
    // A roof that slopes to the front and to the back.
    s.quad([0, h, w / 2], [0, h, -w / 2], [d / 2, 1.46, -w / 2], [d / 2, 1.46, w / 2], 'brown').quad([0, h, -w / 2], [0, h, w / 2], [-d / 2, 1.46, w / 2], [-d / 2, 1.46, -w / 2], 'brown');
    return s.box(-0.05, h - 0.06, -w / 2 - 0.02, 0.05, h, w / 2 + 0.02, { all: 'golden' });
  },
  'box-offerings': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'grate-offer' }),
  'stack-books': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'stack-face', back: 'stack-face', ends: 'stack-end' }),
  'bin-picture-books': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.1, w / 2, { all: 'paint', top: 'books-faces' }),
  'case-show': (s, w, d, h, f) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.82, w / 2, { all: 'paint', top: 'cloth' });
    s.cross(0.83, h - 0.04, 0.38, SHOWN[(f + 1) % SHOWN.length] as PictureId);
    for (const x of [-1, 1]) sheet(s, [x * (d / 2 - 0.02), h - 0.04, w / 2], [x * (d / 2 - 0.02), h - 0.04, -w / 2], [x * (d / 2 - 0.02), 0.82, -w / 2], [x * (d / 2 - 0.02), 0.82, w / 2], 'pane');
    for (const z of [-1, 1]) sheet(s, [-d / 2, h - 0.04, z * (w / 2 - 0.02)], [d / 2, h - 0.04, z * (w / 2 - 0.02)], [d / 2, 0.82, z * (w / 2 - 0.02)], [-d / 2, 0.82, z * (w / 2 - 0.02)], 'pane');
    for (const z of [-1, 1]) for (const x of [-1, 1]) s.box(x * (d / 2 - 0.02) - 0.02, 0.82, z * (w / 2 - 0.02) - 0.02, x * (d / 2 - 0.02) + 0.02, h, z * (w / 2 - 0.02) + 0.02, { all: 'black' });
    return s.box(-d / 2, h - 0.04, -w / 2, -d / 2 + 0.05, h, w / 2, { all: 'black' }).box(d / 2 - 0.05, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'black' }).box(-d / 2, h - 0.04, -w / 2, d / 2, h, -w / 2 + 0.05, { all: 'black' }).box(-d / 2, h - 0.04, w / 2 - 0.05, d / 2, h, w / 2, { all: 'black' });
  },
  'case-coins': (s, w, d, h) => s.box(-d / 2, 0.7, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'coins-laid' }).legs(d, w, 0.7, 0.06, 'paint'),
  'plinth-vase': onStone,
  'plinth-stone': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.42, w / 2, { all: 'black' }).round(0, 0, 0.42, 1.1, 0.3, 0.2, 7, 'paint').round(0.05, 0.06, 1.1, 1.62, 0.2, 0.42, 7, 'paint').round(-0.05, 0.02, 1.62, h, 0.42, 0.1, 7, 'paint'),
  'bones-beast': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.16, w / 2, { all: 'black', top: 'soil' });
    for (const x of [-0.18, 0.18]) sheet(s, [x, h, w / 2], [x, h, 0], [x, 0.16, 0], [x, 0.16, w / 2], 'beast-tail', true), sheet(s, [x, h, 0], [x, h, -w / 2], [x, 0.16, -w / 2], [x, 0.16, 0], 'beast-head', true);
    return s;
  },
  'painting-large': framed(PAINTED),
  'painting-tall': framed(PORTRAITS),
  'post-label': (s, w, d, h) => s.box(-0.02, 0, -0.02, 0.02, h - 0.14, 0.02, { all: 'paint' }).box(-0.14, 0, -0.14, 0.14, 0.02, 0.14, { all: 'paint' }).quad([-d / 2, h, w / 2], [-d / 2, h, -w / 2], [d / 2, h - 0.16, -w / 2], [d / 2, h - 0.16, w / 2], 'label', true),
  'crate-art': cupboard('crate-side', 'paint'),
  'seats-row': seats,
  'stage-wide': stage('curtain-stage', 0.8),
  'stage-small': stage('curtain-stage', 0.5),
  'screen-film': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.5, w / 2, { all: 'black' });
    const n = 3;
    for (let i = 0; i < n; i++) {
      const [a, b] = [w / 2 - 0.4 - ((w - 0.8) * i) / n, w / 2 - 0.4 - ((w - 0.8) * (i + 1)) / n];
      s.quad([0, h - 0.2, a], [0, h - 0.2, b], [0, 0.7, b], [0, 0.7, a], 'white', true);
    }
    for (const side of [-1, 1]) s.box(0.02, 0.5, side > 0 ? w / 2 - 0.5 : -w / 2, 0.2, h, side > 0 ? w / 2 : -w / 2 + 0.5, { all: 'curtain-stage' });
    return s.box(-0.08, 0.5, -w / 2, -0.02, h, w / 2, { all: 'black' });
  },
  projector: (s, w, d, h) => {
    s.box(-0.3, 0, -0.2, 0.3, 0.9, 0.2, { all: 'black' }).box(-d / 2, 0.9, -w / 2 + 0.1, d / 2 - 0.24, 1.36, w / 2 - 0.1, { all: 'paint', ends: 'knobs-panel' }).box(d / 2 - 0.24, 1.02, -0.1, d / 2, 1.22, 0.1, { all: 'black', front: 'glow' });
    return s.box(-0.2, 1.36, -0.05, 0.3, h, 0.05, { all: 'black' });
  },
  'mirror-bulbs': (s, w, d, h) => {
    table('paint')(s, w, d, 0.76, 0);
    return s.box(-d / 2, 0.76, -w / 2 + 0.02, -d / 2 + 0.06, h, w / 2 - 0.02, { all: 'paint', front: 'mirror-lamps' }).box(-0.05, 0.76, 0.2, 0.06, 0.86, 0.5, { all: 'red' });
  },
  scenery: (s, w, d, h) => {
    for (const [x, off] of [[-d / 2 + 0.03, 0], [0, -0.12], [d / 2 - 0.05, 0.1]] as const) s.box(x - 0.02, 0, -w / 2 + Math.max(0, off), x + 0.02, h - Math.abs(off), w / 2 + Math.min(0, off), { all: 'paint', front: 'flat-trees' });
    return s;
  },
  trunk: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint' });
    for (const z of [-0.3, 0.3]) s.box(-d / 2 - 0.004, 0, z - 0.03, d / 2 + 0.004, h + 0.004, z + 0.03, { all: 'brown' });
    return s;
  },
  'stand-rows': (s, w, d) => {
    for (let i = 0; i < 3; i++) s.box(-d / 2, 0, -w / 2, d / 2 - i * 0.55, 0.3 + i * 0.34, w / 2, { all: 'iron', top: 'black', back: null }).box(d / 2 - i * 0.55 - 0.34, 0.3 + i * 0.34, -w / 2 + 0.03, d / 2 - i * 0.55 - 0.02, 0.4 + i * 0.34 + (i === 2 ? 0.22 : 0), w / 2 - 0.03, { all: 'paint' });
    return s;
  },
  'bench-judge': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2 - 0.4, 0.4, w / 2, { all: 'paint' });
    for (const side of [0, 1]) s.box(d / 2 - 0.4, 0, side === 0 ? 0 : -w / 2, d / 2, 1.24, side === 0 ? w / 2 : 0, { all: 'paint', front: 'judge-front', top: 'wood' });
    for (const z of [-1.4, 0, 1.4]) s.box(-0.42, 0.4, z - 0.3, -0.32, z === 0 ? h : h - 0.14, z + 0.3, { all: 'red', back: 'wood' }).box(-0.32, 0.78, z - 0.28, 0.04, 0.86, z + 0.28, { all: 'red' });
    return s;
  },
  dock: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.16, w / 2, { all: 'paint' });
    for (const z of [-1, 1]) s.box(-d / 2, 0.16, z * (w / 2 - 0.03) - 0.03, d / 2, h, z * (w / 2 - 0.03) + 0.03, { all: 'paint', ends: 'panels' });
    return s.box(d / 2 - 0.06, 0.16, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'panels', back: 'panels' }).box(-0.3, 0.16, -0.4, 0.02, 0.6, 0.4, { all: 'wood' });
  },
  'desk-council': (s, w, d, h) => {
    s.box(-d / 2, 0.7, -w / 2, d / 2, 0.75, w / 2, { all: 'wood' }).box(d / 2 - 0.05, 0.08, -w / 2, d / 2 - 0.01, 0.7, w / 2, { all: 'wood', front: 'pew-back' });
    for (const z of [-0.45, 0.45]) s.box(0.06, 0.75, z - 0.02, 0.1, h, z + 0.02, { all: 'black' }).box(-0.16, 0.75, z - 0.14, 0.02, 0.762, z + 0.14, { all: 'white', top: 'papers' });
    return s.legs(d, w, 0.7, 0.05, 'wood');
  },
  'counter-civic': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 1, w / 2, { all: 'paint', front: 'panels', top: 'top-stone' });
    sheet(s, [0.06, h, w / 2 - 0.06], [0.06, h, -w / 2 + 0.06], [0.06, 1, -w / 2 + 0.06], [0.06, 1, w / 2 - 0.06], 'counter-glass', true);
    for (const z of [-1, 1]) s.box(0.03, 1, z * (w / 2 - 0.03) - 0.03, 0.09, h, z * (w / 2 - 0.03) + 0.03, { all: 'steel' });
    return s.box(-0.3, 1, -0.5, -0.24, 1.34, -0.06, { all: 'black', back: 'monitor' });
  },
  'table-fold': (s, w, d, h) => {
    s.box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint', under: null });
    for (const z of [-1, 1]) s.box(-0.03, 0.04, z * w * 0.36 - 0.02, 0.03, h - 0.04, z * w * 0.36 + 0.02, { all: 'iron' }).box(-d / 2 + 0.08, 0, z * w * 0.36 - 0.02, d / 2 - 0.08, 0.04, z * w * 0.36 + 0.02, { all: 'iron' });
    return s;
  },
  'mats-rolled': (s, w, d, h) => {
    for (const [x, y] of [[-0.15, 0], [0.15, 0], [0, 0.3], [0, 0.6]] as const) s.box(x - 0.14, y, -w / 2, x + 0.14, y + 0.29, w / 2, { all: 'cloth', ends: 'cushions' });
    return s.box(-d / 2, 0, -0.03, d / 2, h * 0.02, 0.03, { all: 'black' });
  },
};
