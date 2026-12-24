import type { RampName } from '../../content/palette.ts';
import { DIM, type Ink, LIT, SIGN, TILE, type Tile } from './tile.ts';

/**
 * The pieces walls are made of. A tile is one storey of 3 m, top row first. The rows from 8 to 23 are nothing but
 * wall, and every material repeats after 16 rows, so that a taller storey can take that stretch more than once.
 */
export type Paint = (t: Tile) => void;
export const FILLER = { from: 8, rows: 16 } as const;

const each = (step: number, act: (at: number) => void): void => {
  for (let at = 0; at < TILE; at += step) act(at);
};

// Materials.

export const concrete = (base = 3, joint = 48): Paint => (t) => {
  t.fill(['concrete', base]);
  t.wear(26, -1, undefined, 5);
  t.wear(12, 1, undefined, 4);
  each(joint, (x) => t.rect(x, 0, 1, TILE, ['concrete', base - 1]));
  // The holes left by the boards it was poured between.
  each(joint, (x) => {
    for (const y of [36, 84]) t.dot(x + 12, y, ['concrete', base - 2]);
    for (const y of [36, 84]) t.dot(x + joint - 12, y, ['concrete', base - 2]);
  });
};

/** Small glazed tiles, as on so many city flats: `w` by `h` texels each. */
export const tiling = (ramp: RampName, base: number, w = 8, h = 4, odd = 0.1): Paint => (t) => {
  t.fill([ramp, base]);
  for (let y = 0; y < TILE; y += h) {
    for (let x = 0; x < TILE; x += w) {
      const luck = t.rng.next();
      if (luck < odd) t.rect(x, y, w, h, [ramp, base - 1]);
      else if (luck > 1 - odd * 0.7) t.rect(x, y, w, h, [ramp, base + 1]);
    }
  }
  for (let y = h - 1; y < TILE; y += h) for (let x = 0; x < TILE; x++) if ((x + y) % 3 !== 0) t.shift(x, y, -1);
  for (let x = w - 1; x < TILE; x += w) for (let y = 0; y < TILE; y++) if (y % h !== h - 1 && y % 2 === 0) t.shift(x, y, -1);
};

export const bricks = (ramp: RampName = 'brick', base = 2): Paint => (t) => {
  for (let y = 0; y < TILE; y += 4) {
    const off = (y / 4) % 2 === 0 ? 0 : 4;
    for (let x = 0; x < TILE; x += 8) {
      const luck = t.rng.next();
      t.rect(x + off, y, 7, 3, [ramp, luck < 0.16 ? base - 1 : luck > 0.88 ? base + 1 : base]);
      t.rect(x + off + 7, y, 1, 3, [ramp, base - 1]);
    }
    t.rect(0, y + 3, TILE, 1, [ramp, base - 1]);
  }
  t.wear(14, -1, undefined, 6);
};

export const render = (ramp: RampName, base: number): Paint => (t) => {
  t.fill([ramp, base]);
  t.wear(16, -1, [0, 24, TILE, 72], 4);
  t.wear(10, 1, undefined, 5);
};

/** Overlapping boards. */
export const boards = (ramp: RampName, base: number, h = 8): Paint => (t) => {
  t.fill([ramp, base]);
  for (let y = 0; y < TILE; y += h) {
    t.rect(0, y, TILE, 1, [ramp, base + 1]);
    t.rect(0, y + h - 1, TILE, 1, [ramp, base - 1]);
    t.rect(t.rng.int(0, 11) * 8, y, 1, h - 1, [ramp, base - 1]);
  }
};

export const corrugated = (ramp: RampName, base: number): Paint => (t) => {
  t.fill([ramp, base]);
  each(8, (x) => {
    t.rect(x, 0, 2, TILE, [ramp, base + 1]);
    t.rect(x + 5, 0, 2, TILE, [ramp, base - 1]);
  });
  // Screws.
  for (const y of [28, 60, 92]) each(8, (x) => t.dot(x + 3, y, [ramp, base - 1]));
};

