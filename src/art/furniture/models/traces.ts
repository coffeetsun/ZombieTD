import type { TRACE_PIECES } from '../../../content/pieces/traces.ts';
import type { PictureId } from '../pictures.ts';
import type { Shape } from '../shape.ts';
import { HOME_MODELS } from './home.ts';
import { bed, type Build, cupboard, hung, sofa } from './kit.ts';
import { board } from './shop.ts';

/** Something flat that is only a picture, as on a wall. */
const sheet = (picture: PictureId): Build => (s, w, d, h) => s.quad([d / 2, h, w / 2], [d / 2, h, -w / 2], [d / 2, 0, -w / 2], [d / 2, 0, w / 2], picture, true);
/** The same lying down, a hair over what it lies on. */
const lying = (picture: PictureId, y = 0.012): Build => (s, w, d) => s.flat(d, w, y, picture);

const undoneHotel = (cover: PictureId): Build => (s, w, d, h) =>
  s.box(-d / 2, 0.1, -w / 2, -d / 2 + 0.09, h, w / 2, { all: 'paint', front: 'buttoned' })
    .box(-d / 2 + 0.09, 0.08, -w / 2 + 0.03, d / 2, 0.32, w / 2 - 0.03, { all: 'oak', top: null })
    .box(-d / 2 + 0.09, 0.32, -w / 2 + 0.01, d / 2 - 0.02, 0.58, w / 2 - 0.01, { all: 'white', top: cover })
    // Where the cover lies in a heap.
    .box(0.1, 0.58, 0.02, d / 2 - 0.2, 0.64, w / 2 - 0.06, { all: 'white' });
/** A blanket over one arm and part of the seat. */
const thrown = (arm: number): Build => (s, w, d, h) => sofa(arm)(s, w, d, h, 0)
  .box(-d / 2 - 0.004, h - 0.3, -w / 2 + 0.2, -d / 2 + 0.36, h + 0.006, -w / 2 + 0.85, { all: 'throw', back: null })
  .box(-d / 2 + 0.36, 0.448, -w / 2 + 0.2, d / 2 + 0.006, 0.46, -w / 2 + 0.85, { all: 'throw', back: null })
  .box(-0.12, 0.46, w / 2 - arm - 0.42, 0.06, 0.74, w / 2 - arm - 0.06, { all: 'red' });
/** A table under a cloth that hangs down a hand's breadth. */
const covered: Build = (s, w, d, h) => s.legs(d - 0.04, w - 0.04, h - 0.03, 0.06, 'oak').box(-d / 2, h - 0.2, -w / 2, d / 2, h, w / 2, { all: 'cloth', top: 'gingham' });
const cup = (s: Shape, x: number, z: number, skin: PictureId = 'paint'): Shape => s.round(x, z, 0, 0.09, 0.034, 0.04, 6, skin, 'brown');

