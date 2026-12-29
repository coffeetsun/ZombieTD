import type { Rng } from '../../core/rng.ts';
import { createRng } from '../../core/rng.ts';
import type { Steps } from '../../core/steps.ts';
import type { Look } from '../../sim/person/look.ts';
import { fromCorner, fromFront, fromSide, HANGS } from './body.ts';
import { OUTLINE, Pixels, type Ramp } from './pixels.ts';
import { H, HAIR, LEGS, MIDDLE, NOSE, paletteOf, type Person, personOf, type Pose, type Rgb, SHOE, SKIN, TOP, type Turned, W } from './slots.ts';

/**
 * Those who turned: the pixel people of part 1, stooped, with a head that hangs, dragging a leg. A figure is drawn once
 * in palette slots, and everybody who has it wears their own colours over it. What happened to them is in slots of its
 * own as well (`HURTS`): in one the stain on the chest is blood, in the next dirt, and in a third there is none.
 */

/**
 * The columns of a figure: standing, walking, and reaching, which is also how they beat on a door and how they hold
 * somebody. Then what a fight does: drawn back to lurch, reeling from a blow, and lying, of which there are only two
 * drawings, on the back (the first row) and on the face (the second).
 */
export const [STANDS, WALKS, REACHES, WINDS, REELS, LIES] = [1, 4, 2, 1, 1, 1] as const;
export const COLUMNS = STANDS + WALKS + REACHES + WINDS + REELS + LIES;
export const [WIND, REEL, LIE] = [STANDS + WALKS + REACHES, STANDS + WALKS + REACHES + WINDS, STANDS + WALKS + REACHES + WINDS + REELS] as const;
/** The rows are those of the person's sheet: toward the camera, away, to the side, half toward and half away. */
export const ROWS = 5;
export const FIGURE = { width: COLUMNS * W, height: ROWS * H } as const;

/** What may be seen on them, and what is under it when it is not there. Four slots each, from dark to light. */
export const HURTS = ['mouth', 'neck', 'chest', 'side', 'back', 'hands', 'knee', 'hem', 'shoe', 'hair', 'sleeve'] as const;
export type Hurt = (typeof HURTS)[number];
const UNDER: Readonly<Record<Hurt, Ramp>> = { mouth: SKIN, neck: SKIN, chest: TOP, side: TOP, back: TOP, hands: SKIN, knee: LEGS, hem: LEGS, shoe: SHOE, hair: HAIR, sleeve: TOP };
/** Slots up to here are the living's. */
const FIRST = 64;
/** The dark around their eyes. */
const SOCKET = FIRST;
const slotOf = (hurt: Hurt): number => FIRST + 4 + HURTS.indexOf(hurt) * 4;
export const INKS = 128;

/** A patch with a ragged edge around a middle: how far in a spot is, below 0 outside. */
type Patch = (x: number, y: number) => number;
function ragged(rng: Rng, cx: number, cy: number, rx: number, ry: number): Patch {
  const waves = [2, 3, 5].map((n) => ({ n, by: (0.28 / Math.sqrt(n)) * (0.5 + rng.next()), at: rng.next() * Math.PI * 2 }));
  return (x, y) => {
    const [dx, dy] = [(x - cx) / rx, (y - cy) / ry];
    const a = Math.atan2(dy, dx);
    return 1 + waves.reduce((s, w) => s + w.by * Math.sin(a * w.n + w.at), 0) - Math.hypot(dx, dy);
  };
}

/** Turns what is of one material within a patch into the slots of a hurt, as light as it was. */
function lay(c: Pixels, hurt: Hurt, patch: Patch, [x0, y0, x1, y1]: readonly [number, number, number, number], of: Ramp = UNDER[hurt]): void {
  const first = slotOf(hurt);
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) {
      const tone = of.indexOf(c.slots[y * W + x] as number);
      if (tone >= 0 && patch(x + 0.5, y + 0.5) > 0) c.slots[y * W + x] = first + tone;
    }
  }
}

