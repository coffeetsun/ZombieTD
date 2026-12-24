import { BOTTOMS, BUILDS, type BuildShape, CARRIED, CLOTH_COLOURS, HAIR_COLOURS, HAIRS, type HairShape, MARKS, SHOES, SKINS, TOPS } from '../../content/looks.ts';
import type { Look } from '../../sim/person/look.ts';
import { between, Pixels, type Ramp, type Row, type Spot } from './pixels.ts';

/** Every drawing of one person: a row for each way they face, first standing, then walking, then running. */
export interface Sheet {
  width: number;
  height: number;
  /** Red, green, blue and see-through, for each pixel. */
  pixels: Uint8ClampedArray;
  cell: { w: 48; h: 72 };
  /** Toward the camera, away from it, and to the right. */
  rows: ['down', 'up', 'side'];
  idle: 2;
  walk: 6;
  run: 6;
}

const [W, H, IDLE, WALK, RUN] = [48, 72, 2, 6, 6] as const;
const MIDDLE = W / 2;

// Palette slots: 1 is the outline, then four for each material.
const SKIN: Ramp = [2, 3, 4, 5];
const HAIR: Ramp = [6, 7, 8, 9];
const TOP: Ramp = [10, 11, 12, 13];
const LEGS: Ramp = [14, 15, 16, 17];
const SHOE: Ramp = [18, 19, 20, 21];
const PACK: Ramp = [22, 23, 24, 25];
const SHIRT: Ramp = [26, 27, 28, 29];
const [SOLE, WHITE, EYE] = [26, 29, 30];
const BAG: Ramp = [31, 32, 33, 34];
const CAP: Ramp = [35, 36, 37, 38];
const MASK: Ramp = [39, 40, 41, 42];
const [SCAR, GOLD, LENS] = [43, 44, 45];

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

/** Dark to light around a colour. Shadows lean to violet and light to yellow. */
function ramp(hex: string): Rgb[] {
  const base = rgb(hex);
  const toward = (goal: Rgb, share: number): Rgb => base.map((v, i) => Math.round(v + ((goal[i] as number) - v) * share)) as Rgb;
  return [toward([22, 12, 34], 0.55), toward([34, 18, 44], 0.28), base, toward([255, 236, 190], 0.26)];
}

/** What is in a list at this place, or the first when the place is past its end. */
const chosen = <T>(list: readonly T[], at: number): T => list[at] ?? (list[0] as T);

const SHOE_COLOURS: Record<(typeof SHOES)[number], string> = { boots: '#5a4644', trainers: '#c9c6bf', loafers: '#4a2e26', tallBoots: '#37303a' };

function paletteOf(look: Look): Rgb[] {
  const shoes = SHOE_COLOURS[chosen(SHOES, look.shoes)];
  // A cap of another colour than the top it is worn with.
  const cap = CLOTH_COLOURS[(look.topColour * 5 + look.bottomColour + 3) % CLOTH_COLOURS.length] as string;
  const materials = [chosen(SKINS, look.skin), chosen(HAIR_COLOURS, look.hairColour), chosen(CLOTH_COLOURS, look.topColour), chosen(CLOTH_COLOURS, look.bottomColour), shoes, '#4f6140', '#cfc8b8'];
  return [[0, 0, 0], [23, 16, 22], ...materials.flatMap(ramp), [30, 22, 30], ...['#76513a', cap, '#cdd6da'].flatMap(ramp), rgb('#a8443c'), rgb('#f0c45a'), rgb('#9fc0cf')];
}

/** One moment of standing or walking. */
interface Pose {
  /** Where the legs are in their stride, in radians. */
  stride: number;
  moving: boolean;
  running: boolean;
  /** The whole body dips this many pixels. */
  bob: number;
  /** The chest rises this many pixels. */
  breath: number;
}

interface Person {
  look: Look;
  build: BuildShape;
  hair: HairShape;
  top: (typeof TOPS)[number];
  bottom: (typeof BOTTOMS)[number];
  shoes: (typeof SHOES)[number];
  /** High shoes with thick soles. */
  boots: boolean;
  pack: boolean;
  bag: boolean;
  marks: ReadonlySet<(typeof MARKS)[number]>;
}

function personOf(look: Look): Person {
  const shoes = chosen(SHOES, look.shoes);
  const carried = look.carried.map((at) => chosen(CARRIED, at));
  return {
    look,
    build: chosen(BUILDS[look.gender], look.build),
    hair: chosen(HAIRS[look.gender], look.hair),
    top: chosen(TOPS, look.top),
    bottom: chosen(BOTTOMS, look.bottom),
    shoes,
    boots: shoes === 'boots' || shoes === 'tallBoots',
    pack: carried.includes('backpack'),
    bag: carried.includes('shoulderBag'),
    marks: new Set(look.marks.flatMap((at) => (MARKS[at] !== undefined && !(MARKS[at] === 'beard' && look.gender === 'female') ? [MARKS[at]] : []))),
  };
}

/** One drawing in palette slots. */
function cellOf(person: Person, row: number, col: number): Uint8Array {
  const cell = new Pixels(W, H);
  const moving = col >= IDLE;
  const running = col >= IDLE + WALK;
  const frame = running ? col - IDLE - WALK : col - IDLE;
  const stride = moving ? ((frame + 0.5) / WALK) * Math.PI * 2 : 0;
  const high = moving && Math.abs(Math.sin(stride)) > 0.8;
  const pose: Pose = { stride, moving, running, bob: 2 + (high ? 1 : 0), breath: col === 1 ? 1 : 0 };
  if (row === 2) fromSide(cell, person, pose);
  else fromFront(cell, person, pose, row === 1);
  if (running && row === 2) lean(cell);
  cell.outline();
  return cell.slots;
}

/** A runner leans into the way they go. */
function lean(c: Pixels): void {
  for (let y = 0; y < 50; y++) {
    const by = Math.round((50 - y) * 0.09);
    for (let x = W - 1; x >= 0; x--) c.slots[y * W + x] = x - by >= 0 ? (c.slots[y * W + x - by] as number) : 0;
  }
}

/** One drawing by itself, 48 by 72 pixels of red, green, blue and see-through. */
export function drawCell(look: Look, row: number, col: number): Uint8ClampedArray<ArrayBuffer> {
  const palette = paletteOf(look);
  const pixels = new Uint8ClampedArray(W * H * 4);
  cellOf(personOf(look), row, col).forEach((slot, i) => slot > 0 && pixels.set([...(palette[slot] as Rgb), 255], i * 4));
  return pixels;
}

export function drawSheet(look: Look): Sheet {
  const person = personOf(look);
  const palette = paletteOf(look);
  const cols = IDLE + WALK + RUN;
  const width = W * cols;
  const height = H * 3;
  const pixels = new Uint8ClampedArray(width * height * 4);
  // Each pixel is written as one number, which is many times quicker than four.
  const whole = new Uint32Array(pixels.buffer);
  const inks = new Uint32Array(new Uint8ClampedArray(palette.flatMap((c, i) => [...c, i === 0 ? 0 : 255])).buffer);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < cols; col++) {
      const slots = cellOf(person, row, col);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) whole[(row * H + y) * width + col * W + x] = inks[slots[y * W + x] as number] as number;
    }
  }
  return { width, height, pixels, cell: { w: W, h: H }, rows: ['down', 'up', 'side'], idle: IDLE, walk: WALK, run: RUN };
}

/** How far down each top goes. */
const LONG: Record<(typeof TOPS)[number], number> = { jacket: 48, hoodie: 48, tee: 46, coat: 56, shirt: 49, vest: 46, uniform: 47, overall: 47, sweater: 47, blouse: 46 };

