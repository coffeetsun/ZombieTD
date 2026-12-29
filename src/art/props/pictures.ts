import type { ThingId } from '../../content/surfaces.ts';
import { DIM, type Ink, LIT, SIGN, TILE, type Tile } from '../surfaces/tile.ts';

/** A piece of a tile, in texels. */
export type Region = readonly [x: number, y: number, w: number, h: number];

/** Where the pieces of cars are. Paint is light grey and takes the car's colour; what shines, even by a little, keeps its own. */
export const CAR_AT = {
  front: [0, 0, 70, 20],
  rear: [0, 20, 70, 20],
  wheel: [73, 0, 20, 20],
  nose: [0, 40, 58, 18],
  tail: [0, 58, 58, 18],
  paint: [62, 42, 30, 14],
  pane: [60, 60, 34, 14],
  windows: [0, 76, 96, 16],
  dark: [74, 24, 16, 12],
} as const satisfies Record<string, Region>;

/** Where the lamps at a car's front are: on its nose, the right one first, and round the corner on its sides. */
export const CAR_LAMPS_AT = { right: [2, 43, 11, 5], left: [45, 43, 11, 5], side: [0, 4, 6, 4] } as const satisfies Record<string, Region>;

/** Where the small pictures of street things are. */
export const THING_AT = {
  vending: [0, 0, 32, 58],
  cooler: [34, 0, 26, 20],
  busSign: [62, 0, 18, 22],
  bin: [34, 22, 16, 28],
  slats: [52, 24, 42, 14],
  hydrant: [82, 0, 12, 22],
  steel: [0, 62, 20, 30],
  white: [22, 62, 20, 30],
  black: [44, 62, 14, 30],
  tank: [60, 62, 34, 30],
  lens: [52, 40, 16, 6],
  timetable: [70, 40, 14, 20],
  glass: [34, 52, 16, 8],
  machineBack: [52, 46, 16, 14],
} as const satisfies Record<string, Region>;

/** Flat shapes with nothing around them. */
export const CARD_AT = {
  bicycle: [0, 0, 56, 34],
  railing: [0, 38, 64, 36],
  frond: [0, 74, 96, 22],
  flowersA: [57, 0, 39, 17],
  flowersB: [57, 17, 39, 17],
  mesh: [65, 38, 31, 32],
} as const satisfies Record<string, Region>;

/** What stands on large roofs. */
export const ROOF_AT = {
  louvres: [0, 0, 48, 46],
  panels: [48, 0, 48, 46],
  end: [0, 46, 50, 46],
  fan: [50, 46, 28, 28],
  pane: [78, 46, 18, 30],
  duct: [50, 76, 46, 18],
} as const satisfies Record<string, Region>;

export const BLADES = 3;
/** The upright signs side by side in their tile. */
export const BLADE_AT = (n: number): Region => [n * 32, 0, 26, 96];

const PICTURES: Record<ThingId, (t: Tile) => void> = { car, leaf: (t) => leaves(t, false), needle: (t) => leaves(t, true), bark, things, cards, blades, roofs };

export const drawThing = (t: Tile, id: ThingId): void => PICTURES[id](t);

/** Glass and lamps on things: just enough shine to be left out of the paint. */
const OWN = DIM - 20;
/** The lamps of cars: they shine by night where somebody left them on. */
const LAMP = DIM;

