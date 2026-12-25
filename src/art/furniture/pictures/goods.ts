import type { ShelfKind } from '../../../content/pieces/shelves.ts';
import type { Ink } from '../../surfaces/tile.ts';
import { DARK, INK, LIGHT, MID, OWN, type Pen, pic, type Picture, SPINES } from './kit.ts';

/**
 * What lies on the shelves of shops. A product is drawn a few times side by side, as it stands in a shop, and then
 * comes the next: that, and the shapes, are what tells a chemist's from a grocer's from two metres away.
 */
interface Product {
  w: number;
  h: number;
  draw(p: Pen, x: number, y: number, w: number, h: number): void;
}
const product = (w: number, h: number, draw: Product['draw']): Product => ({ w, h, draw });
const lighter = ([ramp, at]: Ink): Ink => [ramp, at + 1];

const WHITE: Ink = ['paint', 2];
const [RED, BLUE, SKY, GREEN, MINT, GOLD, CREAM, ORANGE, BROWN, PINK, NAVY]: Ink[] = [['red', 1], ['blue', 1], ['blue', 2], ['green', 0], ['green', 1], ['yellow', 1], ['warmLight', 3], ['warmLight', 1], ['earth', 2], ['brick', 3], ['blue', 0]] as Ink[] as [Ink, Ink, Ink, Ink, Ink, Ink, Ink, Ink, Ink, Ink, Ink];

const box = (w: number, h: number, ink: Ink, mark: Ink): Product => product(w, h, (p, x, y, v, k) => {
  p.own(x, y, v, k, ink);
  p.own(x, y, v, 1, lighter(ink));
  p.own(x + 1, y + (k >> 1) - 1, v - 2, Math.max(1, k >> 2), mark);
});
const bag = (w: number, h: number, ink: Ink, mark: Ink): Product => product(w, h, (p, x, y, v, k) => {
  p.own(x, y, v, k, ink);
  p.own(x, y, v, 1, WHITE);
  p.own(x + 1, y + 3, v - 2, Math.max(2, k - 6), mark);
  p.own(x + (v >> 1) - 1, y + (k >> 1), 2, 2, lighter(mark));
  p.own(x, y + k - 1, v, 1, lighter(ink));
});
const cup = (ink: Ink): Product => product(5, 6, (p, x, y, v, k) => {
  p.own(x, y, v, 1, WHITE);
  p.own(x + 0, y + 1, v, k - 1, ink);
  p.own(x + 1, y + 2, v - 2, 2, WHITE);
  p.own(x + 2, y + 3, 1, 1, RED);
});
const tin = (ink: Ink): Product => product(4, 5, (p, x, y, v, k) => {
  p.own(x, y, v, k, ink);
  p.own(x, y, v, 1, ['metal', 3]);
  p.own(x, y + k - 1, v, 1, ['metal', 2]);
  p.own(x + 1, y + 2, 1, 1, WHITE);
});
const bottle = (w: number, h: number, ink: Ink, cap: Ink, label: Ink = WHITE): Product => product(w, h, (p, x, y, v, k) => {
  p.own(x, y + 3, v, k - 3, ink);
  p.own(x + (v > 2 ? 1 : 0), y + 1, Math.max(1, v - 2), 3, ink);
  p.own(x + (v > 2 ? 1 : 0), y, Math.max(1, v - 2), 1, cap);
  p.own(x, y + Math.max(4, k >> 1), v, 2, label);
});
const round = (w: number, ink: Ink, mark: Ink): Product => product(w, w, (p, x, y, v) => {
  p.disc(x + v / 2, y + v / 2, v / 2, ink, OWN);
  p.own(x + (v >> 1) - 1, y + 1, 1, 1, mark);
});
const pile = (inks: readonly Ink[], w = 8, h = 9): Product => product(w, h, (p, x, y, v, k) => {
  for (let i = 0; i * 2 < k; i++) {
    const ink = inks[p.int(0, inks.length - 1)] as Ink;
    p.own(x, y + k - 2 - i * 2, v - (i % 2), 2, ink);
    p.own(x, y + k - 1 - i * 2, v - 1, 1, [ink[0], Math.max(0, ink[1] - 1)]);
  }
});
const shoe = (ink: Ink, sole: Ink = WHITE): Product => product(9, 5, (p, x, y, v, k) => {
  p.own(x, y + 1, 4, k - 2, ink);
  p.own(x + 4, y + 2, v - 4, k - 3, ink);
  p.own(x + 1, y, 2, 1, INK);
  p.own(x, y + k - 1, v, 1, sole);
});
const pot = (ink: Ink, w = 5, h = 6): Product => product(w, h, (p, x, y, v, k) => {
  p.own(x + 1, y, v - 2, 1, lighter(ink));
  p.own(x, y + 1, v, k - 2, ink);
  p.own(x + 1, y + k - 1, v - 2, 1, [ink[0], Math.max(0, ink[1] - 1)]);
  p.own(x + 1, y + 2, 1, 2, WHITE);
});
const book = (ink: Ink, w = 2, h = 9): Product => product(w, h, (p, x, y, v, k) => {
  p.own(x, y, v, k, ink);
  if (v > 1) p.own(x, y + 2, v, 1, ['plaster', 3]);
});
const machine = (ink: Ink, w: number, h: number, dark: boolean): Product => product(w, h, (p, x, y, v, k) => {
  p.own(x, y, v, k, ink);
  p.own(x + 1, y + 1, v - 4, k - 3, dark ? ['ink', 0] : ['metal', 2]);
  p.own(x + v - 2, y + 2, 1, 1, RED);
  p.own(x + v - 2, y + 4, 1, 1, ['metal', 0]);
});
const roll = (ink: Ink): Product => product(4, 4, (p, x, y) => {
  p.disc(x + 2, y + 2, 2, ink, OWN);
  p.own(x + 1, y + 1, 1, 1, INK);
});

