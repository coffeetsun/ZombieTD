import type { GroundId } from '../../content/surfaces.ts';
import { type Ink, TILE, type Tile } from './tile.ts';

type Paint = (t: Tile) => void;

const asphalt = (t: Tile): void => {
  t.fill(['asphalt', 2]);
  t.wear(110, -1, undefined, 2);
  t.wear(90, 1, undefined, 2);
};

/** Slabs of `w` by `h` texels, each row pushed over by `shift`. */
const slabs = (ink: Ink, w: number, h: number, shift: number, joint: Ink, odd = 0.05): Paint => (t) => {
  for (let y = 0, row = 0; y < TILE; y += h, row++) {
    for (let x = 0; x < TILE; x += w) {
      const px = x + (row * shift) % w;
      const luck = t.rng.next();
      t.rect(px, y, w, h, [ink[0], ink[1] + (luck < odd ? -1 : luck > 1 - odd ? 1 : 0)]);
      t.rect(px, y, w - 1, 1, [ink[0], ink[1] + 1]);
      t.rect(px + w - 1, y, 1, h, joint);
    }
    t.rect(0, y + h - 1, TILE, 1, joint);
  }
};

const grass = (tufts: number, flowers: boolean): Paint => (t) => {
  t.fill(['leaf', 2]);
  // Blades stand in little groups, light at the tip and dark at the foot.
  for (let n = 0; n < tufts; n++) {
    const [x, y] = [t.rng.int(0, TILE - 1), t.rng.int(0, TILE - 1)];
    const light = t.rng.next() < 0.45;
    t.dot(x, y, ['leaf', light ? 3 : 1]);
    t.dot(x, y + 1, ['leaf', light ? 3 : 1]);
    t.dot(x + 2, y + 1, ['leaf', light ? 3 : 1]);
    if (light) t.dot(x + 1, y + 2, ['leaf', 1]);
  }
  if (!flowers) return;
  for (let n = 0; n < 7; n++) t.dot(t.rng.int(0, TILE - 1), t.rng.int(0, TILE - 1), n % 3 === 0 ? ['yellow', 1] : ['paint', 1]);
  for (let n = 0; n < 5; n++) {
    const [x, y] = [t.rng.int(0, TILE - 1), t.rng.int(0, TILE - 1)];
    t.rect(x, y, 3, 2, ['earth', 2]);
    t.dot(x + 1, y + 2, ['earth', 1]);
  }
};

const water = (step: number): Paint => (t) => {
  t.fill(['water', 1]);
  // Ripples: short bars that lie level, brighter on their upper side.
  for (let n = 0; n < 46; n++) {
    const [x, y, w] = [t.rng.int(0, TILE - 1), t.rng.int(0, 23) * 4, t.rng.int(4, 13)];
    const at = x + step * (n % 2 === 0 ? 3 : -3);
    const light = n % 5 === 0;
    t.rect(at, y + (step * (n % 3 === 0 ? 1 : 0)), w, 1, ['water', light ? 3 : 2]);
    t.rect(at + 1, y + 1 + (step * (n % 3 === 0 ? 1 : 0)), w - 1, 1, ['water', 0]);
  }
};

/** Rows of roof tiles, each row lying over the next. */
const roofTiles = (ramp: Ink[0], base: number, w: number): Paint => (t) => {
  for (let y = 0, row = 0; y < TILE; y += 8, row++) {
    const off = (row % 2) * (w / 2);
    for (let x = 0; x < TILE; x += w) {
      const luck = t.rng.next();
      const tone = base + (luck < 0.14 ? -1 : luck > 0.9 ? 1 : 0);
      t.rect(x + off, y, w, 8, [ramp, tone]);
      t.rect(x + off, y + 6, w, 1, [ramp, tone + 1]);
      t.rect(x + off + w - 1, y, 1, 7, [ramp, base - 1]);
    }
    t.rect(0, y + 7, TILE, 1, [ramp, base - 2]);
  }
};

