import { BOTTOMS, BUILDS, type BuildShape, CARRIED, CLOTH_COLOURS, HAIR_COLOURS, HAIRS, type HairShape, SHOES, SKINS, TOPS } from '../../content/looks.ts';
import type { Look } from '../../sim/person/look.ts';
import { between, Pixels, type Ramp, type Row, type Spot } from './pixels.ts';

/** Every drawing of one person: a row for each way they face, first standing, then walking. */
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
}

const [W, H, IDLE, WALK] = [48, 72, 2, 6] as const;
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

function paletteOf(look: Look): Rgb[] {
  const shoes = chosen(SHOES, look.shoes) === 'boots' ? '#5a4644' : '#c9c6bf';
  const materials = [chosen(SKINS, look.skin), chosen(HAIR_COLOURS, look.hairColour), chosen(CLOTH_COLOURS, look.topColour), chosen(CLOTH_COLOURS, look.bottomColour), shoes, '#4f6140', '#cfc8b8'];
  return [[0, 0, 0], [23, 16, 22], ...materials.flatMap(ramp), [30, 22, 30]];
}

/** One moment of standing or walking. */
interface Pose {
  /** Where the legs are in their stride, in radians. */
  stride: number;
  moving: boolean;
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
  boots: boolean;
  pack: boolean;
}

export function drawSheet(look: Look): Sheet {
  const person: Person = {
    look,
    build: chosen(BUILDS[look.gender], look.build),
    hair: chosen(HAIRS[look.gender], look.hair),
    top: chosen(TOPS, look.top),
    bottom: chosen(BOTTOMS, look.bottom),
    boots: chosen(SHOES, look.shoes) === 'boots',
    pack: look.carried.some((at) => chosen(CARRIED, at) === 'backpack'),
  };
  const palette = paletteOf(look);
  const width = W * (IDLE + WALK);
  const height = H * 3;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < IDLE + WALK; col++) {
      const cell = new Pixels(W, H);
      const moving = col >= IDLE;
      const stride = moving ? ((col - IDLE + 0.5) / WALK) * Math.PI * 2 : 0;
      const pose: Pose = { stride, moving, bob: 2 + (moving && Math.abs(Math.sin(stride)) > 0.8 ? 1 : 0), breath: col === 1 ? 1 : 0 };
      if (row === 2) fromSide(cell, person, pose);
      else fromFront(cell, person, pose, row === 1);
      cell.outline();
      cell.slots.forEach((slot, i) => {
        if (slot === 0) return;
        const at = ((row * H + Math.floor(i / W)) * width + col * W + (i % W)) * 4;
        pixels.set([...(palette[slot] as Rgb), 255], at);
      });
    }
  }
  return { width, height, pixels, cell: { w: W, h: H }, rows: ['down', 'up', 'side'], idle: IDLE, walk: WALK };
}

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
    const lift = Math.max(0, swing * side * (away ? -1 : 1)) * 5;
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
    const hand: Spot = [MIDDLE + side * (build.shoulder + 2.2 - Math.max(0, -w) * 1.5), y(44) + w * 2.2];
    arm(c, p, shoulder, elbow, hand, thick, false);
  }

  const s = build.shoulder;
  const long = p.top === 'coat' ? 56 : p.top === 'tee' ? 46 : 48;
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
  head(c, p, y(0) + up, away ? 'away' : 'toward');
}