/** Toward the camera, or away from it. */
function fromFront(c: Pixels, p: Person, pose: Pose, away: boolean): void {
  const { build } = p;
  const y = (v: number): number => v + pose.bob;
  const up = -pose.breath;
  const swing = pose.moving ? Math.sin(pose.stride) : 0;
  const thick = build.limb;
  if (p.pack && !away) c.slab([[y(25), MIDDLE - build.shoulder - 1.6, MIDDLE + build.shoulder + 1.6], [y(41), MIDDLE - build.shoulder - 1.6, MIDDLE + build.shoulder + 1.6]], PACK);

  const apart = build.hip * 0.52;
  for (const side of [-1, 1]) {
    // The leg that comes forward is lifted, and so looks a little shorter.
    const lift = Math.max(0, swing * side * (away ? -1 : 1)) * (pose.running ? 11 : 5);
    const hip: Spot = [MIDDLE + side * apart, y(46)];
    const knee: Spot = [MIDDLE + side * (apart + 0.4), 56 + pose.bob / 2 - lift * 0.35];
    const foot: Spot = [knee[0], 65 - lift];
    legs(c, p, hip, knee, foot, thick);
    const [fx, fy] = foot;
    c.slab(
      p.boots
        ? [[fy - 1, fx - 4 * thick, fx + 4 * thick], [fy + 3, fx - 4.6, fx + 4.6], [fy + 6, fx - 4.5, fx + 4.5]]
        : [[fy + 1, fx - 3.6, fx + 3.6], [fy + 3, fx - 4.2, fx + 4.2], [fy + 6, fx - 4.2, fx + 4.2]],
      SHOE,
    );
    const [sx, sy] = [Math.round(fx), Math.round(fy)];
    if (!away) c.dot(p.boots ? SOLE : (SHOE[0] as number), [sx - 1, sy + 1], [sx, sy + 1], [sx - 1, sy + 3], [sx, sy + 3]);
    c.dot(SOLE, ...between([sx - 4, sy + 5], [sx + 3, sy + 5]));
  }

  for (const side of [-1, 1]) {
    const w = swing * side * (away ? -1 : 1);
    const shoulder: Spot = [MIDDLE + side * (build.shoulder + 0.4), y(28) + up];
    const elbow: Spot = [MIDDLE + side * (build.shoulder + 2.6), y(36.5) + w * 0.8];
    // A runner's hands come up in front of the chest and go back beside the hip.
    const hand: Spot = pose.running ? [MIDDLE + side * (build.shoulder + 1 - Math.max(0, -w) * 5), y(39) + w * 5.5] : [MIDDLE + side * (build.shoulder + 2.2 - Math.max(0, -w) * 1.5), y(44) + w * 2.2];
    arm(c, p, shoulder, elbow, hand, thick, false);
  }

  if (p.bottom === 'skirt') {
    const sway = swing * 1.2;
    c.slab([[y(43), MIDDLE - build.waist, MIDDLE + build.waist], [y(48), MIDDLE - build.hip - 1, MIDDLE + build.hip + 1], [y(58), MIDDLE - build.hip - 3.4 + sway, MIDDLE + build.hip + 3.4 + sway]], LEGS);
    for (const x of [-6, -1, 4]) c.shift(LEGS, -1, ...between([MIDDLE + x, y(51)], [Math.round(MIDDLE + x * 1.3 + sway), y(57)]));
  }

  const s = build.shoulder;
  const long = LONG[p.top];
  const body: Row[] = [
    [y(23) + up, MIDDLE - 5, MIDDLE + 5],
    [y(25) + up, MIDDLE - s * 0.9, MIDDLE + s * 0.9],
    [y(28) + up, MIDDLE - s, MIDDLE + s],
    [y(38), MIDDLE - build.waist, MIDDLE + build.waist],
    [y(48), MIDDLE - build.hip - 0.6, MIDDLE + build.hip + 0.6],
  ];
  if (long > 48) body.push([y(long), MIDDLE - build.hip - 2, MIDDLE + build.hip + 2]);
  else body[4] = [y(long), MIDDLE - build.hip - 0.4, MIDDLE + build.hip + 0.4];
  c.slab(body, TOP);
  if (away) topFromBehind(c, p, y, up, long);
  else topFromFront(c, p, y, up, long);
  if (p.pack) (away ? packFromBehind : straps)(c, p, y, up);
  if (p.bag) bagFromFront(c, p, y, up, away);
  head(c, p, y(0) + up, away ? 'away' : 'toward');
}

/** Both halves of one leg: bare below the knee in shorts and skirts, loose in cargo trousers, close in leggings. */
function legs(c: Pixels, p: Person, hip: Spot, knee: Spot, foot: Spot, thick: number, cloth: Ramp = LEGS, skin: Ramp = SKIN, shoe: Ramp = SHOE): void {
  const loose = p.bottom === 'cargo' ? 0.5 : p.bottom === 'leggings' ? -0.55 : 0;
  const ankle: Spot = [foot[0], foot[1] - 1];
  const bootLeg = (): void => {
    if (p.shoes === 'tallBoots') c.limb([knee[0] * 0.75 + ankle[0] * 0.25, knee[1] * 0.75 + ankle[1] * 0.25], ankle, 3.9 * thick, 3.6 * thick, shoe);
  };
  if (p.bottom === 'shorts' || p.bottom === 'skirt') {
    c.limb(knee, [ankle[0], ankle[1] + 2], 3.1 * thick, 2.6 * thick, skin);
    if (p.bottom === 'shorts') c.limb(hip, knee, 4.8 * thick, 4.7 * thick, cloth);
    else c.limb(hip, knee, 3.8 * thick, 3.3 * thick, skin, false);
    bootLeg();
    return;
  }
  c.limb(hip, knee, 4.6 * thick + loose, 4.1 * thick + loose, cloth);
  c.limb(knee, ankle, 4.1 * thick + loose, (p.look.gender === 'female' && loose <= 0 ? 3.3 : 3.8) * thick + loose, cloth, false);
  const [kx, ky] = [Math.round(knee[0]), Math.round(knee[1])];
  if (p.bottom !== 'leggings') c.shift(cloth, -1, ...between([kx - 3, ky + 1], [kx + 1, ky + 2]), ...between([kx - 1, ky + 5], [kx + 3, ky + 4]));
  if (p.bottom === 'cargo') {
    // A pocket on the thigh.
    c.shift(cloth, -1, ...between([kx - 3, ky - 5], [kx + 2, ky - 5]), ...between([kx - 3, ky - 4], [kx - 3, ky - 1]));
    c.shift(cloth, 1, ...between([kx - 2, ky - 4], [kx + 1, ky - 4]));
  } else if (p.bottom === 'jeans') {
    // Worn pale over the knee and the thigh, and turned up at the foot.
    c.shift(cloth, 1, ...between([kx - 2, ky - 7], [kx - 1, ky - 1]), ...between([kx - 1, ky - 6], [kx, ky - 1]), ...between([kx - 2, ky], [kx + 1, ky]));
    const [ax, ay] = [Math.round(ankle[0]), Math.round(ankle[1])];
    c.dot(cloth[3] as number, ...between([ax - 3, ay - 3], [ax + 2, ay - 3]), ...between([ax - 3, ay - 2], [ax + 2, ay - 2]));
    c.dot(cloth[0] as number, ...between([ax - 3, ay - 4], [ax + 2, ay - 4]));
  } else if (p.bottom === 'leggings') c.shift(cloth, 1, ...between([kx - 2, ky - 8], [kx - 2, ky + 4]));
  else c.shift(cloth, 1, [kx - 2, ky - 1], [kx - 1, ky - 1], [kx, ky - 1]);
  bootLeg();
}