const PAINTS: Record<GroundId, Paint> = {
  'asphalt-a': asphalt,
  'asphalt-b': (t) => {
    asphalt(t);
    t.crack(20, 12, 1, 1, 60, ['asphalt', 0]);
    t.crack(38, 34, -1, 1, 26, ['asphalt', 0]);
    // Old oil.
    for (let n = 0; n < 30; n++) t.shift(66 + t.rng.int(0, 11), 60 + t.rng.int(0, 7), -1);
  },
  'asphalt-c': (t) => {
    asphalt(t);
    // A mended trench.
    t.rect(12, 14, 36, 54, ['asphalt', 1]);
    t.wear(40, 1, [13, 15, 34, 52], 2);
    t.frame(12, 14, 36, 54, ['asphalt', 0]);
    // A drain cover, 0.6 m across.
    for (let j = 0; j < 20; j++) {
      for (let i = 0; i < 20; i++) {
        const off = Math.hypot(i - 9.5, j - 9.5);
        if (off < 10) t.dot(64 + i, 56 + j, off > 8.6 ? ['ink', 0] : ['metal', (i >> 1) % 2 === (j >> 1) % 2 ? 1 : 0]);
      }
    }
  },
  'asphalt-centre': (t) => {
    asphalt(t);
    worn(t, 45, 6, ['paint', 1]);
  },
  'asphalt-edge': (t) => {
    asphalt(t);
    // Runs along the outer side, a third of a metre in.
    worn(t, 10, 5, ['paint', 1]);
    t.wear(30, -1, [0, 0, 9, TILE], 4);
  },
  zebra: (t) => {
    asphalt(t);
    // Bars half a metre wide with half a metre between.
    for (const x of [8, 40, 72]) worn(t, x, 16, ['paint', 1]);
  },
  'pavement-a': slabs(['concrete', 3], 32, 16, 16, ['concrete', 2]),
  'pavement-b': (t) => {
    slabs(['concrete', 3], 32, 16, 16, ['concrete', 2])(t);
    t.rect(66, 34, 12, 12, ['metal', 1]);
    t.frame(66, 34, 12, 12, ['metal', 0]);
    for (let j = 36; j < 45; j += 2) t.rect(68, j, 8, 1, ['ink', 0]);
    t.crack(12, 60, 1, 1, 20, ['concrete', 1]);
    for (const [x, y] of [[30, 10], [54, 71], [15, 84]] as const) t.rect(x, y, 2, 1, ['asphalt', 1]);
  },
  kerb: (t) => {
    t.fill(['concrete', 4]);
    t.wear(60, -1, undefined, 3);
    for (const y of [0, 32, 64]) t.rect(0, y, TILE, 1, ['concrete', 1]);
  },
  path: slabs(['plaster', 0], 16, 16, 0, ['concrete', 1], 0.025),
  steps: (t) => {
    for (let y = 0; y < TILE; y += 12) {
      t.rect(0, y, TILE, 9, ['concrete', 3]);
      t.rect(0, y, TILE, 1, ['concrete', 4]);
      t.rect(0, y + 9, TILE, 3, ['concrete', 1]);
    }
    t.wear(50, -1, undefined, 3);
  },
  'grass-a': grass(230, false),
  'grass-b': grass(260, true),
  'grass-c': (t) => {
    grass(210, false)(t);
    for (let n = 0; n < 70; n++) {
      const a = t.rng.next() * 7;
      const r = t.rng.next() * 15;
      t.rect(50 + Math.cos(a) * r, 46 + Math.sin(a) * r * 0.7, 2, 1, ['earth', n % 4 === 0 ? 1 : 2]);
    }
  },
  earth: (t) => {
    t.fill(['earth', 2]);
    t.wear(120, -1, undefined, 3);
    t.wear(80, 1, undefined, 2);
    for (let n = 0; n < 16; n++) {
      const [x, y] = [t.rng.int(0, TILE - 1), t.rng.int(0, TILE - 1)];
      t.rect(x, y, 2, 1, ['concrete', 3]);
      t.rect(x, y + 1, 2, 1, ['earth', 0]);
    }
  },
  // Rows of a crop, half a metre from one to the next, with earth between them.
  'field-rows': (t) => {
    t.fill(['earth', 1]);
    t.wear(70, 1, undefined, 3);
    for (let row = 0; row < 6; row++) for (let x = 0; x < TILE; x += 2) {
      const y = row * 16 + 5 + t.rng.int(0, 1);
      t.rect(x, y, 2, 5 + t.rng.int(0, 2), ['leaf', t.rng.next() < 0.35 ? 2 : 1]);
      if (t.rng.next() < 0.3) t.dot(x, y - 1, ['leaf', 3]);
    }
  },
  // Ripe grain, bent a little by the wind, with the tracks of a tractor through it.
  'field-grain': (t) => {
    t.fill(['wood', 3]);
    for (let n = 0; n < 900; n++) {
      const [x, y] = [t.rng.int(0, TILE - 1), t.rng.int(0, TILE - 1)];
      t.rect(x, y, 1, 2, n % 3 === 0 ? ['wood', 2] : n % 7 === 0 ? ['yellow', 1] : ['plaster', 1]);
    }
    for (const y of [30, 66]) for (let x = 0; x < TILE; x++) if (t.rng.next() < 0.7) t.rect(x, y + t.rng.int(0, 1), 1, 2, ['earth', 2]);
  },
  // Bare ground between buildings in a town: poured in bays, stained and patched.
  'yard-a': (t) => {
    t.fill(['concrete', 2]);
    t.wear(90, -1, undefined, 4);
    t.wear(60, 1, undefined, 3);
    t.rect(0, 48, TILE, 1, ['concrete', 1]);
    t.rect(48, 0, 1, TILE, ['concrete', 1]);
    t.rect(0, 49, TILE, 1, ['concrete', 3]);
  },
  'yard-b': (t) => {
    t.fill(['concrete', 2]);
    t.wear(90, -1, undefined, 4);
    t.wear(60, 1, undefined, 3);
    t.rect(0, 48, TILE, 1, ['concrete', 1]);
    t.rect(48, 0, 1, TILE, ['concrete', 1]);
    t.rect(0, 49, TILE, 1, ['concrete', 3]);
    t.crack(30, 20, 1, 1, 44, ['concrete', 0]);
    // Weeds in the crack.
    for (const [x, y] of [[34, 26], [44, 40], [52, 47]] as const) {
      t.rect(x, y, 3, 2, ['leaf', 2]);
      t.dot(x + 1, y - 1, ['leaf', 3]);
    }
    for (let n = 0; n < 50; n++) t.shift(12 + t.rng.int(0, 17), 62 + t.rng.int(0, 13), -1);
  },
  'paved-a': slabs(['concrete', 3], 24, 24, 0, ['concrete', 2], 0.03),
  'paved-b': (t) => {
    // Bricks laid in a basket weave.
    for (let y = 0; y < TILE; y += 16) {
      for (let x = 0; x < TILE; x += 16) {
        const flat = (x / 16 + y / 16) % 2 === 0;
        for (const n of [0, 1]) {
          const luck = t.rng.next();
          const ink: Ink = ['brick', luck < 0.25 ? 1 : luck > 0.85 ? 3 : 2];
          if (flat) t.rect(x, y + n * 8, 15, 7, ink);
          else t.rect(x + n * 8, y, 7, 15, ink);
          if (flat) t.rect(x, y + n * 8 + 7, 16, 1, ['brick', 0]);
          else t.rect(x + n * 8 + 7, y, 1, 16, ['brick', 0]);
        }
        if (flat) t.rect(x + 15, y, 1, 16, ['brick', 0]);
        else t.rect(x, y + 15, 16, 1, ['brick', 0]);
      }
    }
  },
  ballast: (t) => {
    t.fill(['earth', 1]);
    stones(t, 520);
  },
  // One track, seen with the rails going up the tile: the gauge is 1.4 m, a sleeper every 0.6 m or so.
  rail: (t) => {
    t.fill(['earth', 1]);
    stones(t, 420);
    for (let y = 4; y < TILE; y += 24) {
      t.rect(12, y, 72, 8, ['wood', 1]);
      t.rect(12, y, 72, 1, ['wood', 2]);
      t.rect(12, y + 7, 72, 1, ['ink', 0]);
      t.wear(8, -1, [13, y + 1, 70, 6], 8);
    }
    for (const x of [24, 69]) {
      t.rect(x - 1, 0, 1, TILE, ['ink', 0]);
      t.rect(x, 0, 1, TILE, ['metal', 1]);
      t.rect(x + 1, 0, 1, TILE, ['metal', 3]);
      t.rect(x + 2, 0, 1, TILE, ['metal', 2]);
      t.rect(x + 3, 0, 1, TILE, ['ink', 0]);
    }
  },
  'water-a': water(0),
  'water-b': water(1),
  deck: (t) => {
    t.fill(['concrete', 3]);
    t.wear(60, -1, undefined, 6);
    t.wear(30, 1, undefined, 5);
    for (const x of [24, 60, 82]) t.stain(x, 4, 5, 60);
    t.rect(48, 0, 1, TILE, ['concrete', 1]);
    t.rect(0, 48, TILE, 1, ['concrete', 1]);
  },
  'roof-gravel': (t) => {
    t.fill(['concrete', 2]);
    for (let n = 0; n < 900; n++) t.dot(t.rng.int(0, TILE - 1), t.rng.int(0, TILE - 1), ['concrete', t.rng.int(1, 3)]);
  },
  'roof-sheet': (t) => {
    // Green felt in rolls, lapped over each other.
    t.fill(['tile', 1]);
    t.wear(80, -1, undefined, 5);
    t.wear(36, 1, undefined, 4);
    for (const x of [0, 32, 64]) {
      t.rect(x, 0, 1, TILE, ['tile', 0]);
      t.rect(x + 1, 0, 2, TILE, ['tile', 2]);
    }
    for (const [x, y] of [[1, 20], [33, 68], [65, 40]] as const) t.rect(x, y, 31, 1, ['tile', 0]);
  },
  'roof-slab': (t) => {
    slabs(['concrete', 2], 48, 48, 0, ['concrete', 1])(t);
    t.wear(50, -1, undefined, 5);
    // Where rain stands.
    for (let n = 0; n < 160; n++) {
      const a = t.rng.next() * 7;
      const r = Math.sqrt(t.rng.next());
      t.shift(56 + Math.cos(a) * r * 18, 40 + Math.sin(a) * r * 11, -1);
    }
  },
  'roof-tile-a': roofTiles('brick', 2, 12),
  'roof-tile-b': roofTiles('asphalt', 3, 16),
  // What is seen inside a building that is cut down.
  floor: (t) => {
    t.fill(['asphalt', 3]);
    t.wear(60, -1, undefined, 3);
    for (let y = 0; y < TILE; y += 24) t.rect(0, y, TILE, 1, ['asphalt', 2]);
    for (let x = 0; x < TILE; x += 24) t.rect(x, 0, 1, TILE, ['asphalt', 2]);
  },
  // Striped cloth. The building gives it its colour.
  canvas: (t) => {
    t.fill(['paint', 2]);
    for (let x = 0; x < TILE; x += 16) {
      t.rect(x, 0, 8, TILE, ['metal', 2]);
      t.rect(x + 7, 0, 1, TILE, ['metal', 1]);
      t.rect(x + 15, 0, 1, TILE, ['paint', 1]);
    }
    for (let y = 31; y < TILE; y += 32) for (let x = 0; x < TILE; x++) t.shift(x, y, -1);
  },
  // Plain painted concrete, for edges, balconies and boxes on roofs.
  render: (t) => {
    t.fill(['paint', 1]);
    t.wear(50, -1, undefined, 4);
    t.wear(24, 1, undefined, 4);
    for (const x of [18, 50, 77]) t.stain(x, 2, 4, 26);
  },
};

