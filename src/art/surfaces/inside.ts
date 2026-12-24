import type { InsideId } from '../../content/surfaces.ts';
import { glass, panels, stone } from './parts.ts';
import { type Ink, LIT, SIGN, TILE, type Tile } from './tile.ts';

type Paint = (t: Tile) => void;

/** The board along the foot of a wall. */
const skirting = (t: Tile, ink: Ink, h = 4): void => {
  t.rect(0, TILE - h, TILE, h, ink);
  t.rect(0, TILE - h, TILE, 1, [ink[0], ink[1] + 1]);
  t.rect(0, TILE - 1, TILE, 1, ['ink', 0]);
};

/** Marks of hands, bags and chairs, low on a wall. */
const scuffs = (t: Tile, count: number): void => t.wear(count, -1, [0, 52, TILE, 38], 5);

/** Boards of a floor, each of its own tone, with their ends in steps. */
const planks: Paint = (t) => {
  for (let y = 0, row = 0; y < TILE; y += 6, row++) {
    const ends = [(row * 29) % TILE, (row * 29 + 51) % TILE] as const;
    ends.forEach((x, i) => {
      const long = ((ends[(i + 1) % 2] as number) - x + TILE) % TILE;
      const tone = t.rng.next() < 0.18 ? 1 : 2;
      t.rect(x, y, long, 6, ['wood', tone]);
      t.rect(x, y + 5, long, 1, ['wood', tone - 1]);
      t.rect(x, y, 1, 5, ['wood', tone - 1]);
    });
  }
  t.wear(30, -1, undefined, 7);
};

/** Plaster with a coat of paint, quieter than what stands in the rain. */
const painted = (ramp: 'paint', base: number): Paint => (t) => {
  t.fill([ramp, base]);
  t.wear(9, -1, [0, 24, TILE, 68], 3);
};