export const TRACE_MODELS: Record<keyof typeof TRACE_PIECES, Build> = {
  'bed-single-undone': bed('undone-single', 'oak', 0.9),
  'bed-iron-undone': (s, w, d, h) => {
    s.box(-d / 2 + 0.05, 0.3, -w / 2 + 0.02, d / 2 - 0.05, 0.5, w / 2 - 0.02, { all: 'cloth', top: 'undone-iron', back: null, front: null });
    s.box(-d / 2 + 0.02, 0.24, -w / 2, d / 2 - 0.02, 0.3, w / 2, { all: 'iron', top: null });
    for (const [x, y] of [[-d / 2, h], [d / 2 - 0.04, 0.72]] as const) {
      s.quad([x + 0.02, y, w / 2], [x + 0.02, y, -w / 2], [x + 0.02, y - 0.45, -w / 2], [x + 0.02, y - 0.45, w / 2], 'bars');
      for (const z of [-1, 1]) s.box(x, 0, z * (w / 2 - 0.02) - 0.02, x + 0.04, y, z * (w / 2 - 0.02) + 0.02, { all: 'iron' });
      s.box(x, y - 0.03, -w / 2, x + 0.04, y, w / 2, { all: 'iron' });
    }
    return s;
  },
  'bed-double-undone': bed('undone-double', 'oak', 0.95),
  'bed-low-undone': bed('undone-low', 'pale', 0),
  'bed-hotel-undone': undoneHotel('undone-hotel'),
  'bed-hotel-single-undone': undoneHotel('undone-hotel-single'),
  'bed-king-undone': undoneHotel('undone-king'),
  'television-on': (s, w, d, h) => {
    s.box(-d / 2, 0.06, -w / 2, d / 2, 0.42, w / 2, { all: 'wood', front: 'sideboard' }).box(-d / 2 + 0.05, 0, -w / 2 + 0.05, d / 2 - 0.05, 0.06, w / 2 - 0.05, { all: 'black', top: null });
    return s.box(-0.1, 0.42, -0.2, 0.08, 0.45, 0.2, { all: 'black' }).box(-0.03, 0.45, -0.04, 0.01, 0.52, 0.04, { all: 'black' }).box(-0.05, 0.5, -w / 2 + 0.04, 0, h, w / 2 - 0.04, { all: 'black', front: 'screen-on' });
  },
  'television-old-on': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.48, w / 2, { all: 'wood', front: 'drawers' }).box(-d / 2 + 0.02, 0.48, -0.34, d / 2 - 0.06, h - 0.02, 0.34, { all: 'black', front: 'screen-old-on' }),
  'television-wall-on': board('screen-on', 'black'),
  'sofa-two-throw': thrown(0.14),
  'sofa-three-throw': thrown(0.16),
  'chair-mended': (s, w, d, h) => (HOME_MODELS.chair as Build)(s, w, d, h, 0).box(d / 2 - 0.075, 0.12, w / 2 - 0.075, d / 2 + 0.004, 0.24, w / 2 + 0.004, { all: 'steel' }).box(-d / 2 - 0.006, h - 0.16, -0.05, -d / 2 + 0.04, h + 0.006, 0.05, { all: 'steel' }),
  'chair-cushion': (s, w, d, h) => (HOME_MODELS.chair as Build)(s, w, d, h, 0).box(-d / 2 + 0.05, 0.46, -w / 2 + 0.02, d / 2 - 0.01, 0.51, w / 2 - 0.02, { all: 'red' }),
  'table-four-cloth': covered,
  'table-round-cloth': (s, w, _, h) => s.round(0, 0, h - 0.2, h, w / 2, w / 2, 12, 'cloth', 'gingham').round(0, 0, 0.05, h - 0.2, 0.05, 0.05, 5, 'oak', null).round(0, 0, 0, 0.05, 0.26, 0.2, 6, 'oak'),
  'table-small-cloth': covered,
  'table-dine-cloth': covered,
  'table-two-cloth': covered,
  'wardrobe-ajar': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, h, w / 2, { all: 'wood', front: 'wardrobe-ajar' }).box(d / 2 - 0.02, 0.06, -0.03, d / 2 + 0.24, h - 0.04, 0.01, { all: 'wood' }),
  'drawers-ajar': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, h, w / 2, { all: 'wood', front: 'drawers-ajar' }).box(d / 2 - 0.02, h - 0.28, -w / 2 + 0.04, d / 2 + 0.16, h - 0.1, w / 2 - 0.04, { all: 'wood', top: 'cloth' }).box(d / 2 + 0.02, h - 0.12, -0.1, d / 2 + 0.17, h - 0.06, 0.16, { all: 'red' }),
  'toilet-box': (s, w, d) => {
    s.box(-d / 2, 0, -w / 2, -d / 2 + 0.16, 0.8, w / 2, { all: 'tiles-small', top: 'white' }).box(-d / 2 + 0.16, 0.62, -0.06, -d / 2 + 0.165, 0.7, 0.06, { all: 'steel' });
    return s.box(-d / 2 + 0.16, 0.12, -0.13, d / 2 - 0.16, 0.34, 0.13, { all: 'paint', top: null }).round(0.1, 0, 0.26, 0.42, 0.13, w / 2, 9, 'paint', 'white');
  },
  'toilet-cover': (s, w, d) => {
    s.box(-d / 2, 0.38, -w / 2, -d / 2 + 0.18, 0.78, w / 2, { all: 'white' }).round(-d / 2 + 0.09, 0.08, 0.78, 0.88, 0.05, 0.05, 6, 'cloth', 'white');
    return s.box(-d / 2, 0, -0.1, d / 2 - 0.16, 0.34, 0.1, { all: 'white', top: null }).round(0.1, 0, 0.3, 0.41, 0.14, w / 2, 9, 'white', 'cloth').round(0.1, 0, 0.41, 0.44, w / 2, w / 2 - 0.02, 9, 'cloth');
  },
  'basin-legs': (s, w, d, h) => s.legs(d, w, h - 0.12, 0.03, 'steel', 0.02).box(-d / 2, h - 0.12, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'top-basin', under: 'paint' }).box(-d / 2 + 0.03, 0.22, -w / 2 + 0.03, d / 2 - 0.05, 0.25, w / 2 - 0.03, { all: 'steel' }).box(-0.08, 0.25, -0.12, 0.1, 0.38, 0.1, { all: 'red' }).box(-d / 2 + 0.03, h, -0.015, -d / 2 + 0.06, h + 0.1, 0.015, { all: 'steel' }).box(-d / 2 + 0.03, h + 0.08, -0.015, -d / 2 + 0.16, h + 0.1, 0.015, { all: 'steel' }),
  'basin-bowl': (s, w, d, h) => s.box(-d / 2, 0.3, -w / 2, d / 2 - 0.02, h - 0.12, w / 2, { all: 'wood', front: 'drawers' }).box(-d / 2, h - 0.12, -w / 2, d / 2, h - 0.08, w / 2, { all: 'wood' }).round(0.02, 0.04, h - 0.08, h + 0.04, 0.12, 0.2, 9, 'white', 'top-basin').box(-d / 2 + 0.03, h - 0.08, -0.2, -d / 2 + 0.06, h + 0.16, -0.17, { all: 'black' }).box(-d / 2 + 0.03, h + 0.13, -0.2, -d / 2 + 0.2, h + 0.16, -0.17, { all: 'black' }),
  'bath-feet': (s, w, d, h) => {
    s.legs(d - 0.06, w - 0.24, 0.14, 0.07, 'brass');
    s.box(-d / 2 + 0.02, 0.14, -w / 2 + 0.05, d / 2 - 0.02, h, w / 2 - 0.05, { all: 'paint', top: null });
    s.flat(d, w, h, 'top-bath');
    return s.box(-d / 2, h - 0.04, -w / 2, d / 2, h - 0.004, w / 2, { all: 'white', top: null }).box(-0.06, h, -w / 2 + 0.04, 0.06, h + 0.16, -w / 2 + 0.07, { all: 'brass' });
  },
  'bath-full': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint', top: null });
    s.flat(d, w, h, 'top-bath-full');
    return s.box(-0.06, h, -w / 2 + 0.04, 0.06, h + 0.12, -w / 2 + 0.08, { all: 'steel' }).box(-0.015, h + 0.09, -w / 2 + 0.04, 0.015, h + 0.12, -w / 2 + 0.2, { all: 'steel' });
  },
  'shower-door': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.08, w / 2, { all: 'white', top: 'tray' });
    s.quad([d / 2 - 0.02, h, w / 2], [d / 2 - 0.02, h, -w / 2], [d / 2 - 0.02, 0.08, -w / 2], [d / 2 - 0.02, 0.08, w / 2], 'glass-door', true);
    s.quad([-d / 2, h, w / 2 - 0.02], [d / 2, h, w / 2 - 0.02], [d / 2, 0.08, w / 2 - 0.02], [-d / 2, 0.08, w / 2 - 0.02], 'glass-door', true);
    return s.box(-d / 2 + 0.02, 0.9, -0.015, -d / 2 + 0.05, h - 0.02, 0.015, { all: 'steel' }).round(-d / 2 + 0.16, 0, h - 0.1, h - 0.07, 0.1, 0.1, 7, 'steel');
  },
  'shower-tiled': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2, d / 2, 0.14, w / 2, { all: 'tiles-small', top: 'tray' });
    s.box(-d / 2, 0.14, w / 2 - 0.06, d / 2 - 0.1, h, w / 2, { all: 'tiles-small' }).box(-d / 2, 0.14, -w / 2, -d / 2 + 0.03, h, w / 2 - 0.06, { all: 'tiles-small' });
    return s.box(-d / 2 + 0.03, 0.95, -0.12, -d / 2 + 0.08, 1.05, 0.02, { all: 'steel' }).box(-d / 2 + 0.03, 1.05, -0.06, -d / 2 + 0.05, h - 0.06, -0.04, { all: 'steel' }).box(-d / 2 + 0.03, h - 0.08, -0.1, -d / 2 + 0.22, h - 0.05, 0, { all: 'steel' }).box(-d / 2 + 0.03, 1.2, 0.12, -d / 2 + 0.14, 1.22, 0.32, { all: 'steel' }).box(-d / 2 + 0.05, 1.22, 0.16, -d / 2 + 0.1, 1.38, 0.2, { all: 'red' });
  },

  'meal-one': (s, w, d) => cup(lying('meal-top')(s, w, d, 0, 0), d / 2 - 0.05, -w / 2 + 0.07, 'water'),
  'meal-bowls': (s, w, d) => cup(lying('bowls-top', 0.03)(s, w, d, 0, 0).round(0.02, -0.16, 0, 0.03, 0.05, 0.08, 7, 'paint', null), -0.1, w / 2 - 0.05, 'white'),
  'pan-table': (s, _w, _d, h) => s.round(0, 0, 0, 0.012, 0.12, 0.12, 8, 'straw').round(0, 0, 0.012, h - 0.05, 0.105, 0.11, 9, 'paint', 'brown').box(-0.02, h - 0.08, 0.1, 0.02, h - 0.06, 0.16, { all: 'black' }).box(-0.02, h - 0.08, -0.16, 0.02, h - 0.06, -0.1, { all: 'black' }).quad([0, h, 0.1], [0, h, -0.02], [0.02, 0.05, -0.02], [0.02, 0.05, 0.1], 'steel'),
  cup: (s) => cup(s, 0, 0.01).box(-0.012, 0.025, -0.06, 0.012, 0.07, -0.03, { all: 'paint' }),
  cups: (s) => cup(cup(cup(s, 0, 0.09), 0.04, -0.02), -0.03, -0.1, 'white'),
  cans: (s, _w, _d, h) => {
    for (const [x, z, skin] of [[0, 0.08, 'paint'], [0.04, -0.02, 'paint'], [-0.03, -0.09, 'steel']] as const) s.round(x, z, 0, h * 0.9, 0.032, 0.032, 6, skin, 'steel');
    return s.box(-0.07, 0, 0, 0.05, 0.05, 0.04, { all: 'paint' });
  },
  takeaway: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.04, 0.07, 0.04, { all: 'paint', top: 'boxes-food' }).box(-d / 2 + 0.02, 0, 0.06, 0.02, h, w / 2, { all: 'straw', front: 'bag-paper' }).box(0.03, 0, 0.07, d / 2, 0.02, 0.15, { all: 'oak' }),
  pills: (s, w, d) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.06, 0.035, w / 2 - 0.08, { all: 'paint', top: 'white' }).round(0.02, w / 2 - 0.04, 0, 0.1, 0.03, 0.03, 6, 'paint', 'white').round(-0.05, w / 2 - 0.05, 0, 0.07, 0.024, 0.024, 6, 'red', 'white').box(d / 2 - 0.05, 0, -0.08, d / 2 - 0.02, 0.02, 0.02, { all: 'black' }),
  laptop: (s, w, d, h) => s.box(-0.07, 0, -w / 2, d / 2, 0.018, w / 2, { all: 'paint', top: 'keys' }).quad([-d / 2 + 0.03, h, w / 2], [-d / 2 + 0.03, h, -w / 2], [-0.07, 0.018, -w / 2], [-0.07, 0.018, w / 2], 'screen-lap', true),
  'flask-tea': (s, _w, _d, h) => cup(s.round(0, -0.06, 0, h - 0.06, 0.052, 0.05, 7, 'paint').round(0, -0.06, h - 0.06, h, 0.045, 0.04, 7, 'steel'), 0.02, 0.07, 'white'),
  tissues: (s, w, d) => s.box(-d / 2, 0, -w / 2, d / 2, 0.08, w / 2, { all: 'paint' }).box(-0.012, 0.08, -0.05, 0.012, 0.13, 0.04, { all: 'white' }),
  homework: (s, w, d) => lying('homework-top', 0.022)(s, w, d, 0, 0).box(-d / 2 + 0.02, 0, -w / 2 + 0.02, d / 2 - 0.03, 0.02, w / 2 - 0.03, { all: 'paint' }).box(0.05, 0.022, w / 2 - 0.12, 0.07, 0.04, w / 2 - 0.02, { all: 'red' }),
  'toy-cars': (s) => {
    for (const [x, z, skin] of [[0, 0.09, 'paint'], [0.05, -0.05, 'water'], [-0.06, -0.08, 'red']] as const) s.box(x - 0.025, 0.012, z - 0.05, x + 0.025, 0.035, z + 0.05, { all: skin }).box(x - 0.02, 0.035, z - 0.02, x + 0.02, 0.06, z + 0.03, { all: 'black', top: skin });
    return s;
  },
  knitting: (s, w, d, h) => s.round(0, -0.06, 0, h * 0.75, 0.06, 0.07, 7, 'paint').box(-d / 2 + 0.02, 0, 0.02, d / 2 - 0.02, 0.03, w / 2, { all: 'cloth' }).box(-0.09, 0.02, 0.03, -0.075, 0.04, w / 2, { all: 'oak' }).box(-0.02, 0.04, -0.1, 0, h, -0.08, { all: 'oak' }),
  groceries: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.12, w / 2, { all: 'paint', top: 'soil' }).box(-0.03, h - 0.14, 0.02, 0.03, h - 0.02, 0.08, { all: 'straw' }).quad([0, h, 0.02], [0, h, -0.14], [0, h - 0.14, -0.14], [0, h - 0.14, 0.02], 'greens', true).round(0.04, 0.1, h - 0.14, h - 0.06, 0.035, 0.03, 5, 'red'),
  'board-bread': (s, w, d) => s.box(-d / 2, 0, -w / 2, d / 2, 0.02, w / 2, { all: 'paint', top: 'bread-top' }).round(-0.02, 0.06, 0.02, 0.1, 0.06, 0.05, 6, 'brown', 'straw'),
  toaster: (s, w, d, h) => s.box(-d / 2, 0.015, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'steel' }).box(-0.02, h, -0.09, 0.02, h + 0.02, 0.05, { all: 'brown' }).box(-0.02, h * 0.5, w / 2, 0.02, h * 0.6, w / 2 + 0.015, { all: 'black' }),
  jars: (s, _w, _d, h) => {
    (['paint', 'brown', 'paint', 'leaf'] as const).forEach((skin, i) => void s.round(0, -0.12 + i * 0.08, 0, h - (i % 2) * 0.05 - 0.03, 0.034, 0.034, 6, skin).round(0, -0.12 + i * 0.08, h - (i % 2) * 0.05 - 0.03, h - (i % 2) * 0.05, 0.03, 0.03, 6, 'steel'));
    return s;
  },
  'photo-stand': (s, w, d, h) => s.quad([-0.02, h, w / 2], [-0.02, h, -w / 2], [0.02, 0, -w / 2], [0.02, 0, w / 2], 'photo-little', true).box(-d / 2, 0, -0.02, 0.01, 0.02, 0.02, { all: 'paint' }),
  award: (s, _w, _d, h) => s.box(-0.045, 0, -0.045, 0.045, 0.06, 0.045, { all: 'black' }).round(0, 0, 0.06, 0.13, 0.015, 0.02, 5, 'paint').round(0, 0, 0.13, h, 0.025, 0.055, 7, 'paint'),
  'fan-desk': (s, w, d, h) => s.round(-0.02, 0, 0, 0.03, 0.08, 0.07, 7, 'paint').box(-0.035, 0.03, -0.012, -0.01, h - 0.12, 0.012, { all: 'paint' }).box(-0.07, h - 0.17, -0.03, 0, h - 0.09, 0.03, { all: 'paint' }).quad([d / 2 - 0.05, h, w / 2], [d / 2 - 0.05, h, -w / 2], [d / 2 - 0.05, h - w, -w / 2], [d / 2 - 0.05, h - w, w / 2], 'grille', true),
  'cards-wishes': (s, w, d, h) => s.quad([-0.02, h, w / 2], [-0.02, h, -w / 2], [0.03, 0, -w / 2], [0.03, 0, w / 2], 'cards-row', true).quad([-0.02, h, w / 2], [-0.02, h, -w / 2], [-d / 2 + 0.02, 0, -w / 2], [-d / 2 + 0.02, 0, w / 2], 'cards-row', true),
  sprouts: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.02, w / 2, { all: 'paint' }).quad([0.04, h, w / 2], [0.04, h, -w / 2], [0.04, 0.01, -w / 2], [0.04, 0.01, w / 2], 'sprouts-row', true).quad([-0.05, h, -w / 2], [-0.05, h, w / 2], [-0.05, 0.01, w / 2], [-0.05, 0.01, -w / 2], 'sprouts-row', true),
  'model-body': (s, w, _d, h) => s.box(-0.06, 0, -w / 2 + 0.03, 0.06, 0.03, w / 2 - 0.03, { all: 'black' }).round(0, 0, 0.03, h - 0.1, 0.06, 0.085, 7, 'paint').round(0, 0, h - 0.1, h, 0.045, 0.045, 7, 'paint').box(0.04, 0.12, -0.05, 0.085, 0.2, 0.02, { all: 'red' }).box(0.04, 0.09, 0, 0.08, 0.13, 0.06, { all: 'brown' }),
  'bucket-ice': (s, _w, _d, h) => s.round(0, 0, 0, 0.18, 0.075, 0.1, 9, 'paint', 'white').round(-0.02, 0.02, 0.12, h - 0.09, 0.035, 0.035, 6, 'leaf').round(-0.02, 0.02, h - 0.09, h, 0.018, 0.014, 5, 'golden'),
  newspaper: (s, w, d, h) => lying('news-top', h)(s, w, d, h, 0),
  'game-board': (s, w, d) => s.box(-d / 2, 0, -w / 2, d / 2, 0.022, w / 2, { all: 'paint', top: 'game-top' }).round(0.06, 0.08, 0.022, 0.06, 0.016, 0.012, 5, 'black').round(-0.06, -0.04, 0.022, 0.06, 0.016, 0.012, 5, 'pale').round(0.02, -0.1, 0.022, 0.05, 0.016, 0.012, 5, 'pale'),
  'lunch-box': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h - 0.02, w / 2, { all: 'paint' }).box(-d / 2 - 0.004, h - 0.02, -w / 2 - 0.004, d / 2 + 0.004, h, w / 2 + 0.004, { all: 'white' }),
  cake: (s, w, _d, h) => {
    s.round(0, 0, 0, 0.012, w / 2, w / 2, 10, 'white').round(0, 0, 0.012, 0.1, w * 0.38, w * 0.38, 10, 'paint').box(-0.006, 0.1, -0.05, 0.006, h, -0.038, { all: 'water' }).box(0.03, 0.1, 0.02, 0.042, h, 0.032, { all: 'red' }).box(-0.04, 0.1, 0.03, -0.028, h, 0.042, { all: 'straw' });
    return s;
  },
  camera: (s, w, d, h) => s.box(-d / 2, 0, -w / 2, 0, h - 0.02, w / 2, { all: 'paint' }).box(-0.04, h - 0.02, -0.03, 0, h, 0.03, { all: 'paint' }).box(0, 0.015, -0.035, d / 2, 0.08, 0.035, { all: 'black', front: 'pane' }),
  perfumes: (s, _w, _d, h) => s.box(-0.03, 0, -0.11, 0.03, h * 0.7, -0.05, { all: 'paint' }).box(-0.012, h * 0.7, -0.09, 0.012, h, -0.07, { all: 'golden' }).round(0.01, 0.02, 0, h * 0.6, 0.035, 0.03, 6, 'water', 'steel').round(-0.02, 0.1, 0, h * 0.8, 0.022, 0.022, 5, 'red', 'golden'),
  'flowers-paper': (s, w, d, h) => s.box(-0.05, 0, -0.06, 0.05, h * 0.6, w / 2, { all: 'paint' }).flat(d, w, h * 0.62, 'flowers-tied'),
  'toy-duck': (s, _w, _d, h) => s.round(0, 0.01, 0, h * 0.6, 0.03, 0.05, 6, 'paint').round(0.02, 0.01, h * 0.55, h, 0.026, 0.024, 6, 'paint').box(0.04, h * 0.65, 0, 0.06, h * 0.75, 0.02, { all: 'red' }),

  bucket: (s, w, _d, h) => s.round(0, 0, 0, h - 0.02, w * 0.34, w * 0.46, 8, 'paint', 'water').box(-0.008, h - 0.02, -w * 0.46, 0.008, h, w * 0.46, { all: 'steel' }),
  'scales-bath': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'paint' }).box(d / 2 - 0.09, h, -0.05, d / 2 - 0.03, h + 0.004, 0.05, { all: 'black' }),
  'brush-toilet': (s, w, _d, h) => s.round(0, 0, 0, 0.14, w * 0.4, w * 0.46, 7, 'paint', 'black').round(0, 0, 0.14, h, 0.012, 0.014, 4, 'paint'),
  toiletries: (s, w, _d, h) => {
    (['paint', 'white', 'water', 'red', 'straw'] as const).forEach((skin, i) => {
      const z = -w / 2 + 0.045 + i * 0.078;
      s.round((i % 2) * 0.03 - 0.015, z, 0, h - 0.05 - (i % 3) * 0.04, 0.034, 0.03, 6, skin).round((i % 2) * 0.03 - 0.015, z, h - 0.05 - (i % 3) * 0.04, h - (i % 3) * 0.04, 0.014, 0.014, 4, 'black');
    });
    return s;
  },
  'stool-bath': (s, w, d, h) => s.box(-d / 2, h - 0.04, -w / 2, d / 2, h, w / 2, { all: 'paint', under: 'paint' }).legs(d, w, h - 0.04, 0.05, 'paint', 0.01),
  rolls: (s, w, _d, h) => {
    for (const z of [-w / 4, w / 4]) for (let i = 0; i < 3 - (z > 0 ? 1 : 0); i++) s.round(0, z, i * 0.105, i * 0.105 + 0.1, 0.06, 0.06, 7, 'white', 'white');
    return s.round(0, w / 4, 0.21, h - 0.02, 0.06, 0.06, 7, 'paint', 'white');
  },
  'heater-fan': (s, w, d, h) => s.box(-d / 2, 0.03, -w / 2, d / 2, h, w / 2, { all: 'paint', front: 'heater-front' }).box(-d / 2 - 0.01, 0, -w / 2 - 0.02, d / 2 + 0.01, 0.03, w / 2 + 0.02, { all: 'black' }),
  'umbrella-wet': (s, w, _d, h) => s.round(0, 0, 0.16, 0.42, w * 0.49, w * 0.3, 8, 'paint', null).round(0, 0, 0.42, h - 0.06, w * 0.3, 0.02, 8, 'paint', null).round(0, 0, 0, h, 0.012, 0.012, 4, 'steel').quad([0.02, 0.05, 0.05], [0.02, 0.05, -0.07], [-0.04, 0.005, -0.07], [-0.04, 0.005, 0.05], 'oak'),
  'suitcase-open': (s, w, d, h) => s.box(-0.02, 0, -w / 2 + 0.02, d / 2, 0.13, w / 2 - 0.02, { all: 'paint', top: 'packed' }).box(-d / 2, 0, -w / 2 + 0.02, -0.03, h, w / 2 - 0.02, { all: 'paint', top: 'black', front: 'cloth' }),
  'bags-shop': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.06, h - 0.06, -0.04, { all: 'paint', front: 'bag-paper', top: 'white' }).box(-d / 2 + 0.08, 0, 0.0, d / 2, h * 0.7, w / 2, { all: 'red', front: 'bag-paper', top: 'pale' }).box(-0.05, h - 0.06, -0.22, -0.04, h, -0.1, { all: 'black' }),
  pushchair: (s, w, d, h) => {
    for (const [x, z] of [[d / 2 - 0.1, w / 2 - 0.03], [d / 2 - 0.1, -w / 2 + 0.03], [-0.2, w / 2 - 0.03], [-0.2, -w / 2 + 0.03]] as const) s.box(x - 0.09, 0, z - 0.02, x + 0.09, 0.18, z + 0.02, { all: 'black' });
    s.box(-0.24, 0.2, -w / 2 + 0.06, 0.22, 0.4, w / 2 - 0.06, { all: 'paint', top: 'cushions' }).box(-0.28, 0.4, -w / 2 + 0.06, -0.16, 0.84, w / 2 - 0.06, { all: 'paint' }).box(-0.28, 0.82, -w / 2 + 0.06, 0.1, 0.88, w / 2 - 0.06, { all: 'paint' });
    for (const z of [-1, 1]) s.quad([-d / 2 + 0.02, h, z * (w / 2 - 0.05) + 0.015], [-d / 2 + 0.02, h, z * (w / 2 - 0.05) - 0.015], [d / 2 - 0.16, 0.14, z * (w / 2 - 0.05) - 0.015], [d / 2 - 0.16, 0.14, z * (w / 2 - 0.05) + 0.015], 'steel');
    return s.box(-d / 2, h - 0.03, -w / 2 + 0.03, -d / 2 + 0.04, h, w / 2 - 0.03, { all: 'black' });
  },
  scooter: (s, w, d, h) => s.box(-d / 2 + 0.08, 0.07, -0.05, d / 2 - 0.14, 0.1, 0.05, { all: 'paint' }).box(d / 2 - 0.15, 0.08, -0.015, d / 2 - 0.12, h - 0.02, 0.015, { all: 'steel' }).box(d / 2 - 0.16, h - 0.04, -w / 2, d / 2 - 0.12, h, w / 2, { all: 'black' }).box(d / 2 - 0.18, 0, -0.015, d / 2 - 0.04, 0.13, 0.015, { all: 'black' }).box(-d / 2, 0, -0.015, -d / 2 + 0.13, 0.12, 0.015, { all: 'black' }),
  'school-bag': (s, w, d, h) => s.box(-d / 2 + 0.03, 0, -w / 2, d / 2 - 0.05, h - 0.04, w / 2, { all: 'paint', front: 'bag-school' }).box(d / 2 - 0.05, 0.03, -w / 2 + 0.05, d / 2, h * 0.5, w / 2 - 0.05, { all: 'paint' }).box(-0.03, h - 0.04, -0.05, 0, h, 0.05, { all: 'black' }),
  'bowls-pet': (s, w, _d, h) => s.round(0, -w / 4, 0, h, 0.08, 0.095, 8, 'paint', 'water').round(0, w / 4, 0, h, 0.08, 0.095, 8, 'paint', 'brown'),
  'basket-pet': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.09, w / 2, { all: 'basket', top: 'cloth' }).box(-d / 2, 0.09, -w / 2, -d / 2 + 0.06, h, w / 2, { all: 'basket' }).box(-d / 2, 0.09, -w / 2, d / 2 - 0.02, h, -w / 2 + 0.06, { all: 'basket' }).box(-d / 2, 0.09, w / 2 - 0.06, d / 2 - 0.02, h, w / 2, { all: 'basket' }),
  'tree-cat': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.05, w / 2, { all: 'cloth' }).round(-0.08, 0.1, 0.05, h - 0.06, 0.05, 0.05, 6, 'straw').round(0.12, -0.12, 0.05, 0.6, 0.045, 0.045, 6, 'straw').box(-0.02, 0.6, -w / 2, d / 2, 0.65, 0.04, { all: 'cloth' }).box(-d / 2, h - 0.06, -0.1, 0.12, h, w / 2, { all: 'cloth' }).box(-d / 2 + 0.02, 0.05, -w / 2 + 0.02, 0.02, 0.36, -0.02, { all: 'cloth', front: 'black' }),
  broom: (s, w, _d, h) => s.quad([-0.05, h, -0.04], [-0.05, h, -0.07], [0.02, 0.1, -0.07], [0.02, 0.1, -0.04], 'oak').box(-0.02, 0, -w / 2, 0.05, 0.1, 0, { all: 'straw' }).box(-0.03, 0, 0.04, 0.05, 0.26, w / 2, { all: 'paint' }).box(-0.03, 0.26, 0.1, -0.01, 0.6, 0.13, { all: 'paint' }),
  'golf-bag': (s, w, _d, h) => {
    s.round(-0.02, 0, 0, 0.82, w * 0.32, w * 0.36, 8, 'paint', 'black').box(0.07, 0.2, -0.08, 0.14, 0.56, 0.08, { all: 'paint' });
    for (const [x, z, y] of [[0, 0.05, 0], [-0.05, -0.04, -0.06], [0.04, -0.03, -0.1]] as const) s.box(x - 0.01, 0.8, z - 0.01, x + 0.01, h + y - 0.05, z + 0.01, { all: 'steel' }).box(x - 0.02, h + y - 0.07, z - 0.05, x + 0.02, h + y, z + 0.03, { all: 'steel' });
    return s;
  },
  slippers: (s, _w, d) => {
    for (const z of [-0.07, 0.07]) s.box(-d / 2 + 0.02, 0, z - 0.045, d / 2 - 0.02, 0.025, z + 0.045, { all: 'white', top: 'cloth' }).box(0, 0.025, z - 0.048, d / 2 - 0.01, 0.07, z + 0.048, { all: 'paint' });
    return s;
  },
  'shoes-row': (s, w, d, h) => {
    (['paint', 'soil', 'red', 'white', 'black'] as const).forEach((skin, i) => {
      for (const off of [-0.045, 0.045]) {
        const [z, x] = [-w / 2 + 0.1 + i * 0.187 + off, ((i * 3) % 4) * 0.012 - 0.02];
        s.box(x - d / 2 + 0.04, 0, z - 0.038, x + d / 2 - 0.04, h * 0.55, z + 0.038, { all: skin }).box(x - d / 2 + 0.04, h * 0.55, z - 0.034, x - 0.02, h, z + 0.034, { all: skin, top: 'black' });
      }
    });
    return s;
  },
  'stove-wood': (s, w, d, h) => s.legs(d, w, 0.18, 0.05, 'iron').box(-d / 2 + 0.03, 0.18, -w / 2, d / 2, 0.92, w / 2, { all: 'paint', front: 'stove-door' }).round(-0.1, 0, 0.92, h, 0.07, 0.07, 7, 'iron').round(0.08, 0.12, 0.92, 1.08, 0.08, 0.06, 7, 'steel', 'black').box(-0.1, 0, w / 2 - 0.02, 0.2, 0.16, w / 2 + 0.0, { all: 'oak' }),
  'heater-oil': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.08, w / 2, { all: 'black' }).box(-d / 2 + 0.03, 0.08, -w / 2 + 0.03, d / 2 - 0.03, h - 0.03, w / 2 - 0.03, { all: 'paint', front: 'heater-front' }).box(-d / 2 + 0.02, h - 0.03, -w / 2 + 0.02, d / 2 - 0.02, h, w / 2 - 0.02, { all: 'steel' }),
  pouf: (s, w, _d, h) => s.round(0, 0, 0, h * 0.5, w * 0.42, w * 0.5, 9, 'cloth', null).round(0, 0, h * 0.5, h, w * 0.5, w * 0.36, 9, 'cloth'),
  'rug-woven': (s, w, d, h) => s.flat(d, w, h, 'woven-rug'),
  'mat-straw': (s, w, d, h) => s.flat(d, w, h, 'straw-mat'),
  'seat-low': (s, w, d, h) => {
    const n = Math.round(w / 0.62);
    s.box(-d / 2, 0, -w / 2, d / 2, 0.16, w / 2, { all: 'cloth', top: null });
    for (let i = 0; i < n; i++) {
      const [a, b] = [-w / 2 + (w * i) / n + 0.01, -w / 2 + (w * (i + 1)) / n - 0.01];
      s.box(-d / 2 + 0.16, 0.16, a, d / 2, 0.2, b, { all: 'cloth', top: 'cushions' }).box(-d / 2, 0.16, a, -d / 2 + 0.16, h, b, { all: i % 2 ? 'cloth' : 'red' });
    }
    return s;
  },
  'water-jugs': (s, w, _d, h) => {
    for (let i = 0; i < 4; i++) {
      const [x, z] = [(i % 2) * 0.16 - 0.08, -w / 2 + 0.09 + i * 0.145];
      s.round(x, z, 0, h - 0.1, 0.075, 0.075, 7, 'jug').round(x, z, h - 0.1, h - 0.02, 0.075, 0.03, 7, 'water').round(x, z, h - 0.02, h, 0.025, 0.025, 5, 'red');
    }
    return s;
  },
  'tins-stack': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h * 0.66, w / 2, { all: 'tins-front', top: 'steel' }).box(-d / 2 + 0.04, h * 0.66, -w / 2 + 0.06, d / 2 - 0.08, h, w / 2 - 0.14, { all: 'crate' }),
  skateboard: (s, w, d, h) => s.box(-d / 2, h - 0.025, -w / 2, d / 2, h, w / 2, { all: 'paint', top: 'black' }).box(-0.08, 0, -w / 2 + 0.14, 0.08, 0.06, -w / 2 + 0.2, { all: 'white' }).box(-0.08, 0, w / 2 - 0.2, 0.08, 0.06, w / 2 - 0.14, { all: 'white' }),
  'mat-yoga': (s, w, d, h) => s.flat(d, w, h, 'yoga-mat'),
  dumbbells: (s) => {
    for (const x of [-0.08, 0.08]) s.box(x - 0.015, 0.05, -0.16, x + 0.015, 0.08, 0.16, { all: 'steel' }).round(x, -0.16, 0, 0.13, 0.05, 0.05, 6, 'paint').round(x, 0.16, 0, 0.13, 0.05, 0.05, 6, 'paint');
    return s;
  },

  'hooks-towel': sheet('towels-two'),
  'shelf-bath': cupboard('shelf-soaps', 'paint'),
  'cabinet-mirror': hung(['cabinet-glass'], 'paint'),
  'mirror-round': sheet('glass-round'),
  'coat-hung': (s, w, d, h) => s.quad([-0.01, h, w / 2], [-0.01, h, -w / 2], [d / 2 - 0.03, 0, -w / 2], [d / 2 - 0.03, 0, w / 2], 'coat-front', true).box(-d / 2, h - 0.12, -0.1, -d / 2 + 0.03, h - 0.05, 0.1, { all: 'oak' }),
  garland: sheet('bunting'),
  'chart-stars': sheet('stars-grid'),
  'chart-body': sheet('body-chart'),
  certificates: hung(['certs'], 'black'),
  drawings: sheet('drawings-row'),
  'shelf-wall': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.03, w / 2, { all: 'wood', under: 'wood' }).box(-d / 2, 0.03, -w / 2 + 0.05, d / 2 - 0.05, h * 0.86, 0.12, { all: 'wood', front: 'books-row' }).round(0.01, 0.26, 0.03, 0.16, 0.05, 0.06, 6, 'red', 'soil').cross(0.12, h, 0.1, 'sprig', 0.01, 0.26),
  'altar-wall': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, 0.04, w / 2, { all: 'paint', under: 'paint' }).box(-d / 2, 0.04, -w / 2 + 0.02, 0.02, h, w / 2 - 0.02, { all: 'paint', front: 'altar-front' }).round(0.08, 0, 0.04, 0.09, 0.03, 0.035, 6, 'golden', 'soil'),
  jersey: hung(['jersey'], 'oak'),
  pennants: sheet('pennant-row'),
  'fan-ceiling': (s, w, d, h) => s.round(0, 0, 0.06, h, 0.02, 0.02, 4, 'steel').round(0, 0, 0, 0.08, 0.1, 0.12, 8, 'steel', null).flat(d, w, 0.05, 'fan-blades'),
};