function car(t: Tile): void {
  const PAINT: Ink = ['paint', 2];
  t.fill(PAINT);
  const own = (x: number, y: number, w: number, h: number, ink: Ink): void => t.rect(x, y, w, h, ink, OWN);
  // Both halves of the side: from a bumper to the middle of the car.
  for (const [y, rear] of [[0, false], [20, true]] as const) {
    t.rect(0, y, 70, 1, ['paint', 1]);
    t.rect(0, y + 7, 70, 1, ['paint', 1]);
    t.rect(0, y + 8, 70, 7, ['paint', 1]);
    t.rect(0, y + 8, 70, 1, ['paint', 2]);
    own(0, y + 16, 70, 4, ['asphalt', 0]);
    // The gaps around the doors, and a handle.
    for (const x of [30, 68]) t.rect(x, y, 1, 16, ['paint', 0]);
    own(36, y + 4, 7, 1, ['metal', 1]);
    t.rect(0, y + (rear ? 3 : 4), rear ? 4 : 6, rear ? 6 : 4, rear ? ['red', 1] : ['paint', 2], LAMP);
    own(0, y + 11, 3, 4, ['asphalt', 1]);
  }
  for (let j = 0; j < 20; j++) {
    for (let i = 0; i < 20; i++) {
      const off = Math.hypot(i - 9.5, j - 9.5);
      const spoke = Math.abs(Math.sin(Math.atan2(j - 9.5, i - 9.5) * 2.5)) > 0.45;
      t.dot(73 + i, j, off > 9 ? ['ink', 0] : off > 6 ? ['asphalt', 0] : off < 1.5 ? ['metal', 1] : off > 5 ? ['metal', 3] : spoke ? ['metal', 2] : ['ink', 0], OWN);
    }
  }
  // The nose: lamps, grille, plate.
  t.rect(0, 40, 58, 1, ['paint', 1]);
  for (const x of [2, 45]) {
    t.rect(x, 43, 11, 5, ['paint', 2], LAMP);
    own(x, 43, 11, 1, ['metal', 3]);
    own(x + 3, 44, 4, 3, ['glass', 4]);
  }
  own(15, 43, 28, 5, ['ink', 0]);
  own(15, 45, 28, 1, ['metal', 1]);
  own(6, 51, 46, 4, ['asphalt', 0]);
  own(22, 50, 14, 4, ['paint', 2]);
  own(24, 51, 10, 1, ['metal', 0]);
  own(0, 56, 58, 2, ['ink', 0]);
  t.rect(0, 58, 58, 1, ['paint', 1]);
  for (const x of [1, 49]) {
    t.rect(x, 60, 8, 6, ['red', 1], LAMP);
    own(x + 1, 64, 6, 1, ['warmLight', 1]);
  }
  own(21, 62, 16, 5, ['paint', 2]);
  own(23, 64, 12, 1, ['metal', 0]);
  own(4, 70, 50, 3, ['asphalt', 0]);
  own(0, 74, 58, 2, ['ink', 0]);
  t.rect(76, 42, 1, 14, ['paint', 1]);
  for (const [x, y, w, h] of [[60, 58, 36, 18], [0, 76, 96, 16]] as const) {
    own(x, y, w, h, ['glass', 1]);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j) % 30 < 8) t.dot(x + i, y + j, ['glass', j < h / 2 ? 3 : 2], OWN);
    own(x, y, w, 1, ['glass', 0]);
  }
  for (const x of [0, 44, 92]) t.rect(x, 76, 4, 16, ['paint', 1]);
  own(72, 22, 24, 16, ['ink', 0]);
}

/** A heap of leaves seen from outside, ragged at the edge. */
function leaves(t: Tile, needles: boolean): void {
  t.fill(['leaf', 0]);
  const spots: [number, number, number][] = [];
  for (let n = 0; n < (needles ? 420 : 300); n++) {
    const a = t.rng.next() * Math.PI * 2;
    const r = Math.sqrt(t.rng.next()) * 41 * (0.82 + 0.18 * Math.sin(a * 5 + 1) * Math.sin(a * 3));
    spots.push([48 + Math.cos(a) * r, 47 + Math.sin(a) * r, t.rng.next()]);
  }
  // Those further down and in lie behind.
  spots.sort((a, b) => a[2] - b[2]);
  for (const [x, y, luck] of spots) {
    const up = (48 - y) / 48 + (48 - x) / 110;
    const tone = Math.max(0, Math.min(4, Math.round(1.7 + up * 1.3 + (luck - 0.55) * 1.8)));
    const ink: Ink = ['leaf', tone];
    const dark: Ink = ['leaf', Math.max(0, tone - 1)];
    if (needles) {
      t.rect(x, y, 1, 5, ink, 255);
      t.rect(x + 1, y + 1, 1, 5, dark, 255);
      continue;
    }
    t.rect(x + 1, y, 4, 1, ink, 255);
    t.rect(x, y + 1, 6, 2, ink, 255);
    t.rect(x + 1, y + 3, 4, 1, dark, 255);
    t.dot(x + 2, y + 4, dark, 255);
  }
}

function bark(t: Tile): void {
  t.fill(['wood', 1]);
  for (let n = 0; n < 150; n++) {
    const [x, y] = [t.rng.int(0, TILE - 1), t.rng.int(0, TILE - 1)];
    t.rect(x, y, 1, t.rng.int(3, 11), ['wood', n % 3 === 0 ? 2 : 0]);
  }
}