export const stone = (ramp: RampName, base: number, w = 32, h = 16): Paint => (t) => {
  for (let y = 0; y < TILE; y += h) {
    const off = (y / h) % 2 === 0 ? 0 : w / 2;
    for (let x = 0; x < TILE; x += w) {
      const luck = t.rng.next();
      t.rect(x + off, y, w, h, [ramp, luck < 0.2 ? base - 1 : base]);
      t.rect(x + off, y, w, 1, [ramp, base + 1]);
      t.rect(x + off + w - 1, y, 1, h, [ramp, base - 2]);
    }
    t.rect(0, y + h - 1, TILE, 1, [ramp, base - 2]);
  }
  t.wear(18, -1, undefined, 5);
};

/** Large flat panels with thin gaps. */
export const panels = (ramp: RampName, base: number, w = 48, h = 16): Paint => (t) => {
  t.fill([ramp, base]);
  each(w, (x) => {
    t.rect(x, 0, 1, TILE, [ramp, base - 2]);
    t.rect(x + 1, 0, 1, TILE, [ramp, base + 1]);
  });
  each(h, (y) => t.rect(0, y + h - 1, TILE, 1, [ramp, base - 1]));
};

// Openings.

export type Behind = 'dark' | 'curtain' | 'curtains' | 'net' | 'blind' | 'office' | 'frosted';

/** Glass with what can be seen behind it. */
export function glass(t: Tile, x: number, y: number, w: number, h: number, behind: Behind, cloth: Ink = ['plaster', 1]): void {
  if (behind === 'frosted') {
    t.rect(x, y, w, h, ['glass', 3], DIM);
    for (let j = 0; j < h; j += 2) for (let i = (j / 2) % 2; i < w; i += 4) t.dot(x + i, y + j, ['glass', 4], DIM);
    return;
  }
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      // The sky in it, in slanted bars.
      const bar = (i + j) % 34;
      const light = j < h * 0.35 ? 1 : 0;
      t.dot(x + i, y + j, ['glass', bar < 5 ? 2 + light : bar === 7 ? 2 : 1 + light], LIT);
    }
  }
  t.rect(x, y, w, 1, ['glass', 0], DIM);
  const fold = (from: number, wide: number, long: number): void => {
    for (let i = 0; i < wide; i++) t.rect(from + i, y + 1, 1, long, [cloth[0], cloth[1] + (i % 4 === 1 ? 1 : i % 4 === 3 ? -1 : 0)], DIM);
  };
  if (behind === 'curtain') fold(x, Math.round(w * 0.42), h - 1);
  if (behind === 'curtains') {
    fold(x, Math.round(w * 0.26), h - 1);
    fold(x + w - Math.round(w * 0.26), Math.round(w * 0.26), h - 1);
  }
  if (behind === 'net') for (let j = 1; j < h; j++) for (let i = 0; i < w; i++) t.dot(x + i, y + j, ['glass', i % 6 === 2 || (i % 6 === 4 && j % 3 === 0) ? 4 : 3], DIM);
  if (behind === 'blind') {
    const long = Math.round(h * 0.55);
    for (let j = 1; j < long; j++) t.rect(x, y + j, w, 1, [cloth[0], cloth[1] + (j % 3 === 0 ? -1 : 1)], DIM);
  }
  if (behind === 'office') {
    // Ceiling lights and the backs of screens.
    for (let i = 4; i < w - 6; i += 14) t.rect(x + i, y + 3, 7, 1, ['glass', 4], LIT);
    for (let i = 2; i < w - 8; i += 18) t.rect(x + i, y + h - 6, 8, 5, ['glass', 0], DIM);
  }
}

export interface Window {
  x: number;
  y: number;
  w: number;
  h: number;
  frame: Ink;
  /** How many panes stand side by side. */
  panes?: number;
  behind?: Behind;
  cloth?: Ink;
  /** The ledge under it. */
  sill?: Ink;
  /** The wall around it, for the shade it is set back in. */
  wall?: Ink;
  /** A bar across at this share of the height. */
  bar?: number;
}

