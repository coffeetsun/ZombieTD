// The person: 48 x 72 pixels, drawn here by code. Rows: toward the camera, away, side (facing right).
// Columns: 2 idle, then 6 walking.
export const CW = 48, CH = 72, IDLE = 2, WALK = 6, COLS = IDLE + WALK;
type Pt = [number, number];
const PAL = ['', '#171016', // 1 outline
  '#8c4c3b', '#c47f60', '#e6aa86', '#f8d0ae', //  2 skin
  '#2a1c20', '#46313a', '#6a4d52', //             6 hair
  '#6e3219', '#a95a24', '#d98a35', '#f4b85e', //  9 jacket
  '#1d2438', '#303c5a', '#4a5b80', //            13 trousers
  '#28331f', '#465636', '#6d8052', //            16 pack
  '#a9a292', '#ece5d3', //                       19 shirt, soles
  '#33262c', '#5a4644']; //                      21 boots
const SKIN = [2, 3, 4, 5], HAIR = [6, 6, 7, 8], COAT = [9, 10, 11, 12], LEG = [13, 13, 14, 15], PACK = [16, 16, 17, 18], SHIRT = [19, 19, 20, 20], BOOT = [21, 21, 22, 22];

class Cell {
  a = new Uint8Array(CW * CH);
  get(x: number, y: number) { return x < 0 || y < 0 || x >= CW || y >= CH ? 0 : this.a[y * CW + x]; }
  dot(x: number, y: number, c: number) { if (x >= 0 && y >= 0 && x < CW && y < CH) this.a[y * CW + x] = c; }
  dots(c: number, ...p: Pt[]) { for (const [x, y] of p) this.dot(x, y, c); }
  /** Paint a shape; where it lies over something already drawn, its rim goes dark so the two parts read apart. */
  part(shade: (x: number, y: number) => number, ramp: number[], rim = true) {
    const m = new Map<number, number>();
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const s = shade(x + 0.5, y + 0.5); if (s >= 0) m.set(y * CW + x, ramp[Math.min(3, s)]); }
    if (rim) for (const k of m.keys()) for (const d of [1, -1, CW, -CW]) { const q = k + d; if (!m.has(q) && this.a[q]) this.a[q] = ramp[0] === 9 || ramp[0] === 2 ? ramp[0] : 1; }
    for (const [k, c] of m) this.a[k] = c;
  }
  /** A limb: thick line, lit from the upper left. */
  limb(p: Pt, q: Pt, r0: number, r1: number, ramp: number[], rim = true) {
    const dx = q[0] - p[0], dy = q[1] - p[1], l = dx * dx + dy * dy || 1;
    this.part((x, y) => { const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / l)), r = r0 + (r1 - r0) * t, nx = (x - p[0] - dx * t) / r, ny = (y - p[1] - dy * t) / r; return nx * nx + ny * ny > 1 ? -1 : tone(nx, ny); }, ramp, rim);
  }
  /** A body shape given as rows [y, left, right], shaded across. */
  slab(rows: [number, number, number][], ramp: number[], bias = 0, rim = true) {
    this.part((x, y) => {
      let i = 0; while (i < rows.length - 2 && rows[i + 1][0] <= y) i++;
      const [y0, a0, b0] = rows[i], [y1, a1, b1] = rows[i + 1]; if (y < rows[0][0] || y >= rows[rows.length - 1][0]) return -1;
      const t = (y - y0) / (y1 - y0), a = a0 + (a1 - a0) * t, b = b0 + (b1 - b0) * t; if (x < a || x > b) return -1;
      return tone(((x - a) / (b - a)) * 2 - 1 + bias, (y - rows[0][0]) / (rows[rows.length - 1][0] - rows[0][0]) * 0.8 - 0.5);
    }, ramp, rim);
  }
  /** Shift a colour one step down its own ramp: folds and shadows. */
  dim(ramp: number[], ...p: Pt[]) { for (const [x, y] of p) { const i = ramp.lastIndexOf(this.get(x, y)); if (i > 0) this.dot(x, y, ramp[i - 1]); } }
  glow(ramp: number[], ...p: Pt[]) { for (const [x, y] of p) { const i = ramp.lastIndexOf(this.get(x, y)); if (i >= 0 && i < 3) this.dot(x, y, ramp[i + 1]); } }
  outline() { const o = this.a.slice(); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (!o[y * CW + x] && ((x && o[y * CW + x - 1]) || (x < CW - 1 && o[y * CW + x + 1]) || (y && o[(y - 1) * CW + x]) || (y < CH - 1 && o[(y + 1) * CW + x]))) this.a[y * CW + x] = 1; }
}
const tone = (nx: number, ny: number) => { const s = -(nx * 0.75 + ny * 0.5); return s > 0.42 ? 3 : s > -0.25 ? 2 : s > -0.68 ? 1 : 0; };
const line = (a: Pt, b: Pt): Pt[] => { const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1); return Array.from({ length: n + 1 }, (_, i) => [Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n)]); };