/** Where a face is, by the way they look: the middles of its eyes and its mouth, in pixels from the top of the head. */
const FACES = {
  0: { eyes: [19.5, 28.5], mouth: 24, neck: 27 },
  2: { eyes: [29.5], mouth: 30, neck: 25 },
  3: { eyes: [22.5, 29.5], mouth: 27, neck: 21 },
} as const;

/** One drawing of a figure in palette slots. */
export function turnedCell(look: Look, row: number, col: number): Uint8Array {
  return cellOf(personOf(look), createRng(look.build * 977 + look.hair * 131 + look.top * 17 + look.bottom * 5 + (look.gender === 'male' ? 1 : 0)), row, col);
}

function cellOf(person: Person, rng: Rng, row: number, col: number): Uint8Array {
  const c = new Pixels(W, H);
  const walks = col >= STANDS && col < STANDS + WALKS;
  const reaches = col >= STANDS + WALKS && col < WIND;
  const [winds, reels, lies] = [col === WIND, col === REEL, col === LIE];
  if (lies && row > 1) return c.slots;
  const stride = walks ? ((col - STANDS) / WALKS) * Math.PI * 2 : 0;
  // One arm is always half up. At a door they strike with one after the other.
  const arms: Turned['arms'] = reaches ? (col === STANDS + WALKS ? [1.02, 0.82] : [0.72, 1.06]) : walks ? [0.58 + 0.08 * Math.sin(stride), 0.12 - 0.06 * Math.sin(stride)] : winds ? [1.72, 1.5] : reels ? [0.42, 0.7] : [0.1, 0.02];
  const turned: Turned = { arms, hands: [], ...(lies ? { flung: true } : {}) };
  const pose: Pose = { stride, moving: walks, running: false, bob: 3 + (walks && Math.sin(stride) < -0.5 ? 1 : 0) + (reels ? 1 : winds ? -1 : lies ? -2 : 0), breath: 0, turned };
  if (row === 2) fromSide(c, person, pose);
  else if (row > 2) fromCorner(c, person, pose, row === 4);
  else fromFront(c, person, pose, row === 1);
  mark(c, rng, row, pose.bob, turned.hands);
  if (winds || reels) reel(c, row, reels ? 1 : 0.55);
  else if (!lies) stoop(c, row, reaches);
  c.outline(NOSE);
  return c.slots;
}

