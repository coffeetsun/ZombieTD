import type { TERMINAL_PIECES } from '../../../content/pieces/terminal.ts';
import type { PictureId } from '../pictures.ts';
import type { V } from '../shape.ts';
import { type Build, cupboard } from './kit.ts';
import { board, wheels } from './shop.ts';
import { sheet } from './ward.ts';

const FIGURES: readonly PictureId[] = ['figure-0', 'figure-1', 'figure-2', 'figure-3', 'figure-4', 'figure-5', 'figure-6', 'figure-7', 'figure-8', 'figure-9'];

export const TERMINAL_MODELS: Record<keyof typeof TERMINAL_PIECES, Build> = {
  'gate-ticket': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, h - 0.08, w / 2, { all: 'steel', ends: 'gate-side', front: null, back: null }).box(-d / 2, h - 0.08, -w / 2, d / 2, h, w / 2, { all: 'black', top: 'gate-top' });
    return s.quad([d / 2, h - 0.08, w / 2], [d / 2, h - 0.08, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], 'gate-end', true).quad([-d / 2, h - 0.08, -w / 2], [-d / 2, h - 0.08, w / 2], [-d / 2, 0, w / 2], [-d / 2, 0, -w / 2], 'gate-end', true);
  },
  'fence-glass': (s, w, d, h) => {
    for (const z of [-1, 0, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.025) - 0.025, d / 2, h, z * (w / 2 - 0.025) + 0.025, { all: 'steel' });
    s.box(-d / 2, h - 0.06, -w / 2, d / 2, h, w / 2, { all: 'paint' });
    return sheet(s, [0, h - 0.06, w / 2 - 0.05], [0, h - 0.06, -w / 2 + 0.05], [0, 0.1, -w / 2 + 0.05], [0, 0.1, w / 2 - 0.05], 'pane');
  },
  'machine-ticket': cupboard('tickets-face', 'paint'),
  'machine-topup': cupboard('topup-face', 'paint'),
  'counter-tickets': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 1, w / 2, { all: 'paint', front: 'panels', top: 'top-stone' });
    for (const z of [-1, 1]) s.box(0, 1, z * (w / 2 - 0.03) - 0.03, 0.06, h, z * (w / 2 - 0.03) + 0.03, { all: 'steel' });
    s.box(0, h - 0.24, -w / 2, 0.08, h, w / 2, { all: 'paint' });
    sheet(s, [0.03, h - 0.24, w / 2 - 0.06], [0.03, h - 0.24, -w / 2 + 0.06], [0.03, 1.06, -w / 2 + 0.06], [0.03, 1.06, w / 2 - 0.06], 'speak-glass', true);
    return s.box(-0.3, 1, 0.1, -0.24, 1.34, 0.56, { all: 'black', back: 'monitor' }).box(-0.3, 1, -0.5, -0.06, 1.12, -0.2, { all: 'black', top: 'till-keys' });
  },
  'board-departures': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-0.02, h - 0.02, z * w * 0.36 - 0.02, 0.02, h, z * w * 0.36 + 0.02, { all: 'iron' });
    return s.box(-d / 2, 0, -w / 2, d / 2, h - 0.02, w / 2, { all: 'black', front: 'departures', back: 'departures', under: 'black' });
  },
  'board-platform': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'platform-way', back: 'platform-way', under: 'black' }),
  'clock-hall': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'clock-large', back: 'clock-large', under: 'paint' }),
  'map-lines': board('lines-map'),
  'lockers-coin': cupboard('coin-lockers', 'paint'),
  'bench-station': (s, w, d, h) => {
    for (const z of [-0.72, 0, 0.72]) s.box(-0.2, 0, z - 0.03, 0.2, 0.4, z + 0.03, { all: 'iron' }).box(-0.14, 0.62, z - 0.02, 0.22, 0.66, z + 0.02, { all: 'steel' }).box(0.18, 0.44, z - 0.02, 0.22, 0.62, z + 0.02, { all: 'steel' });
    return s.box(-d / 2 + 0.06, 0.4, -w / 2, d / 2, 0.45, w / 2, { all: 'paint', top: 'slats', under: 'iron' }).box(-d / 2, 0.45, -w / 2, -d / 2 + 0.05, h, w / 2, { all: 'paint', front: 'slats', back: 'slats' });
  },
  'desk-info': (s, w, _, h) => {
    s.round(0, 0, 0, h - 0.06, w / 2 - 0.06, w / 2 - 0.06, 12, 'panels', 'black').round(0, 0, h - 0.06, h, w / 2, w / 2, 12, 'white', 'top-stone');
    return s.box(-0.3, h - 0.02, -0.26, 0.3, h, 0.26, { all: 'black' });
  },
  'stairs-closed': (s, w, d, h) => {
    const [x0, x1, z] = [-d / 2, d / 2, w / 2 - 0.12];
    // A picture of steps that go down into the dark.
    s.quad([x0 + 0.1, 0.014, z], [x0 + 0.1, 0.014, -z], [x0 + 2.2, 0.014, -z], [x0 + 2.2, 0.014, z], 'steps-dark', true).quad([x0 + 2.2, 0.014, z], [x0 + 2.2, 0.014, -z], [x1 - 0.1, 0.014, -z], [x1 - 0.1, 0.014, z], 'steps-down', true);
    // Rails around it, and a chain where one would go in.
    for (const side of [-1, 1]) {
      s.box(x0, h - 0.06, side * (w / 2 - 0.03) - 0.03, x1, h, side * (w / 2 - 0.03) + 0.03, { all: 'paint' }).box(x0, 0, side * (w / 2 - 0.03) - 0.02, x1, 0.08, side * (w / 2 - 0.03) + 0.02, { all: 'paint' });
      for (let k = 0; k < 3; k++) {
        const [a, b] = [x0 + (d * k) / 3, x0 + (d * (k + 1)) / 3];
        const [p, q, r, t]: [V, V, V, V] = [[a + 0.05, h - 0.06, side * (w / 2 - 0.03)], [b, h - 0.06, side * (w / 2 - 0.03)], [b, 0.08, side * (w / 2 - 0.03)], [a + 0.05, 0.08, side * (w / 2 - 0.03)]];
        sheet(s, p, q, r, t, 'pane');
        s.box(a, 0, side * (w / 2 - 0.03) - 0.03, a + 0.05, h, side * (w / 2 - 0.03) + 0.03, { all: 'steel' });
      }
    }
    s.box(x0, 0, -w / 2, x0 + 0.05, h, w / 2, { all: 'paint', front: 'pane', back: 'pane' });
    for (const side of [-1, 1]) s.box(x1 - 0.06, 0, side * (w / 2 - 0.03) - 0.03, x1, h, side * (w / 2 - 0.03) + 0.03, { all: 'steel' });
    return sheet(s, [x1 - 0.03, 0.86, w / 2 - 0.06], [x1 - 0.03, 0.86, -w / 2 + 0.06], [x1 - 0.03, 0.5, -w / 2 + 0.06], [x1 - 0.03, 0.5, w / 2 - 0.06], 'chain', true);
  },
  'post-bay': (s, w, d, h, f) => s.box(-0.03, 0, -0.03, 0.03, h - 0.5, 0.03, { all: 'steel' }).box(-0.14, 0, -0.14, 0.09, 0.03, 0.14, { all: 'iron' }).box(-d / 2, h - 0.5, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'bay-bus' }).box(d / 2 - 0.004, h - 0.42, -w / 2 + 0.06, d / 2, h - 0.1, -w / 2 + 0.24, { all: 'white', front: FIGURES[f + 1] as PictureId }),
  'desk-control': (s, w, d, h) => {
    s.box(-d / 2, 0.7, -w / 2, d / 2, 0.75, w / 2, { all: 'paint', top: 'white' }).legs(d, w, 0.7, 0.08, 'iron').box(-0.05, 0.75, -w / 2 + 0.1, d / 2 - 0.1, 0.82, w / 2 - 0.1, { all: 'black', top: 'switches' });
    for (const z of [-0.8, 0, 0.8]) s.box(-0.3, 0.88, z - 0.36, -0.24, h, z + 0.36, { all: 'black', front: 'track-screen' }).box(-0.34, 0.75, z - 0.05, -0.28, 0.9, z + 0.05, { all: 'iron' });
    return s;
  },
  'shelf-lost': cupboard('lost-things', 'paint'),

  'bay-lines': (s, w, d) => {
    const y = 0.012;
    for (const z of [-1, 1]) s.quad([-d / 2, y, z * (w / 2 - 0.05) + 0.05], [-d / 2, y, z * (w / 2 - 0.05) - 0.05], [0, y, z * (w / 2 - 0.05) - 0.05], [0, y, z * (w / 2 - 0.05) + 0.05], 'paint-line', true).quad([0, y, z * (w / 2 - 0.05) + 0.05], [0, y, z * (w / 2 - 0.05) - 0.05], [d / 2, y, z * (w / 2 - 0.05) - 0.05], [d / 2, y, z * (w / 2 - 0.05) + 0.05], 'paint-line', true);
    return s;
  },
  'figure-floor': (s, w, d, _, f) => s.flat(d, w, 0.014, FIGURES[f] as PictureId),
  'arrow-lane': (s, w, d) => s.flat(d, w, 0.012, 'arrow'),
  'column-deck': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.95, w / 2, { all: 'hazard-tall', top: null }).box(-d / 2, 0.95, -w / 2, d / 2, h, w / 2, { all: 'concrete' }),
  'lamp-tube': (s, w, d, h) => s.box(-d / 2, 0.03, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-0.05, 0, -w / 2 + 0.05, 0.05, 0.03, w / 2 - 0.05, { all: 'glow', under: 'glow' }),
  'booth-park': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 1, w / 2, { all: 'paint', top: null }).box(-d / 2, 2.12, -w / 2, d / 2, h, w / 2, { all: 'paint', under: 'white' });
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.04) - 0.04, 1, z * (w / 2 - 0.04) - 0.04, x * (d / 2 - 0.04) + 0.04, 2.12, z * (w / 2 - 0.04) + 0.04, { all: 'steel', top: null });
    for (const x of [-1, 1]) sheet(s, [x * (d / 2 - 0.04), 2.12, w / 2 - 0.08], [x * (d / 2 - 0.04), 2.12, -w / 2 + 0.08], [x * (d / 2 - 0.04), 1, -w / 2 + 0.08], [x * (d / 2 - 0.04), 1, w / 2 - 0.08], 'pane');
    for (const z of [-1, 1]) sheet(s, [-d / 2 + 0.08, 2.12, z * (w / 2 - 0.04)], [d / 2 - 0.08, 2.12, z * (w / 2 - 0.04)], [d / 2 - 0.08, 1, z * (w / 2 - 0.04)], [-d / 2 + 0.08, 1, z * (w / 2 - 0.04)], 'pane');
    return s.box(-0.1, 0.9, -0.4, 0.4, 0.96, 0.4, { all: 'white', top: 'papers' }).box(0.05, 0.96, -0.2, 0.1, 1.26, 0.2, { all: 'black' });
  },
  'barrier-up': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 1, w / 2, { all: 'paint', front: 'knobs-panel' }).box(-0.04, 0.8, -0.06, 0.04, h, 0.06, { all: 'white', front: 'pole-stripes', back: 'pole-stripes' }),
  'ramp-car': (s, w, d, h) => {
    // A slab that rises to one side, with a low wall along both of its edges.
    const n = 5;
    for (let i = 0; i < n; i++) {
      const [z0, z1] = [w / 2 - (w * i) / n, w / 2 - (w * (i + 1)) / n];
      const [y0, y1] = [((h - 0.5) * i) / n, ((h - 0.5) * (i + 1)) / n];
      s.quad([-d / 2 + 0.16, y1, z1], [d / 2 - 0.16, y1, z1], [d / 2 - 0.16, y0, z0], [-d / 2 + 0.16, y0, z0], 'ramp-top', true);
      for (const x of [-1, 1]) {
        const [a, b] = [x * (d / 2), x * (d / 2 - 0.16)];
        if (x > 0) s.quad([a, y0 + 0.5, z0], [a, y1 + 0.5, z1], [a, 0, z1], [a, 0, z0], 'concrete').quad([b, y1 + 0.5, z1], [b, y0 + 0.5, z0], [b, y0, z0], [b, y1, z1], 'concrete').quad([b, y0 + 0.5, z0], [b, y1 + 0.5, z1], [a, y1 + 0.5, z1], [a, y0 + 0.5, z0], 'paint');
        else s.quad([a, y1 + 0.5, z1], [a, y0 + 0.5, z0], [a, 0, z0], [a, 0, z1], 'concrete').quad([b, y0 + 0.5, z0], [b, y1 + 0.5, z1], [b, y1, z1], [b, y0, z0], 'concrete').quad([a, y0 + 0.5, z0], [a, y1 + 0.5, z1], [b, y1 + 0.5, z1], [b, y0 + 0.5, z0], 'paint');
      }
    }
    return s.box(-d / 2, 0, -w / 2, d / 2, h - 0.5, -w / 2 + 0.02, { all: 'concrete', top: null });
  },
  'ramp-end': (s, w, d, h) => {
    const n = 4;
    for (let i = 0; i < n; i++) {
      const [z0, z1] = [w / 2 - 0.2 - ((w - 0.4) * i) / n, w / 2 - 0.2 - ((w - 0.4) * (i + 1)) / n];
      s.quad([-d / 2 + 0.2, 0.014, z0], [-d / 2 + 0.2, 0.014, z1], [d / 2 - 0.2, 0.014, z1], [d / 2 - 0.2, 0.014, z0], i === 0 ? 'ramp-top' : 'tarmac', i === 0);
    }
    for (const x of [-1, 1]) for (let i = 0; i < 4; i++) s.box(Math.min(x * (d / 2), x * (d / 2 - 0.18)), 0, -w / 2 + (w * i) / 4, Math.max(x * (d / 2), x * (d / 2 - 0.18)), h, -w / 2 + (w * (i + 1)) / 4, { all: 'concrete', top: 'paint', ends: null });
    s.box(-d / 2 + 0.18, 0, -w / 2, d / 2 - 0.18, h, -w / 2 + 0.18, { all: 'concrete', top: 'paint' });
    return s.box(-d / 2, 0, w / 2 - 0.02, d / 2, 0.012, w / 2, { all: 'paint' });
  },
  'machine-pay': cupboard('pay-face', 'paint'),
  sweeper: (s, w, d, h) => {
    wheels(s, d - 0.3, w, 0.13).box(-d / 2 + 0.1, 0.18, -w / 2 + 0.06, 0.2, 0.86, w / 2 - 0.06, { all: 'paint', back: 'grille' }).box(0.2, 0.18, -w / 2 + 0.06, d / 2 - 0.2, 0.42, w / 2 - 0.06, { all: 'paint' });
    s.box(-0.4, 0.86, -0.26, 0.1, 0.98, 0.26, { all: 'black' }).box(-0.48, 0.98, -0.26, -0.38, h, 0.26, { all: 'black' }).box(0.42, 0.42, -0.04, 0.5, 0.98, 0.04, { all: 'iron' }).round(0.44, 0, 0.98, 1.02, 0.18, 0.18, 8, 'black');
    for (const z of [-1, 1]) s.round(d / 2 - 0.26, z * 0.3, 0.01, 0.12, 0.25, 0.2, 9, 'straw');
    return s;
  },
  'post-charge': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.06, h, w / 2, { all: 'paint', front: 'charge-face' }).box(d / 2 - 0.06, 0.5, w / 2 - 0.16, d / 2, 0.94, w / 2 - 0.08, { all: 'black' }),
  'mirror-dome': (s, w, d, h) => s.box(-d / 2, h / 2 - 0.04, -0.04, 0, h / 2 + 0.04, 0.04, { all: 'iron' }).quad([0.08, h, w / 2 - 0.06], [0.08, h, -w / 2 + 0.06], [d / 2, 0, -w / 2 + 0.06], [d / 2, 0, w / 2 - 0.06], 'dome', true).quad([0.07, h, -w / 2 + 0.06], [0.07, h, w / 2 - 0.06], [d / 2 - 0.01, 0, w / 2 - 0.06], [d / 2 - 0.01, 0, -w / 2 + 0.06], 'paint'),
};