function front(c: Cell, s: number, bob: number, breathe: number, back: boolean) {
  const y = (v: number) => v + bob, mir = back ? -1 : 1;
  // legs: the one coming forward is lifted and a little shorter
  for (const side of [-1, 1]) {
    const lift = Math.max(0, s * side * mir) * 5, hip: Pt = [24 + side * 4.6, y(46)], knee: Pt = [24 + side * 5.2, 56 + bob * 0.5 - lift * 0.35], foot: Pt = [24 + side * 5.2, 65 - lift];
    if (back) { c.slab([[foot[1] - 1, foot[0] - 4, foot[0] + 4], [foot[1] + 5, foot[0] - 4.2, foot[0] + 4.2]], BOOT); }
    else { c.slab([[foot[1] - 1, foot[0] - 4, foot[0] + 4], [foot[1] + 3, foot[0] - 4.8, foot[0] + 4.8], [foot[1] + 6, foot[0] - 4.6, foot[0] + 4.6]], BOOT); for (const k of [-1, 0, 1]) c.dot(Math.floor(foot[0]) + k, Math.round(foot[1]) + 1, 19); }
    for (let k = -4; k < 4; k++) c.dot(Math.round(foot[0]) + k, Math.round(foot[1]) + (back ? 4 : 5), 19);
    c.limb(hip, knee, 4.6, 4.1, LEG); c.limb(knee, [foot[0], foot[1] - 1], 4.1, 3.9, LEG, false);
    const kx = Math.round(knee[0]), ky = Math.round(knee[1]);
    c.dim(LEG, ...line([kx - 3, ky + 1], [kx + 1, ky + 2]), ...line([kx - 1, ky + 5], [kx + 3, ky + 4])); c.glow(LEG, [kx - 2, ky - 1], [kx - 1, ky - 1], [kx, ky - 1]);
  }
  if (!back) c.slab([[y(25), 12, 36], [y(40), 11.5, 36.5]], PACK); // the pack shows a little either side
  // far-reaching arms swing against the legs
  const arm = (side: number) => {
    const w = s * side * mir, sh: Pt = [24 + side * 10.5, y(28) - breathe], el: Pt = [24 + side * 13, y(36.5) + w * 0.8], hand: Pt = [24 + side * (12.6 - Math.max(0, -w) * 1.5), y(44) + w * 2.2];
    c.limb([hand[0], hand[1] + 1.5], [hand[0], hand[1] + 2.5], 2.7, 2.5, SKIN); c.limb(sh, el, 4, 3.6, COAT); c.limb(el, hand, 3.6, 3.2, COAT, false);
    const ex = Math.round(el[0]), ey = Math.round(el[1]), hy = Math.round(hand[1]), hx = Math.round(hand[0]);
    c.dim(COAT, ...line([ex - 2, ey], [ex + 1, ey + 1]), ...line([ex - 2, ey + 3], [ex + 1, ey + 2]), ...line([hx - 3, hy + 1], [hx + 2, hy + 1])); c.glow(COAT, [ex - 2, ey - 2], [ex - 1, ey - 2]);
  };
  arm(-1); arm(1);
  // jacket
  const u = -breathe;
  c.slab([[y(23) + u, 19, 29], [y(25) + u, 15, 33], [y(28) + u, 14, 34], [y(38), 15.5, 32.5], [y(48), 14.5, 33.5]], COAT, 0);
  if (back) {
    c.dim(COAT, ...line([16, y(45)], [31, y(45)]), ...line([16, y(46)], [31, y(46)]));
    c.slab([[y(24) + u, 17.5, 30.5], [y(26) + u, 16, 32], [y(41), 15.5, 32.5], [y(43), 17, 31]], PACK);
    c.dim(PACK, ...line([17, y(31) + u], [30, y(31) + u])); c.glow(PACK, ...line([18, y(26) + u], [27, y(26) + u]));
    c.slab([[y(34), 18.5, 29.5], [y(41), 18.5, 29.5]], PACK, -0.2); c.dots(20, [21, y(31) + u], [21, y(32) + u], [27, y(31) + u], [27, y(32) + u]); c.dots(19, [21, y(33) + u], [27, y(33) + u]);
    c.dots(12, ...line([20, y(36)], [27, y(36)])); // a strip that catches light
    c.dots(16, [22, y(22) + u], [23, y(21) + u], [24, y(21) + u], [25, y(22) + u]);
  } else {
    c.slab([[y(24) + u, 21, 27], [y(30), 21.5, 26.5], [y(46), 22, 26]], SHIRT, 0.1); c.dim(SHIRT, ...line([22, y(33)], [25, y(34)]), ...line([22, y(39)], [25, y(38)]));
    c.dots(9, ...line([21, y(26) + u], [21, y(47)]), ...line([26, y(26) + u], [26, y(47)]));
    c.glow(COAT, ...line([20, y(27)], [20, y(44)])); // open edges
    // collar, straps, pockets, folds, hem
    c.dots(12, [19, y(23) + u], [18, y(24) + u], [19, y(24) + u], [19, y(25) + u], [20, y(25) + u], [20, y(26) + u]); c.dots(10, [28, y(23) + u], [28, y(24) + u], [29, y(24) + u], [28, y(25) + u], [27, y(25) + u], [27, y(26) + u]);
    for (const x of [16, 30]) for (let k = 24; k < 37; k++) { c.dot(x, y(k) + (k < 28 ? u : 0), 17); c.dot(x + 1, y(k) + (k < 28 ? u : 0), 16); } c.dots(20, [16, y(33)], [31, y(33)]);
    c.dots(9, ...line([15, y(41)], [18, y(40)]), ...line([28, y(40)], [31, y(41)])); c.dim(COAT, ...line([16, y(38)], [19, y(37)]), ...line([28, y(37)], [31, y(38)]), ...line([15, y(46)], [20, y(46)]), ...line([27, y(46)], [32, y(46)]), [18, y(43)], [18, y(44)], [29, y(43)], [29, y(44)]);
  }
  head(c, y(0) + u, back ? 'back' : 'front');
}