/** A painted line that tyres have been wearing off. */
function worn(t: Tile, x: number, w: number, ink: Ink): void {
  t.rect(x, 0, w, TILE, ink);
  for (let n = 0; n < w * 7; n++) {
    const [i, j] = [t.rng.int(0, w - 1), t.rng.int(0, TILE - 1)];
    t.rect(x + i, j, Math.min(w - i, t.rng.int(1, 3)), 1, ['paint', 0]);
  }
  for (let n = 0; n < w * 1.6; n++) {
    const [i, j] = [t.rng.int(0, w - 1), t.rng.int(0, TILE - 1)];
    t.rect(x + i, j, Math.min(w - i, 2), t.rng.int(1, 2), ['asphalt', 3]);
  }
}

function stones(t: Tile, count: number): void {
  for (let n = 0; n < count; n++) {
    const [x, y] = [t.rng.int(0, TILE - 1), t.rng.int(0, TILE - 1)];
    const ink: Ink = n % 3 === 0 ? ['earth', 2] : n % 3 === 1 ? ['concrete', 2] : ['earth', 1];
    t.rect(x, y, 3, 2, ink);
    t.dot(x, y, [ink[0], ink[1] + 1]);
    t.dot(x + 2, y + 1, ['earth', 0]);
  }
}

export const drawGround = (t: Tile, id: GroundId): void => PAINTS[id](t);
