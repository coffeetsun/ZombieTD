import type { TrainTile } from '../../content/surfaces.ts';
import type { Ink, Tile } from './tile.ts';

/**
 * The pictures of a train's car, 32 texels a metre like all others. What their fourth number says is their own: a hole
 * one sees through, what takes a colour of the train's livery, what keeps its own, and what shines while there is power.
 */
export const TRAIN_MARK = { hole: 0, painted: 90, own: 160, lamp: 255 } as const;
const { hole, painted, own, lamp } = TRAIN_MARK;

/** A few texels a step darker, as wear does on other tiles. */
const worn = (t: Tile, count: number, [x, y, w, h]: readonly [number, number, number, number], ink: Ink, mark: number): void => {
  for (let n = 0; n < count; n++) t.rect(x + t.rng.int(0, w - 3), y + t.rng.int(0, h - 1), t.rng.int(1, 3), 1, ink, mark);
};

/** A pane with rounded corners in a dark rubber frame. */
function pane(t: Tile, x: number, y: number, w: number, h: number, frame: Ink = ['ink', 0]): void {
  t.rect(x + 1, y - 1, w - 2, h + 2, frame, own);
  t.rect(x - 1, y + 1, w + 2, h - 2, frame, own);
  t.rect(x, y, w, h, frame, own);
  t.rect(x + 1, y + 1, w - 2, h - 2, ['glass', 1], hole);
  for (const [cx, cy] of [[x + 1, y + 1], [x + w - 2, y + 1], [x + 1, y + h - 2], [x + w - 2, y + h - 2]] as const) t.dot(cx, cy, frame, own);
  // Two glints: one sees that there is glass.
  for (let k = 0; k < 7; k++) {
    t.dot(x + 5 + k, y + 9 - k, ['glass', 4], own);
    if (k < 5) t.dot(x + 9 + k, y + 10 - k, ['glass', 3], own);
  }
}

/** Rows of a side: its top is 2.4 m over the floor, so a window from 0.95 to 1.85 m lies in these. */
export const [WINDOW_TOP, WINDOW_HIGH] = [18, 28];

const side = (t: Tile, ink: Ink, dark: Ink, mark: number): void => {
  t.rect(0, 0, 96, 96, ink, mark);
  t.rect(0, 0, 96, 2, [ink[0], ink[1] + 1], mark);
  t.rect(0, 5, 96, 1, dark, mark);
  t.rect(0, 84, 96, 3, dark, mark);
  t.rect(0, 87, 96, 9, ['ink', 0], own);
};