function arm(c: Pixels, p: Person, shoulder: Spot, elbow: Spot, hand: Spot, thick: number, far: boolean): void {
  const cloth: Ramp = far ? [TOP[0], TOP[0], TOP[0], TOP[1]] : TOP;
  const skin: Ramp = far ? [SKIN[0], SKIN[0], SKIN[1], SKIN[1]] : SKIN;
  const long = Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1]) || 1;
  const past = (by: number): Spot => [hand[0] + ((hand[0] - elbow[0]) / long) * by, hand[1] + ((hand[1] - elbow[1]) / long) * by];
  c.limb(past(1.5), past(2.8), 2.7 * thick, 2.4 * thick, skin);
  if (p.top === 'tee') {
    c.limb(elbow, hand, 2.7 * thick, 2.4 * thick, skin);
    const cuff: Spot = [shoulder[0] + (elbow[0] - shoulder[0]) * 0.75, shoulder[1] + (elbow[1] - shoulder[1]) * 0.75];
    c.limb(shoulder, elbow, 3 * thick, 2.7 * thick, skin);
    c.limb(shoulder, cuff, 3.9 * thick, 3.8 * thick, cloth);
    return;
  }
  if (p.top === 'blouse') {
    // Full at the shoulder, gathered under the elbow, and bare from there.
    c.limb(elbow, hand, 2.6 * thick, 2.3 * thick, skin);
    c.limb(shoulder, elbow, 4.5 * thick, 3.9 * thick, cloth);
    if (!far) c.shift(cloth, -1, ...between([Math.round(elbow[0]) - 3, Math.round(elbow[1]) + 1], [Math.round(elbow[0]) + 2, Math.round(elbow[1]) + 1]));
    return;
  }
  const shirt: Ramp = far ? [SHIRT[0], SHIRT[0], SHIRT[0], SHIRT[1]] : SHIRT;
  if (p.top === 'overall') {
    // The sleeves of the shirt under it, rolled up.
    c.limb(elbow, hand, 2.7 * thick, 2.4 * thick, skin);
    c.limb(shoulder, elbow, 3.9 * thick, 3.6 * thick, shirt);
    if (!far) c.shift(shirt, -1, ...between([Math.round(elbow[0]) - 3, Math.round(elbow[1])], [Math.round(elbow[0]) + 2, Math.round(elbow[1])]));
    return;
  }
  if (p.top === 'vest') {
    c.limb(shoulder, elbow, 3.8 * thick, 3.4 * thick, shirt);
    c.limb(elbow, hand, 3.4 * thick, 3 * thick, shirt, false);
    return;
  }
  const loose = p.top === 'hoodie' || p.top === 'sweater' ? 0.4 : 0;
  c.limb(shoulder, elbow, 4 * thick + loose, 3.6 * thick + loose, cloth);
  c.limb(elbow, hand, 3.6 * thick + loose, 3.2 * thick, cloth, false);
  if (far) return;
  const [ex, ey, hx, hy] = [elbow[0], elbow[1], hand[0], hand[1]].map(Math.round) as [number, number, number, number];
  c.shift(cloth, -1, ...between([ex - 2, ey], [ex + 1, ey + 1]), ...between([hx - 3, hy + 1], [hx + 2, hy + 1]));
  c.shift(cloth, 1, [ex - 2, ey - 2], [ex - 1, ey - 2]);
  if (p.top === 'shirt') c.dot(cloth[3], ...between([hx - 3, hy], [hx + 2, hy]));
  if (p.top === 'uniform') {
    const [sx, sy] = [Math.round(shoulder[0]), Math.round(shoulder[1])];
    c.dot(GOLD, ...between([sx - 2, sy + 4], [sx + 1, sy + 4]));
  }
}

