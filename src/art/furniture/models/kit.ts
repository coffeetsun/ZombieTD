import type { PictureId } from '../pictures.ts';
import type { Shape } from '../shape.ts';

/** How each piece is built. `s` is empty, `w`, `d` and `h` are the piece's size, and `f` its finish, for the few that have another picture each. */
export type Build = (s: Shape, w: number, d: number, h: number, f: number) => Shape;

/** A cupboard with a picture on its front. */
export const cupboard = (front: PictureId, sides: PictureId = 'wood', top: PictureId = sides): Build => (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: sides, front, top });

/** A table top on four legs. */
export const table = (skin: PictureId = 'wood', thick = 0.05, leg = 0.06): Build => (s, w, d, h) => s.box(-d / 2, h - thick, -w / 2, d / 2, h, w / 2, { all: skin, under: null }).legs(d, w, h - thick, leg, skin);

export const chair = (soft: boolean): Build => (s, w, d, h) => {
  const seat = 0.46;
  s.box(-d / 2, seat - 0.05, -w / 2, d / 2, seat, w / 2, { all: soft ? 'cloth' : 'wood' }).legs(d, w, seat - 0.05, 0.04, soft ? 'oak' : 'wood', 0.01);
  if (soft) return s.box(-d / 2, seat, -w / 2, -d / 2 + 0.07, h, w / 2, { all: 'cloth' });
  // Two posts and two boards.
  for (const z of [-1, 1]) s.box(-d / 2, seat, z * (w / 2 - 0.02) - 0.02, -d / 2 + 0.04, h, z * (w / 2 - 0.02) + 0.02, { all: 'wood' });
  return s.box(-d / 2, h - 0.12, -w / 2 + 0.04, -d / 2 + 0.03, h - 0.01, w / 2 - 0.04, { all: 'wood', ends: null }).box(-d / 2, h - 0.27, -w / 2 + 0.04, -d / 2 + 0.03, h - 0.19, w / 2 - 0.04, { all: 'wood', ends: null });
};

export const sofa = (arm: number, skin: PictureId = 'cloth'): Build => (s, w, d, h) => {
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

export const bed = (cover: PictureId, frame: PictureId, head: number, foot = 0): Build => (s, w, d) => {
  const top = 0.5;
  s.box(-d / 2 + 0.05, 0.28, -w / 2 + 0.02, d / 2 - 0.02, top, w / 2 - 0.02, { all: 'cloth', top: cover, back: null });
  s.box(-d / 2 + 0.05, 0.12, -w / 2, d / 2, 0.3, w / 2, { all: frame, top: null, back: null }).legs(d, w, 0.12, 0.07, frame);
  if (head > 0) s.box(-d / 2, 0, -w / 2, -d / 2 + 0.05, head, w / 2, { all: frame });
  if (foot > 0) s.box(d / 2 - 0.04, 0.3, -w / 2, d / 2, foot, w / 2, { all: frame });
  return s;
};

/** A picture on a board that hangs on the wall. */
export const hung = (pictures: readonly PictureId[], frame: PictureId = 'oak'): Build => (s, w, d, h, f) => s.box(-d / 2, 0, -w / 2, d / 2, h, w / 2, { all: frame, front: pictures[f % pictures.length] as PictureId, back: null });

/** A worktop with a front under it and something on it. */
export const unit = (front: PictureId, top: PictureId = 'top-stone'): Build => (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.02, h - 0.05, w / 2, { all: 'paint', front, top: null }).box(-d / 2, h - 0.05, -w / 2, d / 2, h, w / 2, { all: 'white', top });

export const pot: Build = (s, w) => s.round(0, 0, 0, w * 0.75, w * 0.32, w * 0.44, 7, 'paint', 'soil');
export const machine = (front: PictureId, sides: PictureId = 'paint'): Build => cupboard(front, sides);
export const boxes: Build = (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2, h * 0.5, w / 2, { all: 'crate' }).box(-d / 2 + 0.02, h * 0.5, -w / 2 + 0.06, d / 2 - 0.08, h, w / 2 - 0.02, { all: 'crate' });

export const drape: Build = (s, w, d, h) => s.box(-d / 2, 0, -w / 2, d / 2 - 0.03, h, w / 2, { all: 'curtain' }).box(-d / 2, h - 0.02, -w / 2 - 0.04, d / 2, h, w / 2 + 0.04, { all: 'oak' });