const PAINTS: Record<TrainTile, (t: Tile) => void> = {
  // Between two doors, from outside: 3 m with two panes, and plain at both ends.
  'train-side': (t) => {
    side(t, ['paint', 1], ['paint', 0], painted);
    for (const x of [48, 95]) t.rect(x, 6, 1, 78, ['paint', 0], painted);
    worn(t, 46, [0, 48, 96, 36], ['paint', 0], painted);
    worn(t, 20, [0, 6, 96, 40], ['paint', 2], painted);
    pane(t, 12, WINDOW_TOP, 33, WINDOW_HIGH);
    pane(t, 51, WINDOW_TOP, 33, WINDOW_HIGH);
  },
  // The same from inside, with cards above the panes that say nothing.
  'train-inner': (t) => {
    side(t, ['paint', 1], ['paint', 0], own);
    t.rect(0, 50, 96, 1, ['metal', 3], own);
    worn(t, 26, [0, 52, 96, 30], ['paint', 0], own);
    const cards: readonly Ink[] = [['blue', 2], ['plaster', 3], ['red', 1], ['green', 1], ['warmLight', 2]];
    for (const [i, x] of [2, 21, 40, 58, 77].entries()) {
      t.rect(x, 7, 16, 8, cards[(i * 2) % 5] as Ink, own);
      t.rect(x + 2, 9, 5 + (i % 3) * 2, 4, cards[(i * 2 + 1) % 5] as Ink, own);
      t.rect(x + 11, 10, 3, 1, ['paint', 2], own);
      t.rect(x + 11, 12, 2, 1, ['paint', 2], own);
    }
    pane(t, 12, WINDOW_TOP, 33, WINDOW_HIGH, ['metal', 1]);
    pane(t, 51, WINDOW_TOP, 33, WINDOW_HIGH, ['metal', 1]);
  },
  // The last 1.8 m of a car with one small pane, and beside it, 36 texels wide, the wall between two cars.
  'train-end': (t) => {
    side(t, ['paint', 1], ['paint', 0], painted);
    worn(t, 24, [0, 48, 58, 36], ['paint', 0], painted);
    pane(t, 18, WINDOW_TOP, 22, WINDOW_HIGH);
    t.rect(9, 12, 1, 72, ['paint', 0], painted);
    t.rect(49, 12, 1, 72, ['paint', 0], painted);
    t.rect(45, 50, 2, 6, ['metal', 3], own);
    t.rect(60, 0, 36, 96, ['metal', 1], own);
    for (let y = 4; y < 96; y += 12) t.rect(60, y, 36, 1, ['metal', 0], own);
    worn(t, 30, [60, 0, 34, 92], ['metal', 0], own);
  },
  // Two leaves of a door, 1.3 m wide together, 1.95 m high: from outside, and from inside at the right.
  'train-door': (t) => {
    t.rect(0, 0, 96, 96, ['metal', 1], own);
    for (const [x0, ink, mark] of [[0, ['paint', 1], painted], [48, ['paint', 1], own]] as const) {
      t.rect(x0, 0, 42, 63, ink, mark);
      for (const x of [x0, x0 + 21]) {
        t.rect(x, 0, 21, 1, ['paint', 2], mark);
        t.rect(x, 61, 21, 2, ['paint', 0], mark);
        pane(t, x + 4, 8, 13, 27, x0 === 0 ? ['ink', 0] : ['metal', 1]);
      }
      worn(t, 16, [x0, 38, 42, 23], ['paint', 0], mark);
      // The rubber where the leaves meet, and a mark that says mind your fingers.
      t.rect(x0 + 20, 0, 2, 63, ['ink', 0], own);
      if (x0 > 0) for (const x of [x0 + 8, x0 + 30]) t.rect(x, 40, 4, 4, ['yellow', 1], own);
    }
  },
  // The front with its screen, its lamps and a board that shows no place. Its top is 2.6 m over the floor.
  'train-front': (t) => {
    t.rect(0, 0, 96, 96, ['paint', 1], painted);
    t.rect(0, 0, 96, 3, ['paint', 0], painted);
    worn(t, 40, [2, 54, 92, 36], ['paint', 0], painted);
    t.rect(14, 12, 68, 42, ['ink', 0], own);
    t.rect(16, 22, 64, 30, ['glass', 0], own);
    for (let k = 0; k < 16; k++) {
      t.rect(24 + k, 46 - k, 5, 1, ['glass', 1], own);
      t.rect(56 + k, 48 - k, 3, 1, ['glass', 2], own);
    }
    t.rect(47, 22, 2, 30, ['ink', 0], own);
    // Dots of the board that is dark, and three that still burn.
    for (let x = 26; x < 70; x += 2) for (let y = 14; y < 20; y += 2) t.dot(x, y, ['earth', 0], own);
    for (const [x, y] of [[40, 16], [46, 14], [52, 18]] as const) t.dot(x, y, ['warmLight', 1], lamp);
    for (const x of [16, 72]) {
      t.rect(x - 1, 64, 10, 7, ['ink', 0], own);
      t.rect(x, 65, 5, 5, ['warmLight', 3], lamp);
      t.rect(x + 5, 65, 3, 5, ['red', 1], own);
    }
    t.rect(34, 78, 28, 2, ['paint', 0], painted);
    t.rect(0, 84, 96, 12, ['ink', 0], own);
    t.rect(42, 82, 12, 9, ['metal', 1], own);
    t.rect(45, 85, 6, 4, ['metal', 3], own);
  },
  // Its smaller parts, one under the other.
  'train-parts': (t) => {
    t.rect(0, 0, 96, 96, ['metal', 2], own);
    // 0 to 31: the ceiling, with a strip of light along its middle.
    t.rect(0, 0, 96, 32, ['paint', 2], own);
    for (const y of [5, 26]) t.rect(0, y, 96, 1, ['paint', 0], own);
    for (let x = 0; x < 96; x += 24) t.rect(x, 0, 1, 32, ['paint', 1], own);
    t.rect(2, 13, 92, 6, ['paint', 0], own);
    t.rect(3, 14, 90, 4, ['warmLight', 3], lamp);
    // 32 to 47: cushions, half a metre a seat.
    t.rect(0, 32, 96, 16, ['paint', 1], painted);
    for (let y = 33; y < 48; y += 3) for (let x = (y % 2) * 2; x < 96; x += 4) t.dot(x, y, ['paint', 0], painted);
    for (let x = 0; x < 96; x += 16) t.rect(x, 32, 1, 16, ['ink', 0], own);
    t.rect(0, 32, 96, 1, ['paint', 2], painted);
    // 48 to 63: a rail with straps hanging from it, and nothing between them.
    t.rect(0, 48, 96, 16, ['metal', 3], hole);
    t.rect(0, 48, 96, 2, ['metal', 3], own);
    for (let x = 6; x < 96; x += 12) {
      t.rect(x, 50, 1, 5, ['paint', 0], own);
      t.rect(x - 2, 55, 5, 1, ['paint', 2], own);
      t.rect(x - 2, 59, 5, 1, ['paint', 2], own);
      for (const s of [-2, 2]) t.rect(x + s, 56, 1, 3, ['paint', 2], own);
    }
    // 64 to 79: the roof from above.
    t.rect(0, 64, 96, 16, ['metal', 2], own);
    for (let x = 0; x < 96; x += 8) t.rect(x, 64, 1, 16, ['metal', 1], own);
    worn(t, 24, [0, 64, 94, 16], ['metal', 1], own);
    // 80 to 95: what is under it, a wheel at the left, and the driver's desk at the right.
    t.rect(0, 80, 96, 16, ['ink', 0], own);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x - 7.5, y - 7.5);
      t.dot(x, 80 + y, r < 2.4 ? ['metal', 2] : r < 5.6 ? ['metal', 0] : ['metal', 1], r > 8 ? hole : own);
    }
    t.rect(20, 82, 40, 10, ['metal', 0], own);
    for (let x = 22; x < 60; x += 9) t.rect(x, 84, 6, 6, ['ink', 0], own);
    t.rect(64, 80, 32, 16, ['metal', 0], own);
    t.rect(66, 82, 10, 6, ['glass', 0], own);
    t.rect(79, 82, 6, 6, ['glass', 1], own);
    for (const [x, ink, mark] of [[67, ['red', 1], own], [71, ['warmLight', 1], lamp], [75, ['green', 1], own], [88, ['paint', 1], own], [92, ['paint', 1], own]] as const) t.rect(x, 91, 2, 2, ink, mark);
  },
};

export const drawTrain = (t: Tile, id: TrainTile): void => PAINTS[id](t);