function topFromFront(c: Pixels, p: Person, y: (v: number) => number, up: number, long: number): void {
  const [left, right] = [Math.round(MIDDLE - p.build.waist), Math.round(MIDDLE + p.build.waist) - 1];
  const hem = (): void => c.shift(TOP, -1, ...between([left - 1, y(long - 2)], [right + 1, y(long - 2)]));
  if (p.top === 'jacket' || p.top === 'coat') {
    // Worn open over a light shirt.
    c.slab([[y(24) + up, 21, 27], [y(30), 21.5, 26.5], [y(p.top === 'coat' ? 47 : 46), 22, 26]], SHIRT, 0.1);
    c.shift(SHIRT, -1, ...between([22, y(33)], [25, y(34)]), ...between([22, y(39)], [25, y(38)]));
    c.dot(TOP[0], ...between([21, y(26) + up], [21, y(long - 1)]), ...between([26, y(26) + up], [26, y(long - 1)]));
    if (p.top === 'coat') {
      c.dot(TOP[0], ...between([22, y(47)], [25, y(47)]));
      for (let v = 48; v < long; v++) c.dot(LEGS[1], ...between([22, y(v)], [25, y(v)]));
    }
    c.shift(TOP, 1, ...between([20, y(27)], [20, y(44)]));
    // The collar, lit on one side and in shade on the other.
    c.dot(TOP[3], [19, y(23) + up], [18, y(24) + up], [19, y(24) + up], [19, y(25) + up], [20, y(25) + up], [20, y(26) + up]);
    c.dot(TOP[1], [28, y(23) + up], [28, y(24) + up], [29, y(24) + up], [28, y(25) + up], [27, y(25) + up], [27, y(26) + up]);
    c.dot(TOP[0], ...between([left, y(41)], [left + 3, y(40)]), ...between([right - 3, y(40)], [right, y(41)]));
    hem();
  } else if (p.top === 'hoodie') {
    c.dot(TOP[0], ...between([19, y(24) + up], [23, y(27) + up]), ...between([24, y(27) + up], [28, y(24) + up]));
    c.dot(SHIRT[3], [22, y(28) + up], [22, y(29)], [22, y(30)], [22, y(31)], [26, y(28) + up], [26, y(29)], [26, y(30)]);
    // One wide pocket.
    c.dot(TOP[0], ...between([19, y(39)], [28, y(39)]), ...between([18, y(40)], [17, y(44)]), ...between([29, y(40)], [30, y(44)]));
    c.shift(TOP, -1, ...between([left - 1, y(46)], [right + 1, y(46)]), ...between([left - 1, y(47)], [right + 1, y(47)]));
  } else if (p.top === 'shirt') {
    // Buttons down the middle, a pocket, and a collar with two points.
    c.dot(SKIN[2], ...between([22, y(23) + up], [25, y(23) + up]), [23, y(24) + up], [24, y(24) + up]);
    c.dot(TOP[0], ...between([24, y(26) + up], [24, y(long - 1)]));
    for (const v of [29, 33, 37, 41, 45]) c.dot(WHITE, [23, y(v)]);
    c.dot(TOP[3], [20, y(23) + up], [20, y(24) + up], [21, y(24) + up], [21, y(25) + up], [22, y(25) + up], [22, y(26) + up], [27, y(23) + up], [27, y(24) + up], [26, y(24) + up], [26, y(25) + up], [25, y(25) + up]);
    c.dot(TOP[0], [20, y(25) + up], [21, y(26) + up], [27, y(25) + up], [26, y(26) + up]);
    c.dot(TOP[0], ...between([27, y(31)], [30, y(31)]), ...between([27, y(32)], [27, y(35)]), ...between([30, y(32)], [30, y(35)]), ...between([28, y(35)], [29, y(35)]));
    hem();
  } else if (p.top === 'vest') {
    // Quilted, over a light shirt, with a zip.
    c.slab([[y(23) + up, 20, 28], [y(26) + up, 22, 26]], SHIRT, 0.1);
    c.dot(TOP[0], ...between([24, y(26) + up], [24, y(long - 1)]));
    c.dot(TOP[3], ...between([23, y(27)], [23, y(long - 2)]));
    for (const v of [30, 35, 40]) c.shift(TOP, -1, ...between([left - 2, y(v)], [22, y(v)]), ...between([25, y(v)], [right + 2, y(v)]));
    hem();
  } else if (p.top === 'uniform') {
    // Two pockets with flaps, a tie, a badge and a belt.
    c.dot(WHITE, ...between([21, y(23) + up], [26, y(23) + up]), [22, y(24) + up], [25, y(24) + up]);
    c.dot(TOP[0], ...between([23, y(24) + up], [23, y(35)]), ...between([24, y(24) + up], [24, y(36)]));
    for (const x of [17, 27]) {
      c.dot(TOP[0], ...between([x, y(30)], [x + 3, y(30)]), [x, y(31)], [x + 3, y(31)], ...between([x, y(35)], [x + 3, y(35)]));
      c.shift(TOP, 1, ...between([x + 1, y(32)], [x + 2, y(32)]));
    }
    c.dot(GOLD, [28, y(28)], [29, y(28)], [28, y(29) - 1]);
    c.dot(TOP[0], ...between([left - 1, y(long - 3)], [right + 1, y(long - 3)]), ...between([left - 1, y(long - 2)], [right + 1, y(long - 2)]));
    c.dot(GOLD, [23, y(long - 3)], [24, y(long - 3)], [23, y(long - 2)], [24, y(long - 2)]);
  } else if (p.top === 'overall') {
    // A bib on two straps, over a light shirt.
    c.slab([[y(23) + up, MIDDLE - p.build.shoulder * 0.86, MIDDLE + p.build.shoulder * 0.86], [y(27) + up, MIDDLE - p.build.shoulder, MIDDLE + p.build.shoulder], [y(33), MIDDLE - p.build.shoulder + 0.6, MIDDLE + p.build.shoulder - 0.6]], SHIRT, 0, false);
    c.dot(SKIN[2], ...between([22, y(23) + up], [25, y(23) + up]));
    c.slab([[y(32), 17.5, 30.5], [y(40), 17, 31]], TOP);
    for (const [x, to] of [[18, 17], [28, 29]] as const) for (const k of [0, 1]) c.dot(k ? TOP[1] : TOP[2], ...between([to + k, y(24) + up], [x + k, y(32)]));
    c.dot(GOLD, [18, y(33)], [29, y(33)]);
    c.dot(TOP[0], ...between([21, y(34)], [26, y(34)]), [21, y(35)], [21, y(36)], [26, y(35)], [26, y(36)], ...between([21, y(37)], [26, y(37)]));
    c.shift(TOP, -1, ...between([left - 1, y(41)], [right + 1, y(41)]));
  } else if (p.top === 'sweater') {
    // A thick collar, two rows of pattern, and ribs at the hem.
    c.slab([[y(21) + up, 20, 28], [y(25) + up, 19, 29]], TOP);
    for (let x = left - 1; x <= right + 1; x++) {
      if (x % 4 < 2) c.dot(SHIRT[2], [x, y(30)], [x + 2, y(32)]);
      c.dot(SHIRT[1], [x, y(34)]);
      if (x % 2 === 0) c.shift(TOP, -1, [x, y(long - 1)], [x, y(long - 2)], [x, y(long - 3)]);
    }
  } else if (p.top === 'blouse') {
    // An open neck, and a bow.
    c.dot(SKIN[2], ...between([20, y(23) + up], [27, y(23) + up]), ...between([21, y(24) + up], [26, y(24) + up]), ...between([22, y(25) + up], [25, y(25) + up]), [23, y(26) + up], [24, y(26) + up]);
    c.dot(TOP[0], [20, y(24) + up], [21, y(25) + up], [22, y(26) + up], [27, y(24) + up], [26, y(25) + up], [25, y(26) + up]);
    c.dot(TOP[3], [21, y(28)], [22, y(28)], [21, y(29)], [22, y(29)], [25, y(28)], [26, y(28)], [25, y(29)], [26, y(29)], [22, y(31)], [22, y(32)], [25, y(31)], [25, y(32)]);
    c.dot(TOP[0], [23, y(28)], [24, y(28)], [23, y(29)], [24, y(29)]);
    c.shift(TOP, -1, ...between([20, y(33)], [21, y(40)]), ...between([27, y(33)], [26, y(40)]), ...between([left, y(41)], [right, y(41)]));
  } else {
    c.dot(SKIN[2], ...between([21, y(23) + up], [26, y(23) + up]), ...between([22, y(24) + up], [25, y(24) + up]));
    c.dot(TOP[0], [20, y(23) + up], [21, y(24) + up], ...between([22, y(25) + up], [25, y(25) + up]), [26, y(24) + up], [27, y(23) + up]);
    // A stripe across the chest.
    c.dot(SHIRT[2], ...between([left + 1, y(32)], [right - 1, y(32)]), ...between([left + 1, y(33)], [right - 1, y(33)]));
    c.shift(TOP, -1, ...between([left + 1, y(40)], [left + 5, y(42)]), ...between([right - 4, y(41)], [right - 1, y(39)]));
  }
}

function topFromBehind(c: Pixels, p: Person, y: (v: number) => number, up: number, long: number): void {
  const [left, right] = [Math.round(MIDDLE - p.build.waist), Math.round(MIDDLE + p.build.waist) - 1];
  if (p.top === 'hoodie') {
    c.slab([[y(22) + up, 18, 30], [y(26) + up, 17.5, 30.5], [y(31) + up, 21, 27]], TOP);
    c.shift(TOP, -1, ...between([left - 1, y(46)], [right + 1, y(46)]));
  } else if (p.top === 'coat') {
    c.dot(TOP[0], ...between([24, y(44)], [24, y(long - 1)]), ...between([left, y(39)], [right, y(39)]));
    c.shift(TOP, 1, ...between([left + 1, y(40)], [right - 5, y(40)]));
  } else if (p.top === 'jacket') {
    c.shift(TOP, -1, ...between([left - 1, y(45)], [right + 1, y(45)]), ...between([left - 1, y(46)], [right + 1, y(46)]));
    c.shift(TOP, -1, ...between([left, y(30) + up], [right, y(30) + up]));
  } else if (p.top === 'overall') {
    c.slab([[y(23) + up, MIDDLE - p.build.shoulder * 0.86, MIDDLE + p.build.shoulder * 0.86], [y(27) + up, MIDDLE - p.build.shoulder, MIDDLE + p.build.shoulder], [y(37), MIDDLE - p.build.waist - 0.4, MIDDLE + p.build.waist + 0.4]], SHIRT, 0, false);
    for (const k of [0, 1]) c.dot(k ? TOP[1] : TOP[2], ...between([17 + k, y(24) + up], [27 + k, y(37)]), ...between([29 + k, y(24) + up], [19 + k, y(37)]));
    c.dot(TOP[0], ...between([left - 1, y(37)], [right + 1, y(37)]));
  } else if (p.top === 'vest') {
    for (const v of [30, 35, 40]) c.shift(TOP, -1, ...between([left - 2, y(v)], [right + 2, y(v)]));
  } else if (p.top === 'uniform') {
    c.shift(TOP, -1, ...between([left - 1, y(30) + up], [right + 1, y(30) + up]));
    c.dot(TOP[0], ...between([left - 1, y(44)], [right + 1, y(44)]), ...between([left - 1, y(45)], [right + 1, y(45)]));
  } else if (p.top === 'sweater') {
    for (let x = left - 1; x <= right + 1; x++) {
      if (x % 4 < 2) c.dot(SHIRT[2], [x, y(30)], [x + 2, y(32)]);
      c.dot(SHIRT[1], [x, y(34)]);
      if (x % 2 === 0) c.shift(TOP, -1, [x, y(45)], [x, y(44)]);
    }
  } else if (p.top === 'shirt') {
    c.shift(TOP, -1, ...between([left - 1, y(29) + up], [right + 1, y(29) + up]), ...between([24, y(30)], [24, y(45)]));
    c.dot(TOP[3], ...between([20, y(23) + up], [27, y(23) + up]));
  } else c.shift(TOP, -1, ...between([left + 2, y(38)], [right - 3, y(40)]));
}

