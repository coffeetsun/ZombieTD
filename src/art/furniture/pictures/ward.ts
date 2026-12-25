import type { Ink } from '../../surfaces/tile.ts';
import { card, DARK, GAP, INK, leaf, LIGHT, MID, OWN, type Pen, pic, type Picture, pillow } from './kit.ts';

/** The faces of what stands in hospitals. */
const WHITE: Ink = ['paint', 2];
const SHADE: Ink = ['paint', 0];
const STEEL: Ink = ['metal', 3];
const LAMP: Ink = ['warmLight', 3];

/** A sheet and a blanket on a bed for one, seen from above. `state` 0 is made, 1 thrown back, 2 has none. */
const sheets = (state: 0 | 1 | 2): Picture => pic(30, 64, (p) => {
  p.fill(state === 2 ? MID : ['paint', 1], OWN * Number(state !== 2));
  if (state === 2) {
    for (let y = 6; y < 64; y += 9) p.rect(0, y, 30, 1, DARK);
    p.rect(0, 0, 30, 1, LIGHT);
    return;
  }
  pillow(p, 4, 3, 22, 11);
  p.own(0, 16, 30, 48, WHITE);
  if (state === 0) {
    p.rect(0, 24, 30, 40, MID);
    p.rect(0, 24, 30, 4, LIGHT);
    p.own(0, 23, 30, 1, SHADE);
    p.rect(0, 28, 30, 1, DARK);
    for (let y = 36; y < 62; y += 8) p.rect(0, y, 30, 1, DARK);
  } else {
    for (let i = 0; i < 9; i++) p.line(p.int(2, 12), p.int(18, 40), p.int(14, 28), p.int(20, 44), SHADE, OWN);
    // The blanket lies over the foot, all in folds.
    for (let x = 0; x < 30; x++) {
      const from = 40 + Math.round(Math.sin(x / 4) * 4 + x * 0.3);
      p.rect(x, from, 1, 64 - from, x % 7 === 0 ? DARK : x % 7 === 1 ? LIGHT : MID);
      p.rect(x, from, 1, 1, LIGHT);
    }
  }
});

/** Bottles, boxes and jars on shelves behind glass. */
function jars(p: Pen, x: number, y: number, w: number, h: number): void {
  let at = x;
  while (at < x + w - 2) {
    const [wide, tall] = [p.int(2, 4), p.int(Math.min(4, h - 1), h - 1)];
    const ink = ([['water', 2], ['plaster', 3], ['green', 1], ['brick', 2], ['blue', 2], ['paint', 2], ['earth', 2], ['red', 1]] as Ink[])[p.int(0, 7)] as Ink;
    const own = Math.min(wide, x + w - at);
    p.own(at, y + h - tall, own, tall, ink);
    p.own(at, y + h - tall, own, 1, WHITE);
    if (wide > 2) p.own(at, y + h - Math.ceil(tall / 2), own, 1, ['paint', 2]);
    at += wide + 1;
  }
}