function things(t: Tile): void {
  t.fill(['metal', 2]);
  // A machine that sells drinks, lit from inside.
  t.rect(0, 0, 32, 58, ['paint', 2]);
  t.frame(0, 0, 32, 58, ['paint', 0]);
  t.rect(3, 3, 26, 26, ['glass', 1], SIGN);
  for (let row = 0; row < 3; row++) {
    for (let n = 0; n < 6; n++) {
      const ink = ([['red', 1], ['blue', 1], ['paint', 2], ['green', 1], ['warmLight', 1], ['brick', 2]] as const)[(n * 5 + row * 2) % 6] as Ink;
      t.rect(4 + n * 4, 5 + row * 8, 3, 6, ink, SIGN);
      t.dot(4 + n * 4, 5 + row * 8, ['paint', 2], SIGN);
    }
    t.rect(3, 11 + row * 8, 26, 1, ['metal', 3], SIGN);
  }
  for (let n = 0; n < 6; n++) t.rect(5 + n * 4, 31, 2, 1, ['warmLight', 2], SIGN);
  t.rect(22, 34, 6, 8, ['metal', 1]);
  t.rect(24, 36, 2, 1, ['ink', 0]);
  t.rect(4, 45, 24, 8, ['ink', 0]);
  t.rect(4, 45, 24, 1, ['metal', 1]);
  // The outside box of a cooler, with its fan.
  t.rect(34, 0, 26, 20, ['metal', 3]);
  t.frame(34, 0, 26, 20, ['metal', 1]);
  for (let j = 0; j < 14; j++) {
    for (let i = 0; i < 14; i++) {
      const off = Math.hypot(i - 6.5, j - 6.5);
      if (off < 7) t.dot(37 + i, 3 + j, off > 6 ? ['metal', 0] : off < 1.6 ? ['metal', 2] : ['metal', j % 3 === 0 ? 1 : 0]);
    }
  }
  for (let j = 4; j < 17; j += 3) t.rect(53, j, 5, 1, ['metal', 1]);
  // A sign for buses.
  t.rect(62, 0, 18, 22, ['blue', 1], SIGN);
  t.frame(62, 0, 18, 22, ['paint', 2]);
  t.rect(66, 5, 10, 9, ['paint', 2], SIGN);
  t.rect(67, 6, 8, 4, ['blue', 0], SIGN);
  t.rect(67, 14, 2, 2, ['paint', 2], SIGN);
  t.rect(73, 14, 2, 2, ['paint', 2], SIGN);
  t.rect(34, 22, 16, 28, ['green', 0]);
  for (let x = 35; x < 50; x += 3) t.rect(x, 26, 1, 22, ['green', 1]);
  t.rect(34, 22, 16, 3, ['metal', 1]);
  t.rect(34, 48, 16, 2, ['ink', 0]);
  t.rect(52, 24, 42, 14, ['wood', 2]);
  for (let y = 24; y < 38; y += 5) {
    t.rect(52, y + 4, 42, 1, ['ink', 0]);
    t.rect(52, y, 42, 1, ['wood', 2]);
    t.wear(4, -1, [54, y + 1, 36, 2], 6);
  }
  t.rect(82, 0, 12, 22, ['red', 1]);
  t.rect(82, 0, 2, 22, ['red', 0]);
  t.rect(84, 4, 8, 2, ['paint', 2]);
  t.rect(86, 9, 5, 5, ['metal', 3]);
  t.rect(0, 62, 20, 30, ['metal', 2]);
  t.rect(4, 62, 2, 30, ['metal', 3]);
  t.rect(15, 62, 5, 30, ['metal', 1]);
  t.rect(22, 62, 20, 30, ['paint', 2]);
  t.rect(44, 62, 14, 30, ['asphalt', 0]);
  // The side of a water tank, in panels.
  t.rect(60, 62, 34, 30, ['paint', 1]);
  for (const x of [60, 71, 82, 93]) t.rect(x, 62, 1, 30, ['paint', 0]);
  for (const y of [62, 77]) {
    t.rect(60, y, 34, 1, ['paint', 0]);
    t.rect(60, y + 1, 34, 1, ['paint', 2]);
  }
  t.stain(66, 78, 4, 13);
  t.stain(86, 64, 3, 20);
  t.rect(52, 40, 16, 6, ['warmLight', 3], SIGN);
  t.rect(70, 40, 14, 20, ['paint', 2], LIT);
  for (let y = 43; y < 58; y += 3) t.rect(72, y, 9 - (y % 2) * 3, 1, ['ink', 0], LIT);
  t.rect(52, 46, 16, 14, ['metal', 1]);
  t.frame(52, 46, 16, 14, ['metal', 0]);
  for (let y = 53; y < 59; y += 2) t.rect(54, y, 12, 1, ['ink', 0]);
  t.rect(34, 52, 16, 8, ['glass', 3]);
  t.line(36, 58, 42, 52, ['glass', 4]);
}

