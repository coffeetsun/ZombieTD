import type { InsideId, ThingTile } from '../../content/surfaces.ts';
import { THING_TILES } from '../../content/surfaces.ts';
import { drawThings } from '../furniture/pictures.ts';
import { glass, panels, stone } from './parts.ts';
import type { RampName } from '../../content/palette.ts';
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

/** Boards of a floor, each of its own tone, with their ends in steps. `at` is the middle tone of a ramp. */
const planksOf = (ramp: RampName, at: number): Paint => (t) => {
  for (let y = 0, row = 0; y < TILE; y += 6, row++) {
    const ends = [(row * 29) % TILE, (row * 29 + 51) % TILE] as const;
    ends.forEach((x, i) => {
      const long = ((ends[(i + 1) % 2] as number) - x + TILE) % TILE;
      const tone = t.rng.next() < 0.18 ? at - 1 : at;
      t.rect(x, y, long, 6, [ramp, tone]);
      t.rect(x, y + 5, long, 1, [ramp, tone - 1]);
      t.rect(x, y, 1, 5, [ramp, tone - 1]);
    });
  }
  t.wear(30, -1, undefined, 7);
};

const planks = planksOf('wood', 2);

/** Paper with a small pattern on it, over a board along the foot. */
const papered = (ground: Ink, other: Ink, pattern: 'plain' | 'flowers' | 'stripes', foot: Ink): Paint => (t) => {
  t.fill(ground);
  if (pattern === 'stripes') for (let x = 0; x < TILE; x += 12) t.rect(x, 0, 5, TILE, other);
  if (pattern === 'flowers') {
    // Rows of the same height as the plain ones that a high wall takes more than once.
    for (let y = 4; y < TILE; y += 16) {
      for (let x = (y / 4) % 8 === 1 ? 4 : 12; x < TILE; x += 16) {
        t.rect(x, y - 1, 1, 3, other);
        t.rect(x - 1, y, 3, 1, other);
        t.dot(x, y, [ground[0], ground[1] + 1]);
      }
    }
  }
  t.wear(10, -1, [0, 30, TILE, 60], 3);
  skirting(t, foot, 4);
};

/** Tiles up to the shoulder, with paint over them. */
const tiled = (ink: Ink, line: Ink, border: Ink, each = 8): Paint => (t) => {
  t.fill(['paint', 1]);
  const top = 30;
  t.rect(0, top, TILE, TILE - top, ink);
  for (let y = top; y < TILE; y += each) t.rect(0, y, TILE, 1, line);
  for (let x = 0; x < TILE; x += each) t.rect(x, top, 1, TILE - top, line);
  for (let i = 0; i < 18; i++) t.rect(t.rng.int(0, TILE / each - 1) * each + 1, top + 1 + t.rng.int(0, Math.floor((TILE - top) / each) - 1) * each, each - 1, each - 1, [ink[0], ink[1] - 1]);
  t.rect(0, top - 2, TILE, 3, border);
  t.rect(0, TILE - 1, TILE, 1, ['ink', 0]);
};

/** Carpet from wall to wall. */
const carpet = (ramp: RampName, at: number): Paint => (t) => {
  t.fill([ramp, at]);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) if ((x * 5 + y * 3) % 7 === 0) t.dot(x, y, [ramp, at - 1]);
  t.wear(50, 1, undefined, 3);
  t.wear(40, -1, undefined, 4);
};

/** Plaster with a coat of paint, quieter than what stands in the rain. */
const painted = (ramp: 'paint', base: number): Paint => (t) => {
  t.fill([ramp, base]);
  t.wear(9, -1, [0, 24, TILE, 68], 3);
};

/** One strong colour with a little life in it, over a board along the foot. */
const coloured = (ink: Ink, light: Ink, foot: Ink): Paint => (t) => {
  t.fill(ink);
  for (let i = 0; i < 14; i++) t.rect(t.rng.int(0, TILE - 10), t.rng.int(26, TILE - 8), t.rng.int(4, 12), 1, light);
  t.wear(8, -1, [0, 40, TILE, 50], 4);
  skirting(t, foot, 4);
};

/** Square slabs with a shine on their upper edge, a few of them darker. */
const slabs = (each: number, ink: Ink, dark: Ink, line: Ink): Paint => (t) => {
  for (let y = 0; y < TILE; y += each) for (let x = 0; x < TILE; x += each) {
    t.rect(x, y, each, each, t.rng.next() < 0.2 ? dark : ink);
    t.rect(x + 2, y + 2, Math.max(2, each >> 2), 1, lighterOf(ink));
    t.rect(x, y + each - 1, each, 1, line);
    t.rect(x + each - 1, y, 1, each, line);
  }
  t.wear(18, -1, undefined, 4);
};
const lighterOf = ([ramp, at]: Ink): Ink => [ramp, at + 1];

