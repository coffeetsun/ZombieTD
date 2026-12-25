import type { Ink } from '../../surfaces/tile.ts';
import { goodsRow } from './goods.ts';
import { card, DARK, FIGURES, GAP, INK, leaf, leafSoft, LIGHT, MID, OWN, type Pen, pic, type Picture, swatch } from './kit.ts';

const WHITE: Ink = ['paint', 2];
const STEEL: Ink = ['metal', 3];
const LAMP: Ink = ['warmLight', 3];

/** A front of flat panels over a dark foot, with a light edge at the top. */
const panelled = (w: number, h: number, each: number): Picture => pic(w, h, (p) => {
  p.fill(MID);
  p.rect(0, 0, w, 2, LIGHT);
  for (let x = 0; x < w; x += each) {
    p.rect(x, 3, 1, h - 6, LIGHT);
    p.rect(x + each - 1, 3, 1, h - 6, DARK);
  }
  p.own(0, h - 3, w, 3, INK);
});
/** Upright slats close to each other. */
const slatted = (w: number, h: number): Picture => pic(w, h, (p) => {
  p.fill(DARK);
  for (let x = 0; x < w; x += 4) {
    p.rect(x, 2, 3, h - 5, MID);
    p.rect(x, 2, 1, h - 5, LIGHT);
  }
  p.rect(0, 0, w, 2, LIGHT);
  p.own(0, h - 3, w, 3, INK);
});
/** A garment on a hanger from the side, close to the next. */
function hanging(p: Pen, x0: number, x1: number, y: number, h: number, inks: readonly Ink[]): void {
  let x = x0;
  while (x < x1 - 1) {
    const wide = Math.min(x1 - x, p.int(2, 4));
    const long = p.int(Math.round(h * 0.62), h);
    const ink = p.next() < 0.3 ? null : (inks[p.int(0, inks.length - 1)] as Ink);
    for (let i = 0; i < wide; i++) {
      const shade = i === wide - 1 ? DARK : i === 0 ? LIGHT : MID;
      if (ink) p.own(x + i, y + 2, 1, long - 2, i === wide - 1 ? [ink[0], Math.max(0, ink[1] - 1)] : ink);
      else p.rect(x + i, y + 2, 1, long - 2, shade);
    }
    p.own(x + (wide >> 1), y, 1, 2, STEEL);
    x += wide;
  }
}
const CLOTHES: readonly (readonly Ink[])[] = [
  [['blue', 1], ['paint', 2], ['asphalt', 1], ['blue', 2]],
  [['red', 1], ['plaster', 3], ['brick', 2], ['warmLight', 2]],
  [['green', 1], ['earth', 2], ['plaster', 2], ['leaf', 3]],
];
const garments = (n: number): Picture => pic(44, 36, (p) => {
  p.own(0, 0, 44, 36, ['concrete', 0]);
  hanging(p, 0, 44, 0, 35, CLOTHES[n] as readonly Ink[]);
});
/** Fish, one by one. */
function swims(p: Pen, x: number, y: number, w: number, h: number, count: number): void {
  p.lit(x, y, w, h, ['water', 2]);
  p.lit(x, y, w, 1, ['glass', 4]);
  p.lit(x, y + h - 2, w, 2, ['plaster', 2]);
  for (let i = 0; i < 3; i++) p.lit(x + p.int(1, w - 3), y + h - 5, 1, 3, ['leaf', 3]);
  for (let i = 0; i < count; i++) {
    const ink = ([['warmLight', 1], ['red', 1], ['yellow', 1], ['paint', 2]] as Ink[])[p.int(0, 3)] as Ink;
    const [fx, fy] = [x + p.int(1, w - 5), y + p.int(2, h - 5)];
    p.lit(fx, fy, 2, 1, ink);
    p.lit(fx + 2, fy, 1, 1, [ink[0], Math.max(0, ink[1] - 1)]);
  }
}
/** Strokes that look like writing from where one stands, and are none. */
function strokes(p: Pen, x: number, y: number, w: number, h: number, ink: Ink, lit = false): void {
  const put = (a: number, b: number, c: number, d: number): void => (lit ? p.lit(a, b, c, d, ink) : p.own(a, b, c, d, ink));
  for (let at = y; at + 3 <= y + h; at += 4) {
    put(x, at, w, 1);
    put(x + p.int(0, Math.max(0, w - 2)), at, 1, 3);
    if (p.next() < 0.6) put(x, at + 2, Math.max(1, w - 1), 1);
  }
}
const dish = (p: Pen, x: number, y: number, ink: Ink, lit = false): void => {
  const [rim, food] = [WHITE, ink];
  p.disc(x + 3, y + 3, 3, rim, lit ? 255 : OWN);
  p.disc(x + 3, y + 3, 1.9, food, lit ? 255 : OWN);
};

/** The board over an aisle: its number, and lines that look like what is there. */
const numbered = (n: number): Picture => pic(31, 14, (p) => {
  p.fill(MID);
  p.frame(0, 0, 31, 14, ['paint', 2], OWN);
  [...(FIGURES[n] as string)].forEach((line, r) => {
    for (let c = 0; c < 3; c++) if ((Number(line) >> (2 - c)) & 1) p.own(4 + c * 2, 2 + r * 2, 2, 2, WHITE);
  });
  for (let y = 3; y < 12; y += 3) p.own(14, y, p.int(8, 13), 1, WHITE);
});