/** Both legs of one side: bare below the knee in shorts, loose in cargo trousers. */
function legs(c: Pixels, p: Person, hip: Spot, knee: Spot, foot: Spot, thick: number, cloth: Ramp = LEGS, skin: Ramp = SKIN): void {
  const loose = p.bottom === 'cargo' ? 0.5 : 0;
  const ankle: Spot = [foot[0], foot[1] - 1];
  if (p.bottom === 'shorts') {
    c.limb(knee, [ankle[0], ankle[1] + 2], 3.1 * thick, 2.6 * thick, skin);
    c.limb(hip, knee, 4.8 * thick, 4.7 * thick, cloth);
    return;
  }
  c.limb(hip, knee, 4.6 * thick + loose, 4.1 * thick + loose, cloth);
  c.limb(knee, ankle, 4.1 * thick + loose, (p.look.gender === 'female' && loose === 0 ? 3.3 : 3.8) * thick + loose, cloth, false);
  const [kx, ky] = [Math.round(knee[0]), Math.round(knee[1])];
  c.shift(cloth, -1, ...between([kx - 3, ky + 1], [kx + 1, ky + 2]), ...between([kx - 1, ky + 5], [kx + 3, ky + 4]));
  if (loose > 0) {
    // A pocket on the thigh.
    c.shift(cloth, -1, ...between([kx - 3, ky - 5], [kx + 2, ky - 5]), ...between([kx - 3, ky - 4], [kx - 3, ky - 1]));
    c.shift(cloth, 1, ...between([kx - 2, ky - 4], [kx + 1, ky - 4]));
  } else c.shift(cloth, 1, [kx - 2, ky - 1], [kx - 1, ky - 1], [kx, ky - 1]);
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
  const loose = p.top === 'hoodie' ? 0.4 : 0;
  c.limb(shoulder, elbow, 4 * thick + loose, 3.6 * thick + loose, cloth);
  c.limb(elbow, hand, 3.6 * thick + loose, 3.2 * thick, cloth, false);
  if (far) return;
  const [ex, ey, hx, hy] = [elbow[0], elbow[1], hand[0], hand[1]].map(Math.round) as [number, number, number, number];
  c.shift(cloth, -1, ...between([ex - 2, ey], [ex + 1, ey + 1]), ...between([hx - 3, hy + 1], [hx + 2, hy + 1]));
  c.shift(cloth, 1, [ex - 2, ey - 2], [ex - 1, ey - 2]);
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
  } else c.shift(TOP, -1, ...between([left + 2, y(38)], [right - 3, y(40)]));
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
    const swing = pose.moving ? Math.sin(stride) * 0.52 : far ? -0.1 : 0.06;
    // The leg that travels forward bends.
    const bend = pose.moving ? Math.max(0, Math.cos(stride)) * 0.95 + 0.08 : 0.05;
    const hip: Spot = [MIDDLE - 0.5, y(46)];
    const knee: Spot = [hip[0] + Math.sin(swing) * 10.5, hip[1] + Math.cos(swing) * 10.5];
    const shin = swing - bend;
    const flat = pose.moving && Math.cos(stride) < 0.3 ? 0 : 1;
    const foot: Spot = [knee[0] + Math.sin(shin) * 9.5, flat ? Math.min(65, knee[1] + Math.cos(shin) * 9.5) : 65];
    legs(c, p, hip, knee, foot, thick * 1.05, far ? [LEGS[0], LEGS[0], LEGS[0], LEGS[1]] : LEGS, far ? [SKIN[0], SKIN[0], SKIN[1], SKIN[1]] : SKIN);
    const [fx, fy] = foot;
    const shoe: Ramp = far ? [SHOE[0], SHOE[0], SHOE[0], SHOE[1]] : SHOE;
    c.slab(
      p.boots
        ? [[fy - 1, fx - 3.6, fx + 3.8], [fy + 2, fx - 3.8, fx + 6], [fy + 6, fx - 3.8, fx + 7]]
        : [[fy + 1, fx - 3.4, fx + 3], [fy + 3, fx - 3.8, fx + 6], [fy + 6, fx - 3.8, fx + 6.8]],
      shoe,
    );
    c.dot(SOLE, ...between([Math.round(fx) - 3, Math.round(fy) + 5], [Math.round(fx) + 6, Math.round(fy) + 5]));
  };
  const reach = (stride: number, far: boolean): void => {
    const swing = pose.moving ? Math.sin(stride) * 0.6 : 0.08;
    const shoulder: Spot = [MIDDLE - 0.5, y(29) + up];
    const elbow: Spot = [shoulder[0] + Math.sin(swing) * 8.5, shoulder[1] + Math.cos(swing) * 8.5];
    const bent = swing + (pose.moving ? 0.45 : 0.2);
    arm(c, p, shoulder, elbow, [elbow[0] + Math.sin(bent) * 7.5, elbow[1] + Math.cos(bent) * 7.5], thick * 1.05, far);
  };

  reach(pose.stride, true);
  leg(pose.stride + Math.PI, true);
  leg(pose.stride, false);
  if (p.pack) {
    c.slab([[y(24) + up, 11.5, 18], [y(26) + up, 9, 19], [y(40), 8.5, 19], [y(43), 11, 18]], PACK);
    c.slab([[y(33), 6.8, 13], [y(41), 6.8, 13]], PACK, -0.2);
    c.shift(PACK, -1, ...between([9, y(31)], [17, y(31)]));
  }
  // The chest is deeper than the waist, and a woman's more so.
  const deep = build.shoulder * 0.66;
  const chest = p.look.gender === 'female' ? 1.4 : 0.6;
  const long = p.top === 'coat' ? 56 : p.top === 'tee' ? 46 : 48;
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
  } else c.dot(SHIRT[2], ...between([front - 9, y(32)], [front, y(32)]), ...between([front - 9, y(33)], [front, y(33)]));
  c.shift(TOP, -1, ...between([18, y(long - 2)], [30, y(long - 2)]));
  if (p.pack) {
    for (let v = 25; v < 37; v++) {
      const x = Math.round(19 + Math.sin(((v - 25) / 12) * Math.PI) * 5);
      c.dot(PACK[1], [x, y(v) + (v < 28 ? up : 0)], [x + 1, y(v) + (v < 28 ? up : 0)]);
    }
  }
  head(c, p, y(0) + up, 'side');
  reach(pose.stride + Math.PI, false);
}