function cards(t: Tile): void {
  t.fill(['metal', 1]);
  const dot = (x: number, y: number, ink: Ink): void => t.dot(x, y, ink, 255);
  const line = (x0: number, y0: number, x1: number, y1: number, ink: Ink, thick = 2): void => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) for (let k = 0; k < thick; k++) dot(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n) + k, ink);
  };
  // A bicycle, 1.7 m from tyre to tyre.
  for (const cx of [11, 44]) {
    for (let j = -11; j <= 11; j++) {
      for (let i = -11; i <= 11; i++) {
        const off = Math.hypot(i, j);
        if (off <= 10.6 && off > 8.6) dot(cx + i, 22 + j, ['asphalt', 0]);
        else if (off <= 8.6 && (i === 0 || j === 0 || Math.abs(i) === Math.abs(j))) dot(cx + i, 22 + j, ['metal', 2]);
      }
    }
  }
  const frame: Ink = ['paint', 2];
  line(11, 21, 22, 9, frame);
  line(22, 9, 27, 22, frame);
  line(11, 21, 27, 22, frame);
  line(27, 22, 40, 9, frame);
  line(22, 9, 40, 8, frame);
  line(40, 4, 44, 21, frame);
  line(18, 5, 27, 5, ['ink', 0], 3);
  line(38, 3, 44, 3, ['ink', 0], 2);
  // Its basket.
  for (let y = 5; y < 13; y += 2) line(43, y, 52, y, ['metal', 3], 1);
  for (let x = 43; x < 54; x += 3) line(x, 5, x, 12, ['metal', 3], 1);
  // A railing, 2 m by 1.1 m.
  for (const x of [0, 32]) line(x, 38, x, 73, ['metal', 1], 1);
  for (const x of [1, 33]) line(x, 38, x, 73, ['metal', 0], 1);
  line(0, 38, 63, 38, ['metal', 3], 2);
  line(0, 40, 63, 40, ['metal', 0], 1);
  line(0, 66, 63, 66, ['metal', 2], 2);
  for (let x = 5; x < 64; x += 5) if (x !== 30) line(x, 41, x, 66, ['metal', 1], 1);
  // A leaf of a palm, 3 m long: a stem with blades to both sides, longest in its middle.
  for (let x = 2; x < 94; x += 2) {
    const long = Math.round(10 * Math.min(1, (x + 6) / 26) * Math.min(1, (98 - x) / 40));
    for (const side of [1, -1]) line(x, 85, Math.min(95, x + 5), 85 + side * long, ['leaf', side > 0 ? 1 : 2 + (x % 3 === 0 ? 1 : 0)], 1);
  }
  line(0, 84, 92, 84, ['leaf', 3], 2);
  // Two kinds of flower bed, seen from the side: leaves, and blossoms on stems over them.
  const beds: readonly (readonly [number, readonly Ink[]])[] = [[0, [['red', 1], ['warmLight', 2], ['brick', 3]]], [17, [['paint', 2], ['blue', 1], ['warmLight', 3]]]];
  for (const [top, inks] of beds) {
    for (let x = 58; x < 95; x++) {
      const high = 5 + ((x * 7 + top) % 5) + ((x * 3) % 3);
      for (let y = 16 - high; y < 17; y++) if ((x + y * 3) % 7 !== 0) dot(x, top + y, ['leaf', y > 12 ? 0 : (x + y) % 3 === 0 ? 3 : 2]);
    }
    for (let n = 0; n < 13; n++) {
      const [x, y] = [58 + ((n * 23) % 35), 1 + ((n * 5) % 8)];
      line(x + 1, y + 2, x + 1, y + 8, ['leaf', 1], 1);
      const ink = inks[n % inks.length] as Ink;
      for (const [i, j] of [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] as const) dot(x + i, top + y + j, ink);
      dot(x + 1, top + y + 1, ['warmLight', 3]);
    }
  }
  // The net of a goal, or of a frame to climb.
  for (let n = 0; n < 32; n += 5) {
    line(65 + Math.min(30, n), 38, 65 + Math.min(30, n), 69, ['paint', 2], 1);
    line(65, 38 + n, 95, 38 + n, ['paint', 1], 1);
  }
}