const PAINTS: Record<InsideId, Paint> = {
  'wall-plaster': (t) => {
    painted('paint', 1)(t);
    scuffs(t, 12);
    skirting(t, ['concrete', 1]);
  },
  'wall-paper': (t) => {
    t.fill(['plaster', 2]);
    for (let x = 4; x < TILE; x += 12) t.rect(x, 0, 1, TILE, ['plaster', 1]);
    for (let x = 10; x < TILE; x += 12) t.rect(x, 0, 1, TILE, ['plaster', 3]);
    t.wear(12, -1, [0, 30, TILE, 60], 4);
    skirting(t, ['wood', 1], 5);
  },
  // Gloss paint up to the shoulder, as in halls that many people pass through.
  'wall-paint': (t) => {
    painted('paint', 1)(t);
    t.rect(0, 54, TILE, 42, ['tile', 2]);
    t.rect(0, 54, TILE, 1, ['tile', 3]);
    t.rect(0, 53, TILE, 1, ['tile', 0]);
    scuffs(t, 14);
    skirting(t, ['tile', 0]);
  },
  'wall-block': (t) => {
    stone('concrete', 3, 16, 8)(t);
    scuffs(t, 20);
    t.rect(0, TILE - 2, TILE, 2, ['concrete', 1]);
  },
  'floor-concrete': (t) => {
    t.fill(['concrete', 2]);
    t.wear(90, -1, undefined, 4);
    t.wear(60, 1, undefined, 3);
    t.rect(0, 0, TILE, 1, ['concrete', 1]);
    t.rect(0, 0, 1, TILE, ['concrete', 1]);
    t.crack(58, 22, 1, 1, 30, ['concrete', 1]);
  },
  'floor-boards': planks,
  'floor-tile': (t) => {
    for (let y = 0; y < TILE; y += 16) {
      for (let x = 0; x < TILE; x += 16) {
        const luck = t.rng.next();
        t.rect(x, y, 16, 16, ['paint', luck < 0.12 ? 0 : 1]);
        t.rect(x, y, 15, 1, ['paint', 2]);
        t.rect(x + 15, y, 1, 16, ['concrete', 3]);
      }
      t.rect(0, y + 15, TILE, 1, ['concrete', 3]);
    }
    t.wear(20, -1, undefined, 3);
  },
  'floor-carpet': (t) => {
    // Tiles of gray-blue carpet, laid crosswise by turns.
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const along = (Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0 ? x : y;
        t.dot(x, y, along % 4 === 0 ? ['glass', 1] : ['glass', 2]);
      }
    }
    t.wear(40, -1, undefined, 3);
  },
  'floor-lino': (t) => {
    for (let y = 0; y < TILE; y += 24) for (let x = 0; x < TILE; x += 24) t.rect(x, y, 24, 24, ['tile', (x + y) % 48 === 0 ? 2 : 3]);
    t.wear(40, -1, undefined, 3);
  },
  // One step from front to back is 9 texels: the light edge is its nose.
  tread: (t) => {
    t.fill(['concrete', 3]);
    t.wear(50, -1, undefined, 5);
    for (let y = 0; y < TILE; y += 8) {
      t.rect(0, y, TILE, 2, ['concrete', 4]);
      t.rect(0, y + 2, TILE, 1, ['concrete', 1]);
    }
  },
  'stair-side': (t) => {
    t.fill(['concrete', 1]);
    t.wear(60, -1, undefined, 5);
    t.wear(30, 1, undefined, 4);
  },
  // Two leaves of steel, 0.9 m wide together and 2.1 m high, in the middle of the tile.
  'lift-door': (t) => {
    t.fill(['metal', 1]);
    panels('metal', 2, 48, 96)(t);
    t.rect(47, 0, 2, TILE, ['ink', 0]);
    for (const x of [6, 14, 22, 30, 60, 68, 76, 84]) t.rect(x, 0, 1, TILE, ['metal', 3]);
    t.wear(16, -1, [2, 40, 92, 50], 5);
    t.rect(0, 90, TILE, 6, ['metal', 1]);
  },
  'lift-wall': (t) => {
    panels('wood', 1, 32, 48)(t);
    t.rect(0, 62, TILE, 3, ['metal', 3]);
    t.rect(0, 65, TILE, 1, ['ink', 0]);
    // The buttons, lit all the time.
    for (let n = 0; n < 6; n++) t.rect(42 + (n % 2) * 6, 40 + (n >> 1) * 6, 3, 3, ['warmLight', 2], SIGN);
    t.rect(0, 88, TILE, 8, ['metal', 1]);
  },
  'lift-floor': (t) => {
    t.fill(['metal', 1]);
    for (let y = 0; y < TILE; y += 8) for (let x = (y / 8) % 2 === 0 ? 0 : 4; x < TILE; x += 8) t.rect(x + 1, y + 3, 3, 1, ['metal', 2]);
  },
  // A door inside: 0.9 by 2.1 m from the left side of the tile, standing on its foot.
  'door-leaf': (t) => {
    t.fill(['wood', 1]);
    t.rect(0, 29, 29, 67, ['wood', 2]);
    t.frame(0, 29, 29, 67, ['wood', 0]);
    for (const [y, h] of [[35, 24], [64, 26]] as const) {
      t.rect(5, y, 19, h, ['wood', 1]);
      t.rect(6, y + 1, 18, h - 1, ['wood', 2]);
    }
    t.rect(23, 62, 3, 2, ['metal', 3]);
  },
  frame: (t) => {
    t.fill(['metal', 2]);
    t.wear(30, -1, undefined, 6);
  },
  // Glass: only the light in it is there, in slanted bars. Where nothing is there is no glow.
  pane: (t) => {
    glass(t, 0, 0, TILE, TILE, 'dark');
    t.glow.fill(0);
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const bar = (x + y) % 48;
        if ((bar < 5 || bar === 8) && (x + y * 2) % 3 === 0) t.dot(x, y, ['glass', 4], LIT);
      }
    }
  },
  handrail: (t) => {
    t.fill(['metal', 1]);
    t.rect(0, 0, TILE, 24, ['metal', 2]);
  },
};

export const drawInside = (t: Tile, id: InsideId): void => PAINTS[id](t);