const PAINTS: Record<Exclude<InsideId, ThingTile>, Paint> = {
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
  'wall-blue': papered(['glass', 4], ['glass', 3], 'plain', ['paint', 1]),
  'wall-green': papered(['tile', 3], ['tile', 2], 'plain', ['wood', 1]),
  'wall-rose': papered(['plaster', 2], ['brick', 3], 'flowers', ['paint', 1]),
  'wall-white': papered(['paint', 2], ['paint', 1], 'plain', ['paint', 1]),
  'wall-flowers': papered(['plaster', 3], ['brick', 3], 'flowers', ['wood', 1]),
  'wall-stripes': papered(['paint', 1], ['tile', 3], 'stripes', ['paint', 1]),
  'wall-tiles': tiled(['paint', 2], ['paint', 0], ['blue', 2]),
  'wall-tiles-green': tiled(['tile', 3], ['tile', 1], ['green', 1], 12),
  'wall-tiles-blue': tiled(['glass', 4], ['paint', 1], ['blue', 1], 6),
  'wall-board': (t) => {
    // Boards up to the hip, paper over them.
    t.fill(['plaster', 3]);
    t.rect(0, 62, TILE, 34, ['wood', 2]);
    for (let x = 0; x < TILE; x += 6) t.rect(x, 63, 1, 33, ['wood', 1]);
    t.rect(0, 60, TILE, 3, ['wood', 1]);
    t.wear(14, -1, [0, 62, TILE, 30], 3);
    t.rect(0, TILE - 1, TILE, 1, ['ink', 0]);
  },
  'wall-block': (t) => {
    stone('concrete', 3, 16, 8)(t);
    scuffs(t, 20);
    t.rect(0, TILE - 2, TILE, 2, ['concrete', 1]);
  },
  // What shops choose from: one strong colour, brick, slats of wood, and the tiles and steel of kitchens and cold rooms.
  'wall-dark': coloured(['asphalt', 1], ['asphalt', 2], ['ink', 0]),
  'wall-red': coloured(['red', 0], ['red', 1], ['wood', 0]),
  'wall-teal': coloured(['green', 0], ['green', 1], ['wood', 0]),
  'wall-yellow': coloured(['warmLight', 2], ['warmLight', 3], ['wood', 1]),
  'wall-navy': coloured(['blue', 0], ['blue', 1], ['ink', 0]),
  'wall-pink': coloured(['plaster', 3], ['paint', 2], ['brick', 3]),
  'wall-brick': (t) => {
    t.fill(['brick', 1]);
    for (let y = 0; y < TILE; y += 4) {
      for (let x = (y / 4) % 2 === 0 ? 0 : -4; x < TILE; x += 8) {
        const luck = t.rng.next();
        t.rect(x, y, 7, 3, ['brick', luck < 0.15 ? 1 : luck < 0.75 ? 2 : 3]);
      }
    }
    t.wear(24, -1, [0, 24, TILE, 72], 4);
    t.rect(0, TILE - 2, TILE, 2, ['ink', 0]);
  },
  'wall-slats': (t) => {
    t.fill(['wood', 1]);
    for (let x = 0; x < TILE; x += 6) {
      t.rect(x, 0, 4, TILE, ['wood', 2]);
      t.rect(x, 0, 1, TILE, ['earth', 3]);
      t.rect(x + 4, 0, 2, TILE, ['wood', 0]);
    }
    skirting(t, ['wood', 0], 4);
  },
  'wall-kitchen': (t) => {
    t.fill(['paint', 2]);
    for (let y = 0; y < TILE; y += 8) {
      t.rect(0, y + 7, TILE, 1, ['paint', 0]);
      for (let x = (y / 8) % 2 === 0 ? 0 : 8; x < TILE; x += 16) t.rect(x, y, 1, 7, ['paint', 0]);
    }
    t.wear(20, -1, [0, 50, TILE, 44], 5);
    t.rect(0, TILE - 5, TILE, 5, ['metal', 1]);
  },
  'wall-steel': (t) => {
    t.fill(['metal', 3]);
    for (let x = 0; x < TILE; x += 32) {
      t.rect(x, 0, 1, TILE, ['metal', 1]);
      t.rect(x + 1, 0, 1, TILE, ['paint', 1]);
    }
    t.wear(16, -1, [0, 30, TILE, 60], 7);
    t.rect(0, TILE - 6, TILE, 6, ['metal', 1]);
  },
  'floor-white': slabs(32, ['paint', 2], ['paint', 1], ['paint', 0]),
  'floor-dark-tiles': slabs(24, ['asphalt', 2], ['asphalt', 1], ['ink', 0]),
  'floor-red-tiles': slabs(12, ['brick', 2], ['brick', 1], ['earth', 1]),
  'floor-terrazzo': (t) => {
    t.fill(['paint', 1]);
    const chips: readonly Ink[] = [['paint', 0], ['earth', 3], ['tile', 2], ['brick', 3], ['paint', 2]];
    for (let i = 0; i < 520; i++) t.rect(t.rng.int(0, TILE - 1), t.rng.int(0, TILE - 1), t.rng.int(1, 2), 1, chips[t.rng.int(0, chips.length - 1)] as Ink);
    t.rect(0, 0, TILE, 1, ['metal', 3]);
    t.rect(0, 0, 1, TILE, ['metal', 3]);
  },
  'floor-polished': (t) => {
    t.fill(['concrete', 3]);
    t.wear(70, 1, undefined, 9);
    t.wear(40, -1, undefined, 7);
    t.rect(0, 0, TILE, 1, ['concrete', 2]);
    t.rect(0, 0, 1, TILE, ['concrete', 2]);
  },
  'floor-rubber': (t) => {
    t.fill(['asphalt', 1]);
    for (let i = 0; i < 260; i++) t.dot(t.rng.int(0, TILE - 1), t.rng.int(0, TILE - 1), t.rng.next() < 0.7 ? ['asphalt', 3] : ['blue', 2]);
    for (let y = 0; y < TILE; y += 32) t.rect(0, y, TILE, 1, ['asphalt', 0]);
    for (let x = 0; x < TILE; x += 32) t.rect(x, 0, 1, TILE, ['asphalt', 0]);
  },
  // Small six-sided tiles, now and then a dark one.
  'floor-hex': (t) => {
    t.fill(['paint', 0]);
    for (let y = 0, row = 0; y < TILE; y += 6, row++) {
      for (let x = row % 2 === 0 ? 0 : -4; x < TILE; x += 8) {
        const ink: Ink = (row % 4 === 0 && ((x / 8) | 0) % 4 === 1) ? ['asphalt', 1] : ['paint', 2];
        t.rect(x + 2, y, 4, 1, ink);
        t.rect(x + 1, y + 1, 6, 1, ink);
        t.rect(x, y + 2, 7, 2, ink);
        t.rect(x + 1, y + 4, 6, 1, ink);
      }
    }
    t.wear(26, -1, undefined, 3);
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
  'floor-boards-dark': planksOf('wood', 1),
  'floor-boards-pale': planksOf('plaster', 2),
  'floor-parquet': (t) => {
    // Short boards, crosswise by turns.
    for (let y = 0; y < TILE; y += 16) {
      for (let x = 0; x < TILE; x += 16) {
        const flat = (x + y) % 32 === 0;
        for (let i = 0; i < 16; i += 4) {
          const tone = t.rng.next() < 0.3 ? 2 : 3;
          if (flat) {
            t.rect(x, y + i, 16, 4, ['earth', tone]);
            t.rect(x, y + i + 3, 16, 1, ['earth', tone - 1]);
          } else {
            t.rect(x + i, y, 4, 16, ['earth', tone]);
            t.rect(x + i + 3, y, 1, 16, ['earth', tone - 1]);
          }
        }
      }
    }
    t.wear(24, -1, undefined, 4);
  },
  'floor-carpet-red': carpet('brick', 1),
  'floor-carpet-sand': carpet('plaster', 1),
  'floor-lino-brown': (t) => {
    for (let y = 0; y < TILE; y += 24) for (let x = 0; x < TILE; x += 24) t.rect(x, y, 24, 24, ['earth', (x + y) % 48 === 0 ? 2 : 3]);
    t.wear(50, -1, undefined, 4);
  },
  'floor-check': (t) => {
    for (let y = 0; y < TILE; y += 12) for (let x = 0; x < TILE; x += 12) t.rect(x, y, 12, 12, (x + y) % 24 === 0 ? ['paint', 1] : ['concrete', 1]);
    t.wear(26, -1, undefined, 3);
  },
  'floor-small-tiles': (t) => {
    for (let y = 0; y < TILE; y += 6) {
      for (let x = 0; x < TILE; x += 6) {
        t.rect(x, y, 6, 6, ['tile', t.rng.next() < 0.2 ? 1 : 2]);
        t.rect(x + 5, y, 1, 6, ['tile', 3]);
      }
      t.rect(0, y + 5, TILE, 1, ['tile', 3]);
    }
  },
  // Mats of straw, 1.5 by 3 m, with a dark hem.
  'floor-straw': (t) => {
    for (let x = 0; x < TILE; x += 48) {
      for (let y = 0; y < TILE; y++) for (let i = 0; i < 48; i++) t.dot(x + i, y, (y % 3 === 0) === (i % 7 < 5) ? ['plaster', 1] : ['plaster', 2]);
      t.rect(x, 0, 2, TILE, ['green', 0]);
      t.rect(x + 46, 0, 2, TILE, ['green', 0]);
    }
    t.rect(0, 0, TILE, 1, ['plaster', 0]);
    t.wear(24, -1, undefined, 5);
  },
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

const isThings = (id: InsideId): id is ThingTile => (THING_TILES as readonly string[]).includes(id);

export const drawInside = (t: Tile, id: InsideId): void => (isThings(id) ? drawThings(t, id) : PAINTS[id](t));
