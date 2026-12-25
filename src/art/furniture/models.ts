import { type PieceId, pieceOf } from '../../content/furniture.ts';
import type { PictureId } from './pictures.ts';
import { type Model, Shape } from './shape.ts';

export type { Model } from './shape.ts';

/** How each piece is built. `s` is empty, `w`, `d` and `h` are the piece's size, and `f` its finish, for the few that have another picture each. */
type Build = (s: Shape, w: number, d: number, h: number, f: number) => Shape;

/** A cupboard with a picture on its front. */
const cupboard = (front: PictureId, sides: PictureId = 'wood', top: PictureId = sides): Build => (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: sides, front, top });

/** A table top on four legs. */
const table = (skin: PictureId = 'wood', thick = 0.05, leg = 0.06): Build => (s, w, d, h) => s.box(-d / 2, h - thick, -w / 2, d / 2, h, w / 2, { all: skin, under: null }).legs(d, w, h - thick, leg, skin);

const chair = (soft: boolean): Build => (s, w, d, h) => {
  const seat = 0.46;
  s.box(-d / 2, seat - 0.05, -w / 2, d / 2, seat, w / 2, { all: soft ? 'cloth' : 'wood' }).legs(d, w, seat - 0.05, 0.04, soft ? 'oak' : 'wood', 0.01);
  if (soft) return s.box(-d / 2, seat, -w / 2, -d / 2 + 0.07, h, w / 2, { all: 'cloth' });
  // Two posts and two boards.
  for (const z of [-1, 1]) s.box(-d / 2, seat, z * (w / 2 - 0.02) - 0.02, -d / 2 + 0.04, h, z * (w / 2 - 0.02) + 0.02, { all: 'wood' });
  return s.box(-d / 2, h - 0.12, -w / 2 + 0.04, -d / 2 + 0.03, h - 0.01, w / 2 - 0.04, { all: 'wood', ends: null }).box(-d / 2, h - 0.27, -w / 2 + 0.04, -d / 2 + 0.03, h - 0.19, w / 2 - 0.04, { all: 'wood', ends: null });
};

const sofa = (arm: number, skin: PictureId = 'cloth'): Build => (s, w, d, h) => {
  const seat = 0.42;
  s.box(-d / 2 + 0.2, 0.06, -w / 2 + arm, d / 2 - 0.02, seat, w / 2 - arm, { all: skin, top: null, ends: null, back: null });
  // Cushions, side by side, and those one leans on.
  const n = Math.max(1, Math.round((w - arm * 2) / 0.68));
  const each = (w - arm * 2) / n;
  for (let i = 0; i < n; i++) {
    const z = -w / 2 + arm + each * i;
    s.box(-d / 2 + 0.22, seat - 0.12, z + 0.01, d / 2, seat + 0.03, z + each - 0.01, { all: skin, top: 'cushions', back: null });
    s.box(-d / 2 + 0.16, seat + 0.03, z + 0.02, -d / 2 + 0.34, h - 0.03, z + each - 0.02, { all: skin, back: null, front: skin });
  }
  s.box(-d / 2, 0.06, -w / 2, -d / 2 + 0.18, h, w / 2, { all: skin });
  for (const z of [-1, 1]) s.box(-d / 2 + 0.18, 0.06, z > 0 ? w / 2 - arm : -w / 2, d / 2, 0.6, z > 0 ? w / 2 : -w / 2 + arm, { all: skin, back: null });
  return s.box(-d / 2 + 0.06, 0, -w / 2 + 0.06, d / 2 - 0.06, 0.06, w / 2 - 0.06, { all: 'black', top: null });
};

const bed = (cover: PictureId, frame: PictureId, head: number, foot = 0): Build => (s, w, d) => {
  const top = 0.5;
  s.box(-d / 2 + 0.05, 0.28, -w / 2 + 0.02, d / 2 - 0.02, top, w / 2 - 0.02, { all: 'cloth', top: cover, back: null });
  s.box(-d / 2 + 0.05, 0.12, -w / 2, d / 2, 0.3, w / 2, { all: frame, top: null, back: null }).legs(d, w, 0.12, 0.07, frame);
  if (head > 0) s.box(-d / 2, 0, -w / 2, -d / 2 + 0.05, head, w / 2, { all: frame });
  if (foot > 0) s.box(d / 2 - 0.04, 0.3, -w / 2, d / 2, foot, w / 2, { all: frame });
  return s;
};

/** A picture on a board that hangs on the wall. */
const hung = (pictures: readonly PictureId[], frame: PictureId = 'oak'): Build => (s, w, d, h, f) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: frame, front: pictures[f % pictures.length] as PictureId, back: null });

/** A worktop with a front under it and something on it. */
const unit = (front: PictureId, top: PictureId = 'top-stone'): Build => (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, h - 0.05, w / 2, { all: 'paint', front, top: null }).box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'white', top });

const pot: Build = (s, w) => s.round(0, 0, 0, w * 0.75, w * 0.32, w * 0.44, 7, 'paint', 'soil');
const machine = (front: PictureId, sides: PictureId = 'paint'): Build => cupboard(front, sides);
const boxes: Build = (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h * 0.5, w / 2, { all: 'crate' }).box(-d / 2 + 0.02, h * 0.5, -w / 2 + 0.06, d / 2 - 0.08, h, w / 2 - 0.02, { all: 'crate' });

const drape: Build = (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.03, h, w / 2, { all: 'curtain' }).box(-d / 2, h - 0.02, -w / 2 - 0.04, d / 2, h, w / 2 + 0.04, { all: 'oak' });