/** A bag at the hip on a strap across the chest. It hangs at the same side of them, whichever way they face. */
function bagFromFront(c: Pixels, p: Person, y: (v: number) => number, up: number, away: boolean): void {
  const side = away ? 1 : -1;
  const [from, to] = [Math.round(MIDDLE - side * p.build.shoulder * 0.62), Math.round(MIDDLE + side * (p.build.hip + 0.5))];
  for (const k of [0, 1]) c.dot(k ? BAG[2] : BAG[0], ...between([from, y(24) + up + k], [to, y(43) + k]));
  const x = MIDDLE + side * (p.build.hip + 1.6);
  c.slab([[y(43), x - 4.6, x + 4.6], [y(53), x - 5, x + 5]], BAG);
  c.dot(BAG[0], ...between([Math.round(x) - 4, y(47)], [Math.round(x) + 3, y(47)]));
  c.dot(GOLD, [Math.round(x), y(48)]);
}

function straps(c: Pixels, p: Person, y: (v: number) => number, up: number): void {
  const out = Math.round(p.build.shoulder * 0.72);
  for (const x of [MIDDLE - out - 1, MIDDLE + out - 1]) {
    for (let v = 24; v < 37; v++) c.dot(PACK[1], [x, y(v) + (v < 28 ? up : 0)], [x + 1, y(v) + (v < 28 ? up : 0)]);
    c.dot(WHITE, [x, y(33)]);
  }
}

function packFromBehind(c: Pixels, p: Person, y: (v: number) => number, up: number): void {
  const w = p.build.shoulder * 0.84;
  c.slab([[y(24) + up, MIDDLE - w + 1.5, MIDDLE + w - 1.5], [y(26) + up, MIDDLE - w, MIDDLE + w], [y(41), MIDDLE - w, MIDDLE + w], [y(43), MIDDLE - w + 1, MIDDLE + w - 1]], PACK);
  c.shift(PACK, -1, ...between([17, y(31) + up], [30, y(31) + up]));
  c.slab([[y(34), 19, 29], [y(41), 19, 29]], PACK, -0.2);
  c.dot(WHITE, [21, y(31) + up], [21, y(32) + up], [27, y(31) + up], [27, y(32) + up]);
}

/** Seen from the side, facing right. */
function fromSide(c: Pixels, p: Person, pose: Pose): void {
  const { build } = p;
  const y = (v: number): number => v + pose.bob;
  const up = -pose.breath;
  const thick = build.limb;

  const leg = (stride: number, far: boolean): void => {
    const swing = pose.moving ? Math.sin(stride) * (pose.running ? 0.82 : 0.52) + (pose.running ? 0.12 : 0) : far ? -0.1 : 0.06;
    // The leg that travels forward bends.
    const bend = pose.moving ? Math.max(0, Math.cos(stride)) * (pose.running ? 1.55 : 0.95) + (pose.running ? 0.2 : 0.08) : 0.05;
    const hip: Spot = [MIDDLE - 0.5, y(46)];
    const knee: Spot = [hip[0] + Math.sin(swing) * 10.5, hip[1] + Math.cos(swing) * 10.5];
    const shin = swing - bend;
    const shoe: Ramp = far ? [SHOE[0], SHOE[0], SHOE[0], SHOE[1]] : SHOE;
    const flat = pose.moving && Math.cos(stride) < 0.3 ? 0 : 1;
    const foot: Spot = [knee[0] + Math.sin(shin) * 9.5, flat ? Math.min(65, knee[1] + Math.cos(shin) * 9.5) : 65];
    legs(c, p, hip, knee, foot, thick * 1.05, far ? [LEGS[0], LEGS[0], LEGS[0], LEGS[1]] : LEGS, far ? [SKIN[0], SKIN[0], SKIN[1], SKIN[1]] : SKIN, shoe);
    const [fx, fy] = foot;
    c.slab(
      p.boots
        ? [[fy - 1, fx - 3.6, fx + 3.8], [fy + 2, fx - 3.8, fx + 6], [fy + 6, fx - 3.8, fx + 7]]
        : [[fy + 1, fx - 3.4, fx + 3], [fy + 3, fx - 3.8, fx + 6], [fy + 6, fx - 3.8, fx + 6.8]],
      shoe,
    );
    c.dot(SOLE, ...between([Math.round(fx) - 3, Math.round(fy) + 5], [Math.round(fx) + 6, Math.round(fy) + 5]));
  };
  const reach = (stride: number, far: boolean): void => {
    const swing = pose.moving ? Math.sin(stride) * (pose.running ? 0.95 : 0.6) - (pose.running ? 0.15 : 0) : 0.08;
    const shoulder: Spot = [MIDDLE - 0.5, y(29) + up];
    const elbow: Spot = [shoulder[0] + Math.sin(swing) * 8.5, shoulder[1] + Math.cos(swing) * 8.5];
    const bent = swing + (pose.running ? 1.5 : pose.moving ? 0.45 : 0.2);
    arm(c, p, shoulder, elbow, [elbow[0] + Math.sin(bent) * 7.5, elbow[1] + Math.cos(bent) * 7.5], thick * 1.05, far);
  };

  reach(pose.stride, true);
  leg(pose.stride + Math.PI, true);
  leg(pose.stride, false);
  if (p.bottom === 'skirt') {
    const sway = pose.moving ? Math.abs(Math.sin(pose.stride)) * (pose.running ? 4 : 2.4) : 0;
    c.slab([[y(43), MIDDLE - build.waist * 0.72, MIDDLE + build.waist * 0.72], [y(48), MIDDLE - build.hip * 0.86, MIDDLE + build.hip * 0.82], [y(58), MIDDLE - build.hip * 1.05 - sway, MIDDLE + build.hip + sway]], LEGS);
    c.shift(LEGS, -1, ...between([22, y(50)], [21, y(57)]), ...between([27, y(50)], [28, y(57)]));
  }
  if (p.pack) {
    c.slab([[y(24) + up, 11.5, 18], [y(26) + up, 9, 19], [y(40), 8.5, 19], [y(43), 11, 18]], PACK);
    c.slab([[y(33), 6.8, 13], [y(41), 6.8, 13]], PACK, -0.2);
    c.shift(PACK, -1, ...between([9, y(31)], [17, y(31)]));
  }
  // The chest is deeper than the waist, and a woman's more so.
  const deep = build.shoulder * 0.66;
  const chest = p.look.gender === 'female' ? 1.4 : 0.6;
  const long = LONG[p.top];
  const body: Row[] = [
    [y(23) + up, MIDDLE - 4, MIDDLE + 3],
    [y(26) + up, MIDDLE - deep, MIDDLE + deep - 0.6],
    [y(32), MIDDLE - deep - 0.2, MIDDLE + deep + chest],
    [y(39), MIDDLE - build.waist * 0.72, MIDDLE + build.waist * 0.74],
    [y(Math.min(long, 48)), MIDDLE - build.hip * 0.78, MIDDLE + build.hip * 0.74],
  ];
  if (long > 48) body.push([y(long), MIDDLE - build.hip * 0.9, MIDDLE + build.hip * 0.86]);
  c.slab(body, TOP);
  const front = Math.round(MIDDLE + build.waist * 0.74) - 1;
  if (p.top === 'jacket' || p.top === 'coat') {
    c.dot(WHITE, ...between([front, y(28)], [front, y(31)]), [front - 1, y(27) + up]);
    c.dot(TOP[0], ...between([front - 1, y(28)], [front - 1, y(long - 2)]));
  } else if (p.top === 'hoodie') {
    c.slab([[y(21) + up, 15, 21], [y(27) + up, 15.5, 23]], TOP);
    c.dot(TOP[0], ...between([front - 5, y(39)], [front - 1, y(39)]), ...between([front - 6, y(40)], [front - 7, y(44)]));
  } else if (p.top === 'tee') c.dot(SHIRT[2], ...between([front - 9, y(32)], [front, y(32)]), ...between([front - 9, y(33)], [front, y(33)]));
  else sideOf(c, p, y, up, long, front);
  c.shift(TOP, -1, ...between([18, y(long - 2)], [30, y(long - 2)]));
  if (p.pack) {
    for (let v = 25; v < 37; v++) {
      const x = Math.round(19 + Math.sin(((v - 25) / 12) * Math.PI) * 5);
      c.dot(PACK[1], [x, y(v) + (v < 28 ? up : 0)], [x + 1, y(v) + (v < 28 ? up : 0)]);
    }
  }
  head(c, p, y(0) + up, 'side');
  if (p.bag) {
    for (const k of [0, 1]) c.dot(k ? BAG[2] : BAG[0], ...between([20 + k, y(25) + up], [25 + k, y(43)]));
    c.slab([[y(42), 17.5, 29], [y(52), 17, 29.5]], BAG);
    c.dot(BAG[0], ...between([18, y(46)], [28, y(46)]));
    c.dot(GOLD, [23, y(47)]);
  }
  reach(pose.stride + Math.PI, false);
}