export const SHOP_PICTURES = {
  // What things are made of.
  brass: swatch(['yellow', 1], ['warmLight', 1]),
  leaf: swatch(['green', 0], ['green', 1]),
  pane: swatch(['glass', 4], ['glass', 3]),
  gold: swatch(['warmLight', 1], ['warmLight', 2]),
  sky: swatch(['blue', 2], ['blue', 1]),
  rubber: swatch(['asphalt', 1], ['asphalt', 2]),
  brown: swatch(['earth', 2], ['earth', 1]),
  glow: pic(12, 12, (p) => p.lit(0, 0, 12, 12, LAMP)),

  // Counters and tills.
  panels: panelled(54, 38, 18),
  slats: slatted(54, 38),
  'till-screen': pic(12, 9, (p) => {
    p.own(0, 0, 12, 9, INK);
    p.lit(1, 1, 10, 7, ['blue', 2]);
    p.lit(2, 2, 5, 1, WHITE);
    p.lit(2, 4, 7, 1, WHITE);
    p.lit(8, 6, 2, 1, ['warmLight', 1]);
  }),
  'till-keys': pic(13, 11, (p) => {
    p.own(0, 0, 13, 11, ['asphalt', 2]);
    for (let y = 1; y < 10; y += 2) for (let x = 1; x < 9; x += 2) p.own(x, y, 1, 1, y === 9 ? ['green', 1] : WHITE);
    p.own(10, 1, 2, 8, ['asphalt', 0]);
  }),
  belt: pic(16, 40, (p) => {
    p.own(0, 0, 16, 40, ['asphalt', 0]);
    for (let y = 2; y < 40; y += 5) p.own(0, y, 16, 1, ['asphalt', 1]);
    p.own(3, 5, 5, 4, ['red', 1]);
    p.own(9, 7, 4, 5, WHITE);
    p.own(4, 14, 3, 5, ['green', 1]);
    p.own(8, 17, 5, 3, ['warmLight', 1]);
    p.own(5, 25, 6, 1, WHITE);
  }),
  'case-phones': pic(38, 30, (p) => {
    p.fill(MID);
    p.lit(1, 1, 36, 14, ['paint', 1]);
    for (let r = 0; r < 2; r++) for (let x = 3; x < 34; x += 5) p.own(x, 2 + r * 7, 3, 5, p.next() < 0.3 ? WHITE : ['asphalt', 0]);
    for (let r = 0; r < 2; r++) p.own(1, 7 + r * 7, 36, 1, ['glass', 4]);
    p.rect(0, 16, 38, 1, LIGHT);
    leaf(p, 1, 17, 18, 10, 'middle');
    leaf(p, 19, 17, 18, 10, 'middle');
    p.own(0, 28, 38, 2, INK);
  }),
  'case-jewels': pic(38, 30, (p) => {
    p.fill(MID);
    p.lit(1, 1, 36, 14, ['blue', 0]);
    for (let r = 0; r < 2; r++) for (let x = 3; x < 35; x += p.int(3, 5)) {
      p.lit(x, 3 + r * 7, 2, 2, p.next() < 0.5 ? ['warmLight', 2] : ['glass', 4]);
      p.own(x, 5 + r * 7, 2, 1, ['paint', 1]);
    }
    p.own(1, 7, 36, 1, ['glass', 3]);
    p.rect(0, 16, 38, 1, LIGHT);
    p.rect(0, 27, 38, 1, DARK);
    p.own(0, 28, 38, 2, INK);
  }),
  'case-cakes': pic(48, 28, (p) => {
    p.fill(MID);
    p.lit(1, 1, 46, 24, LAMP);
    for (let r = 0; r < 2; r++) {
      goodsRow(p, 'bread', 2, 3 + r * 12, 44, 8);
      for (let x = 4; x < 44; x += 9) if (p.next() < 0.55) {
        p.own(x, 6 + r * 12, 6, 5, p.next() < 0.5 ? WHITE : ['brick', 3]);
        p.own(x, 5 + r * 12, 6, 1, p.next() < 0.5 ? ['red', 1] : ['warmLight', 2]);
        p.own(x, 8 + r * 12, 6, 1, ['earth', 1]);
      }
      p.own(1, 12 + r * 12, 46, 1, ['metal', 2]);
    }
    p.lit(3, 1, 1, 23, WHITE);
    p.lit(31, 1, 1, 23, WHITE);
  }),
  'case-top': pic(46, 12, (p) => {
    p.own(0, 0, 46, 12, ['glass', 4]);
    p.own(0, 0, 46, 1, WHITE);
    for (let i = 0; i < 6; i++) p.line(6 + i * 7, 0, 1 + i * 7, 11, WHITE, OWN);
  }),

  // Cold.
  'cold-bottles': pic(38, 62, (p) => {
    p.fill(MID);
    p.lit(1, 1, 36, 6, ['blue', 2]);
    p.lit(4, 3, 10, 2, WHITE);
    for (const x of [2, 20]) {
      p.lit(x, 9, 16, 46, ['paint', 1]);
      for (let r = 0; r < 4; r++) {
        goodsRow(p, r === 3 ? 'tins' : 'drinks', x, 10 + r * 11, 16, 10);
        p.own(x, 20 + r * 11, 16, 1, ['metal', 2]);
      }
      p.lit(x + 1, 10, 1, 43, WHITE);
      p.own(x + (x < 10 ? 14 : 1), 28, 1, 12, ['metal', 0]);
    }
    p.own(0, 58, 38, 4, INK);
  }),
  'cold-beer': pic(38, 62, (p) => {
    p.fill(MID);
    p.lit(1, 1, 36, 6, ['green', 1]);
    p.lit(22, 3, 12, 2, LAMP);
    for (const x of [2, 20]) {
      p.lit(x, 9, 16, 46, ['glass', 4]);
      for (let r = 0; r < 4; r++) {
        goodsRow(p, r < 2 ? 'spirits' : 'drinks', x, 10 + r * 11, 16, 10);
        p.own(x, 20 + r * 11, 16, 1, ['metal', 2]);
      }
      p.lit(x + 1, 10, 1, 43, WHITE);
      p.own(x + (x < 10 ? 14 : 1), 28, 1, 12, ['metal', 0]);
    }
    p.own(0, 58, 38, 4, INK);
  }),
  'cold-dairy': pic(60, 38, (p) => {
    p.lit(0, 0, 60, 38, ['paint', 1]);
    for (let r = 0; r < 4; r++) {
      const y = r * 9;
      p.own(0, y, 60, 1, ['metal', 1]);
      let x = 1;
      while (x < 56) {
        const [n, kind] = [p.int(3, 6), p.int(0, 4)];
        const ink = ([WHITE, ['blue', 2], ['warmLight', 2], ['brick', 3], ['green', 1]] as Ink[])[kind] as Ink;
        for (let i = 0; i < n && x < 57; i++, x += 4) {
          p.own(x, y + 2 + (kind % 2), 3, 6 - (kind % 2), ink);
          p.own(x, y + 4, 3, 1, kind === 0 ? ['blue', 1] : WHITE);
        }
      }
      p.lit(0, y + 8, 60, 1, WHITE);
    }
  }),
  'cold-meat': pic(60, 38, (p) => {
    p.lit(0, 0, 60, 38, ['paint', 1]);
    for (let r = 0; r < 4; r++) {
      const y = r * 9;
      p.own(0, y, 60, 1, ['metal', 1]);
      for (let x = 1; x < 54; x += 7) {
        p.own(x, y + 3, 6, 5, WHITE);
        p.own(x + 1, y + 4, 4, 3, r % 2 ? ['brick', 3] : ['red', 1]);
        p.own(x + 2, y + 5, 2, 1, ['plaster', 3]);
      }
      p.lit(0, y + 8, 60, 1, WHITE);
    }
  }),
  'cold-tray': pic(60, 12, (p) => {
    p.own(0, 0, 60, 12, ['paint', 1]);
    for (let x = 1; x < 56; x += 6) for (let y = 1; y < 10; y += 5) {
      p.own(x, y, 5, 4, p.next() < 0.5 ? ['green', 1] : p.next() < 0.5 ? ['warmLight', 1] : ['red', 1]);
      p.own(x + 1, y + 1, 2, 1, WHITE);
    }
  }),
  'ice-top': pic(50, 24, (p) => {
    p.fill(LIGHT);
    for (const x of [2, 26]) {
      p.lit(x, 2, 22, 20, ['glass', 4]);
      for (let y = 3; y < 19; y += 6) for (let k = x + 1; k < x + 20; k += 7) {
        const ink = ([['blue', 1], ['red', 1], ['green', 1], WHITE, ['warmLight', 1]] as Ink[])[p.int(0, 4)] as Ink;
        p.own(k, y, 6, 5, ink);
        p.own(k + 1, y + 1, 3, 1, WHITE);
      }
      p.line(x + 3, 20, x + 12, 3, WHITE, OWN);
      p.own(x + 9, 20, 4, 1, ['metal', 0]);
    }
  }),
  'fruit-top': pic(42, 32, (p) => {
    const kinds: [Ink, Ink][] = [[['red', 1], ['brick', 3]], [['warmLight', 1], ['warmLight', 2]], [['yellow', 1], ['warmLight', 3]], [['leaf', 3], ['leaf', 4]], [['red', 0], ['red', 1]], [['warmLight', 0], ['warmLight', 1]]];
    p.fill(DARK);
    kinds.forEach(([ink, light], i) => {
      const [x, y] = [(i % 3) * 14 + 1, (i >> 1 > 0 && i > 2 ? 16 : 0) + 1];
      p.own(x, y, 12, 14, INK);
      for (let v = 0; v < 13; v += 3) for (let u = (v / 3) % 2; u < 11; u += 3) {
        p.own(x + u, y + v, 3, 3, ink);
        p.own(x + u, y + v, 1, 1, light);
      }
    });
  }),
  'greens-top': pic(42, 32, (p) => {
    const kinds: Ink[] = [['leaf', 3], ['warmLight', 1], ['green', 1], ['red', 1], ['plaster', 3], ['leaf', 2]];
    p.fill(DARK);
    kinds.forEach((ink, i) => {
      const [x, y] = [(i % 3) * 14 + 1, i > 2 ? 17 : 1];
      p.own(x, y, 12, 14, ['earth', 0]);
      for (let k = 0; k < 14; k++) {
        const [u, v] = [p.int(0, 8), p.int(0, 11)];
        if (i % 2) p.own(x + u, y + v, 4, 2, ink);
        else p.disc(x + u + 2, y + v + 1.5, 2, ink, OWN);
        p.own(x + u + 1, y + v, 1, 1, [ink[0], ink[1] + 1]);
      }
    });
  }),
  crates: pic(42, 24, (p) => {
    p.fill(MID);
    for (let y = 0; y < 24; y += 8) {
      p.rect(0, y, 42, 1, LIGHT);
      p.own(0, y + 6, 42, 2, INK);
      for (const x of [0, 20, 40]) p.rect(x, y, 2, 6, DARK);
    }
  }),
  'aisle-1': numbered(1),
  'aisle-2': numbered(2),
  'aisle-3': numbered(3),
  'aisle-4': numbered(4),
  'aisle-5': numbered(5),
  'aisle-6': numbered(6),
  'aisle-7': numbered(7),
  'aisle-8': numbered(8),
  'aisle-9': numbered(9),
  offer: pic(20, 28, (p) => {
    p.fill(MID);
    p.frame(1, 1, 18, 26, ['paint', 2], OWN);
    p.own(3, 4, 14, 2, WHITE);
    p.disc(10, 14, 6, ['yellow', 1], OWN);
    p.own(7, 11, 2, 2, INK);
    p.own(11, 15, 2, 2, INK);
    p.line(12, 10, 7, 17, INK, OWN);
    p.own(4, 22, 12, 1, WHITE);
    p.own(6, 24, 8, 1, WHITE);
  }),
  wires: card(34, 32, (p) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 34; x++) if (x % 4 === 0 || y % 4 === 0) p.dot(x, y, y % 4 === 0 ? LIGHT : MID);
    p.frame(0, 0, 34, 32, LIGHT);
  }),
  heaped: pic(28, 22, (p) => {
    p.own(0, 0, 28, 22, INK);
    for (let i = 0; i < 26; i++) {
      const ink = ([['red', 1], ['blue', 2], ['green', 1], ['yellow', 1], WHITE, ['brick', 3]] as Ink[])[p.int(0, 5)] as Ink;
      const [x, y] = [p.int(0, 22), p.int(0, 17)];
      p.own(x, y, p.int(4, 7), p.int(3, 5), ink);
      p.own(x, y, 3, 1, [ink[0], ink[1] + 1]);
    }
  }),

  // Clothes.
  'garments-1': garments(0),
  'garments-2': garments(1),
  'garments-3': garments(2),
  hangers: pic(44, 12, (p) => {
    p.own(0, 0, 44, 12, ['concrete', 0]);
    for (let x = 0; x < 44; x += 3) {
      const own = p.next() < 0.6 ? (CLOTHES[p.int(0, 2)]?.[p.int(0, 3)] as Ink) : null;
      if (own) p.own(x, 1, 2, 10, own);
      else p.rect(x, 1, 2, 10, MID);
    }
    p.own(0, 5, 44, 1, STEEL);
  }),
  'piles-top': pic(44, 26, (p) => {
    p.fill(MID);
    for (let y = 1; y < 22; y += 13) for (let x = 1; x < 38; x += 11) {
      const ink = (CLOTHES[p.int(0, 2)] as readonly Ink[])[p.int(0, 3)] as Ink;
      p.own(x, y, 9, 11, ink);
      p.own(x, y, 9, 1, [ink[0], ink[1] + 1]);
      p.own(x + 4, y + 1, 1, 4, [ink[0], Math.max(0, ink[1] - 1)]);
      p.own(x + 9, y + 1, 1, 11, INK);
    }
  }),
  drapes: pic(33, 60, (p) => {
    p.fill(MID);
    for (let x = 0; x < 33; x += 5) {
      p.rect(x, 2, 1, 58, LIGHT);
      p.rect(x + 3, 2, 2, 58, DARK);
    }
    p.own(0, 0, 33, 2, STEEL);
    p.rect(0, 57, 33, 1, DARK);
  }),
  hats: card(18, 18, (p) => {
    p.disc(9, 9, 7, MID);
    p.disc(9, 9, 4, LIGHT);
    p.disc(9, 9, 2, DARK);
  }),
  cards: pic(15, 34, (p) => {
    p.own(0, 0, 15, 34, ['metal', 1]);
    for (let y = 1; y < 32; y += 7) for (let x = 1; x < 13; x += 7) {
      const ink = ([['blue', 2], ['green', 1], ['warmLight', 1], ['red', 1], ['water', 2]] as Ink[])[p.int(0, 4)] as Ink;
      p.own(x, y, 6, 6, WHITE);
      p.own(x + 1, y + 1, 4, 3, ink);
      p.own(x + 1, y + 3, 4, 1, [ink[0], Math.max(0, ink[1] - 1)]);
    }
  }),
  'covers-top': pic(42, 26, (p) => {
    p.fill(MID);
    for (let y = 1; y < 22; y += 12) for (let x = 2; x < 37; x += 8) {
      const ink = ([['red', 1], ['blue', 1], ['plaster', 3], ['green', 0], ['yellow', 1], ['asphalt', 1], ['blue', 2]] as Ink[])[p.int(0, 6)] as Ink;
      p.own(x + 1, y + 1, 6, 10, INK);
      p.own(x, y, 6, 10, ink);
      p.own(x + 1, y + 2, 4, 1, ['plaster', 3]);
      p.own(x + 2, y + 5, 2, 3, [ink[0], ink[1] + 1]);
    }
  }),
  'gifts-top': pic(38, 25, (p) => {
    p.fill(MID);
    for (let i = 0; i < 16; i++) {
      const [x, y] = [2 + (i % 6) * 6, 2 + Math.floor(i / 6) * 8];
      const ink = ([['red', 1], ['blue', 2], ['green', 1], ['warmLight', 1], ['brick', 3], ['tile', 3]] as Ink[])[p.int(0, 5)] as Ink;
      if (i % 3 === 0) p.disc(x + 2, y + 2, 2.4, ink, OWN);
      else p.own(x, y, 5, 5, ink);
      p.own(x + 1, y + 1, 1, 1, WHITE);
    }
  }),

  // Tools.
  pegs: pic(40, 48, (p) => {
    p.fill(MID);
    for (let y = 2; y < 48; y += 4) for (let x = 2; x < 40; x += 4) p.rect(x, y, 1, 1, DARK);
    // Hammers, pliers, saws, spanners, screwdrivers.
    for (let x = 2; x < 38; x += 6) {
      p.own(x, 3, 5, 2, ['metal', 2]);
      p.own(x + 2, 5, 1, 8, ['earth', 2]);
    }
    for (let x = 2; x < 34; x += 13) {
      p.own(x, 17, 9, 4, STEEL);
      p.own(x, 20, 9, 1, ['metal', 1]);
      p.own(x + 8, 16, 3, 6, ['red', 1]);
    }
    for (let x = 2; x < 38; x += 4) {
      p.own(x, 25, 2, 4, x % 8 === 2 ? ['yellow', 1] : ['red', 1]);
      p.own(x + 0, 29, 1, 5, STEEL);
    }
    for (let x = 2; x < 36; x += 7) {
      p.own(x, 37, 1, 9, ['metal', 2]);
      p.own(x - 1, 36, 3, 2, ['metal', 3]);
      p.own(x + 3, 38, 2, 7, ['blue', 1]);
    }
  }),
  'pegs-packs': pic(40, 48, (p) => {
    p.fill(MID);
    for (let y = 1; y < 44; y += 9) {
      let x = 1;
      while (x < 34) {
        const ink = ([['blue', 1], ['red', 1], WHITE, ['green', 1], ['asphalt', 1], ['yellow', 1]] as Ink[])[p.int(0, 5)] as Ink;
        for (let n = p.int(2, 3); n > 0 && x < 35; n--, x += 6) {
          p.own(x, y, 5, 8, ink);
          p.own(x + 2, y, 1, 1, INK);
          p.own(x + 1, y + 3, 3, 4, ink[0] === 'paint' ? ['asphalt', 1] : WHITE);
          p.own(x + 2, y + 4, 1, 2, ['asphalt', 0]);
        }
      }
    }
  }),
  rackets: pic(40, 50, (p) => {
    p.fill(MID);
    for (let y = 2; y < 50; y += 5) p.rect(0, y, 40, 1, DARK);
    for (let i = 0; i < 5; i++) {
      const [x, ink] = [4 + i * 8, ([['red', 1], ['blue', 1], ['yellow', 1], ['green', 1], ['asphalt', 0]] as Ink[])[i] as Ink];
      p.disc(x, 8, 4, ink, OWN);
      p.disc(x, 8, 2.9, WHITE, OWN);
      p.own(x - 1, 12, 1, 9, ink);
    }
    for (let i = 0; i < 4; i++) {
      const x = 5 + i * 10;
      p.disc(x, 30, 4, ([['red', 1], ['paint', 2], ['blue', 1], ['yellow', 1]] as Ink[])[i] as Ink, OWN);
      p.own(x - 3, 31, 7, 1, INK);
    }
    goodsRow(p, 'shoes', 1, 38, 38, 8);
    p.rect(0, 46, 40, 1, LIGHT);
  }),
  planks: pic(42, 66, (p) => {
    p.own(0, 0, 42, 66, INK);
    let x = 1;
    while (x < 40) {
      const w = Math.min(41 - x, p.int(2, 6));
      const top = p.int(0, 14);
      const ink = ([['wood', 2], ['plaster', 2], ['earth', 3], ['plaster', 1]] as Ink[])[p.int(0, 3)] as Ink;
      p.own(x, top, w, 66 - top, ink);
      p.own(x, top, w, 1, [ink[0], ink[1] + 1]);
      p.own(x + w - 1, top, 1, 66 - top, [ink[0], Math.max(0, ink[1] - 1)]);
      x += w + p.int(0, 1);
    }
    p.rect(0, 22, 42, 2, LIGHT);
    p.rect(0, 50, 42, 2, LIGHT);
  }),
  rungs: card(28, 66, (p) => {
    for (const x of [0, 11]) p.rect(x, x ? 6 : 0, 2, 66, LIGHT);
    for (let y = 5; y < 64; y += 6) p.rect(2, y, 9, 1, MID);
    for (const x of [16, 26]) p.rect(x, 12, 2, 54, ['yellow', 1], 1);
    for (let y = 16; y < 64; y += 6) p.rect(18, y, 8, 1, ['yellow', 0], 1);
  }),
  sacking: pic(34, 22, (p) => {
    p.fill(MID);
    for (let y = 0; y < 22; y += 7) {
      p.rect(0, y, 34, 1, LIGHT);
      p.rect(0, y + 6, 34, 1, GAP);
      p.own(6 + (y % 2) * 12, y + 2, 10, 3, y % 2 ? ['red', 1] : ['blue', 1]);
    }
  }),
  handles: card(26, 48, (p) => {
    for (let i = 0; i < 6; i++) {
      const x = 2 + i * 4;
      p.rect(x, 4 + (i % 3) * 3, 1, 44, ['earth', 3], 1);
      if (i % 2) p.rect(x - 1, 2 + (i % 3) * 3, 4, 5, ['metal', 2], 1);
      else p.rect(x - 1, 2, 4, 1, ['green', 1], 1);
    }
    p.rect(0, 30, 26, 2, MID);
  }),

  // Electronics.
  screens: pic(54, 40, (p) => {
    p.fill(DARK);
    [[1, 1, 26, 17], [28, 1, 25, 17], [1, 20, 32, 19], [35, 20, 18, 19]].forEach(([x, y, w, h], i) => {
      const [a, b, c, d] = [x as number, y as number, w as number, h as number];
      p.own(a, b, c, d, INK);
      const sky = ([['blue', 2], ['green', 1], ['warmLight', 1], ['water', 2]] as Ink[])[i] as Ink;
      p.lit(a + 1, b + 1, c - 2, d - 3, sky);
      p.lit(a + 1, b + (d >> 1), c - 2, (d >> 1) - 2, [sky[0], Math.max(0, sky[1] - 1)]);
      p.lit(a + 4 + i * 2, b + 3, 4, 4, LAMP);
      p.lit(a + (c >> 1), b + (d >> 1) - 2, 3, 5, WHITE);
    });
  }),
  'phones-top': pic(48, 25, (p) => {
    p.fill(LIGHT);
    for (let y = 3; y < 22; y += 12) for (let x = 3; x < 44; x += 8) {
      const wide = (x + y) % 3 === 0;
      p.own(x, y, wide ? 6 : 4, 7, INK);
      p.lit(x + 1, y + 1, wide ? 4 : 2, 5, x % 16 < 8 ? ['blue', 2] : ['warmLight', 2]);
      p.own(x, y + 8, 4, 1, ['asphalt', 3]);
    }
  }),

  // Animals.
  tanks: pic(40, 48, (p) => {
    p.fill(MID);
    for (const [y, h] of [[2, 20], [26, 20]] as const) {
      swims(p, 2, y, 17, h, 6);
      swims(p, 21, y, 17, h, 4);
      p.rect(0, y + h, 40, 2, DARK);
    }
  }),
  cages: pic(36, 50, (p) => {
    p.fill(MID);
    for (const y of [1, 26]) for (const x of [1, 19]) {
      p.own(x, y, 16, 22, ['concrete', 0]);
      p.own(x, y + 18, 16, 4, ['plaster', 2]);
      const ink = ([['earth', 2], ['plaster', 3], ['warmLight', 1], ['asphalt', 1]] as Ink[])[(x > 1 ? 1 : 0) + (y > 1 ? 2 : 0)] as Ink;
      p.own(x + 4, y + 13, 7, 5, ink);
      p.own(x + 9, y + 10, 4, 4, ink);
      p.own(x + 11, y + 11, 1, 1, INK);
      for (let i = 0; i < 16; i += 3) p.own(x + i, y, 1, 22, ['metal', 3]);
    }
  }),

  // Hair, nails and washing.
  'salon-mirror': pic(32, 42, (p) => {
    p.fill(MID);
    p.own(4, 4, 24, 36, ['glass', 4]);
    p.own(5, 5, 9, 34, ['paint', 2]);
    for (let y = 6; y < 40; y += 6) for (const x of [1, 29]) p.lit(x, y, 2, 2, LAMP);
    for (let x = 5; x < 28; x += 6) p.lit(x, 1, 2, 2, LAMP);
    p.line(20, 6, 9, 34, ['glass', 3], OWN);
  }),
  stripes: pic(12, 30, (p) => {
    p.own(0, 0, 12, 30, WHITE);
    for (let y = -12; y < 30; y += 10) for (let x = 0; x < 12; x++) {
      p.lit(x, y + x, 1, 3, ['red', 1]);
      p.lit(x, y + x + 5, 1, 3, ['blue', 1]);
    }
  }),
  polishes: pic(28, 6, (p) => {
    p.own(0, 0, 28, 6, ['paint', 1]);
    for (let x = 1; x < 27; x += 3) {
      p.own(x, 2, 2, 3, ([['red', 1], ['brick', 3], ['red', 0], ['blue', 2], ['warmLight', 1]] as Ink[])[p.int(0, 4)] as Ink);
      p.own(x, 0, 1, 2, INK);
    }
  }),
  bagged: pic(54, 44, (p) => {
    p.own(0, 0, 54, 44, ['concrete', 0]);
    for (let x = 0; x < 54; x += 6) {
      const ink = (CLOTHES[p.int(0, 2)] as readonly Ink[])[p.int(0, 3)] as Ink;
      const long = p.int(30, 41);
      p.own(x, 3, 5, long, ['glass', 4]);
      p.own(x + 1, 5, 3, long - 4, ink);
      p.own(x, 3, 1, long, WHITE);
      p.own(x + 2, 0, 1, 3, STEEL);
      p.own(x + 1, 8, 2, 2, WHITE);
    }
  }),

  // To keep fit.
  dumbbells: pic(50, 26, (p) => {
    p.fill(DARK);
    for (let r = 0; r < 2; r++) {
      p.rect(0, r * 13 + 10, 50, 2, LIGHT);
      for (let x = 1; x < 46; x += 8) {
        const d = 7 - r * 2;
        p.own(x, r * 13 + 10 - d, 2, d, ['asphalt', 0]);
        p.own(x + 2, r * 13 + 6, 3, 1, STEEL);
        p.own(x + 5, r * 13 + 10 - d, 2, d, ['asphalt', 1]);
      }
    }
  }),
  plates: pic(16, 16, (p) => {
    p.own(0, 0, 16, 16, ['asphalt', 0]);
    p.disc(8, 8, 7.6, ['asphalt', 2], OWN);
    p.disc(8, 8, 5, ['asphalt', 1], OWN);
    p.disc(8, 8, 1.6, STEEL, OWN);
  }),

  // Money and post.
  'bank-glass': card(48, 30, (p) => {
    p.frame(0, 0, 48, 30, LIGHT);
    p.rect(23, 0, 2, 30, MID);
    p.rect(0, 26, 48, 4, MID);
    for (let i = 0; i < 3; i++) p.line(8 + i * 14, 24, 14 + i * 14, 4, ['glass', 4], 1);
  }),
  cash: pic(26, 60, (p) => {
    p.fill(MID);
    p.rect(0, 0, 26, 1, LIGHT);
    p.lit(1, 2, 24, 8, ['blue', 2]);
    strokes(p, 4, 4, 16, 5, WHITE, true);
    p.own(4, 14, 18, 14, INK);
    p.lit(5, 15, 16, 12, ['blue', 1]);
    p.lit(7, 18, 9, 1, WHITE);
    p.lit(7, 21, 12, 1, WHITE);
    p.own(5, 31, 9, 7, ['metal', 2]);
    for (let y = 32; y < 38; y += 2) for (let x = 6; x < 13; x += 2) p.own(x, y, 1, 1, INK);
    p.lit(17, 32, 5, 1, ['green', 1]);
    p.own(16, 33, 7, 2, INK);
    p.own(4, 42, 18, 4, INK);
    p.own(4, 42, 18, 1, STEEL);
    p.own(0, 56, 26, 4, INK);
  }),
  vault: pic(27, 44, (p) => {
    p.fill(MID);
    p.frame(2, 2, 23, 37, DARK);
    p.frame(3, 3, 21, 35, LIGHT);
    p.disc(13, 17, 5, ['metal', 2], OWN);
    p.disc(13, 17, 2, INK, OWN);
    for (const [x, y] of [[13, 11], [13, 22], [7, 17], [18, 17]] as const) p.own(x, y, 1, 2, STEEL);
    p.own(18, 27, 4, 5, ['asphalt', 0]);
    p.lit(19, 28, 2, 1, ['green', 1]);
    p.own(0, 41, 27, 3, INK);
  }),

  // Behind the shop.
  stacked: pic(38, 40, (p) => {
    p.own(0, 0, 38, 40, INK);
    for (let y = 0, r = 0; y < 40; y += 10, r++) for (let x = r % 2 ? -6 : 0; x < 38; x += 13) {
      const w = Math.min(12, 38 - x);
      p.own(x, y, w, 9, ['earth', 3]);
      p.own(x, y, w, 1, ['plaster', 1]);
      p.own(x + 5, y, 2, 9, ['plaster', 2]);
      if (p.next() < 0.5) p.own(x + 8, y + 5, 3, 2, ['earth', 1]);
    }
  }),
  bottled: pic(16, 32, (p) => {
    p.fill(MID);
    for (let y = 0; y < 32; y += 8) {
      p.own(1, y, 14, 3, INK);
      for (let x = 2; x < 14; x += 3) p.own(x, y, 2, 3, ['glass', 3]);
      p.rect(0, y + 3, 16, 1, LIGHT);
      p.own(5, y + 5, 6, 1, INK);
    }
  }),
  carcass: card(14, 44, (p) => {
    p.rect(6, 0, 2, 6, STEEL, 1);
    p.rect(4, 6, 6, 6, ['brick', 3], 1);
    p.rect(2, 12, 10, 24, ['brick', 3], 1);
    p.rect(4, 14, 5, 20, ['red', 1], 1);
    for (let y = 15; y < 33; y += 3) p.rect(4, y, 5, 1, ['plaster', 3], 1);
    p.rect(3, 36, 7, 7, ['brick', 2], 1);
  }),

  // Eating and drinking.
  'bar-lit': pic(48, 42, (p) => {
    p.fill(DARK);
    for (let r = 0; r < 3; r++) {
      p.lit(2, r * 14 + 1, 44, 11, r === 1 ? ['warmLight', 1] : ['warmLight', 2]);
      goodsRow(p, 'spirits', 2, r * 14 + 2, 44, 10);
      p.rect(0, r * 14 + 12, 48, 2, LIGHT);
    }
  }),
  'bar-under': pic(48, 24, (p) => {
    p.fill(MID);
    for (let i = 0; i < 3; i++) leaf(p, i * 16, 1, 16, 20, i % 2 ? 'left' : 'right');
    p.own(0, 21, 48, 3, INK);
  }),
  menu: pic(52, 20, (p) => {
    p.fill(DARK);
    for (let i = 0; i < 4; i++) {
      const x = 2 + i * 12;
      p.lit(x, 2, 11, 16, LAMP);
      dish(p, x + 2, 3, ([['brick', 3], ['warmLight', 1], ['green', 1], ['red', 1]] as Ink[])[i] as Ink, true);
      p.lit(x + 1, 12, 8, 1, ['earth', 1]);
      p.lit(x + 6, 15, 3, 1, ['red', 1]);
    }
  }),
  strips: card(40, 20, (p) => {
    for (let x = 0, i = 0; x < 38; x += 5, i++) {
      const long = 15 + p.int(0, 4);
      p.rect(x, 0, 4, long, i % 4 === 2 ? ['yellow', 1] : MID, 1);
      for (let y = 2; y < long - 4; y += 3) {
        p.rect(x + 1, y, 2, 1, INK, 1);
        p.rect(x + 1 + (y % 2), y + 1, 1, 1, INK, 1);
      }
      p.rect(x + 1, long - 3, 2, 1, ['red', 1], 1);
    }
  }),
  chalk: pic(26, 34, (p) => {
    p.fill(MID);
    p.own(2, 2, 22, 30, ['asphalt', 0]);
    p.own(6, 4, 13, 1, ['warmLight', 2]);
    for (let y = 8; y < 24; y += 4) {
      p.own(5, y, p.int(6, 10), 1, WHITE);
      p.own(18, y, 3, 1, ['paint', 1]);
    }
    p.disc(12, 27, 2.6, ['paint', 1], OWN);
    p.own(11, 26, 3, 2, ['asphalt', 0]);
  }),
  lantern: pic(12, 16, (p) => {
    p.lit(0, 0, 12, 16, ['red', 1]);
    for (let y = 2; y < 16; y += 3) p.lit(0, y, 12, 1, ['warmLight', 0]);
    p.lit(4, 4, 4, 8, ['warmLight', 2]);
    p.lit(5, 5, 1, 6, ['red', 0]);
    p.lit(4, 7, 4, 1, ['red', 0]);
    p.own(0, 0, 12, 1, INK);
    p.own(0, 15, 12, 1, INK);
  }),
  cloths: card(36, 19, (p) => {
    p.rect(0, 0, 36, 1, ['wood', 2], 1);
    for (let i = 0; i < 4; i++) {
      p.rect(i * 9, 1, 8, 18, MID);
      p.rect(i * 9, 1, 1, 18, LIGHT);
      p.rect(i * 9 + 7, 1, 1, 18, DARK);
      p.disc(i * 9 + 4, 9, 2.6, ['paint', 2], 1);
    }
  }),
  'grill-top': pic(38, 26, (p) => {
    p.fill(MID);
    p.disc(19, 13, 8.4, ['metal', 1], OWN);
    p.disc(19, 13, 7.2, ['ink', 0], OWN);
    p.disc(19, 13, 6.4, ['warmLight', 0], OWN);
    for (let x = 12; x < 27; x += 2) p.own(x, 7, 1, 13, ['metal', 0]);
    p.own(15, 10, 4, 3, ['brick', 3]);
    p.own(20, 14, 4, 3, ['brick', 2]);
    dish(p, 2, 3, ['brick', 3]);
    dish(p, 29, 16, ['green', 1]);
    dish(p, 30, 3, ['red', 1]);
  }),
  'range-front': pic(38, 28, (p) => {
    p.fill(MID);
    p.rect(0, 0, 38, 1, LIGHT);
    for (let x = 3; x < 36; x += 6) p.own(x, 2, 2, 2, INK);
    for (const x of [1, 20]) {
      p.own(x, 7, 17, 16, ['metal', 1]);
      p.own(x + 2, 11, 13, 9, INK);
      p.own(x + 1, 8, 15, 1, WHITE);
    }
    p.own(0, 25, 38, 3, INK);
  }),
  'range-top': pic(38, 25, (p) => {
    p.fill(DARK);
    for (let i = 0; i < 6; i++) {
      const [x, y] = [6 + (i % 3) * 13, i < 3 ? 6 : 18];
      p.disc(x, y, 5, ['asphalt', 0], OWN);
      p.disc(x, y, 3, ['metal', 0], OWN);
      p.own(x - 5, y, 10, 1, ['metal', 2]);
      p.own(x, y - 5, 1, 10, ['metal', 2]);
    }
    p.disc(6, 6, 5, ['metal', 2], OWN);
    p.disc(6, 6, 3.8, ['warmLight', 0], OWN);
    p.own(11, 5, 5, 2, INK);
    p.disc(32, 18, 5, INK, OWN);
    p.disc(32, 18, 3.6, ['earth', 0], OWN);
    p.own(24, 17, 4, 2, INK);
  }),
  'steel-under': pic(42, 27, (p) => {
    p.own(0, 0, 42, 27, ['concrete', 0]);
    p.rect(0, 0, 42, 2, LIGHT);
    p.rect(0, 2, 42, 1, DARK);
    for (const x of [0, 40]) p.rect(x, 0, 2, 27, MID);
    p.rect(0, 19, 42, 2, MID);
    p.own(4, 12, 10, 7, ['metal', 2]);
    p.own(4, 12, 10, 1, STEEL);
    p.own(17, 14, 7, 5, ['metal', 3]);
    p.own(27, 11, 9, 8, ['paint', 1]);
    p.own(27, 13, 9, 1, ['blue', 1]);
  }),
  'cook-top': pic(42, 22, (p) => {
    p.fill(LIGHT);
    for (let i = 0; i < 20; i++) p.rect(p.int(0, 36), p.int(0, 21), p.int(2, 6), 1, MID);
    p.own(4, 4, 13, 9, ['plaster', 2]);
    p.own(6, 6, 5, 3, ['leaf', 3]);
    p.own(12, 7, 3, 3, ['red', 1]);
    p.own(5, 15, 10, 1, ['metal', 1]);
    dish(p, 24, 3, ['warmLight', 1]);
    dish(p, 32, 3, ['green', 1]);
    dish(p, 28, 11, ['brick', 3]);
  }),
  'sinks-top': pic(38, 22, (p) => {
    p.fill(LIGHT);
    for (const x of [3, 20]) {
      p.own(x, 5, 15, 13, ['metal', 1]);
      p.own(x + 1, 7, 13, 10, ['metal', 2]);
      p.disc(x + 7, 12, 1.5, INK, OWN);
    }
  }),
  'fridge-doors': pic(38, 62, (p) => {
    p.fill(MID);
    p.own(1, 1, 36, 6, ['metal', 0]);
    p.lit(28, 2, 6, 3, ['green', 1]);
    for (const y of [8, 33]) for (const x of [0, 19]) {
      leaf(p, x, y, 19, 24);
      p.own(x === 0 ? 15 : 21, y + 6, 1, 11, ['metal', 0]);
    }
    p.own(0, 58, 38, 4, INK);
  }),
  'dish-front': pic(21, 46, (p) => {
    p.fill(MID);
    p.rect(0, 0, 21, 1, LIGHT);
    p.rect(1, 2, 19, 18, LIGHT);
    p.own(3, 17, 15, 2, ['metal', 0]);
    p.own(0, 21, 21, 1, INK);
    p.own(2, 25, 17, 4, ['metal', 0]);
    p.lit(4, 26, 3, 2, ['blue', 2]);
    p.lit(10, 26, 2, 2, ['green', 1]);
    p.rect(1, 31, 19, 11, LIGHT);
    p.own(0, 43, 21, 3, INK);
  }),
  'boil-top': pic(21, 22, (p) => {
    p.fill(MID);
    p.own(2, 2, 17, 18, ['water', 3]);
    for (const [x, y] of [[6, 6], [14, 6], [6, 15], [14, 15]] as const) {
      p.disc(x, y, 3.8, ['metal', 1], OWN);
      p.disc(x, y, 2.7, ['warmLight', 3], OWN);
      p.own(x, y + 3, 1, 4, INK);
    }
  }),
  'fry-top': pic(16, 24, (p) => {
    p.fill(MID);
    p.own(2, 4, 12, 16, ['earth', 0]);
    p.own(3, 5, 5, 11, ['yellow', 1]);
    p.own(9, 5, 4, 11, ['warmLight', 0]);
    p.own(5, 16, 1, 7, INK);
    p.own(11, 16, 1, 7, INK);
  }),
  'plate-top': pic(30, 24, (p) => {
    p.fill(MID);
    p.own(1, 3, 28, 17, ['metal', 0]);
    p.own(3, 6, 5, 4, ['earth', 1]);
    p.own(10, 5, 5, 4, ['earth', 1]);
    p.own(4, 13, 7, 3, ['warmLight', 2]);
    p.own(19, 7, 7, 8, ['warmLight', 1]);
    p.own(21, 9, 3, 3, ['paint', 2]);
  }),
  ovens: pic(43, 54, (p) => {
    p.fill(MID);
    for (const y of [1, 17, 33]) {
      p.rect(0, y, 43, 1, LIGHT);
      p.own(2, y + 3, 30, 10, INK);
      p.lit(3, y + 4, 28, 8, ['warmLight', 0]);
      for (let x = 5; x < 28; x += 6) p.lit(x, y + 7, 4, 3, ['warmLight', 2]);
      p.own(34, y + 3, 7, 10, ['metal', 0]);
      p.lit(35, y + 4, 3, 2, ['red', 1]);
      p.own(3, y + 14, 28, 1, STEEL);
    }
    p.own(0, 50, 43, 4, INK);
  }),
  crockery: pic(38, 19, (p) => {
    p.own(0, 0, 38, 19, ['concrete', 0]);
    for (const y of [0, 9]) {
      for (let x = 2; x < 34; x += 7) {
        const n = p.int(2, 6);
        for (let i = 0; i < n; i++) p.own(x, y + 7 - i, 6, 1, i % 2 ? WHITE : ['paint', 1]);
      }
      p.rect(0, y + 8, 38, 1, LIGHT);
    }
  }),
  'bread-top': pic(44, 28, (p) => {
    p.fill(MID);
    for (let y = 2; y < 24; y += 13) for (let x = 2; x < 40; x += 14) {
      p.own(x, y, 12, 11, ['plaster', 2]);
      goodsRow(p, 'bread', x, y, 13, 5);
      goodsRow(p, 'bread', x, y + 5, 13, 5);
    }
  }),
  loaves: pic(20, 54, (p) => {
    p.own(0, 0, 20, 54, ['concrete', 0]);
    for (let y = 0; y < 54; y += 6) {
      goodsRow(p, 'bread', 1, y, 18, 5);
      p.rect(0, y + 5, 20, 1, LIGHT);
    }
  }),
  kiosk: pic(16, 34, (p) => {
    p.fill(MID);
    p.lit(1, 1, 14, 24, ['paint', 1]);
    p.lit(1, 1, 14, 4, ['red', 1]);
    for (let y = 6; y < 22; y += 8) for (const x of [2, 9]) {
      p.lit(x, y, 5, 5, ['warmLight', 2]);
      p.lit(x + 1, y + 1, 3, 2, y % 3 ? ['brick', 2] : ['green', 1]);
      p.lit(x, y + 6, 4, 1, INK);
    }
    p.own(4, 28, 8, 3, INK);
  }),
  music: pic(26, 48, (p) => {
    p.fill(MID);
    p.lit(3, 2, 20, 14, ['warmLight', 1]);
    for (let y = 4; y < 15; y += 3) p.own(5, y, 16, 1, INK);
    p.lit(1, 1, 1, 34, ['red', 1]);
    p.lit(24, 1, 1, 34, ['red', 1]);
    for (let x = 4; x < 22; x += 3) p.lit(x, 19, 2, 2, x % 2 ? ['blue', 2] : ['warmLight', 2]);
    p.own(4, 24, 18, 18, ['metal', 0]);
    for (let y = 25; y < 42; y += 2) p.own(4, y, 18, 1, ['metal', 2]);
    p.own(0, 45, 26, 3, INK);
  }),
  dartboard: card(19, 19, (p) => {
    p.disc(9.5, 9.5, 9.4, ['asphalt', 0], 1);
    p.disc(9.5, 9.5, 7.4, ['plaster', 3], 1);
    for (let i = 0; i < 10; i++) p.line(9, 9, Math.round(9 + 7 * Math.cos(i * 0.628)), Math.round(9 + 7 * Math.sin(i * 0.628)), INK, 1);
    p.disc(9.5, 9.5, 4.4, ['red', 1], 1);
    p.disc(9.5, 9.5, 3.2, ['plaster', 3], 1);
    p.disc(9.5, 9.5, 1.5, ['green', 1], 1);
  }),
  baize: pic(76, 42, (p) => {
    p.fill(MID);
    p.own(3, 3, 70, 36, ['green', 0]);
    p.own(4, 4, 68, 34, ['green', 1]);
    for (const x of [3, 37, 70]) for (const y of [3, 36]) p.own(x, y, 3, 3, INK);
    p.own(18, 20, 2, 2, WHITE);
    const balls: Ink[] = [['red', 1], ['yellow', 1], ['blue', 1], ['warmLight', 1], INK, ['red', 0]];
    balls.forEach((ink, i) => p.own(52 + (i % 3) * 3, 17 + Math.floor(i / 3) * 3 + (i % 3), 2, 2, ink));
    p.line(22, 27, 48, 30, ['plaster', 3], OWN);
  }),
  game: pic(22, 56, (p) => {
    p.fill(MID);
    p.lit(1, 1, 20, 7, ['warmLight', 2]);
    strokes(p, 4, 3, 13, 5, ['red', 1], true);
    p.own(2, 11, 18, 15, INK);
    p.lit(3, 12, 16, 13, ['blue', 0]);
    p.lit(5, 14, 3, 2, ['green', 1]);
    p.lit(11, 17, 4, 2, ['red', 1]);
    p.lit(8, 22, 5, 1, WHITE);
    p.own(2, 29, 18, 4, ['asphalt', 0]);
    p.own(5, 29, 1, 3, ['red', 1]);
    p.own(12, 30, 2, 2, ['yellow', 1]);
    p.own(16, 30, 2, 2, ['blue', 2]);
    p.own(8, 38, 6, 8, INK);
    p.own(0, 53, 22, 3, INK);
  }),
  spouts: pic(30, 22, (p) => {
    p.fill(MID);
    for (let i = 0; i < 5; i++) {
      p.lit(1 + i * 6, 1, 5, 8, ([['red', 1], ['green', 1], ['warmLight', 1], ['blue', 1], ['brick', 2]] as Ink[])[i] as Ink);
      p.lit(3 + i * 6, 3, 2, 2, WHITE);
      p.own(3 + i * 6, 11, 2, 4, INK);
    }
    p.own(0, 19, 30, 3, ['metal', 0]);
  }),

  // Offices and practices.
  'files-front': pic(15, 42, (p) => {
    p.fill(MID);
    for (let y = 0; y < 40; y += 10) {
      leaf(p, 0, y, 15, 10, 'middle');
      p.own(5, y + 6, 5, 2, WHITE);
    }
    p.own(0, 40, 15, 2, INK);
  }),
  copy: pic(21, 26, (p) => {
    p.fill(MID);
    p.own(2, 2, 17, 5, ['asphalt', 1]);
    p.lit(13, 3, 4, 2, ['blue', 2]);
    p.own(4, 5, 7, 2, WHITE);
    for (const y of [9, 15, 21]) {
      p.rect(1, y, 19, 5, LIGHT);
      p.own(8, y + 2, 5, 1, ['metal', 0]);
    }
  }),
  scribbles: pic(52, 32, (p) => {
    p.fill(MID);
    p.own(2, 2, 48, 27, ['paint', 2]);
    p.own(6, 6, 14, 1, ['blue', 1]);
    p.own(6, 9, 10, 1, ['blue', 1]);
    for (let i = 0; i < 5; i++) p.own(6 + i * 4, 24 - i * 2 - p.int(0, 3), 3, 2 + i * 2, ['green', 1]);
    p.frame(32, 6, 9, 7, ['red', 1], OWN);
    p.line(36, 13, 40, 20, ['red', 1], OWN);
    p.frame(38, 19, 9, 6, ['asphalt', 1], OWN);
    p.own(20, 29, 5, 1, ['red', 1]);
    p.own(27, 29, 5, 1, ['blue', 1]);
  }),
  lockers: pic(30, 60, (p) => {
    p.fill(MID);
    for (let i = 0; i < 3; i++) {
      leaf(p, i * 10, 0, 10, 57);
      for (const y of [4, 6, 8]) p.own(i * 10 + 2, y, 6, 1, ['ink', 0]);
      p.own(i * 10 + 7, 26, 1, 4, STEEL);
      p.own(i * 10 + 3, 14, 3, 2, WHITE);
    }
    p.own(0, 57, 30, 3, INK);
  }),
  'info-screen': pic(37, 22, (p) => {
    p.fill(DARK);
    p.lit(1, 1, 35, 20, ['blue', 1]);
    p.lit(1, 1, 35, 4, ['blue', 2]);
    for (let y = 7; y < 19; y += 4) {
      p.lit(4, y, 7, 2, LAMP);
      p.lit(15, y, 16, 1, WHITE);
    }
  }),
  streets: pic(42, 30, (p) => {
    p.fill(MID);
    p.own(1, 1, 40, 28, ['plaster', 3]);
    p.own(1, 17, 40, 4, ['blue', 2]);
    for (const [x, y, w, h] of [[8, 1, 2, 28], [22, 1, 1, 28], [33, 1, 2, 28], [1, 8, 40, 1], [1, 25, 40, 2]] as const) p.own(x, y, w, h, ['paint', 2]);
    p.own(12, 10, 8, 5, ['leaf', 4]);
    p.own(25, 3, 6, 4, ['tile', 3]);
    p.own(28, 12, 2, 2, ['red', 1]);
  }),
  remedies: pic(27, 58, (p) => {
    p.fill(MID);
    p.own(2, 2, 23, 34, ['paint', 1]);
    for (let r = 0; r < 4; r++) {
      goodsRow(p, 'medicine', 2, 3 + r * 8, 23, 7);
      p.own(2, 10 + r * 8, 23, 1, ['glass', 4]);
    }
    p.rect(13, 1, 1, 36, LIGHT);
    p.line(4, 30, 11, 4, WHITE, OWN);
    leaf(p, 1, 38, 12, 16, 'right');
    leaf(p, 14, 38, 12, 16, 'left');
    p.own(0, 55, 27, 3, INK);
  }),
  sight: pic(14, 26, (p) => {
    p.fill(WHITE, OWN);
    p.own(4, 2, 6, 1, INK);
    p.own(4, 2, 1, 5, INK);
    p.own(4, 4, 4, 1, INK);
    p.own(4, 6, 6, 1, INK);
    for (let r = 0; r < 4; r++) for (let x = 2; x < 12; x += 4 - Math.min(2, r)) p.own(x, 10 + r * 4, r < 2 ? 2 : 1, 2 - (r >> 1), INK);
  }),
  padded: pic(62, 22, (p) => {
    leafSoft(p, 0, 0, 62, 22);
    p.own(0, 0, 14, 22, ['paint', 2]);
    p.own(13, 0, 1, 22, ['paint', 0]);
  }),
  jug: pic(9, 12, (p) => {
    p.own(0, 0, 9, 12, ['blue', 2]);
    p.own(1, 0, 1, 12, ['glass', 4]);
    p.own(0, 4, 9, 1, ['blue', 1]);
  }),
  'steel-tray': pic(16, 14, (p) => {
    p.own(0, 0, 16, 14, ['metal', 2]);
    p.own(1, 1, 14, 12, ['paint', 2]);
    p.own(3, 3, 1, 8, STEEL);
    p.own(5, 3, 1, 7, ['metal', 1]);
    p.own(8, 3, 4, 4, ['green', 1]);
    p.own(8, 9, 5, 2, ['paint', 1]);
  }),
} satisfies Record<string, Picture>;