const MODELS: Record<PieceId, Build> = {
  'bed-single': bed('bed-single', 'oak', 0.9),
  'bed-iron': (s, w, d) => {
    s.box(-d / 2 + 0.05, 0.3, -w / 2 + 0.02, d / 2 - 0.05, 0.5, w / 2 - 0.02, { all: 'cloth', top: 'bed-iron', back: null, front: null });
    s.box(-d / 2 + 0.02, 0.24, -w / 2, d / 2 - 0.02, 0.3, w / 2, { all: 'iron', top: null });
    for (const [x, y] of [[-d / 2, 0.95], [d / 2 - 0.04, 0.72]] as const) {
      s.quad([x + 0.02, y, w / 2], [x + 0.02, y, -w / 2], [x + 0.02, y - 0.45, -w / 2], [x + 0.02, y - 0.45, w / 2], 'bars');
      for (const z of [-1, 1]) s.box(x, 0, z * (w / 2 - 0.02) - 0.02, x + 0.04, y, z * (w / 2 - 0.02) + 0.02, { all: 'iron' });
      s.box(x, y - 0.03, -w / 2, x + 0.04, y, w / 2, { all: 'iron' });
    }
    return s;
  },
  'bed-double': bed('bed-double', 'oak', 0.95),
  'bed-low': bed('bed-low', 'pale', 0),
  'bed-bunk': (s, w, d) => {
    for (const y of [0, 0.95]) {
      s.box(-d / 2 + 0.05, y + 0.24, -w / 2 + 0.05, d / 2 - 0.05, y + 0.42, w / 2 - 0.05, { all: 'cloth', top: 'bed-single' });
      s.box(-d / 2, y + 0.16, -w / 2, d / 2, y + 0.26, w / 2, { all: 'oak', top: null, under: y > 0 ? 'oak' : null });
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (d / 2 - 0.04) - 0.04, 0, z * (w / 2 - 0.04) - 0.04, x * (d / 2 - 0.04) + 0.04, 1.65, z * (w / 2 - 0.04) + 0.04, { all: 'oak' });
    for (const x of [-1, 1]) s.box(x * (d / 2 - 0.02) - 0.02, 1.4, -w / 2, x * (d / 2 - 0.02) + 0.02, 1.6, w / 2, { all: 'oak' });
    // A rail along both sides, and rungs up one of them.
    for (const z of [-1, 1]) s.box(-d / 2 + 0.5, 1.48, z * (w / 2 - 0.015) - 0.015, d / 2, 1.56, z * (w / 2 - 0.015) + 0.015, { all: 'oak' });
    for (let i = 1; i < 5; i++) s.box(-d / 2 + 0.08, i * 0.25 + 0.05, w / 2 - 0.03, -d / 2 + 0.48, i * 0.25 + 0.09, w / 2, { all: 'oak' });
    return s;
  },
  cot: (s, w, d, h) => {
    s.box(-d / 2 + 0.03, 0.3, -w / 2 + 0.03, d / 2 - 0.03, 0.5, w / 2 - 0.03, { all: 'white', top: 'cot' });
    for (const z of [-1, 1]) s.quad([-d / 2, h, z * (w / 2 - 0.01)], [d / 2, h, z * (w / 2 - 0.01)], [d / 2, h - 0.7, z * (w / 2 - 0.01)], [-d / 2, h - 0.7, z * (w / 2 - 0.01)], 'bars', true);
    for (const x of [-1, 1]) s.box(x * (d / 2 - 0.02) - 0.02, 0, -w / 2, x * (d / 2 - 0.02) + 0.02, h, w / 2, { all: 'wood' });
    return s;
  },
  futon: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'cloth', top: 'bed-single' }),

  wardrobe: cupboard('wardrobe'),
  'wardrobe-wide': cupboard('wardrobe-wide', 'paint'),
  'wardrobe-old': (s, w, d, h) => s.box(-d / 2, 0, -w / 2 + 0.03, d / 2 - 0.03, h - 0.1, w / 2 - 0.03, { all: 'wood', front: 'wardrobe-old' }).box(-d / 2, h - 0.1, -w / 2, d / 2, h, w / 2, { all: 'wood' }),
  drawers: cupboard('drawers'),
  'drawers-tall': cupboard('drawers-tall', 'paint'),
  bedside: cupboard('drawers-small'),
  bookcase: cupboard('bookcase'),
  'bookcase-low': cupboard('bookcase-low'),
  'shelf-cubes': cupboard('shelf-cubes', 'paint'),
  'shelf-metal': cupboard('shelf-metal', 'paint'),
  cabinet: cupboard('cabinet'),
  sideboard: cupboard('sideboard'),
  'shoe-rack': cupboard('shoe-rack', 'paint'),
  'shoe-cabinet': cupboard('shoe-cabinet', 'paint'),
  'toy-box': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', top: null }).flat(d - 0.06, w - 0.06, h - 0.02, 'soil').box(-0.08, h - 0.08, -0.2, 0.08, h + 0.06, -0.04, { all: 'red' }).box(-0.05, h - 0.08, 0.02, 0.1, h + 0.03, 0.18, { all: 'pale' }),
  boxes,
  box: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'crate' }),
  dresser: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.76, w / 2, { all: 'wood', front: 'dresser' }).box(-d / 2, 0.76, -0.36, -d / 2 + 0.05, h, 0.36, { all: 'wood', front: 'mirror-tall' }).box(-0.02, 0.76, 0.18, 0.06, 0.88, 0.26, { all: 'red' }).box(0, 0.76, 0.3, 0.07, 0.84, 0.37, { all: 'pale' }),
  'coat-stand': (s, w, _, h) => {
    s.round(0, 0, 0, 0.05, 0.2, 0.18, 6, 'oak').round(0, 0, 0.05, h, 0.025, 0.02, 4, 'oak');
    return s.box(-0.16, 0.75, -w / 2, 0.1, 1.6, -0.02, { all: 'cloth' }).box(-0.08, 0.95, 0.02, 0.16, 1.55, w / 2 - 0.02, { all: 'soil' }).round(0, 0, h - 0.08, h, 0.13, 0.08, 6, 'pale');
  },
  'coat-hooks': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.06, h, w / 2, { all: 'cloth', front: 'coats', back: null, top: 'oak' }),
  'letter-boxes': cupboard('letters', 'paint'),
  'tool-bench': (s, w, d) => {
    s.box(-d / 2, 0.82, -w / 2, d / 2, 0.9, w / 2, { all: 'wood' }).legs(d, w, 0.82, 0.08, 'oak').box(-d / 2 + 0.04, 0.2, -w / 2 + 0.05, d / 2 - 0.06, 0.25, w / 2 - 0.05, { all: 'oak' });
    s.box(-d / 2, 0.9, -w / 2, -d / 2 + 0.03, 1.5, w / 2, { all: 'oak', front: 'tools' });
    return s.box(-0.05, 0.9, 0.2, 0.2, 1.05, 0.5, { all: 'red' }).box(-0.1, 0.25, -0.5, 0.2, 0.55, -0.05, { all: 'crate' });
  },
  washer: machine('washer'),
  'washer-tower': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h / 2, w / 2, { all: 'paint', front: 'washer', top: null }).box(-d / 2, h / 2, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'washer' }),
  'laundry-basket': (s, w, _, h) => s.round(0, 0, 0, h - 0.04, w * 0.4, w * 0.48, 8, 'basket', 'cloth').box(-0.1, h - 0.06, -0.14, 0.08, h, 0.1, { all: 'white' }),
  bags: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.05, h * 0.8, 0.02, { all: 'cloth' }).box(-d / 2 + 0.06, 0, 0.03, d / 2, h * 0.6, w / 2, { all: 'pale' }).box(-0.08, h * 0.8, -w / 2 + 0.05, -0.05, h, -0.03, { all: 'black' }),

  'sofa-two': sofa(0.14),
  'sofa-three': sofa(0.16),
  'sofa-old': (s, w, d, h) => sofa(0.22)(s, w, d, h, 0).box(-d / 2 + 0.2, h - 0.02, -0.4, -d / 2 + 0.02, h + 0.005, 0.4, { all: 'white' }),
  ottoman: (s, w, d, h) => s.box(-d / 2, 0.08, -w / 2, d / 2, h, w / 2, { all: 'cloth', top: 'cushions' }).legs(d, w, 0.08, 0.05, 'oak'),
  armchair: sofa(0.15),
  'armchair-wing': (s, w, d, h) => sofa(0.14)(s, w, d, h, 0).box(-d / 2 + 0.18, 0.6, -w / 2, -d / 2 + 0.4, h - 0.04, -w / 2 + 0.09, { all: 'cloth' }).box(-d / 2 + 0.18, 0.6, w / 2 - 0.09, -d / 2 + 0.4, h - 0.04, w / 2, { all: 'cloth' }),
  'rocking-chair': (s, w, d, h) => {
    for (const z of [-1, 1]) s.box(-d / 2, 0, z * (w / 2 - 0.06) - 0.02, d / 2, 0.05, z * (w / 2 - 0.06) + 0.02, { all: 'wood' });
    chair(false)(s, w - 0.08, 0.5, h, 0);
    for (const z of [-1, 1]) s.box(-0.24, 0.64, z * (w / 2 - 0.03) - 0.03, 0.26, 0.68, z * (w / 2 - 0.03) + 0.03, { all: 'wood' }).box(0.2, 0.46, z * (w / 2 - 0.03) - 0.02, 0.24, 0.64, z * (w / 2 - 0.03) + 0.02, { all: 'wood' });
    return s;
  },
  beanbag: (s, w, _, h) => s.round(0, 0, 0, h * 0.45, w * 0.42, w * 0.5, 8, 'cloth', null).round(-0.04, 0, h * 0.45, h * 0.8, w * 0.5, w * 0.34, 8, 'cloth', null).round(-0.08, 0, h * 0.8, h, w * 0.34, w * 0.12, 8, 'cloth'),
  chair: chair(false),
  'chair-soft': chair(true),
  'chair-office': (s, w, d, h) => {
    s.box(-0.24, 0.05, -0.03, 0.24, 0.09, 0.03, { all: 'iron' }).box(-0.03, 0.05, -0.24, 0.03, 0.09, 0.24, { all: 'iron' }).round(0, 0, 0.09, 0.42, 0.03, 0.03, 4, 'steel');
    return s.box(-d / 2 + 0.06, 0.42, -w / 2 + 0.03, d / 2 - 0.02, 0.5, w / 2 - 0.03, { all: 'cloth' }).box(-d / 2, 0.56, -w / 2 + 0.06, -d / 2 + 0.06, h, w / 2 - 0.06, { all: 'cloth' });
  },
  stool: (s, w, d, h) => s.round(0, 0, h - 0.05, h, w / 2, w / 2, 8, 'paint').legs(d, w, h - 0.05, 0.035, 'steel', 0.06),
  bench: (s, w, d, h) => s.box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'wood' }).box(-d / 2 + 0.04, 0, -w / 2 + 0.08, d / 2 - 0.04, h - 0.05, -w / 2 + 0.14, { all: 'wood' }).box(-d / 2 + 0.04, 0, w / 2 - 0.14, d / 2 - 0.04, h - 0.05, w / 2 - 0.08, { all: 'wood' }),
  cushion: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'cloth', top: 'cushions' }),
  'deck-chair': (s, w, d, h) => {
    s.quad([-d / 2, h, w / 2 - 0.04], [-d / 2, h, -w / 2 + 0.04], [0.05, 0.3, -w / 2 + 0.04], [0.05, 0.3, w / 2 - 0.04], 'curtain', true).quad([0.05, 0.3, w / 2 - 0.04], [0.05, 0.3, -w / 2 + 0.04], [d / 2, 0.36, -w / 2 + 0.04], [d / 2, 0.36, w / 2 - 0.04], 'cloth');
    for (const z of [-1, 1]) {
      const [a, b] = [z * (w / 2 - 0.02) - 0.02, z * (w / 2 - 0.02) + 0.02];
      s.box(-0.3, 0, a, -0.26, 0.55, b, { all: 'oak' }).box(d / 2 - 0.1, 0, a, d / 2 - 0.06, 0.36, b, { all: 'oak' }).box(-0.35, 0.52, a, 0.3, 0.56, b, { all: 'oak' }).box(0, 0.28, a, d / 2, 0.32, b, { all: 'oak' });
    }
    return s;
  },

  'table-coffee': table(),
  'table-round-low': (s, w, _, h) => s.round(0, 0, h - 0.05, h, w / 2, w / 2, 10, 'wood').round(0, 0, 0, h - 0.05, 0.14, 0.05, 5, 'wood', null),
  'table-heated': (s, w, d, h) => s.box(-d / 2, 0.02, -w / 2, d / 2, h - 0.05, w / 2, { all: 'cloth', top: null }).box(-d / 2 + 0.08, h - 0.05, -w / 2 + 0.08, d / 2 - 0.08, h, w / 2 - 0.08, { all: 'oak' }),
  'table-four': table(),
  'table-six': table('wood', 0.06, 0.08),
  'table-round': (s, w, _, h) => s.round(0, 0, h - 0.05, h, w / 2, w / 2, 12, 'wood').round(0, 0, 0.05, h - 0.05, 0.05, 0.05, 5, 'wood', null).round(0, 0, 0, 0.05, 0.26, 0.2, 6, 'wood'),
  'table-small': table(),
  'side-table': (s, w, d, h) => table('wood', 0.04, 0.04)(s, w, d, h, 0).box(-d / 2 + 0.05, 0.14, -w / 2 + 0.05, d / 2 - 0.05, 0.17, w / 2 - 0.05, { all: 'wood' }),
  console: (s, w, d, h) => table('wood', 0.05, 0.05)(s, w, d, h, 0).box(-d / 2 + 0.02, h - 0.2, -w / 2 + 0.05, d / 2 - 0.02, h - 0.05, w / 2 - 0.05, { all: 'wood', front: 'board' }),
  desk: (s, w, d, h) => table()(s, w, d, h, 0).box(-d / 2 + 0.06, 0.24, -w / 2 + 0.05, d / 2 - 0.06, h - 0.05, -w / 2 + 0.45, { all: 'wood', front: 'drawers-small' }),
  'desk-wide': (s, w, d, h) => s.box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(-d / 2 + 0.03, 0, -w / 2 + 0.03, d / 2 - 0.03, h - 0.04, -w / 2 + 0.45, { all: 'paint', front: 'drawers-small' }).box(-d / 2 + 0.03, 0, w / 2 - 0.07, d / 2 - 0.03, h - 0.04, w / 2 - 0.03, { all: 'paint' }),
  'sewing-table': (s, w, d) => {
    s.box(-d / 2, 0.7, -w / 2, d / 2, 0.75, w / 2, { all: 'wood' });
    for (const z of [-1, 1]) s.box(-d / 2 + 0.05, 0, z * (w / 2 - 0.05) - 0.03, d / 2 - 0.05, 0.7, z * (w / 2 - 0.05) + 0.03, { all: 'iron' });
    return s.box(-0.09, 0.75, -0.24, 0.07, 0.79, 0.24, { all: 'black' }).box(-0.06, 0.79, -0.24, 0.04, 1, -0.14, { all: 'black' }).box(-0.05, 0.92, -0.14, 0.03, 1, 0.2, { all: 'black' }).box(-0.05, 0.79, 0.14, 0.03, 0.92, 0.2, { all: 'black' }).box(-0.02, 0.75, -0.42, 0.16, 0.8, -0.28, { all: 'red' });
  },
  'ironing-board': (s, w, d, h) => {
    s.box(-d / 2, h - 0.08, -w / 2, d / 2, h - 0.04, w / 2, { all: 'cloth' });
    for (const x of [-0.08, 0.08]) s.box(x - 0.015, 0, -0.35, x + 0.015, h - 0.08, -0.31, { all: 'steel' }).box(x - 0.015, 0, 0.31, x + 0.015, h - 0.08, 0.35, { all: 'steel' });
    return s.box(-0.06, h - 0.04, 0.2, 0.06, h, 0.42, { all: 'steel', top: 'black' });
  },
  trolley: (s, w, d, h) => {
    for (const y of [0.12, 0.45, h - 0.04]) s.box(-d / 2, y, -w / 2, d / 2, y + 0.04, w / 2, { all: 'paint', under: null });
    s.legs(d, w, h - 0.04, 0.03, 'steel', 0);
    return s.round(0.02, -0.1, 0.49, 0.66, 0.07, 0.06, 6, 'red').round(0, 0.12, 0.49, 0.62, 0.08, 0.08, 6, 'steel').box(-0.12, 0.16, -0.18, 0.12, 0.34, 0.14, { all: 'crate' });
  },

  worktop: unit('unit'),
  'sink-unit': (s, w, d, h) => unit('unit-sink', 'top-sink')(s, w, d, h, 0).box(-d / 2 + 0.05, h, 0.12, -d / 2 + 0.08, h + 0.2, 0.15, { all: 'steel' }).box(-d / 2 + 0.05, h + 0.17, 0.12, -d / 2 + 0.24, h + 0.2, 0.15, { all: 'steel' }),
  'sink-small': (s, w, d, h) => unit('unit', 'top-basin')(s, w, d, h, 0).box(-d / 2 + 0.05, h, -0.015, -d / 2 + 0.08, h + 0.18, 0.015, { all: 'steel' }).box(-d / 2 + 0.05, h + 0.15, -0.015, -d / 2 + 0.2, h + 0.18, 0.015, { all: 'steel' }),
  hob: unit('oven', 'top-hob'),
  'gas-stove': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'stove', top: 'top-hob' }).box(-d / 2, h, -w / 2, -d / 2 + 0.03, h + 0.16, w / 2, { all: 'paint' }).round(0.12, 0.12, h, h + 0.13, 0.1, 0.1, 7, 'steel', 'iron'),
  fridge: machine('fridge'),
  'fridge-small': machine('fridge-small'),
  island: (s, w, d, h) => s.box(-d / 2 + 0.04, 0, -w / 2 + 0.05, d / 2 - 0.16, h - 0.05, w / 2 - 0.05, { all: 'paint', back: 'unit-sink', top: null }).box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'white', top: 'top-stone', under: 'white' }),
  'wall-cupboard': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'cupboard', back: null, under: 'paint' }),
  hood: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.12, w / 2, { all: 'paint', under: 'black' }).box(-d / 2, 0.12, -0.14, -d / 2 + 0.26, h, 0.14, { all: 'paint' }),
  microwave: machine('microwave'),
  'rice-cooker': (s, w, _, h) => s.round(0, 0, 0, h - 0.05, w * 0.42, w * 0.5, 7, 'paint', 'white').round(0, 0, h - 0.05, h, w * 0.4, w * 0.16, 7, 'paint'),
  kettle: (s, w, d, h) => s.round(0, 0, 0, h - 0.07, w * 0.42, w * 0.3, 7, 'paint').box(-0.02, h - 0.07, -0.06, 0.02, h, 0.06, { all: 'black' }).box(0.05, 0.06, -0.02, d / 2, 0.14, 0.02, { all: 'paint' }),
  pots: (s, w, _, h) => s.round(0, -0.09, 0, h - 0.03, 0.1, 0.1, 8, 'paint', 'steel').round(0.02, 0.12, 0, h * 0.5, 0.08, 0.08, 8, 'steel', 'iron').box(0, 0.05, -w / 2 - 0.0, 0.03, 0.08, -0.17, { all: 'black' }),
  'dish-rack': (s, w, d) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.05, w / 2, { all: 'paint' });
    for (let i = 0; i < 4; i++) s.box(-0.09, 0.05, -0.16 + i * 0.09, 0.09, 0.22, -0.145 + i * 0.09, { all: i === 2 ? 'water' : 'white' });
    return s;
  },
  bottles: (s, _w, _d, h) => s.round(0, -0.09, 0, h * 0.7, 0.04, 0.035, 5, 'paint').round(0, -0.09, h * 0.7, h, 0.015, 0.015, 4, 'black').round(0.02, 0.01, 0, h * 0.8, 0.035, 0.03, 5, 'red', 'pale').round(-0.01, 0.1, 0, h * 0.6, 0.045, 0.045, 5, 'white', 'red'),
  dishes: (s, _w, _d, h) => s.round(0, -0.08, 0, h, 0.08, 0.12, 8, 'paint', 'white').round(0.02, 0.13, 0, h, 0.04, 0.05, 6, 'white', 'soil'),
  fruit: (s, w) => s.round(0, 0, 0, 0.07, w * 0.25, w * 0.5, 8, 'white', 'soil').round(0.04, 0.03, 0.05, 0.13, 0.05, 0.03, 5, 'paint').round(-0.04, 0.05, 0.05, 0.12, 0.05, 0.03, 5, 'red').round(0, -0.05, 0.05, 0.13, 0.05, 0.03, 5, 'paint'),
  'bin-kitchen': (s, w, _, h) => s.round(0, 0, 0, h - 0.06, w * 0.42, w * 0.46, 8, 'paint', null).round(0, 0, h - 0.06, h, w * 0.48, w * 0.3, 8, 'black'),

  toilet: (s, w, d) => {
    s.box(-d / 2, 0.38, -w / 2, -d / 2 + 0.18, 0.78, w / 2, { all: 'paint' }).box(-d / 2 + 0.06, 0.78, -0.03, -d / 2 + 0.11, 0.8, 0.03, { all: 'steel' });
    return s.box(-d / 2, 0, -0.1, d / 2 - 0.16, 0.34, 0.1, { all: 'paint', top: null }).round(0.1, 0, 0.3, 0.42, 0.14, w / 2, 9, 'paint', 'seat');
  },
  basin: (s, w, d, h) => s.box(-0.09, 0, -0.08, 0.06, h - 0.14, 0.08, { all: 'paint', top: null }).box(-d / 2, h - 0.14, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'top-basin' }).box(-d / 2 + 0.03, h, -0.015, -d / 2 + 0.06, h + 0.1, 0.015, { all: 'steel' }).box(-d / 2 + 0.03, h + 0.08, -0.015, -d / 2 + 0.16, h + 0.1, 0.015, { all: 'steel' }),
  'basin-cabinet': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, h - 0.08, w / 2, { all: 'paint', front: 'unit-sink', top: null }).box(-d / 2, h - 0.08, -w / 2, d / 2, h, w / 2, { all: 'white', top: 'top-basin' }).box(-d / 2 + 0.03, h, -0.015, -d / 2 + 0.06, h + 0.12, 0.015, { all: 'steel' }).box(-d / 2 + 0.03, h + 0.1, -0.015, -d / 2 + 0.17, h + 0.12, 0.015, { all: 'steel' }),
  'basin-small': (s, w, d, h) => s.box(-d / 2, h - 0.14, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'top-basin', under: 'paint' }).box(-0.03, 0.3, -0.02, 0.01, h - 0.14, 0.02, { all: 'steel' }).box(-d / 2 + 0.02, h, -0.015, -d / 2 + 0.05, h + 0.08, 0.015, { all: 'steel' }),
  bath: (s, w, d, h) => {
    // Hollow: four sides, a rim, and the water's place lower down.
    s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', top: null });
    s.flat(d, w, h, 'top-bath');
    return s.box(-0.06, h, -w / 2 + 0.04, 0.06, h + 0.12, -w / 2 + 0.08, { all: 'steel' }).box(-0.015, h + 0.09, -w / 2 + 0.04, 0.015, h + 0.12, -w / 2 + 0.2, { all: 'steel' });
  },
  shower: (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.12, w / 2, { all: 'white', top: 'tray' });
    for (const [x, z] of [[d / 2 - 0.02, w / 2 - 0.02], [d / 2 - 0.02, -w / 2 + 0.02], [-d / 2 + 0.02, w / 2 - 0.02]] as const) s.box(x - 0.02, 0.12, z - 0.02, x + 0.02, h, z + 0.02, { all: 'steel' });
    s.box(d / 2 - 0.04, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'steel' }).box(-d / 2, h - 0.04, w / 2 - 0.04, d / 2, h, w / 2, { all: 'steel' });
    // A curtain drawn half across.
    s.quad([d / 2 - 0.02, h - 0.04, w / 2], [d / 2 - 0.02, h - 0.04, 0.08], [d / 2 - 0.02, 0.16, 0.08], [d / 2 - 0.02, 0.16, w / 2], 'curtain');
    return s.box(-d / 2 + 0.02, 0.9, -0.015, -d / 2 + 0.05, h - 0.02, 0.015, { all: 'steel' }).box(-d / 2 + 0.02, h - 0.06, -0.05, -d / 2 + 0.2, h - 0.03, 0.05, { all: 'steel' });
  },
  mirror: hung(['mirror'], 'steel'),
  'towel-rail': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'cloth', front: 'towels', back: null }),
  heater: hung(['heater'], 'paint'),
  'bath-mat': (s, w, d, h) => s.flat(d, w, h, 'mat'),

  television: (s, w, d, h) => {
    s.box(-d / 2, 0.06, -w / 2, d / 2, 0.42, w / 2, { all: 'wood', front: 'sideboard' }).box(-d / 2 + 0.05, 0, -w / 2 + 0.05, d / 2 - 0.05, 0.06, w / 2 - 0.05, { all: 'black', top: null });
    return s.box(-0.1, 0.42, -0.2, 0.08, 0.45, 0.2, { all: 'black' }).box(-0.03, 0.45, -0.04, 0.01, 0.52, 0.04, { all: 'black' }).box(-0.05, 0.5, -w / 2 + 0.04, 0, h, w / 2 - 0.04, { all: 'black', front: 'screen' });
  },
  'television-old': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.48, w / 2, { all: 'wood', front: 'drawers' }).box(-d / 2 + 0.02, 0.48, -0.34, d / 2 - 0.06, h - 0.02, 0.34, { all: 'black', front: 'screen-old' }),
  computer: (s, w, d, h) => s.box(-d / 2 + 0.02, 0, -0.1, -d / 2 + 0.14, 0.02, 0.1, { all: 'black' }).box(-d / 2 + 0.05, 0.02, -0.02, -d / 2 + 0.08, 0.1, 0.02, { all: 'black' }).box(-d / 2 + 0.05, 0.08, -w / 2, -d / 2 + 0.08, h, w / 2, { all: 'black', front: 'monitor' }).box(0.02, 0, -0.22, 0.16, 0.02, 0.22, { all: 'black', top: 'keys' }),
  radio: machine('radio'),
  'lamp-floor': (s, w, _, h) => s.round(0, 0, 0, 0.04, 0.15, 0.13, 7, 'iron').round(0, 0, 0.04, h - 0.3, 0.018, 0.018, 4, 'iron').round(0, 0, h - 0.3, h, w / 2, w * 0.32, 8, 'shade', 'shade'),
  'lamp-paper': (s, w, _, h) => s.round(0, 0, 0, h * 0.15, w * 0.3, w * 0.45, 7, 'shade', null).round(0, 0, h * 0.15, h * 0.85, w * 0.45, w * 0.45, 7, 'shade', null).round(0, 0, h * 0.85, h, w * 0.45, w * 0.3, 7, 'shade'),
  'lamp-table': (s, w, _, h) => s.round(0, 0, 0, h * 0.5, w * 0.26, w * 0.12, 6, 'pale').round(0, 0, h * 0.48, h, w * 0.5, w * 0.34, 7, 'shade'),

  rug: (s, w, d, h) => s.flat(d, w, h, 'rug'),
  'rug-round': (s, w, d, h) => s.flat(d, w, h, 'rug-round'),
  'rug-long': (s, w, d, h) => s.flat(d, w, h, 'rug-long'),
  doormat: (s, w, d, h) => s.flat(d, w, h, 'mat'),
  curtain: drape,
  'curtain-slim': drape,
  picture: hung(['sea', 'hills', 'shapes', 'flowers']),
  'picture-tall': hung(['sea-tall', 'hills-tall', 'shapes-tall', 'flowers-tall']),
  photos: (s, w, d, h) => s.quad([d / 2, h, w / 2], [d / 2, h, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], 'photos', true),
  poster: (s, w, d, h) => s.quad([d / 2, h, w / 2], [d / 2, h, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], 'poster', true),
  clock: (s, w, d, h) => s.quad([d / 2, h, w / 2], [d / 2, h, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], 'clock', true),
  'air-con': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'vents', back: null, under: 'black' }),
  calendar: hung(['calendar'], 'white'),
  'plant-tall': (s, w, d, h) => pot(s, w * 0.9, d, 0.4, 0).cross(0.28, h, 0.5, 'leaves'),
  plant: (s, w, d, h) => pot(s, w * 0.95, d, 0.3, 0).cross(0.2, h, 0.36, 'spikes').cross(0.2, h * 0.86, 0.3, 'fern', 0.02, 0.02),
  'plant-small': (s, w, d, h) => pot(s, w * 0.8, d, 0.14, 0).cross(0.1, h, 0.15, 'sprig'),
  vase: (s, w, _, h) => s.round(0, 0, 0, 0.1, w * 0.22, w * 0.44, 7, 'paint', null).round(0, 0, 0.1, 0.2, w * 0.44, w * 0.18, 7, 'paint', 'soil').cross(0.16, h, 0.14, 'blooms'),
  books: (s, w, d) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, 0.05, w / 2, { all: 'paint', front: 'white' }).box(-d / 2 + 0.02, 0.05, -w / 2 + 0.03, d / 2 - 0.04, 0.09, w / 2 - 0.05, { all: 'red', front: 'white' }).box(-d / 2 + 0.03, 0.09, -w / 2 + 0.05, d / 2 - 0.02, 0.14, w / 2 - 0.02, { all: 'water', front: 'white' }),
  papers: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h * 0.5, w / 2, { all: 'white', top: 'papers' }),
  toys: (s, w, d, h) => s.flat(d, w, 0.012, 'toys').box(-0.18, 0, -0.2, -0.08, h * 0.8, -0.1, { all: 'red' }).box(0.05, 0, 0.05, 0.15, h, 0.15, { all: 'paint' }).box(0.1, 0, -0.16, 0.18, h * 0.6, -0.08, { all: 'water' }),
  'toy-bear': (s, _w, _d, h) => s.round(0, 0, 0, h * 0.55, 0.11, 0.09, 6, 'cloth').round(0, 0, h * 0.5, h * 0.9, 0.1, 0.08, 6, 'cloth').box(-0.03, h * 0.86, -0.1, 0.03, h, -0.04, { all: 'cloth' }).box(-0.03, h * 0.86, 0.04, 0.03, h, 0.1, { all: 'cloth' }).box(0.04, 0, -0.13, 0.13, 0.08, -0.03, { all: 'cloth' }).box(0.04, 0, 0.03, 0.13, 0.08, 0.13, { all: 'cloth' }).box(0.08, h * 0.6, -0.02, 0.11, h * 0.7, 0.02, { all: 'black' }),
  shoes: (s, _w, d, h) => {
    for (const [z, x] of [[-0.18, 0], [-0.07, 0.02], [0.08, -0.02], [0.19, 0.03]] as const) s.box(x - d / 2 + 0.03, 0, z - 0.045, x + d / 2 - 0.03, h * 0.6, z + 0.045, { all: z > 0 ? 'soil' : 'paint' }).box(x - d / 2 + 0.03, h * 0.6, z - 0.04, x - 0.01, h, z + 0.04, { all: z > 0 ? 'soil' : 'paint', top: 'black' });
    return s;
  },
  clothes: (s, w, d, h) => s.flat(d, w, 0.02, 'clothes').box(-0.1, 0, -0.12, 0.1, h, 0.06, { all: 'cloth' }).box(-0.02, 0, 0.02, 0.16, h * 0.7, 0.2, { all: 'white' }),
  'book-pile': (s, w, d, h) => {
    const skins: PictureId[] = ['paint', 'water', 'pale', 'red', 'paint', 'soil'];
    skins.forEach((all, i) => {
      const [y, off] = [(h * i) / 6, ((i * 7) % 5) * 0.012 - 0.024];
      s.box(-d / 2 + 0.03, y, -w / 2 + 0.05 + off, d / 2 - 0.03 + off / 2, y + h / 6, w / 2 - 0.05 + off, { all, front: i % 2 ? 'white' : all });
    });
    return s;
  },
  // Two frames that lean together, with washing over them.
  'clothes-horse': (s, w, d, h) => {
    for (const x of [-1, 1]) s.quad([x * 0.05, h, w / 2], [x * 0.05, h, -w / 2], [(x * d) / 2, 0.02, -w / 2], [(x * d) / 2, 0.02, w / 2], 'hung', true);
    return s;
  },
  bicycle: (s, w, _, h) => s.quad([0, h, w / 2], [0, h, -w / 2], [0, 0, -w / 2], [0, 0, w / 2], 'bicycle', true).box(-0.22, h - 0.08, -w / 2 + 0.42, 0.22, h - 0.05, -w / 2 + 0.46, { all: 'black' }).box(-0.08, h - 0.2, 0.18, 0.08, h - 0.14, 0.42, { all: 'black' }),
  'bin-paper': (s, w, _, h) => s.round(0, 0, 0, h, w * 0.36, w * 0.48, 7, 'paint', 'white'),
  'umbrella-stand': (s, w, _, h) => s.round(0, 0, 0, 0.45, w * 0.4, w * 0.46, 7, 'iron', 'black').round(0.02, 0.03, 0.4, h, 0.05, 0.015, 5, 'paint').round(-0.03, -0.04, 0.4, h - 0.08, 0.05, 0.015, 5, 'soil'),
  fan: (s, w, d, h) => s.round(0, 0, 0, 0.04, 0.18, 0.16, 7, 'paint').round(0, 0, 0.04, h - 0.4, 0.02, 0.02, 4, 'paint').box(-0.1, h - 0.27, -0.06, 0.02, h - 0.15, 0.06, { all: 'paint' }).quad([d / 2 - 0.1, h, w / 2], [d / 2 - 0.1, h, -w / 2], [d / 2 - 0.1, h - w, -w / 2], [d / 2 - 0.1, h - w, w / 2], 'grille', true),
  radiator: (s, w, d, h) => s.box(-d / 2, 0.1, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'ribs' }).box(-0.03, 0, -w / 2 + 0.05, 0.02, 0.1, -w / 2 + 0.09, { all: 'steel' }),
  guitar: (s, w, d, h) => s.quad([-d / 2 + 0.04, h, w / 2], [-d / 2 + 0.04, h, -w / 2], [d / 2 - 0.08, 0.05, -w / 2], [d / 2 - 0.08, 0.05, w / 2], 'guitar', true).box(-0.02, 0, -0.14, d / 2, 0.04, -0.1, { all: 'iron' }).box(-0.02, 0, 0.1, d / 2, 0.04, 0.14, { all: 'iron' }),
  piano: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, 0, h, w / 2, { all: 'wood' }).box(0, 0.6, -w / 2, d / 2, 0.72, w / 2, { all: 'wood', top: 'wood' }).box(0.02, 0.72, -w / 2 + 0.08, d / 2 - 0.04, 0.74, w / 2 - 0.08, { all: 'white', top: 'white' }).quad([0.03, 0.745, w / 2 - 0.08], [0.03, 0.745, -w / 2 + 0.08], [d / 2 - 0.04, 0.745, -w / 2 + 0.08], [d / 2 - 0.04, 0.745, w / 2 - 0.08], 'keyboard', true).box(d / 2 - 0.1, 0, -w / 2, d / 2 - 0.02, 0.6, -w / 2 + 0.08, { all: 'wood' }).box(d / 2 - 0.1, 0, w / 2 - 0.08, d / 2 - 0.02, 0.6, w / 2, { all: 'wood' }).box(0, 0.86, -0.25, 0.03, 1.1, 0.25, { all: 'white', front: 'papers' }),
  'fish-tank': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.7, w / 2, { all: 'wood', front: 'drawers' }).box(-d / 2 + 0.02, 0.7, -w / 2 + 0.02, d / 2 - 0.02, h - 0.05, w / 2 - 0.02, { all: 'tank', top: null }).box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'black' }),
  shrine: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.68, w / 2, { all: 'wood', front: 'drawers' }).box(-d / 2, 0.68, -w / 2 + 0.02, d / 2 - 0.12, h, w / 2 - 0.02, { all: 'wood', front: 'shrine' }).round(d / 2 - 0.06, 0.12, 0.68, 0.76, 0.04, 0.05, 6, 'iron', 'soil').round(d / 2 - 0.06, -0.14, 0.68, 0.74, 0.05, 0.06, 6, 'white', 'red'),
  'exercise-bike': (s, w, d, h) => s.box(-0.25, 0, -w / 2 + 0.05, -0.18, 0.05, w / 2 - 0.05, { all: 'iron' }).box(d / 2 - 0.2, 0, -w / 2 + 0.05, d / 2 - 0.13, 0.05, w / 2 - 0.05, { all: 'iron' }).box(-0.25, 0.03, -0.03, d / 2 - 0.13, 0.09, 0.03, { all: 'iron' }).box(d / 2 - 0.45, 0.09, -0.08, d / 2 - 0.05, 0.5, 0.08, { all: 'paint' }).box(-0.1, 0.09, -0.03, -0.03, 0.75, 0.03, { all: 'steel' }).box(-0.2, 0.75, -0.12, 0.06, 0.82, 0.12, { all: 'black' }).box(d / 2 - 0.3, 0.5, -0.03, d / 2 - 0.23, h, 0.03, { all: 'steel' }).box(d / 2 - 0.36, h - 0.04, -0.24, d / 2 - 0.3, h, 0.24, { all: 'black' }).box(d / 2 - 0.34, h - 0.2, -0.1, d / 2 - 0.3, h - 0.06, 0.1, { all: 'black', back: 'monitor' }),
  easel: (s, w, d, h) => {
    for (const z of [-1, 1]) s.quad([-0.02, h, z * 0.04 + 0.02], [-0.02, h, z * 0.04 - 0.02], [d / 2 - 0.04, 0, z * 0.28 - 0.02], [d / 2 - 0.04, 0, z * 0.28 + 0.02], 'oak');
    s.quad([-0.04, h, 0.02], [-0.04, h, -0.02], [-d / 2 + 0.02, 0, -0.02], [-d / 2 + 0.02, 0, 0.02], 'oak');
    return s.box(0.04, 0.68, -w / 2, 0.2, 0.72, w / 2, { all: 'oak' }).box(0.05, 0.72, -w / 2 + 0.02, 0.09, 1.42, w / 2 - 0.02, { all: 'white', front: 'canvas' });
  },
  vacuum: (s, w, d, h) => s.box(-0.02, 0, -w / 2, d / 2, 0.1, w / 2, { all: 'paint' }).box(-0.12, 0.08, -0.09, 0.05, 0.6, 0.09, { all: 'paint' }).box(-0.1, 0.6, -0.02, -0.06, h, 0.02, { all: 'steel' }).box(-0.12, h - 0.1, -0.02, 0.04, h - 0.05, 0.02, { all: 'black' }),
  mop: (s, w, _, h) => s.round(0, 0, 0, 0.28, w * 0.36, w * 0.48, 7, 'paint', 'water').box(-0.03, 0.2, -0.05, 0.03, h, -0.02, { all: 'oak' }).box(-0.06, 0.22, -0.1, 0.06, 0.34, 0.03, { all: 'white' }),
  boiler: (s, w, _, h) => s.round(0, 0, 0.08, h - 0.2, w / 2, w / 2, 10, 'paint', 'paint').box(-0.2, 0, -0.2, 0.2, 0.08, 0.2, { all: 'black' }).quad([w / 2 + 0.005, 1.3, 0.17], [w / 2 + 0.005, 1.3, -0.17], [w / 2 + 0.005, 0.5, -0.17], [w / 2 + 0.005, 0.5, 0.17], 'dial', true).round(0, 0.1, h - 0.2, h, 0.04, 0.04, 5, 'steel').round(0, -0.1, h - 0.2, h, 0.04, 0.04, 5, 'red'),
  planter: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.28, w / 2, { all: 'paint', top: 'soil' }).quad([0.05, h, w / 2], [0.05, h, -w / 2], [0.05, 0.24, -w / 2], [0.05, 0.24, w / 2], 'blooms', true).quad([-0.06, h - 0.04, w / 2 - 0.03], [-0.06, h - 0.04, -w / 2 + 0.03], [-0.06, 0.24, -w / 2 + 0.03], [-0.06, 0.24, w / 2 - 0.03], 'blooms', true).cross(0.24, h * 0.9, 0.2, 'sprig', 0, 0.2),
  notice: hung(['notice']),
  extinguisher: (s, w, _, h) => s.round(0, 0, 0, h - 0.1, w * 0.45, w * 0.45, 7, 'red').round(0, 0, h - 0.1, h - 0.04, w * 0.3, w * 0.15, 6, 'black').box(-0.02, h - 0.05, -0.07, 0.02, h, 0.05, { all: 'black' }),
  parcels: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h * 0.55, w / 2, { all: 'crate' }).box(-d / 2 + 0.05, h * 0.55, -w / 2 + 0.03, d / 2 - 0.1, h, w / 2 - 0.2, { all: 'crate' }),
  figure: (s, w, d, h, f) => s.quad([d / 2, h, w / 2], [d / 2, h, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], `figure-${f % 10}` as PictureId, true),
};

/** Pieces that look different, and not only have another colour, by their finish. */
const VARIED: ReadonlySet<string> = new Set(['picture', 'picture-tall', 'figure']);
const made = new Map<string, Model>();

/** The model of a piece in a finish. Made once. */
export function modelOf(id: PieceId, finish: number): Model {
  const name = VARIED.has(id) ? `${id} ${finish}` : id;
  const known = made.get(name);
  if (known) return known;
  const { size: [w, d, h] } = pieceOf(id);
  const model = MODELS[id](new Shape(), w, d, h, finish).done();
  made.set(name, model);
  return model;
}