export const WARD_PICTURES = {
  'ward-made': sheets(0),
  'ward-thrown': sheets(1),
  'ward-bare': sheets(2),
  /** The rail along a bed: tubes with nothing between them. */
  'bed-rail': card(34, 13, (p) => {
    p.rect(0, 0, 34, 2, LIGHT);
    p.rect(0, 11, 34, 1, MID);
    for (const x of [0, 8, 16, 24, 32]) p.rect(x, 0, 2, 13, MID);
  }),
  'bed-end': pic(30, 20, (p) => {
    p.fill(MID, 0);
    p.rect(0, 0, 30, 2, LIGHT);
    p.frame(2, 3, 26, 15, DARK);
    p.own(9, 6, 9, 8, WHITE);
    p.own(10, 8, 7, 1, ['asphalt', 3]);
    p.own(10, 10, 5, 1, ['asphalt', 3]);
    p.own(11, 5, 5, 1, STEEL);
  }),
  'panel-ward': pic(37, 11, (p) => {
    p.fill(MID);
    p.rect(0, 0, 37, 1, LIGHT);
    p.lit(3, 2, 20, 3, LAMP);
    for (const [i, x] of [4, 9, 14, 27, 31].entries()) {
      p.own(x, 7, 3, 3, i === 3 ? ['green', 1] : i === 4 ? ['blue', 2] : ['paint', 2]);
      p.own(x + 1, 8, 1, 1, INK);
    }
    p.own(26, 2, 8, 3, ['asphalt', 1]);
    p.lit(33, 3, 1, 1, ['red', 1]);
  }),
  vitals: pic(13, 11, (p) => {
    p.lit(0, 0, 13, 11, ['glass', 0]);
    for (const [row, ink] of [[2, ['leaf', 4]], [5, ['yellow', 1]], [8, ['blue', 2]]] as [number, Ink][]) {
      for (let x = 0; x < 9; x++) p.lit(x, row + (x % 5 === 2 ? -1 : x % 5 === 3 ? 1 : 0), 1, 1, ink);
      p.lit(10, row - 1, 2, 2, ink);
    }
  }),
  films: pic(40, 18, (p) => {
    p.fill(['metal', 2], OWN);
    for (const x of [1, 14, 27]) {
      p.lit(x, 1, 12, 16, ['glass', 4]);
      p.lit(x + 1, 2, 10, 14, ['glass', 1]);
    }
    // Ribs, a hand and a long bone.
    for (let y = 4; y < 14; y += 2) p.lit(4, y, 6, 1, ['glass', 4]);
    p.lit(6, 3, 2, 12, ['tile', 3]);
    for (const [x, h] of [[17, 4], [19, 6], [21, 6], [23, 4]] as const) p.lit(x, 9 - h, 1, h + 1, ['glass', 4]);
    p.lit(17, 10, 7, 4, ['glass', 3]);
    p.lit(32, 4, 2, 10, ['glass', 4]);
    p.lit(31, 3, 4, 2, ['tile', 3]);
    p.lit(31, 13, 4, 2, ['tile', 3]);
  }),
  'drawers-red': pic(20, 28, (p) => {
    p.fill(MID);
    for (const [y, h] of [[0, 4], [5, 4], [10, 5], [16, 5], [22, 5]] as const) leaf(p, 0, y, 20, h, 'middle');
    p.own(2, 1, 4, 2, WHITE);
    p.own(14, 6, 4, 2, ['yellow', 1]);
    p.own(2, 12, 4, 2, ['blue', 2]);
  }),
  'cooler-front': pic(21, 58, (p) => {
    p.fill(MID);
    p.lit(2, 3, 17, 43, ['glass', 3]);
    for (let y = 12; y < 46; y += 9) {
      jars(p, 3, y - 8, 15, 8);
      p.own(2, y, 17, 1, STEEL);
    }
    p.frame(1, 2, 19, 45, DARK);
    p.lit(8, 49, 6, 3, ['blue', 2]);
    p.own(18, 20, 1, 9, ['metal', 1]);
    p.own(0, 55, 21, 3, INK);
  }),
  'glazed-front': pic(29, 58, (p) => {
    p.fill(MID);
    p.own(2, 2, 25, 36, ['glass', 1]);
    for (let y = 13; y < 38; y += 12) {
      jars(p, 3, y - 9, 23, 9);
      p.own(2, y, 25, 1, STEEL);
    }
    p.rect(14, 1, 1, 38, LIGHT);
    leaf(p, 1, 40, 13, 14, 'right');
    leaf(p, 14, 40, 13, 14, 'left');
    p.own(1, 55, 27, 3, INK);
  }),
  'linen-stack': pic(31, 38, (p) => {
    p.own(0, 0, 31, 38, ['concrete', 0]);
    for (let y = 9; y < 38; y += 10) {
      let x = 1;
      while (x < 26) {
        const w = p.int(6, 9);
        const ink = ([['paint', 2], ['paint', 2], ['blue', 2], ['green', 1]] as Ink[])[p.int(0, 3)] as Ink;
        for (let i = 0; i < 4; i++) {
          p.own(x, y - 8 + i * 2, Math.min(w, 30 - x), 1, ink);
          p.own(x, y - 7 + i * 2, Math.min(w, 30 - x), 1, [ink[0], Math.max(0, ink[1] - 1)]);
        }
        x += w + 1;
      }
      p.own(0, y, 31, 1, STEEL);
    }
  }),
  trays: pic(24, 38, (p) => {
    p.fill(MID);
    p.own(2, 2, 20, 34, ['asphalt', 1]);
    for (let y = 5; y < 35; y += 5) {
      p.own(2, y, 20, 1, STEEL);
      if (p.next() < 0.75) p.own(5, y - 2, 6, 2, WHITE);
      if (p.next() < 0.75) p.own(13, y - 2, 5, 2, ['blue', 2]);
    }
  }),
  'ticket-face': pic(11, 20, (p) => {
    p.fill(MID);
    p.lit(2, 2, 7, 6, ['blue', 2]);
    p.lit(3, 4, 5, 1, WHITE);
    p.own(3, 11, 5, 1, INK);
    p.own(4, 12, 3, 5, WHITE);
    p.own(5, 13, 1, 2, ['red', 1]);
  }),
  /** Where things are, for whoever cannot read: a colour for each place, and an arrow. */
  ways: pic(42, 29, (p) => {
    p.fill(MID);
    p.frame(0, 0, 42, 29, DARK);
    for (const [i, ink] of ([['blue', 1], ['green', 1], ['yellow', 1], ['red', 1]] as Ink[]).entries()) {
      const y = 3 + i * 6;
      p.own(3, y, 5, 5, ink);
      const way = i % 2 === 0;
      p.own(way ? 4 : 5, y + 2, 2, 1, WHITE);
      p.own(way ? 6 : 4, y + 1, 1, 3, WHITE);
      let x = 11;
      while (x < 36) {
        const w = p.int(3, 6);
        p.own(x, y + 1, Math.min(w, 38 - x), 2, ['asphalt', 2]);
        x += w + 2;
      }
    }
  }),
  'xray-top': pic(68, 28, (p) => {
    p.fill(['asphalt', 1], OWN);
    p.own(2, 3, 64, 22, ['asphalt', 0]);
    p.own(2, 13, 64, 1, ['asphalt', 3]);
    p.own(20, 3, 1, 22, ['asphalt', 3]);
    pillow(p, 3, 8, 9, 12);
  }),
  'xray-plate': pic(20, 24, (p) => {
    p.fill(MID);
    p.own(2, 2, 16, 20, ['asphalt', 1]);
    p.own(9, 2, 1, 20, ['paint', 1]);
    p.own(2, 11, 16, 1, ['paint', 1]);
  }),
  'lead-pane': pic(37, 64, (p) => {
    p.fill(MID);
    p.rect(0, 0, 37, 1, LIGHT);
    p.own(6, 10, 25, 18, ['glass', 2]);
    p.own(6, 10, 25, 1, ['glass', 4]);
    p.line(10, 26, 22, 12, ['glass', 3], OWN);
    p.frame(5, 9, 27, 20, DARK);
    // Warns of rays with nothing but stripes.
    for (let x = 0; x < 37; x++) p.own(x, 36, 1, 3, (x >> 2) % 2 === 0 ? ['yellow', 1] : ['asphalt', 0]);
    p.own(0, 61, 37, 3, INK);
  }),
  'scan-image': pic(17, 13, (p) => {
    p.lit(0, 0, 17, 13, ['glass', 0]);
    p.lit(4, 1, 9, 11, ['glass', 2]);
    p.lit(8, 1, 1, 11, ['glass', 4]);
    for (let y = 3; y < 10; y += 2) p.lit(5, y, 7, 1, ['glass', 3]);
  }),
  breath: pic(21, 48, (p) => {
    p.fill(MID);
    p.lit(3, 2, 15, 9, ['glass', 0]);
    for (let x = 0; x < 13; x++) p.lit(4 + x, 6 + Math.round(Math.sin(x / 1.5) * 2.4), 1, 1, ['leaf', 4]);
    for (let i = 0; i < 3; i++) p.own(3 + i * 5, 14, 4, 4, i === 1 ? ['yellow', 1] : ['paint', 2]);
    p.own(4, 21, 5, 12, ['glass', 3]);
    p.own(5, 23, 3, 9, ['water', 1]);
    p.own(12, 21, 5, 12, ['asphalt', 0]);
    for (let y = 22; y < 33; y += 2) p.own(12, y, 5, 1, ['asphalt', 3]);
    leaf(p, 2, 36, 17, 9, 'middle');
    p.own(0, 46, 21, 2, INK);
  }),
  /** Knives and clamps side by side on a cloth. */
  'tools-laid': pic(36, 17, (p) => {
    p.fill(MID);
    p.rect(0, 0, 36, 1, LIGHT);
    for (let x = 3; x < 26; x += 3) {
      const h = p.int(7, 11);
      p.own(x, 3, 1, h, ['metal', 3]);
      p.own(x, 3 + h - 2, 1, 2, ['metal', 0]);
      if (p.next() < 0.5) p.own(x + 1, 3, 1, 2, ['metal', 3]);
    }
    p.own(28, 4, 6, 5, ['metal', 3]);
    p.own(29, 5, 4, 3, ['metal', 1]);
    p.own(28, 11, 5, 3, WHITE);
  }),
  'basin-long': pic(48, 18, (p) => {
    p.fill(['metal', 3], OWN);
    p.own(2, 3, 44, 12, ['metal', 1]);
    p.own(3, 5, 42, 9, ['metal', 2]);
    for (const x of [11, 24, 37]) p.own(x, 10, 2, 2, ['metal', 0]);
  }),
  'bench-front': pic(51, 28, (p) => {
    p.fill(MID);
    for (let x = 0; x < 3; x++) {
      leaf(p, 1 + x * 16, 1, 16, 7, 'middle');
      leaf(p, 1 + x * 16, 8, 16, 16, x % 2 === 0 ? 'right' : 'left');
    }
    p.own(0, 25, 51, 3, INK);
  }),
  'flask-shelf': card(49, 18, (p) => {
    for (const y of [8, 17]) {
      let x = 1;
      while (x < 45) {
        const [w, h] = [p.int(2, 5), p.int(3, 7)];
        const ink = ([['water', 3], ['yellow', 1], ['red', 1], ['green', 1], ['blue', 2], ['plaster', 3]] as Ink[])[p.int(0, 5)] as Ink;
        p.own(x, y - h, w, h, ['glass', 4]);
        p.own(x, y - Math.ceil(h / 2), w, Math.ceil(h / 2), ink);
        x += w + p.int(1, 3);
      }
      p.own(0, y, 49, 1, STEEL);
    }
  }),
  'hood-front': pic(45, 70, (p) => {
    p.fill(MID);
    p.lit(3, 8, 39, 27, ['glass', 3]);
    p.lit(3, 8, 39, 3, ['glass', 4]);
    p.own(3, 34, 39, 5, ['asphalt', 0]);
    p.own(7, 28, 4, 6, ['yellow', 1]);
    p.own(14, 26, 3, 8, ['water', 3]);
    p.own(24, 29, 7, 5, ['metal', 2]);
    p.frame(2, 7, 41, 33, DARK);
    p.own(3, 2, 8, 3, ['asphalt', 1]);
    p.lit(4, 3, 3, 1, ['leaf', 4]);
    leaf(p, 2, 45, 21, 20, 'right');
    leaf(p, 23, 45, 20, 20, 'left');
    p.own(0, 67, 45, 3, INK);
  }),
  'cold-doors': pic(48, 66, (p) => {
    p.fill(DARK);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
      const [x, y] = [2 + c * 23, 2 + r * 21];
      p.rect(x, y, 21, 19, MID);
      p.frame(x, y, 21, 19, LIGHT);
      p.rect(x + 1, y + 18, 20, 1, GAP);
      p.own(x + (c === 0 ? 15 : 3), y + 7, 3, 5, ['metal', 0]);
      p.own(x + (c === 0 ? 4 : 11), y + 3, 6, 4, WHITE);
      p.own(x + (c === 0 ? 5 : 12), y + 4, 4, 1, ['asphalt', 3]);
    }
  }),
  drum: pic(36, 56, (p) => {
    p.fill(MID);
    p.rect(0, 0, 36, 1, LIGHT);
    p.own(3, 3, 30, 7, ['asphalt', 1]);
    p.lit(5, 5, 6, 3, ['leaf', 4]);
    for (const x of [16, 21, 26]) p.own(x, 5, 3, 3, x === 26 ? ['red', 1] : ['paint', 2]);
    p.disc(18, 30, 14, ['metal', 1], OWN);
    p.disc(18, 30, 12, ['metal', 3], OWN);
    p.disc(18, 30, 10, ['glass', 1], OWN);
    p.disc(16, 33, 6, ['paint', 1], OWN);
    p.disc(21, 34, 4, ['blue', 2], OWN);
    p.own(31, 26, 2, 8, ['metal', 0]);
    p.own(0, 53, 36, 3, INK);
  }),
  roller: pic(68, 30, (p) => {
    p.fill(MID);
    p.rect(0, 0, 68, 1, LIGHT);
    p.own(5, 3, 58, 9, WHITE);
    p.own(5, 3, 58, 2, ['paint', 1]);
    p.own(5, 11, 58, 1, SHADE);
    p.own(5, 14, 58, 6, ['paint', 2]);
    for (let x = 9; x < 62; x += 7) p.own(x, 14, 1, 6, SHADE);
    p.own(64, 5, 3, 3, ['red', 1]);
    p.own(0, 27, 68, 3, INK);
  }),
  sacks: pic(31, 26, (p) => {
    p.own(0, 0, 31, 26, ['metal', 0]);
    for (const [x, ink] of [[0, ['paint', 1]], [10, ['blue', 2]], [20, ['plaster', 2]]] as [number, Ink][]) {
      p.own(x + 1, 3, 9, 23, ink);
      p.own(x + 9, 5, 1, 21, [ink[0], Math.max(0, ink[1] - 1)]);
      p.own(x + 3, 1, 4, 3, ink);
      p.own(x + 3, 9, 1, 12, [ink[0], Math.max(0, ink[1] - 1)]);
    }
  }),
  spokes: card(20, 20, (p) => {
    p.disc(10, 10, 10, ['asphalt', 0], OWN);
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) if (Math.hypot(x + 0.5 - 10, y + 0.5 - 10) < 8.2) p.clear(x, y);
    for (let i = 0; i < 4; i++) p.line(Math.round(9.5 - 7.5 * Math.cos(i * 0.785)), Math.round(9.5 - 7.5 * Math.sin(i * 0.785)), Math.round(9.5 + 7.5 * Math.cos(i * 0.785)), Math.round(9.5 + 7.5 * Math.sin(i * 0.785)), ['metal', 2], OWN);
    p.disc(10, 10, 1.8, ['metal', 1], OWN);
  }),
  /** Cloth that hangs in wide folds, with a net at its top. */
  'folds-wide': pic(60, 59, (p) => {
    for (let x = 0; x < 60; x++) {
      const k = Math.sin((x / 60) * Math.PI * 14);
      p.rect(x, 7, 1, 52, k > 0.5 ? LIGHT : k > -0.4 ? MID : DARK);
      p.own(x, 0, 1, 7, x % 3 === 0 ? ['paint', 0] : ['paint', 2]);
    }
    p.rect(0, 56, 60, 1, DARK);
  }),
} satisfies Record<string, Picture>;