/** What tells the newer tops apart from the side. */
function sideOf(c: Pixels, p: Person, y: (v: number) => number, up: number, long: number, front: number): void {
  const back = Math.round(MIDDLE - p.build.waist * 0.72);
  if (p.top === 'shirt') {
    c.dot(TOP[3], ...between([22, y(23) + up], [26, y(24) + up]));
    for (const v of [30, 35, 40]) c.dot(WHITE, [front, y(v)]);
  } else if (p.top === 'vest') {
    c.dot(WHITE, ...between([22, y(23) + up], [26, y(23) + up]));
    for (const v of [30, 35, 40]) c.shift(TOP, -1, ...between([back, y(v)], [front, y(v)]));
  } else if (p.top === 'uniform') {
    c.dot(WHITE, ...between([23, y(23) + up], [26, y(23) + up]));
    c.dot(TOP[0], ...between([back - 1, y(long - 3)], [front + 1, y(long - 3)]), ...between([back - 1, y(long - 2)], [front + 1, y(long - 2)]), ...between([front - 4, y(30)], [front - 1, y(30)]));
    c.dot(GOLD, [front, y(long - 3)], [front, y(long - 2)]);
  } else if (p.top === 'overall') {
    const deep = p.build.shoulder * 0.66;
    c.slab([[y(23) + up, MIDDLE - 4, MIDDLE + 3], [y(26) + up, MIDDLE - deep, MIDDLE + deep - 0.6], [y(38), MIDDLE - deep, MIDDLE + deep - 0.4]], SHIRT, 0, false);
    c.slab([[y(32), 26, front + 1.6], [y(39), 25, front + 1.6]], TOP);
    c.dot(TOP[1], ...between([22, y(24) + up], [front - 1, y(32)]), ...between([21, y(24) + up], [back + 1, y(38)]));
    c.dot(TOP[0], ...between([back, y(38)], [front, y(38)]));
  } else if (p.top === 'sweater') {
    c.slab([[y(21) + up, 20, 27], [y(25) + up, 19.5, 28]], TOP);
    for (let x = back; x <= front; x++) {
      if (x % 4 < 2) c.dot(SHIRT[2], [x, y(30)]);
      c.dot(SHIRT[1], [x, y(34)]);
    }
  } else if (p.top === 'blouse') {
    c.dot(SKIN[2], [26, y(23) + up], [27, y(23) + up], [27, y(24) + up]);
    c.dot(TOP[3], [front, y(28)], [front + 1, y(28)], [front, y(29)], [front + 1, y(29)], [front, y(31)]);
    c.shift(TOP, -1, ...between([back + 1, y(40)], [front - 1, y(40)]));
  }
}

/** Where the fringe ends, for each pixel across the face from the left of the picture. */
const FRINGES: Record<HairShape['fringe'], readonly number[]> = {
  tousled: [15, 14, 11, 9, 10, 11, 10, 8, 8, 9, 10, 9, 8, 8, 9, 10, 12, 14, 15, 15],
  high: [12, 11, 9, 8, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 8, 9, 11, 12, 12],
  parted: [15, 13, 11, 10, 9, 8, 7, 7, 7, 7, 8, 9, 9, 10, 10, 11, 12, 13, 15, 15],
  straight: [16, 14, 11, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 11, 14, 16, 16],
  swept: [17, 15, 13, 11, 10, 9, 8, 7, 6, 6, 7, 8, 8, 9, 10, 11, 13, 15, 17, 17],
  curtain: [18, 17, 16, 14, 12, 10, 8, 7, 6, 5, 5, 6, 7, 8, 10, 12, 14, 16, 17, 18],
  heavy: [13, 11, 9, 7, 7, 7, 8, 9, 10, 11, 12, 13, 14, 14, 14, 15, 15, 17, 18, 18],
  low: [18, 16, 12, 11, 12, 12, 11, 12, 12, 11, 12, 12, 11, 12, 12, 11, 12, 13, 17, 18],
};

/** Small round locks along a line around the head: from one angle to another, in steps. */
function locks(c: Pixels, cx: number, cy: number, rx: number, ry: number, from: number, to: number, count: number, size: number): void {
  for (let n = 0; n < count; n++) {
    const a = from + ((to - from) * n) / (count - 1);
    c.oval(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, size, size, HAIR);
  }
}

/** What rises over the top of the head, seen from the front, from behind or from the side. */
function crownOf(c: Pixels, crown: HairShape['crown'], y: number, way: 'toward' | 'away' | 'side', wide: number): void {
  const side = way === 'side';
  const x = side ? 23.4 : MIDDLE;
  if (crown === 'spikes') {
    for (const [dx, tall, tip] of [[-7, 4, -1.4], [-3.6, 5.2, -0.6], [0, 5.6, 0.2], [3.6, 5.2, 0.8], [7, 4, 1.6]] as const) {
      c.part((px, pz) => {
        const up = y + 5.5 - pz;
        const off = Math.abs(px - (x + dx + (tip * up) / tall));
        return up < 0 || up > tall || off > 2.4 * (1 - up / tall) + 0.35 ? -1 : px < x + dx ? 3 : 2;
      }, HAIR, false);
    }
  } else if (crown === 'quiff') {
    if (side) c.oval(28, y + 3.6, 5.4, 3.4, HAIR);
    else {
      c.oval(way === 'toward' ? 22.6 : MIDDLE, y + 3.4, 7.6, 3.6, HAIR);
      if (way === 'toward') c.shift(HAIR, 1, ...between([17, y + 3], [21, y + 1]), ...between([23, y + 4], [27, y + 2]));
    }
  } else if (crown === 'crest') {
    if (side) locks(c, 23.4, y + 9.5, 8.6, 8.2, Math.PI * 1.08, Math.PI * 1.86, 9, 2.4);
    else c.slab([[y + 0.2, x - 1.6, x + 1.6], [y + 3, x - 2.6, x + 2.6], [y + (way === 'away' ? 17 : 8), x - 2.4, x + 2.4]], HAIR);
  } else if (crown === 'curls') locks(c, x, y + 10.4, wide - 0.6, side ? 9.6 : 9.8, Math.PI * (side ? 0.72 : 0.9), Math.PI * (side ? 1.95 : 2.1), 11, 2.9);
}