function head(c: Cell, y: number, way: 'front' | 'back' | 'side') {
  if (way === 'side') {
    c.slab([[y + 20, 21, 27], [y + 26, 20.5, 27]], SKIN, 0.5);
    c.part((x, v) => { const dx = (x - 25) / 8.2, dy = (v - y - 13) / 9.4; return dx * dx + dy * dy > 1 ? -1 : tone(dx * 0.6 - 0.35, dy * 0.8); }, SKIN);
    c.dots(4, [33, y + 14], [33, y + 15], [34, y + 15], [33, y + 16]); c.dots(3, [33, y + 17]); // nose
    c.dots(6, [29, y + 11], [30, y + 11], [31, y + 11]); c.dots(1, [30, y + 13], [30, y + 14], [30, y + 15]); c.dots(20, [29, y + 13], [29, y + 14]); c.dots(2, [30, y + 18], [31, y + 18]); c.dots(3, [28, y + 16], [29, y + 16]);
    c.part((x, v) => { const dx = (x - 23.4) / 9.6, dy = (v - y - 10.5) / 9.2; if (dx * dx + dy * dy > 1) return -1; if (x > 26 && v > y + 8.6 + (x > 30 ? -1 : 0)) return -1; if (x > 22.5 && v > y + 14) return -1; return tone(dx, dy); }, HAIR);
    c.dots(7, [15, y + 18], [16, y + 19], [32, y + 9], [28, y + 9], [30, y + 9]); c.dots(8, ...line([18, y + 5], [22, y + 3]), ...line([24, y + 3], [27, y + 4]), ...line([18, y + 9], [20, y + 7])); c.dots(6, ...line([24, y + 6], [29, y + 8]), ...line([17, y + 14], [20, y + 17]));
    c.dots(7, [20, y + 0], [21, y], [22, y + 1], [26, y + 1], [13, y + 12]);
    c.dots(4, [23, y + 14], [24, y + 14], [23, y + 15], [24, y + 15], [23, y + 16]); c.dots(3, [24, y + 16], [22, y + 15], [23, y + 17]); // ear
    return;
  }
  c.slab([[y + 20, 21, 27], [y + 25, 20.5, 27.5]], SKIN, 0.4);
  if (way === 'front') {
    c.dots(4, [15, y + 13], [15, y + 14], [15, y + 15]); c.dots(3, [32, y + 13], [32, y + 14], [32, y + 15], [15, y + 16]);
    c.part((x, v) => { const dx = (x - 24) / 8.2, dy = (v - y - 13) / (v > y + 13 ? 9.2 : 9.6), n = Math.abs(dx) ** 2.3 + Math.abs(dy) ** 2.3; return n > 1 ? -1 : tone(dx * 0.75 - 0.15, dy * 0.6); }, SKIN);
    for (const [out, d] of [[19, 1], [28, -1]]) { // eyes, mirrored: brow, lid, white, iris with a glint
      const e = (k: number, v: number): Pt => [out + k * d, y + v];
      c.dots(6, e(0, 11), e(1, 10), e(2, 10), e(3, 11)); c.dots(1, e(0, 13), e(1, 13), e(2, 13), e(1, 14), e(2, 15), e(1, 15)); c.dots(20, e(0, 14), e(2, 14)); c.dots(3, e(0, 15));
    }
    c.dots(3, [24, y + 16], [24, y + 17], [23, y + 17]); c.dots(2, [22, y + 19], [23, y + 19], [24, y + 19], [25, y + 19]); c.dots(3, [23, y + 20], [24, y + 20], [18, y + 17], [29, y + 17], [30, y + 16]);
  }
  c.part((x, v) => {
    const dx = (x - 24) / 9.6, dy = (v - y - 10.8) / 9.6; if (dx * dx + dy * dy > 1) return way === 'back' && Math.abs(x - 24) < 6.5 && v > y + 15 && v < y + 22 ? 1 : -1;
    // fringe: uneven locks, longer at the temples
    if (way === 'front') { const locks = [15, 14, 11, 9, 10, 11, 10, 8, 8, 9, 10, 9, 8, 8, 9, 10, 12, 14, 15, 15]; if (v > y + locks[Math.max(0, Math.min(19, Math.floor(x) - 14))]) return -1; }
    return tone(dx, dy);
  }, HAIR);
  c.dots(7, [20, y], [21, y], [22, y + 0], [26, y + 0], [27, y + 1], [13, y + 11], [34, y + 10]); // loose tufts
  c.dots(8, ...line([17, y + 6], [20, y + 3]), ...line([22, y + 3], [25, y + 3]), ...line([18, y + 8], [20, y + 6])); c.dots(6, ...line([23, y + 4], [21, y + 8]), ...line([26, y + 4], [28, y + 8]), ...line([30, y + 6], [31, y + 10]));
  if (way === 'back') { c.dots(6, ...line([19, y + 12], [20, y + 18]), ...line([24, y + 11], [24, y + 19]), ...line([29, y + 12], [28, y + 18])); c.dots(8, ...line([17, y + 11], [17, y + 13]), ...line([21, y + 10], [21, y + 13])); }
}

