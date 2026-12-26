import type { AftermathId } from '../../../content/pieces/aftermath.ts';
import type { PictureId } from '../pictures.ts';
import type { Shape } from '../shape.ts';
import type { Build } from './kit.ts';

/** A picture that lies on the floor. */
const flat = (s: Shape, d: number, w: number, y: number, picture: PictureId): Shape => s.quad([-d / 2, y, -w / 2], [-d / 2, y, w / 2], [d / 2, y, w / 2], [d / 2, y, -w / 2], picture, true);
const one = (...pictures: PictureId[]): Build => (s, w, d, _h, f) => flat(s, d, w, 0.006 + (f % 3) * 0.002, pictures[f % pictures.length] as PictureId);

export const AFTERMATH_MODELS: Record<AftermathId, Build> = {
  'stain-pool': one('left-pool-a', 'left-pool-b'),
  'stain-drops': one('left-drops-a', 'left-drops-b'),
  'stain-smear': one('left-smear'),
  'stain-steps': one('left-steps'),
  'papers-strewn': (s, w, d) => flat(s, d, w, 0.013, 'left-papers'),
  'glass-strewn': (s, w, d) => flat(s, d, w, 0.013, 'left-shards'),
  // The cup lies beside what was in it.
  'coffee-spilt': (s, w, d) => flat(s, d, w, 0.006, 'left-coffee').box(-d / 2 + 0.02, 0.01, -w / 2 + 0.03, -d / 2 + 0.11, 0.085, -w / 2 + 0.17, { all: 'paint' }),
  'shoe-lost': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h * 0.45, w / 2, { all: 'paint' }).box(-d / 2 + 0.01, h * 0.45, -w / 2, d / 2 - 0.01, h, -0.01, { all: 'paint', top: 'black' }),
  'phone-lost': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: 'black', top: 'left-phone-face' }),
  'cap-lost': (s, w, d, h) => s.box(-d / 2, 0, -w / 2 + 0.03, d / 2 - 0.06, h, w / 2 - 0.03, { all: 'paint' }).box(d / 2 - 0.06, 0, -w / 2 + 0.05, d / 2 + 0.04, 0.02, w / 2 - 0.05, { all: 'paint' }),
  // On its side, open, with its strap beside it.
  'bag-lost': (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.08, h, w / 2, { all: 'paint', front: 'black' }).box(-d / 2 - 0.05, 0, -w / 2 + 0.05, -d / 2 - 0.02, 0.02, w / 2 - 0.05, { all: 'paint' }).box(d / 2 - 0.02, 0, -0.06, d / 2 + 0.05, 0.03, 0.03, { all: 'white' }),
  'shopping-lost': (s, w, d, h) => flat(s, d, w, 0.012, 'left-goods-strewn').box(-d / 2 + 0.06, 0, -w / 2, d / 2 - 0.2, h, -w / 2 + 0.4, { all: 'paint' }),
  // It lies on its back: the seat stands up, the legs look ahead.
  'chair-fallen': (s, w, d, h) => {
    s.box(-d / 2, 0, -w / 2 + 0.02, -0.04, 0.035, w / 2 - 0.02, { all: 'wood' }).box(-0.04, 0, -w / 2, 0.01, h - 0.02, w / 2, { all: 'wood' });
    for (const z of [-1, 1]) for (const y of [0.02, h - 0.07]) s.box(0.01, y, z * (w / 2 - 0.025) - 0.02, d / 2, y + 0.04, z * (w / 2 - 0.025) + 0.02, { all: 'wood' });
    return s;
  },
};