/** Where the fringe ends, for each pixel across the face from the left of the picture. */
const FRINGES: Record<HairShape['fringe'], readonly number[]> = {
  tousled: [15, 14, 11, 9, 10, 11, 10, 8, 8, 9, 10, 9, 8, 8, 9, 10, 12, 14, 15, 15],
  high: [12, 11, 9, 8, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 8, 9, 11, 12, 12],
  parted: [15, 13, 11, 10, 9, 8, 7, 7, 7, 7, 8, 9, 9, 10, 10, 11, 12, 13, 15, 15],
  straight: [16, 14, 11, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 11, 14, 16, 16],
  swept: [17, 15, 13, 11, 10, 9, 8, 7, 6, 6, 7, 8, 8, 9, 10, 11, 13, 15, 17, 17],
};

function head(c: Pixels, p: Person, y: number, way: 'toward' | 'away' | 'side'): void {
  const { hair } = p;
  const man = p.look.gender === 'male';
  const neck = man ? 3.5 : 2.8;
  const v = hair.volume;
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
    if (hair.back > 21) c.slab([[y + 12, 14.4 - v * 0.6, 21], [y + 18, 14 - v * 0.6, 21], [y + hair.back, 15.5, 20.5]], HAIR);
    const fringe = (FRINGES[hair.fringe][7] as number) + 0.8;
    c.oval(23.4, y + 10.5 - v * 0.3, 8.8 + v, 8.4 + v * 0.8, HAIR, (x, z) => !(x > 26 && z > y + fringe) && !(x > 22.5 && z > y + 13.5));
    if (hair.sides > 18) c.slab([[y + 9, 20, 24.5], [y + hair.sides, 20.5, 23.5]], HAIR);
    else {
      c.dot(SKIN[2], [23, y + 14], [24, y + 14], [23, y + 15], [24, y + 15], [23, y + 16]);
      c.dot(SKIN[1], [24, y + 16], [22, y + 15], [23, y + 17]);
    }
    c.shift(HAIR, 1, ...between([18, y + 5], [22, y + 3]), ...between([24, y + 3], [27, y + 4]));
    c.shift(HAIR, -1, ...between([24, y + 6], [28, y + 7]), ...between([17, y + 13], [19, y + 16]));
    return;
  }

  c.slab([[y + 20, MIDDLE - neck, MIDDLE + neck], [y + 25, MIDDLE - neck - 0.4, MIDDLE + neck + 0.4]], SKIN, 0.4);
  if (hair.tied === 'twin') for (const side of [-1, 1]) c.limb([MIDDLE + side * 10, y + 12], [MIDDLE + side * 12.5, y + 31], 2.9, 1.8, HAIR);
  const wide = 8.6 + v;
  if (way === 'toward') {
    c.dot(SKIN[2], [15, y + 13], [15, y + 14], [15, y + 15]);
    c.dot(SKIN[1], [32, y + 13], [32, y + 14], [32, y + 15], [15, y + 16]);
    const jaw = man ? 8.2 : 7.8;
    c.part((x, z) => {
      const [dx, dy] = [(x - MIDDLE) / jaw, (z - y - 13) / (z > y + 13 ? 9.2 : 9.6)];
      const out = Math.abs(dx) ** (man ? 2.4 : 2.1) + Math.abs(dy) ** (man ? 2.4 : 2.1);
      const lit = -(dx * 0.75 - 0.15) * 0.75 - dy * 0.3;
      return out > 1 ? -1 : lit > 0.42 ? 3 : lit > -0.25 ? 2 : lit > -0.68 ? 1 : 0;
    }, SKIN);
    for (const [out, d] of [[19, 1], [28, -1]] as const) {
      const at = (k: number, z: number): Spot => [out + k * d, y + z];
      c.dot(HAIR[0], at(0, 11), at(1, 10), at(2, 10), ...(man ? [at(3, 11)] : []));
      c.dot(EYE, at(0, 13), at(1, 13), at(2, 13), at(1, 14), at(1, 15), at(2, 15), ...(man ? [] : [at(-1, 13)]));
      c.dot(WHITE, at(0, 14), at(2, 14));
    }
    c.dot(SKIN[1], [24, y + 16], [24, y + 17], [23, y + 17], [23, y + 20], [24, y + 20]);
    c.dot(SKIN[0], ...between([man ? 22 : 23, y + 19], [man ? 25 : 24, y + 19]));
    const locks = FRINGES[hair.fringe];
    c.oval(MIDDLE, y + 10.8 - v * 0.3, wide, 8.8 + v * 0.8, HAIR, (x, z) => z <= y + (locks[Math.max(0, Math.min(19, Math.floor(x) - 14))] as number));
    if (hair.sides > 15) {
      for (const side of [-1, 1]) {
        const x = MIDDLE + side * (wide - 1.4);
        c.slab([[y + 11, x - 2, x + 2], [y + hair.sides, x - 1.4 + side * 0.4, x + 1.4 + side * 0.4]], HAIR, 0, hair.sides > 20);
      }
    }
    if (hair.tied === 'bun') c.oval(MIDDLE, y + 1.5, 4.4, 3.4, HAIR);
    c.shift(HAIR, 1, ...between([17, y + 6], [20, y + 3]), ...between([22, y + 3], [25, y + 3]));
    c.shift(HAIR, -1, ...between([26, y + 4], [28, y + 7]), ...between([30, y + 6], [31, y + 9]));
    return;
  }

  c.oval(MIDDLE, y + 10.8 - v * 0.3, wide, 9 + v * 0.8, HAIR);
  const nape = hair.back > 24 ? wide - 0.6 : 6.4;
  c.slab([[y + 12, MIDDLE - wide + 0.6, MIDDLE + wide - 0.6], [y + 17, MIDDLE - nape, MIDDLE + nape], [y + hair.back, MIDDLE - nape * 0.8, MIDDLE + nape * 0.8]], HAIR, 0, hair.back > 24);
  if (hair.tied === 'pony') c.limb([MIDDLE, y + 9], [MIDDLE, y + 29], 3.6, 2, HAIR);
  if (hair.tied === 'bun') c.oval(MIDDLE, y + 5, 4.6, 4.4, HAIR);
  c.shift(HAIR, 1, ...between([17, y + 6], [20, y + 3]), ...between([22, y + 3], [25, y + 3]));
  c.shift(HAIR, -1, ...between([19, y + 12], [20, y + 17]), ...between([24, y + 12], [24, y + 18]), ...between([29, y + 12], [28, y + 17]));
}