export function windowIn(t: Tile, { x, y, w, h, frame, panes = 2, behind = 'dark', cloth, sill, wall, bar }: Window): void {
  if (wall) t.frame(x - 1, y - 1, w + 2, h + 2, [wall[0], wall[1] - 1]);
  t.rect(x, y, w, h, frame);
  const [ix, iy, iw, ih] = [x + 2, y + 2, w - 4, h - 4];
  glass(t, ix, iy, iw, ih, behind, cloth);
  for (let p = 1; p < panes; p++) {
    const at = ix + Math.round((iw * p) / panes) - 1;
    t.rect(at, iy, 2, ih, frame);
    t.rect(at + 2, iy, 1, ih, ['glass', 0]);
  }
  if (bar !== undefined) t.rect(ix, iy + Math.round(ih * bar), iw, 2, frame);
  // The lintel's shadow falls on the top and left of the frame.
  t.rect(x, y, w, 1, ['ink', 0]);
  t.rect(x, y, 1, h, [frame[0], frame[1] - 1]);
  if (!sill) return;
  t.rect(x - 2, y + h, w + 4, 2, sill);
  t.rect(x - 2, y + h + 2, w + 4, 1, ['ink', 0]);
  t.stain(x - 1, y + h + 3, 3, 14);
  t.stain(x + w - 3, y + h + 3, 4, 18);
}

/** An air-conditioner's outside box on its brackets, 0.8 by 0.6 m. */
export function coolerBox(t: Tile, x: number, y: number): void {
  t.rect(x + 1, y + 19, 24, 2, ['ink', 0]);
  t.rect(x, y, 26, 19, ['metal', 3]);
  t.frame(x, y, 26, 19, ['metal', 1]);
  t.rect(x + 1, y + 1, 24, 1, ['paint', 2]);
  for (let j = 0; j < 13; j++) {
    for (let i = 0; i < 13; i++) {
      const off = Math.hypot(i - 6, j - 6);
      if (off < 6.6) t.dot(x + 3 + i, y + 3 + j, off > 5.6 ? ['metal', 0] : off < 1.6 ? ['metal', 2] : ['metal', (j + (i > 6 ? 1 : 0)) % 3 === 0 ? 1 : 0]);
    }
  }
  for (let j = 4; j < 16; j += 3) t.rect(x + 18, y + j, 6, 1, ['metal', 1]);
  t.rect(x + 3, y + 21, 2, 4, ['metal', 0]);
  t.rect(x + 21, y + 21, 2, 4, ['metal', 0]);
  t.stain(x + 9, y + 21, 4, 22);
}

/** A sliding door out to a balcony, as wide as given and 2.2 m high. */
export function balconyDoor(t: Tile, x: number, w: number, frame: Ink, behind: Behind, cloth?: Ink): void {
  windowIn(t, { x, y: 26, w, h: 66, frame, behind, ...(cloth ? { cloth } : {}) });
  t.rect(x - 1, 92, w + 2, 4, ['concrete', 1]);
}

/** A door of real size, 0.9 by 2.1 m, or two leaves of it. */
export function doorIn(t: Tile, x: number, leaves: 1 | 2, ink: Ink, look: 'solid' | 'glazed' | 'panel'): void {
  const w = 29 * leaves;
  const y = 96 - 67;
  t.rect(x - 2, y - 2, w + 4, 69, [ink[0], ink[1] - 1]);
  t.rect(x - 2, y - 2, w + 4, 1, ['ink', 0]);
  for (let n = 0; n < leaves; n++) {
    const lx = x + n * 29;
    t.rect(lx, y, 29, 67, ink);
    t.frame(lx, y, 29, 67, [ink[0], ink[1] - 1]);
    t.rect(lx + 1, y + 1, 27, 1, [ink[0], ink[1] + 1]);
    if (look === 'glazed') glass(t, lx + 4, y + 4, 21, 52, 'dark');
    if (look === 'panel') {
      for (const [py, ph] of [[6, 22], [34, 26]] as const) {
        for (const px of [4, 16]) {
          t.rect(lx + px, y + py, 9, ph, [ink[0], ink[1] - 1]);
          t.rect(lx + px + 1, y + py + 1, 8, ph - 1, [ink[0], ink[1] + 1]);
          t.rect(lx + px + 1, y + py + 1, 7, ph - 2, ink);
        }
      }
    }
    if (look === 'solid') t.rect(lx + 8, y + 8, 13, 16, ['glass', 2], DIM);
    const hand = leaves === 2 && n === 0 ? lx + 25 : leaves === 2 ? lx + 2 : lx + 24;
    t.rect(hand, y + 32, 2, 7, ['metal', 3]);
    t.rect(hand, y + 39, 2, 1, ['ink', 0]);
  }
  t.rect(x - 4, 94, w + 8, 2, ['concrete', 3]);
}