/** Everything that may be on them, in slots of its own. */
function mark(c: Pixels, rng: Rng, row: number, bob: number, hands: readonly [number, number][]): void {
  const top = bob + HANGS;
  const face = FACES[row as keyof typeof FACES];
  const side = row === 2;
  if (face) {
    for (const x of face.eyes) {
      const at = (dx: number, dy: number): void => {
        const [px, py] = [Math.round(x + dx - 0.5), Math.round(top + dy)];
        const tone = SKIN.indexOf(c.get(px, py));
        if (tone >= 0) c.dot(SOCKET + Math.min(1, tone >> 1), [px, py]);
      };
      for (const dx of [-2, -1, 0, 1, 2]) for (const dy of [12, 13, 14, 15, 16]) if (Math.abs(dx) < 2 || (dy > 12 && dy < 16)) at(dx, dy);
      for (const dx of [-1, 0, 1]) at(dx, 17);
    }
    // From the mouth down the chin.
    const m = ragged(rng.fork('mouth'), face.mouth, top + 20.5, side ? 3.4 : 4.4, 3.4);
    lay(c, 'mouth', m, [12, top + 16, 36, top + 25]);
    // The lips themselves are dark, whoever they were.
    c.dot(OUTLINE, [Math.round(face.mouth) - 1, Math.round(top + 19)], [Math.round(face.mouth), Math.round(top + 19)], ...(side ? [] : [[Math.round(face.mouth) + 1, Math.round(top + 19)] as const]));
    lay(c, 'neck', ragged(rng.fork('neck'), face.neck, top + 23.5, 4, 3.2), [14, top + 20, 36, top + 29]);
  }
  const front = row === 0 || row === 3;
  const shoulders = bob + 24;
  if (front) lay(c, 'chest', ragged(rng.fork('chest'), row === 3 ? 27 : 23, shoulders + 8, 7.2, 7), [10, shoulders, 38, shoulders + 20]);
  if (side) lay(c, 'chest', ragged(rng.fork('chest'), 31, shoulders + 8, 5, 7), [24, shoulders, 38, shoulders + 20]);
  // On their right, low on the ribs: to the left as they come, and to the right as they go.
  if (row !== 4) lay(c, 'side', ragged(rng.fork('side'), row === 0 ? 17 : row === 1 ? 31 : row === 2 ? 23 : 17, shoulders + 16, 3.4, 4.6), [8, shoulders + 8, 40, shoulders + 26]);
  if (row === 1 || row === 4) lay(c, 'back', ragged(rng.fork('back'), row === 1 ? 21 : 20, shoulders + 7, 6.4, 6.4), [8, shoulders, 40, shoulders + 18]);
  lay(c, 'hair', ragged(rng.fork('hair'), row === 0 ? 29 : row === 1 ? 19 : row === 2 ? 20 : 22, top + 5, 4.2, 4), [10, top, 40, top + 14]);
  for (const [x, y] of hands) {
    lay(c, 'hands', (px, py) => 5.2 - Math.hypot(px - x, py - y), [x - 6, y - 6, x + 6, y + 6]);
    lay(c, 'sleeve', ragged(rng.fork('sleeve'), x - 1, y - 4, 4, 4.4), [x - 7, y - 10, x + 5, y + 2]);
  }
  const leg = row === 0 ? MIDDLE - 5 : row === 1 ? MIDDLE + 5 : MIDDLE;
  lay(c, 'knee', ragged(rng.fork('knee'), leg, 57, 3.6, 4.2), [leg - 7, 50, leg + 9, 64]);
  lay(c, 'hem', (x, y) => y - 59.5 - Math.sin(x * 1.7) * 1.2, [6, 57, 44, 70]);
  // The shoe of the leg that steps.
  if (row === 0 || row === 1) lay(c, 'shoe', (x) => (row === 0 ? MIDDLE - x : x - MIDDLE), [6, 60, 42, H]);
}

/** The whole upper body goes back over the heels: before a lurch a little, from a blow by a lot. */
function reel(c: Pixels, row: number, by: number): void {
  const before = c.slots.slice();
  // Seen from in front it goes to one side.
  let share = (row === 2 ? -0.2 : row > 2 ? -0.14 : row === 0 ? -0.1 : 0.1) * by;
  let forward = row > 1 ? 3.5 * by : 0;
  const offAt = (y: number): number => Math.round(Math.max(0, 58 - y) * share + forward * Math.min(1, Math.max(0, 70 - y) / 14));
  // Whoever is broad or holds an arm far out does not go so far: nothing may be cut off, nor the line around them.
  const isOut = (from: number, to: number): boolean => before.some((s, i) => {
    const x = (i % W) + offAt(Math.floor(i / W));
    return s > 0 && (x < from || x > to);
  });
  while (forward > 0 && isOut(-W, W - 2)) forward -= 0.5;
  for (let n = 9; n >= 0 && isOut(1, W - 2); n--) share *= n === 0 ? 0 : 0.8;
  for (let y = 0; y < H; y++) {
    const off = offAt(y);
    for (let x = 0; x < W; x++) c.slots[y * W + x] = x - off >= 0 && x - off < W ? (before[y * W + x - off] as number) : 0;
  }
}