/** The boxes that cool and air a large building, seen close: louvres, doors, a fan, a pane of a skylight, a duct. */
function roofs(t: Tile): void {
  t.fill(['metal', 2]);
  const boxed = (x: number, y: number, w: number, h: number): void => {
    t.rect(x, y, w, h, ['metal', 2]);
    t.rect(x, y, w, 2, ['metal', 3]);
    t.rect(x, y + h - 4, w, 1, ['metal', 1]);
    t.rect(x, y + h - 3, w, 3, ['metal', 0]);
  };
  boxed(0, 0, 48, 46);
  for (let y = 6; y < 39; y += 3) {
    t.rect(4, y, 40, 1, ['metal', 3]);
    t.rect(4, y + 1, 40, 2, ['metal', 0]);
  }
  t.rect(23, 5, 2, 34, ['metal', 2]);
  boxed(48, 0, 48, 46);
  for (const x of [50, 73]) {
    t.frame(x, 5, 21, 34, ['metal', 1]);
    t.rect(x + 17, 20, 1, 5, ['ink', 0]);
    t.rect(x + 2, 7, 17, 1, ['metal', 3]);
  }
  t.rect(54, 11, 9, 6, ['warmLight', 1]);
  t.rect(55, 12, 7, 1, ['ink', 0]);
  t.rect(55, 14, 5, 1, ['ink', 0]);
  t.stain(76, 25, 5, 14);
  boxed(0, 46, 50, 46);
  t.frame(8, 53, 34, 28, ['metal', 1]);
  for (let y = 55; y < 79; y += 3) t.rect(10, y, 30, 1, ['metal', 0]);
  t.stain(12, 81, 6, 7);
  t.rect(50, 46, 28, 28, ['metal', 2]);
  for (let j = 0; j < 28; j++) {
    for (let i = 0; i < 28; i++) {
      const [x, y] = [i - 13.5, j - 13.5];
      const off = Math.hypot(x, y);
      const blade = Math.sin(Math.atan2(y, x) * 5 + off * 0.25) > 0.1;
      if (off < 13) t.dot(50 + i, 46 + j, off > 11.6 ? ['metal', 3] : off < 3 ? ['metal', 3] : Math.round(off) % 4 === 0 ? ['metal', 1] : blade ? ['metal', 1] : ['ink', 0]);
    }
  }
  // Panes have the light of the hall behind them.
  t.rect(78, 46, 18, 30, ['glass', 3], DIM);
  for (let n = 0; n < 30; n++) t.rect(79 + ((n * 7) % 16), 46 + n, 3, 1, ['glass', 4], DIM);
  t.frame(78, 46, 18, 30, ['metal', 1]);
  t.rect(50, 76, 46, 18, ['metal', 2]);
  t.rect(50, 76, 46, 3, ['metal', 3]);
  t.rect(50, 90, 46, 4, ['metal', 1]);
  for (const x of [50, 72, 73, 95]) t.rect(x, 76, 1, 18, ['metal', x === 73 ? 3 : 0]);
}

/** Upright signs as hang over the doors of bars: a mark, then a column of strokes that no one can read. */
function blades(t: Tile): void {
  t.fill(['ink', 0]);
  const looks: readonly [Ink, Ink, Ink][] = [
    [['red', 1], ['paint', 2], ['warmLight', 2]],
    [['warmLight', 2], ['red', 0], ['blue', 0]],
    [['blue', 0], ['warmLight', 3], ['paint', 2]],
  ];
  looks.forEach(([ground, mark, trim], n) => {
    const x = n * 32;
    t.rect(x, 0, 26, 96, ground, SIGN);
    t.rect(x, 0, 26, 2, trim, SIGN);
    t.rect(x, 94, 26, 2, trim, SIGN);
    t.rect(x, 0, 1, 96, ['ink', 0]);
    t.rect(x + 25, 0, 1, 96, ['ink', 0]);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) if (Math.hypot(i - 5.5, j - 5.5) < 5.5) t.dot(x + 7 + i, 5 + j, trim, SIGN);
    t.rect(x + 11, 9, 4, 4, ground, SIGN);
    for (let y = 22; y < 90; y += 18) {
      // Each block of strokes stands in a square of 14.
      for (let k = 0; k < 5; k++) {
        if (t.rng.next() < 0.55) t.rect(x + 6 + t.rng.int(0, 3), y + k * 3, t.rng.int(7, 11), 2, mark, SIGN);
        else t.rect(x + 6 + t.rng.int(0, 11), y + t.rng.int(0, 5), 2, t.rng.int(6, 9), mark, SIGN);
      }
      t.rect(x + 12, y, 2, 14, mark, SIGN);
    }
  });
}