/** A rolling shutter over a whole bay. */
export function shutter(t: Tile, x: number, y: number, w: number, h: number, ink: Ink): void {
  for (let j = 0; j < h; j++) t.rect(x, y + j, w, 1, [ink[0], ink[1] + (j % 4 === 0 ? 1 : j % 4 === 3 ? -1 : 0)]);
  t.rect(x, y, w, 2, ['ink', 0]);
  t.rect(x, y, 1, h, [ink[0], ink[1] - 1]);
  t.rect(x + w - 1, y, 1, h, [ink[0], ink[1] - 1]);
  t.rect(x, y + h - 4, w, 3, [ink[0], ink[1] - 1]);
  t.rect(x + Math.floor(w / 2) - 4, y + h - 3, 8, 1, ['metal', 3]);
  t.wear(16, -1, [x + 2, y + 4, w - 6, h - 10], 6);
}

/** Dirt splashed up from the ground, and a low step of another colour. */
export function plinth(t: Tile, ink: Ink, h = 9): void {
  t.rect(0, 96 - h, TILE, h, ink);
  t.rect(0, 96 - h, TILE, 1, [ink[0], ink[1] + 1]);
  t.rect(0, 95, TILE, 1, ['ink', 0]);
  t.wear(16, -1, [0, 97 - h, TILE, h - 2], 5);
}

/** The edge of the floor slab above. */
export function slabLine(t: Tile, ink: Ink, h = 6): void {
  t.rect(0, 0, TILE, h, ink);
  t.rect(0, 0, TILE, 1, [ink[0], ink[1] + 1]);
  t.rect(0, h - 1, TILE, 1, [ink[0], ink[1] - 1]);
  t.rect(0, h, TILE, 1, ['ink', 0]);
}

/** The line along the top of a wall. */
export function cornice(t: Tile, ink: Ink): void {
  t.rect(0, 0, TILE, 7, ink);
  t.rect(0, 0, TILE, 1, [ink[0], ink[1] + 1]);
  t.rect(0, 3, TILE, 1, [ink[0], ink[1] - 1]);
  t.rect(0, 6, TILE, 1, [ink[0], ink[1] - 2]);
  t.rect(0, 7, TILE, 1, ['ink', 0]);
}

/** Washing on a pole. */
export function washing(t: Tile, x: number, y: number, w: number): void {
  t.rect(x, y, w, 1, ['metal', 3]);
  const cloths: Ink[] = [['paint', 1], ['blue', 1], ['paint', 2], ['red', 1], ['tile', 3], ['paint', 0]];
  for (let at = x + 2, n = t.rng.int(0, 5); at < x + w - 9; n++) {
    const ink = cloths[n % cloths.length] as Ink;
    const [cw, ch] = [t.rng.int(7, 12), t.rng.int(13, 24)];
    if (at + cw > x + w) break;
    t.rect(at, y + 1, cw, ch, ink);
    t.rect(at + cw - 1, y + 1, 1, ch, [ink[0], ink[1] - 1]);
    t.rect(at + Math.floor(cw / 3), y + 4, 1, ch - 4, [ink[0], ink[1] - 1]);
    at += cw + t.rng.int(1, 4);
  }
}

/** A drain pipe from top to bottom, which goes on from storey to storey. */
export function pipe(t: Tile, x: number, ink: Ink = ['metal', 2]): void {
  t.rect(x, 0, 1, TILE, [ink[0], ink[1] + 1]);
  t.rect(x + 1, 0, 2, TILE, ink);
  t.rect(x + 3, 0, 1, TILE, [ink[0], ink[1] - 1]);
  t.rect(x + 4, 0, 1, TILE, ['ink', 0]);
  t.rect(x - 1, 60, 6, 2, [ink[0], ink[1] - 1]);
}

/** A lit board with nothing readable on it: stripes and a block, as a sign looks from afar. */
export function boardSign(t: Tile, x: number, y: number, w: number, h: number, ink: Ink, mark: Ink): void {
  t.rect(x, y, w, h, ink, SIGN);
  t.frame(x, y, w, h, [ink[0], ink[1] - 1]);
  const mid = y + Math.floor(h / 2);
  t.rect(x + 4, mid - 3, 6, 6, mark, SIGN);
  for (let i = x + 14; i < x + w - 6; i += 7) t.rect(i, mid - 2, 4, 4, mark, SIGN);
}