/** The whole upper body hangs forward, and seen from in front the head falls to one side. */
function stoop(c: Pixels, row: number, reaches: boolean): void {
  const before = c.slots.slice();
  const shift = (y: number): number => {
    if (row === 0 || row === 1) return y < 26 ? ((26 - y) * 0.15 + 0.4) * (row === 0 ? 1 : -1) : 0;
    const share = (row === 2 ? 0.15 : 0.1) * (reaches ? 1.15 : 1);
    const back = row === 2 ? 2.6 : row === 4 ? 2.8 : 1.6;
    // With both arms out they stand a little back in the picture, or their hands would be cut off.
    return (y < 50 ? (50 - y) * share - (y < 27 ? (27 - y) * 0.04 : 0) - back : (-back * Math.max(0, 66 - y)) / 16) - (reaches ? (row === 2 ? 4 : 3) : 0);
  };
  for (let y = 0; y < H; y++) {
    const by = Math.round(shift(y));
    for (let x = 0; x < W; x++) c.slots[y * W + x] = x - by >= 0 && x - by < W ? (before[y * W + x - by] as number) : 0;
  }
}

/** All drawings of a figure in one, as wide and high as `FIGURE`, one drawing a step. */
export function* figureSteps(look: Look, into: Uint8Array = new Uint8Array(FIGURE.width * FIGURE.height)): Steps<Uint8Array> {
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLUMNS; col++) {
      const cell = turnedCell(look, row, col);
      for (let y = 0; y < H; y++) into.set(cell.subarray(y * W, (y + 1) * W), (row * H + y) * FIGURE.width + col * W);
      yield { done: row * COLUMNS + col + 1, total: ROWS * COLUMNS };
    }
  }
  return into;
}

// What they are painted with.

const mixed = (a: Rgb, b: Rgb, share: number): Rgb => a.map((v, i) => Math.round(v + ((b[i] as number) - v) * share)) as Rgb;
const dulled = (c: Rgb, share: number): Rgb => {
  const grey = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
  return mixed(c, [grey, grey, grey], share);
};
/** Dead skin, dust, and what has dried: from dark to light. */
const [ASH, DUST]: [Rgb, Rgb] = [[142, 152, 134], [96, 86, 70]];
const [BLOOD, OLD_BLOOD, DIRT, FLESH]: [Rgb[], Rgb[], Rgb[], Rgb[]] = [
  [[52, 10, 14], [84, 16, 18], [116, 24, 24], [140, 38, 32]],
  [[38, 16, 16], [58, 24, 20], [78, 34, 26], [96, 48, 36]],
  [[42, 36, 28], [62, 54, 42], [84, 74, 58], [104, 94, 76]],
  [[60, 12, 16], [104, 26, 28], [134, 44, 40], [168, 84, 72]],
];
/** How often each of them is seen on somebody, and as what. The rest have nothing there. */
type Cover = 'blood' | 'old' | 'dirt' | 'flesh' | 'skin' | 'dark';
const LOOKS_LIKE: Readonly<Record<Hurt, readonly (readonly [share: number, as: Cover])[]>> = {
  mouth: [[0.5, 'old'], [0.24, 'blood']],
  neck: [[0.2, 'flesh'], [0.12, 'old']],
  chest: [[0.3, 'old'], [0.14, 'blood'], [0.22, 'dirt']],
  side: [[0.24, 'skin'], [0.12, 'dark'], [0.12, 'old']],
  back: [[0.2, 'old'], [0.26, 'dirt'], [0.12, 'skin']],
  hands: [[0.34, 'old'], [0.16, 'blood'], [0.2, 'dirt']],
  knee: [[0.26, 'skin'], [0.26, 'dirt'], [0.1, 'old']],
  hem: [[0.6, 'dirt'], [0.08, 'old']],
  shoe: [[0.14, 'skin'], [0.3, 'dirt']],
  hair: [[0.12, 'old'], [0.08, 'blood']],
  sleeve: [[0.16, 'skin'], [0.2, 'old'], [0.14, 'dark']],
};
/** Of all the turned, those who were bitten where it shows least: they are only pale. */
const SPARED = 0.12;