/** Shaved close: every other spot a step darker, so that it reads as short. */
function cropped(c: Pixels, y: number): void {
  for (let v = 0; v < 18; v++) for (let x = 13; x < 35; x++) if ((x + v) % 2 === 0) c.shift(HAIR, -1, [x, y + v]);
}

/** What is worn or grows on a face and a head, over everything else. */
function marksOf(c: Pixels, p: Person, y: number, way: 'toward' | 'away' | 'side', wide: number): void {
  const { marks } = p;
  const side = way === 'side';
  if (marks.has('beard') && way !== 'away') {
    c.part((x, z) => {
      const [dx, dy] = side ? [(x - 25) / 8.2, (z - y - 13) / 9.6] : [(x - MIDDLE) / 8.3, (z - y - 13) / 9.8];
      const inside = side ? dx * dx + dy * dy <= 1 && x > 24 : Math.abs(dx) ** 2.4 + Math.abs(dy) ** 2.4 <= 1;
      const from = side ? y + 17 - Math.max(0, 27 - x) : y + 17.6 - Math.max(0, Math.abs(x - MIDDLE) - 4.5) * 1.1;
      return !inside || z < from ? -1 : z > y + 20.5 ? 1 : 2;
    }, HAIR, false, [14, y + 8, 35, y + 24]);
    if (side) c.dot(SKIN[0], [31, y + 19], [32, y + 19]);
    else {
      c.dot(HAIR[1], ...between([21, y + 18], [26, y + 18]));
      c.dot(SKIN[0], ...between([22, y + 19], [25, y + 19]));
    }
  }
  if (marks.has('scar') && way !== 'away') c.dot(SCAR, ...(side ? between([29, y + 11], [27, y + 19]) : between([29, y + 11], [27, y + 19])).filter(([, v]) => v < y + 13 || v > y + 15));
  if (marks.has('mask')) {
    if (way === 'toward') {
      c.slab([[y + 16, 16.5, 31.5], [y + 19, 17, 31], [y + 23, 20.5, 27.5]], MASK);
      c.shift(MASK, -1, ...between([19, y + 19], [28, y + 19]));
      c.dot(MASK[1], [16, y + 15], [31, y + 15]);
    } else if (side) {
      c.slab([[y + 15.5, 27, 34.4], [y + 19, 26.5, 33.8], [y + 23, 27, 30.5]], MASK);
      c.dot(MASK[1], [26, y + 16], [25, y + 15], [24, y + 14]);
    } else c.dot(MASK[1], ...between([MIDDLE - Math.round(wide), y + 14], [MIDDLE + Math.round(wide) - 1, y + 14]));
  }
  if (marks.has('glasses') && way !== 'away') {
    const frame = (x: number): void => {
      c.dot(LENS, [x + 1, y + 13], [x + 1, y + 14]);
      c.dot(EYE, ...between([x, y + 12], [x + 4, y + 12]), ...between([x, y + 16], [x + 4, y + 16]), ...between([x, y + 12], [x, y + 16]), ...between([x + 4, y + 12], [x + 4, y + 16]));
    };
    if (side) {
      frame(29);
      c.dot(EYE, ...between([24, y + 13], [28, y + 13]));
    } else {
      frame(18);
      frame(25);
      c.dot(EYE, [23, y + 13], [24, y + 13], [16, y + 13], [17, y + 13], [30, y + 13], [31, y + 13]);
    }
  }
  if (marks.has('cap')) {
    const cap = (x: number, rx: number, low: number): void => c.oval(x, y + 9, rx, 8.4, CAP, (_, z) => z <= y + low);
    if (side) {
      cap(23.4, wide + 0.5, 8.6);
      c.slab([[y + 7, 29, 38], [y + 9.4, 30, 39]], CAP, -0.3);
    } else {
      cap(MIDDLE, wide + 0.6, way === 'toward' ? 8 : 11);
      c.dot(CAP[0], ...between([24, y + 1], [24, y + 6]));
      if (way === 'toward') c.slab([[y + 7.4, 15, 33], [y + 10.4, 16, 32]], CAP, -0.3);
      else c.dot(CAP[0], ...between([19, y + 10], [28, y + 10]));
    }
  }
  if (marks.has('earrings') && way !== 'away') c.dot(GOLD, ...(side ? ([[23, y + 17], [23, y + 18]] as const) : ([[15, y + 17], [15, y + 18], [32, y + 17], [32, y + 18]] as const)));
}