const PRODUCTS: Readonly<Record<ShelfKind, readonly Product[]>> = {
  snacks: [bag(6, 9, RED, GOLD), bag(6, 9, GOLD, RED), bag(6, 9, MINT, CREAM), bag(5, 8, BLUE, ORANGE), bag(6, 9, ORANGE, WHITE), bag(5, 8, GREEN, GOLD), box(6, 7, BROWN, CREAM), box(5, 6, PINK, WHITE)],
  cups: [cup(RED), cup(GOLD), cup(MINT), cup(ORANGE), cup(BLUE), bag(6, 7, RED, CREAM), bag(6, 7, ORANGE, WHITE)],
  tins: [tin(RED), tin(MINT), tin(GOLD), tin(BLUE), tin(ORANGE), bottle(3, 9, RED, WHITE, GOLD), bottle(3, 9, BROWN, ['metal', 3]), box(5, 8, CREAM, RED), box(5, 8, SKY, WHITE)],
  drinks: [bottle(3, 9, ['glass', 4], BLUE), bottle(3, 9, ORANGE, GREEN), bottle(3, 9, MINT, WHITE), bottle(3, 9, BROWN, RED, RED), bottle(3, 8, GOLD, WHITE), tin(BLUE), tin(RED), box(4, 7, WHITE, SKY)],
  spirits: [bottle(3, 9, ORANGE, INK, CREAM), bottle(3, 9, GREEN, GOLD, WHITE), bottle(3, 9, BROWN, INK, GOLD), bottle(3, 9, ['glass', 4], ['metal', 3], BLUE), bottle(4, 8, ['red', 0], GOLD, CREAM), bottle(3, 9, WHITE, NAVY, RED)],
  bread: [round(6, ['warmLight', 0], ORANGE), round(5, ORANGE, CREAM), product(9, 5, (p, x, y) => { p.own(x + 1, y, 7, 5, ['warmLight', 0]); p.own(x, y + 1, 9, 3, ['warmLight', 0]); for (let i = 0; i < 3; i++) p.own(x + 2 + i * 2, y + 1, 1, 2, CREAM); }), box(8, 6, ['warmLight', 1], ['warmLight', 2]), round(4, BROWN, ORANGE)],
  household: [bottle(5, 9, BLUE, WHITE), bottle(5, 9, MINT, WHITE), bottle(4, 9, PINK, WHITE), bottle(5, 9, GOLD, RED), box(7, 7, WHITE, BLUE), box(6, 8, SKY, RED), bag(7, 8, WHITE, SKY)],
  cosmetics: [bottle(2, 6, PINK, GOLD), bottle(2, 7, ['plaster', 3], WHITE, PINK), pot(WHITE, 4, 4), pot(PINK, 4, 4), box(3, 7, WHITE, PINK), bottle(3, 8, CREAM, GOLD), bottle(2, 6, ['red', 0], GOLD), box(4, 5, ['asphalt', 1], GOLD)],
  medicine: [box(5, 5, WHITE, MINT), box(5, 5, WHITE, BLUE), box(4, 6, WHITE, RED), box(6, 4, WHITE, ORANGE), bottle(3, 6, BROWN, WHITE), bottle(3, 6, WHITE, MINT, SKY), box(5, 5, MINT, WHITE)],
  toys: [box(8, 9, RED, SKY), box(8, 9, BLUE, GOLD), round(7, RED, WHITE), box(6, 7, PINK, WHITE), product(7, 9, (p, x, y) => { p.disc(x + 2, y + 2, 1.6, BROWN, OWN); p.disc(x + 5, y + 2, 1.6, BROWN, OWN); p.disc(x + 3.5, y + 3.4, 2.4, BROWN, OWN); p.own(x + 1, y + 5, 5, 4, BROWN); p.own(x + 2, y + 6, 3, 2, CREAM); }), box(9, 6, MINT, RED), round(6, GOLD, WHITE)],
  sacks: [bag(9, 10, GREEN, CREAM), bag(9, 10, RED, WHITE), bag(9, 10, ORANGE, BROWN), bag(8, 9, BLUE, WHITE), tin(ORANGE), tin(SKY), box(7, 7, GOLD, BROWN)],
  gifts: [round(5, RED, WHITE), pot(['tile', 3], 5, 7), box(5, 6, GOLD, RED), product(5, 7, (p, x, y) => { p.own(x + 1, y, 3, 3, CREAM); p.own(x, y + 3, 5, 4, RED); p.own(x + 1, y + 1, 1, 1, INK); p.own(x + 3, y + 1, 1, 1, INK); }), box(7, 5, SKY, WHITE), pot(PINK, 4, 5), bottle(3, 7, ['glass', 4], BROWN, MINT)],
  ceramics: [pot(WHITE), pot(BLUE, 6, 4), pot(BROWN, 5, 7), pot(['tile', 2], 7, 4), pot(['tile', 3], 4, 8), pile([WHITE, ['paint', 1]], 7, 6), pot(SKY, 5, 5), pot(['brick', 2], 6, 6)],
  kits: [box(9, 6, BLUE, WHITE), box(9, 6, RED, GOLD), box(8, 5, GREEN, CREAM), box(9, 6, ['asphalt', 1], ORANGE), box(7, 8, SKY, RED), bottle(2, 4, RED, WHITE), bottle(2, 4, GOLD, WHITE), roll(PINK), roll(MINT)],
  media: [book(BLUE, 1, 8), book(RED, 1, 8), book(['asphalt', 1], 2, 8), book(WHITE, 1, 8), book(GOLD, 1, 8), box(6, 8, ['asphalt', 1], SKY), box(6, 8, ['red', 0], CREAM)],
  appliances: [machine(WHITE, 10, 8, true), machine(['asphalt', 1], 9, 7, true), machine(RED, 6, 8, false), machine(WHITE, 7, 9, false), machine(['metal', 2], 8, 7, true)],
  paper: [book(WHITE, 5, 8), book(SKY, 4, 8), box(6, 3, WHITE, BLUE), box(4, 7, GOLD, WHITE), product(4, 7, (p, x, y) => { p.own(x, y + 3, 4, 4, ['metal', 1]); p.own(x, y, 1, 3, RED); p.own(x + 1, y + 1, 1, 2, BLUE); p.own(x + 3, y, 1, 3, GOLD); }), book(PINK, 4, 7), box(7, 4, CREAM, RED)],
  magazines: [product(7, 9, (p, x, y) => { p.own(x, y, 7, 9, SKY); p.own(x, y, 7, 2, RED); p.disc(x + 3.5, y + 5, 1.8, CREAM, OWN); }), product(7, 9, (p, x, y) => { p.own(x, y, 7, 9, CREAM); p.own(x, y, 7, 2, NAVY); p.own(x + 1, y + 4, 4, 4, MINT); }), product(7, 9, (p, x, y) => { p.own(x, y, 7, 9, ['asphalt', 1]); p.own(x, y, 7, 2, GOLD); p.own(x + 2, y + 3, 3, 5, PINK); }), product(7, 9, (p, x, y) => { p.own(x, y, 7, 9, MINT); p.own(x, y + 1, 7, 1, WHITE); p.own(x + 1, y + 3, 5, 3, WHITE); })],
  novels: SPINES.flatMap((ink, i) => [book(ink, 1 + (i % 3), 9 - (i % 3)), book(ink, 2, 9)]),
  tools: [box(6, 5, RED, INK), box(6, 5, GOLD, INK), product(4, 9, (p, x, y) => { p.own(x, y, 4, 2, ['metal', 3]); p.own(x + 1, y + 2, 2, 7, BROWN); }), machine(GREEN, 7, 6, true), machine(ORANGE, 7, 6, true), roll(['metal', 3]), roll(BLUE), box(8, 6, BLUE, WHITE)],
  paint: [product(6, 7, (p, x, y) => { p.own(x, y, 6, 1, ['metal', 3]); p.own(x, y + 1, 6, 6, WHITE); p.own(x, y + 3, 6, 3, RED); }), product(6, 7, (p, x, y) => { p.own(x, y, 6, 1, ['metal', 3]); p.own(x, y + 1, 6, 6, ['metal', 2]); p.own(x, y + 3, 6, 3, SKY); }), product(6, 7, (p, x, y) => { p.own(x, y, 6, 1, ['metal', 3]); p.own(x, y + 1, 6, 6, WHITE); p.own(x, y + 3, 6, 3, GOLD); }), product(6, 7, (p, x, y) => { p.own(x, y, 6, 1, ['metal', 3]); p.own(x, y + 1, 6, 6, WHITE); p.own(x, y + 3, 6, 3, MINT); }), bottle(3, 7, ORANGE, WHITE), bottle(3, 7, ['metal', 3], RED)],
  parts: [product(5, 4, (p, x, y) => { p.own(x, y, 5, 4, BLUE); p.own(x + 1, y + 1, 3, 1, WHITE); }), product(5, 4, (p, x, y) => { p.own(x, y, 5, 4, ['metal', 1]); p.own(x + 1, y + 1, 3, 1, GOLD); }), product(5, 4, (p, x, y) => { p.own(x, y, 5, 4, RED); p.own(x + 1, y + 1, 3, 1, WHITE); })],
  shoes: [shoe(WHITE, RED), shoe(['asphalt', 1]), shoe(BROWN, INK), shoe(RED), shoe(BLUE), shoe(GOLD), shoe(['red', 0], INK)],
  folded: [pile([BLUE, NAVY, SKY]), pile([WHITE, ['paint', 1]]), pile([RED, PINK]), pile([['asphalt', 1], ['asphalt', 3]]), pile([MINT, GREEN]), pile([GOLD, CREAM])],
  files: [book(BLUE, 3, 9), book(['asphalt', 1], 3, 9), book(RED, 3, 9), book(MINT, 3, 9), book(WHITE, 4, 8), box(7, 6, BROWN, WHITE)],
  cartons: [box(10, 8, ['earth', 3], ['plaster', 2]), box(9, 7, ['earth', 3], ['earth', 2]), box(12, 8, ['plaster', 1], ['earth', 2]), box(7, 6, ['earth', 3], RED), box(8, 9, WHITE, BLUE)],
  linen: [pile([WHITE, ['paint', 1]], 9, 9), pile([SKY, WHITE], 9, 9), pile([MINT, WHITE], 9, 9), box(8, 7, WHITE, SKY)],
};
/** Rows of things that are low stand closer over each other. */
const LOW: ReadonlySet<ShelfKind> = new Set<ShelfKind>(['shoes', 'parts', 'medicine', 'cosmetics', 'cups', 'tins', 'bread']);
/** Behind the things: light where a shop is bright. */
const BRIGHT: ReadonlySet<ShelfKind> = new Set<ShelfKind>(['medicine', 'cosmetics', 'media', 'appliances', 'shoes', 'paper']);
const PLAIN: ReadonlySet<ShelfKind> = new Set<ShelfKind>(['files', 'cartons', 'novels', 'linen']);