/** What blows leave on somebody: a stain where they were struck, more once it was much, and the same gone dark on the dead. */
const STRUCK: readonly (readonly Hurt[])[] = [[], ['chest', 'back', 'side', 'sleeve'], ['chest', 'back', 'side', 'sleeve', 'hair', 'neck'], ['chest', 'back', 'side', 'sleeve', 'hair', 'neck']];
const DEAD = 3;
/** Fresh blood from a blow, brighter and deeper than dried stains so a new hit always reads. */
const FRESH_BLOOD: Rgb[] = [[64, 8, 12], [108, 14, 16], [148, 22, 22], [176, 36, 30]];

/** The colours of one of them, by palette slot: their own look gone grey, and what happened to them by `who`. `struck` says how badly they were beaten since: 0, 1 or 2, and 3 for the dead. */
export function turnedInks(look: Look, who: Rng, struck = 0): Uint8Array {
  const out = new Uint8Array(INKS * 4);
  const put = (slot: number, [r, g, b]: Rgb): void => out.set([r, g, b, 255], slot * 4);
  const own = paletteOf(look);
  const pale = 0.42 + who.next() * 0.2;
  const dusty = 0.1 + who.next() * 0.16;
  const inks = own.map((c, slot): Rgb => {
    if (SKIN.includes(slot) || slot === NOSE) return mixed(dulled(c, 0.45), slot === SKIN[0] ? [58, 56, 58] : slot === SKIN[1] ? [98, 104, 96] : ASH, pale);
    if (slot >= HAIR[0] && slot <= HAIR[3]) return mixed(dulled(c, 0.3), DUST, 0.16);
    return slot > 1 ? mixed(dulled(c, 0.22), DUST, dusty) : c;
  });
  // Eyes that have clouded over.
  inks[29] = mixed(inks[29] as Rgb, [206, 200, 168], 0.6);
  inks[47] = [188, 192, 170];
  inks[48] = [54, 26, 28];
  inks.forEach((c, slot) => slot > 0 && put(slot, c));
  put(SOCKET, mixed(inks[SKIN[0]] as Rgb, [40, 26, 36], 0.55));
  put(SOCKET + 1, mixed(inks[SKIN[1]] as Rgb, [66, 46, 58], 0.5));
  const spared = who.next() < SPARED;
  const hitSlots = STRUCK[Math.min(STRUCK.length - 1, Math.max(0, struck))] ?? [];
  for (const hurt of HURTS) {
    const under = UNDER[hurt];
    let luck = who.next();
    const cover = hitSlots.includes(hurt) ? (struck >= DEAD ? 'blood' : 'fresh') : spared ? null : (LOOKS_LIKE[hurt].find(([share]) => (luck -= share) < 0)?.[1] ?? null);
    for (let tone = 0; tone < 4; tone++) {
      const clean = inks[under[tone] as number] as Rgb;
      const at = (ramp: Rgb[], thick: number): Rgb => mixed(clean, ramp[tone] as Rgb, thick);
      put(slotOf(hurt) + tone, cover === null ? clean : cover === 'fresh' ? at(FRESH_BLOOD, 0.94) : cover === 'blood' ? at(BLOOD, 0.9) : cover === 'old' ? at(OLD_BLOOD, 0.78) : cover === 'dirt' ? at(DIRT, 0.62) : cover === 'flesh' ? (FLESH[tone] as Rgb) : cover === 'skin' ? (inks[SKIN[Math.max(0, tone - 1)] as number] as Rgb) : mixed(clean, [24, 18, 24], 0.72));
    }
  }
  return out;
}

/** One drawing by itself in the colours of somebody, for sheets to look at. */
export function drawTurned(look: Look, who: Rng, row: number, col: number, struck = 0): Uint8ClampedArray<ArrayBuffer> {
  const [inks, pixels] = [turnedInks(look, who, struck), new Uint8ClampedArray(W * H * 4)];
  turnedCell(look, row, col).forEach((slot, i) => slot > 0 && pixels.set(inks.subarray(slot * 4, slot * 4 + 4), i * 4));
  return pixels;
}