function head(c: Pixels, p: Person, y: number, way: 'toward' | 'away' | 'side'): void {
  const { hair } = p;
  const man = p.look.gender === 'male';
  const neck = man ? 3.5 : 2.8;
  const v = hair.volume;
  const wide = 8.6 + v;
  const capped = p.marks.has('cap');
  const bald = hair.crown === 'bald';
  // A cap lies flat on whatever is under it.
  const crown = capped && hair.crown !== 'curls' ? undefined : hair.crown;
  if (way === 'side') {
    c.slab([[y + 20, MIDDLE - neck, MIDDLE + neck - 0.6], [y + 25, MIDDLE - neck, MIDDLE + neck - 0.4]], SKIN, 0.5);
    c.oval(25, y + 13, 8.2, 9.4, SKIN);
    c.dot(SKIN[2], [33, y + 14], [33, y + 15], [34, y + 15], [33, y + 16]);
    c.dot(SKIN[1], [33, y + 17], [28, y + 16], [29, y + 16]);
    c.dot(SKIN[0], [30, y + 18], [31, y + 18]);
    c.dot(EYE, [30, y + 13], [30, y + 14], [30, y + 15]);
    c.dot(WHITE, [29, y + 14]);
    c.dot(HAIR[0], [29, y + 11], [30, y + 11], [31, y + 11]);
    if (!man) c.dot(EYE, [31, y + 13]);
    if (hair.tied === 'pony') c.limb([14, y + 9], [10, y + 27], 3.4, 1.8, HAIR);
    if (hair.tied === 'twin') c.limb([17, y + 15], [15, y + 33], 2.8, 1.8, HAIR);
    if (hair.tied === 'bun') c.oval(14, y + 6, 4.2, 4.2, HAIR);
    if (hair.tied === 'braid') locks(c, 12, y + 24, 1.6, 13, -1.2, 1.4, 6, 2.6);
    if (hair.tied === 'half') c.oval(14.4, y + 4.4, 3.4, 3.4, HAIR);
    if (hair.tied === 'buns') c.oval(19, y + 1.8, 3.6, 3.2, HAIR);
    if (crown === 'waves') for (let n = 0; n < 7; n++) c.oval(15 + (n % 2) * 1.4, y + 13 + n * 4, 3.4, 2.8, HAIR);
    if (crown === 'curls') crownOf(c, crown, y, way, 8.8 + v);
    if (hair.back > 21) c.slab([[y + 12, 14.4 - v * 0.6, 21], [y + 18, 14 - v * 0.6, 21], [y + hair.back, 15.5, 20.5]], HAIR);
    const fringe = (FRINGES[hair.fringe][7] as number) + 0.8;
    if (bald) {
      c.oval(23.4, y + 10.5, 8.4, 8.2, SKIN, (x, z) => z < y + 10 || x < 24);
      c.oval(20.4, y + 12.6, 5.6, 5.4, HAIR, (x, z) => z > y + 9.5 && x < 23.6);
    } else c.oval(23.4, y + 10.5 - v * 0.3, 8.8 + v, 8.4 + v * 0.8, HAIR, (x, z) => !(x > 26 && z > y + fringe) && !(x > 22.5 && z > y + 13.5));
    if (crown === 'buzz' || crown === 'crest') cropped(c, y);
    if (crown !== 'curls') crownOf(c, crown, y, way, wide);
    if (hair.sides > 18) c.slab([[y + 9, 20, 24.5], [y + hair.sides, 20.5, 23.5]], HAIR);
    else {
      c.dot(SKIN[2], [23, y + 14], [24, y + 14], [23, y + 15], [24, y + 15], [23, y + 16]);
      c.dot(SKIN[1], [24, y + 16], [22, y + 15], [23, y + 17]);
    }
    if (bald) c.dot(SKIN[3], [20, y + 4], [21, y + 3], [22, y + 3]);
    c.shift(HAIR, 1, ...between([18, y + 5], [22, y + 3]), ...between([24, y + 3], [27, y + 4]));
    c.shift(HAIR, -1, ...between([24, y + 6], [28, y + 7]), ...between([17, y + 13], [19, y + 16]));
    marksOf(c, p, y, way, 8.8 + Math.min(v, 1.2));
    return;
  }

  c.slab([[y + 20, MIDDLE - neck, MIDDLE + neck], [y + 25, MIDDLE - neck - 0.4, MIDDLE + neck + 0.4]], SKIN, 0.4);
  if (hair.tied === 'twin') for (const side of [-1, 1]) c.limb([MIDDLE + side * 10, y + 12], [MIDDLE + side * 12.5, y + 31], 2.9, 1.8, HAIR);
  if (hair.tied === 'buns') for (const side of [-1, 1]) c.oval(MIDDLE + side * 7.2, y + 2.6, 3.6, 3.4, HAIR);
  if (crown === 'curls') crownOf(c, crown, y, way, wide);
  if (way === 'toward') {
    c.dot(SKIN[2], [15, y + 13], [15, y + 14], [15, y + 15]);
    c.dot(SKIN[1], [32, y + 13], [32, y + 14], [32, y + 15], [15, y + 16]);
    const jaw = man ? 8.2 : 7.8;
    c.part((x, z) => {
      const [dx, dy] = [(x - MIDDLE) / jaw, (z - y - 13) / (z > y + 13 ? 9.2 : 9.6)];
      const out = Math.abs(dx) ** (man ? 2.4 : 2.1) + Math.abs(dy) ** (man ? 2.4 : 2.1);
      const lit = -(dx * 0.75 - 0.15) * 0.75 - dy * 0.3;
      return out > 1 ? -1 : lit > 0.42 ? 3 : lit > -0.25 ? 2 : lit > -0.68 ? 1 : 0;
    }, SKIN, true, [14, y, 34, y + 24]);
    for (const [out, d] of [[19, 1], [28, -1]] as const) {
      const at = (k: number, z: number): Spot => [out + k * d, y + z];
      c.dot(HAIR[0], at(0, 11), at(1, 10), at(2, 10), ...(man ? [at(3, 11)] : []));
      c.dot(EYE, at(0, 13), at(1, 13), at(2, 13), at(1, 14), at(1, 15), at(2, 15), ...(man ? [] : [at(-1, 13)]));
      c.dot(WHITE, at(0, 14), at(2, 14));
    }
    c.dot(SKIN[1], [24, y + 16], [24, y + 17], [23, y + 17], [23, y + 20], [24, y + 20]);
    c.dot(SKIN[0], ...between([man ? 22 : 23, y + 19], [man ? 25 : 24, y + 19]));
    const ends = FRINGES[hair.fringe];
    if (bald) {
      c.oval(MIDDLE, y + 10.2, 8.4, 8.6, SKIN, (_, z) => z < y + 10);
      for (const side of [-1, 1]) c.slab([[y + 9, MIDDLE + side * 8 - 1.2, MIDDLE + side * 8 + 1.2], [y + 14, MIDDLE + side * 7.8 - 0.9, MIDDLE + side * 7.8 + 0.9]], HAIR);
    } else c.oval(MIDDLE, y + 10.8 - v * 0.3, wide, 8.8 + v * 0.8, HAIR, (x, z) => z <= y + (ends[Math.max(0, Math.min(19, Math.floor(x) - 14))] as number));
    if (hair.sides > 15) {
      for (const side of [-1, 1]) {
        const x = MIDDLE + side * (wide - 1.4);
        c.slab([[y + 11, x - 2, x + 2], [y + hair.sides, x - 1.4 + side * 0.4, x + 1.4 + side * 0.4]], HAIR, 0, hair.sides > 20);
        if (crown === 'waves') for (let n = 0; n < 7; n++) c.oval(x + side * (n % 2 === 0 ? 1.3 : -0.2), y + 14 + n * 4, 2.6, 2.5, HAIR);
      }
    }
    if (crown === 'buzz' || crown === 'crest') cropped(c, y);
    if (crown !== 'curls') crownOf(c, crown, y, way, wide);
    if (hair.tied === 'bun' && !capped) c.oval(MIDDLE, y + 1.5, 4.4, 3.4, HAIR);
    if (hair.tied === 'half' && !capped) c.oval(MIDDLE, y + 1.4, 3.2, 2.8, HAIR);
    // Over the shoulder.
    if (hair.tied === 'braid') for (let n = 0; n < 6; n++) c.oval(MIDDLE + 8.6 - (n % 2) * 0.8 - n * 0.3, y + 18 + n * 3.6, 2.7 - n * 0.12, 2.5, HAIR);
    if (bald) c.dot(SKIN[3], [19, y + 4], [20, y + 3], [21, y + 3]);
    c.shift(HAIR, 1, ...between([17, y + 6], [20, y + 3]), ...between([22, y + 3], [25, y + 3]));
    c.shift(HAIR, -1, ...between([26, y + 4], [28, y + 7]), ...between([30, y + 6], [31, y + 9]));
    marksOf(c, p, y, way, 8.6 + Math.min(v, 1.2));
    return;
  }

  c.oval(MIDDLE, y + 10.8 - v * 0.3, wide, 9 + v * 0.8, HAIR);
  const nape = hair.back > 24 ? wide - 0.6 : 6.4;
  c.slab([[y + 12, MIDDLE - wide + 0.6, MIDDLE + wide - 0.6], [y + 17, MIDDLE - nape, MIDDLE + nape], [y + hair.back, MIDDLE - nape * 0.8, MIDDLE + nape * 0.8]], HAIR, 0, hair.back > 24);
  if (hair.tied === 'pony') c.limb([MIDDLE, y + 9], [MIDDLE, y + 29], 3.6, 2, HAIR);
  if (hair.tied === 'bun') c.oval(MIDDLE, y + 5, 4.6, 4.4, HAIR);
  if (hair.tied === 'half') c.oval(MIDDLE, y + 5, 3.4, 3.2, HAIR);
  if (hair.tied === 'braid') for (let n = 0; n < 7; n++) c.oval(MIDDLE + (n % 2 === 0 ? 0.5 : -0.5), y + 17 + n * 3.4, 3 - n * 0.16, 2.5, HAIR);
  if (crown === 'waves') for (let n = 0; n < 7; n++) for (const side of [-1, 1]) c.oval(MIDDLE + side * (6.4 + (n % 2) * 1.2), y + 15 + n * 4, 2.6, 2.5, HAIR);
  if (bald) {
    c.oval(MIDDLE, y + 9, 7.6, 7, SKIN, (_, z) => z < y + 10.5);
    c.dot(SKIN[3], [20, y + 4], [21, y + 3], [22, y + 3]);
  }
  if (crown === 'buzz' || crown === 'crest') cropped(c, y);
  if (crown !== 'curls') crownOf(c, crown, y, way, wide);
  c.shift(HAIR, 1, ...between([17, y + 6], [20, y + 3]), ...between([22, y + 3], [25, y + 3]));
  c.shift(HAIR, -1, ...between([19, y + 12], [20, y + 17]), ...between([24, y + 12], [24, y + 18]), ...between([29, y + 12], [28, y + 17]));
  marksOf(c, p, y, way, 8.6 + Math.min(v, 1.2));
}