/** Fills a shelf from the left, each product a few times over. */
function facings(p: Pen, products: readonly Product[], x: number, y: number, w: number, h: number): void {
  let at = x;
  let last = -1;
  while (at < x + w - 2) {
    let n = p.int(0, products.length - 1);
    if (n === last) n = (n + 1) % products.length;
    last = n;
    const { w: wide, h: tall, draw } = products[n] as Product;
    const high = Math.min(h, tall);
    for (let times = p.int(wide > 6 ? 1 : 2, wide > 6 ? 2 : 4); times > 0 && at + wide <= x + w; times--) {
      // Somebody took one.
      if (p.next() > 0.07) draw(p, at, y + h - high, wide, high);
      at += wide + (wide > 4 ? 1 : 0);
    }
    if (at + wide > x + w) at += 3;
  }
}

/** The front of a stretch of shelves, 1 m wide: boards in the piece's colour, with prices along their edges. */
const front = (kind: ShelfKind, high: number): Picture => pic(31, high, (p) => {
  const rows = Math.max(1, Math.round(high / (LOW.has(kind) ? 8 : 11)));
  const each = Math.floor(high / rows);
  p.fill(MID);
  for (let r = 0; r < rows; r++) {
    const y = r * each;
    const h = r === rows - 1 ? high - y : each;
    p.own(0, y, 31, h - 2, BRIGHT.has(kind) ? ['paint', 1] : ['concrete', 1]);
    p.own(0, y, 31, 1, BRIGHT.has(kind) ? ['paint', 0] : ['concrete', 0]);
    facings(p, PRODUCTS[kind], 1, y + 1, 29, h - 3);
    p.rect(0, y + h - 2, 31, 1, LIGHT);
    p.rect(0, y + h - 1, 31, 1, DARK);
    if (!PLAIN.has(kind)) for (let x = 2 + p.int(0, 3); x < 28; x += p.int(5, 8)) p.own(x, y + h - 2, 3, 1, p.next() < 0.2 ? RED : p.next() < 0.3 ? GOLD : WHITE);
  }
});
/** The same things seen from above, on the ledge where the shelves step back. */
const ledge = (kind: ShelfKind): Picture => pic(31, 6, (p) => {
  p.fill(MID);
  const products = PRODUCTS[kind];
  let at = 1;
  while (at < 29) {
    const { w, draw } = products[p.int(0, products.length - 1)] as Product;
    for (let i = p.int(1, 3); i > 0 && at + w <= 31; i--) {
      draw(p, at, 0, w, 5);
      at += w + 1;
    }
    at++;
  }
});

export type GoodsPicture = `${ShelfKind}-${1 | 2 | 3}` | `${ShelfKind}-ledge`;
/** Three fronts of each kind, so that shelves side by side are not the same shelf, and the ledge. */
export const GOODS_PICTURES = Object.fromEntries((Object.keys(PRODUCTS) as ShelfKind[]).flatMap((kind) => [
  ...[1, 2, 3].map((n): [string, Picture] => [`${kind}-${n}`, front(kind, 21)]),
  [`${kind}-ledge`, ledge(kind)] as [string, Picture],
])) as Record<GoodsPicture, Picture>;

/** For pictures that hold more than shelves: things of a kind in a row of any size. */
export const goodsRow = (p: Pen, kind: ShelfKind, x: number, y: number, w: number, h: number): void => facings(p, PRODUCTS[kind], x, y, w, h);