function side(c: Cell, ph: number, bob: number, breathe: number, moving: boolean) {
  const y = (v: number) => v + bob, u = -breathe;
  const leg = (p: number, far: boolean) => {
    const sw = moving ? Math.sin(p) * 0.52 : far ? -0.1 : 0.06, bend = moving ? Math.max(0, Math.cos(p)) * 0.95 + 0.08 : 0.05; // the leg travelling forward bends
    const hip: Pt = [23.5, y(46)], knee: Pt = [hip[0] + Math.sin(sw) * 10.5, hip[1] + Math.cos(sw) * 10.5], a = sw - bend, foot: Pt = [knee[0] + Math.sin(a) * 9.5, Math.min(65.5, knee[1] + Math.cos(a) * 9.5)];
    const ramp = far ? [13, 13, 13, 14] : LEG, heel = moving ? Math.max(0, -Math.sin(a)) * 2 : 0;
    c.slab([[foot[1] - 1, foot[0] - 3.6, foot[0] + 3.8], [foot[1] + 2, foot[0] - 3.8, foot[0] + 6], [foot[1] + 5, foot[0] - 3.8, foot[0] + 7.2]], far ? [21, 21, 21, 21] : BOOT);
    for (let k = -4 + Math.round(heel); k < 7; k++) c.dot(Math.round(foot[0]) + k, Math.round(foot[1]) + 4, 19);
    c.limb(hip, knee, 5, 4.3, ramp); c.limb(knee, [foot[0], foot[1] - 1], 4.2, 3.7, ramp, false);
    if (!far) { const kx = Math.round(knee[0]), ky = Math.round(knee[1]); c.dim(LEG, ...line([kx - 3, ky + 1], [kx + 1, ky + 2]), ...line([kx - 3, ky + 4], [kx, ky + 3])); }
  };
  const arm = (p: number, far: boolean) => {
    const sw = moving ? Math.sin(p) * 0.6 : 0.08, sh: Pt = [23.5, y(29) + u], el: Pt = [sh[0] + Math.sin(sw) * 8.5, sh[1] + Math.cos(sw) * 8.5], b = sw + (moving ? 0.45 : 0.2), hand: Pt = [el[0] + Math.sin(b) * 7.5, el[1] + Math.cos(b) * 7.5], ramp = far ? [9, 9, 9, 10] : COAT;
    c.limb([hand[0] + Math.sin(b) * 1.5, hand[1] + Math.cos(b) * 1.5], [hand[0] + Math.sin(b) * 3, hand[1] + Math.cos(b) * 3], 2.7, 2.4, far ? [2, 2, 3, 3] : SKIN);
    c.limb(sh, el, 4.4, 3.8, ramp); c.limb(el, hand, 3.8, 3.2, ramp, false);
    if (!far) { const ex = Math.round(el[0]), ey = Math.round(el[1]); c.dim(COAT, ...line([ex - 3, ey], [ex + 1, ey + 1]), ...line([ex - 2, ey - 4], [ex + 1, ey - 3])); c.glow(COAT, [ex - 2, ey - 2], [ex - 1, ey - 2]); c.dim(COAT, ...line([Math.round(hand[0]) - 3, Math.round(hand[1])], [Math.round(hand[0]) + 2, Math.round(hand[1])])); }
  };
  arm(ph, true); leg(ph + Math.PI, true); leg(ph, false);
  c.slab([[y(24) + u, 11.5, 18], [y(26) + u, 9, 19], [y(40), 8.5, 19], [y(43), 11, 18]], PACK); c.slab([[y(33), 6.8, 13], [y(41), 6.8, 13]], PACK, -0.2);
  c.glow(PACK, ...line([11, y(26) + u], [16, y(26) + u])); c.dim(PACK, ...line([9, y(31)], [17, y(31)])); c.dots(12, [8, y(36)], [9, y(36)], [10, y(36)], [11, y(36)]);
  c.slab([[y(23) + u, 20, 27], [y(26) + u, 17.5, 30], [y(33), 17, 31.5], [y(39), 17.5, 30.5], [y(48), 16.5, 31]], COAT);
  c.dots(20, ...line([30, y(28)], [30, y(31)]), [29, y(27) + u], [29, y(26) + u]); c.dots(9, ...line([29, y(28)], [29, y(46)]));
  c.dim(COAT, ...line([18, y(46)], [29, y(46)]), ...line([19, y(39)], [23, y(41)]), ...line([25, y(38)], [28, y(39)])); c.dots(12, [26, y(23) + u], [27, y(24) + u], [27, y(25) + u]);
  for (let k = 25; k < 37; k++) { const x = Math.round(19 + Math.sin((k - 25) / 12 * Math.PI) * 5); c.dot(x, y(k) + (k < 28 ? u : 0), 17); c.dot(x + 1, y(k) + (k < 28 ? u : 0), 16); }
  head(c, y(0) + u, 'side');
  arm(ph + Math.PI, false);
}

export function personSheet(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = CW * COLS; cv.height = CH * 3; const g = cv.getContext('2d')!;
  for (let row = 0; row < 3; row++) for (let f = 0; f < COLS; f++) {
    const c = new Cell(), moving = f >= IDLE, ph = moving ? (f - IDLE + 0.5) / WALK * Math.PI * 2 : 0, s = moving ? Math.sin(ph) : 0;
    const bob = 2 + (moving ? (Math.abs(s) > 0.8 ? 1 : 0) : 0), breathe = f === 1 ? 1 : 0;
    if (row === 2) side(c, ph, bob, breathe, moving); else front(c, s, bob, breathe, row === 1);
    c.outline();
    c.a.forEach((v, i) => { if (v) { g.fillStyle = PAL[v]; g.fillRect(f * CW + i % CW, row * CH + Math.floor(i / CW), 1, 1); } });
  }
  return cv;
}
