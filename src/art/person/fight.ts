import type { WeaponShape } from '../../content/weapons.ts';
import type { Look } from '../../sim/person/look.ts';
import { fromCorner, fromFront, fromSide } from './body.ts';
import { OUTLINE, Pixels, type Spot } from './pixels.ts';
import { GLOVE, H, type Joints, NOSE, paletteOf, type Person, personOf, type Pose, type Rgb, SKIN, type Strikes, W } from './slots.ts';
import { DRAWN, drawFlash, drawWeapon } from './weapon.ts';

/**
 * The person in a fight: on their guard, a blow in three drawings, a shove and a kick in two each, struggling in
 * somebody's hands in two, and with a gun aiming, shooting and loading. What is in their hand is as long as it is beside them, so these drawings are larger than the
 * others: their feet stand in the middle at the bottom.
 */
export const FIGHT = { w: 112, h: 104 } as const;
export const [LEFT, TOP_] = [(FIGHT.w - W) / 2, FIGHT.h - H];
export const FIGHT_COLUMNS = ['ready', 'back', 'hits', 'through', 'shoves', 'shoved', 'kicks', 'kicked', 'held', 'pulls', 'aims', 'fires', 'loads'] as const;
export type FightColumn = (typeof FIGHT_COLUMNS)[number];
const ROWS = 5;

/** How they hold themselves in each drawing: right arm, left arm, where the weapon points (as an angle, like the arms), and how far they lean into it. */
interface Moment {
  right: Strikes['right'];
  left: Strikes['left'];
  points: number;
  leans: number;
  kick?: NonNullable<Strikes['kick']>;
}
const SWUNG: Readonly<Record<'ready' | 'back' | 'hits' | 'through', Moment>> = {
  ready: { right: [0.35, 1.75], left: [0.7, 1.6], points: 2.5, leans: 0.03 },
  back: { right: [2.1, 3], left: [0.6, 1.3], points: 4, leans: -0.05 },
  hits: { right: [1.5, 1.55], left: [0.1, 0.7], points: 1.72, leans: 0.1 },
  through: { right: [0.85, 0.75], left: [-0.35, 0.2], points: 0.72, leans: 0.12 },
};
const THRUST: typeof SWUNG = {
  ready: { right: [0.1, 1.45], left: [0.8, 1.7], points: 1.6, leans: 0.03 },
  back: { right: [-0.55, 1.2], left: [0.9, 1.6], points: 1.6, leans: -0.03 },
  hits: { right: [1.35, 1.5], left: [0.1, 0.8], points: 1.62, leans: 0.12 },
  through: { right: [0.8, 1.5], left: [0.4, 1.1], points: 1.62, leans: 0.07 },
};
type GunColumn = 'aims' | 'fires' | 'loads';
/** With a short one in both hands before them, and with a long one at the shoulder. */
const GUN: Readonly<Record<'short' | 'long', Readonly<Record<GunColumn, Moment>>>> = {
  short: {
    aims: { right: [1.5, 1.62], left: [1.42, 1.72], points: 1.6, leans: 0.02 },
    fires: { right: [1.62, 1.85], left: [1.55, 1.95], points: 1.95, leans: -0.03 },
    loads: { right: [0.35, 1.7], left: [0.55, 1.5], points: 2.2, leans: 0 },
  },
  long: {
    aims: { right: [0.5, 2.45], left: [1.2, 1.75], points: 1.58, leans: 0.03 },
    fires: { right: [0.35, 2.5], left: [1.15, 1.85], points: 1.72, leans: -0.05 },
    loads: { right: [0.25, 1.5], left: [0.75, 1.5], points: 2.05, leans: 0 },
  },
};
const EMPTY: Readonly<Record<Exclude<FightColumn, keyof typeof SWUNG | GunColumn>, Moment>> = {
  shoves: { right: [0.5, 2.1], left: [0.6, 2], points: 2.6, leans: -0.03 },
  shoved: { right: [1.5, 1.55], left: [1.62, 1.6], points: 2.3, leans: 0.12 },
  kicks: { right: [0.2, 1], left: [-0.3, 0.6], points: 2.6, leans: -0.06, kick: [1.15, 1.6] },
  kicked: { right: [-0.3, 0.7], left: [0.5, 1.2], points: 2.6, leans: -0.1, kick: [1, 0.15] },
  held: { right: [1.15, 2], left: [1.35, 1.7], points: 2.8, leans: -0.09 },
  pulls: { right: [1.5, 2.4], left: [0.9, 1.5], points: 3, leans: -0.02 },
};
/** What somebody is at in a fight, and how far on it is, from 0 to 1. */
export interface FightPose {
  /** `aims` is on their guard with a round in a gun. */
  is: 'ready' | 'blow' | 'shove' | 'kick' | 'held' | 'aims' | 'shoot' | 'load';
  share: number;
  /** The shot is going off. */
  fires?: boolean;
}
/** Which drawing that is. Whoever struggles is pulled to and fro, by the seconds that go by. */
export function fightColumn({ is, share, fires }: FightPose, seconds: number): FightColumn {
  if (is === 'aims' || is === 'shoot') return fires ? 'fires' : 'aims';
  if (is === 'load') return 'loads';
  if (is === 'held') return Math.floor(seconds / 0.26) % 2 === 0 ? 'held' : 'pulls';
  if (is === 'blow') return share < 0.34 ? 'back' : share < 0.55 ? 'hits' : share < 0.8 ? 'through' : 'ready';
  if (is === 'shove') return share < 0.3 ? 'shoves' : share < 0.7 ? 'shoved' : 'ready';
  if (is === 'kick') return share < 0.32 ? 'kicks' : share < 0.7 ? 'kicked' : 'ready';
  return 'ready';
}

/** Fists before them, for whoever has nothing in their hand. */
const FISTS: Moment = { right: [0.45, 2], left: [0.75, 1.95], points: 0, leans: 0.04 };

const isGun = (shape: WeaponShape): boolean => shape === 'pistol' || shape === 'rifle';
const momentOf = (col: FightColumn, shape: WeaponShape, both: boolean): Moment => {
  // Without a gun nobody aims, and is on their guard there.
  if (col === 'aims' || col === 'fires' || col === 'loads') return isGun(shape) ? GUN[shape === 'rifle' ? 'long' : 'short'][col] : momentOf('ready', shape, both);
  if (!(col in SWUNG)) return EMPTY[col as keyof typeof EMPTY];
  if (shape === 'none') return FISTS;
  const { thrust } = DRAWN[shape];
  const own = (thrust ? THRUST : SWUNG)[col as keyof typeof SWUNG];
  // With both hands on it the left one meets the shaft beside or ahead of the right.
  return both ? { ...own, left: thrust ? [own.right[0] + 0.3, own.right[1] + 0.15] : [own.right[0] - 0.16, own.right[1] - 0.14] } : own;
};

/** One drawing in palette slots, `FIGHT.w` by `FIGHT.h`. `both` is for what takes both hands. */
export function fightCell(person: Person, row: number, col: FightColumn, shape: WeaponShape, both = false, joints?: Joints): Uint8Array {
  const { right, left, points, leans, kick } = momentOf(col, shape, both);
  const strikes: Strikes = { right, left, wide: !kick, ...(kick ? { kick } : {}) };
  const pose: Pose = { stride: 0, moving: false, running: false, bob: col === 'held' || col === 'pulls' ? 4 : 3, breath: 0, strikes, ...(joints ? { joints } : {}) };
  const small = new Pixels(W, H);
  const one: Person = { ...person, weapon: null };
  const away = row === 1 || row === 4;
  if (row === 2) fromSide(small, one, pose);
  else if (row > 2) fromCorner(small, one, pose, row === 4);
  else fromFront(small, one, pose, row === 1);
  const c = new Pixels(FIGHT.w, FIGHT.h);
  const hand = strikes.hand?.at ?? [W / 2, 44];
  /** How far a row of the drawing goes that way when they lean. */
  const off = (y: number): number => Math.round(Math.max(0, 52 - y) * leans * (row === 2 ? 1 : row > 2 ? 0.75 : 0.25));
  const grip: Spot = [LEFT + hand[0] + off(hand[1]) + (strikes.hand?.way[0] ?? 0) * 2, TOP_ + hand[1] + (strikes.hand?.way[1] ?? 0) * 2];
  const [ahead, down] = [Math.sin(points), Math.cos(points)];
  const way: [number, number] = row === 2 ? [ahead, down] : row > 2 ? [ahead * 0.78, down + ahead * (away ? -0.3 : 0.3)] : [ahead * (away ? 0.22 : -0.22), down * 0.95 + ahead * (away ? -0.42 : 0.42)];
  if (joints) for (const at of Object.values(joints)) [at[0], at[1]] = [LEFT + at[0] + off(at[1]), TOP_ + at[1]];
  const isBefore = row === 2 || (away ? ahead < 0 : ahead >= 0);
  const shows = (): void => {
    drawWeapon(c, shape, grip, way);
    if (col === 'fires' && isGun(shape)) drawFlash(c, shape, grip, way);
  };
  if (!isBefore) shows();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const slot = small.slots[y * W + x] as number;
    if (slot > 0) c.dot(slot, [LEFT + x + off(y), TOP_ + y]);
  }
  if (isBefore) {
    shows();
    // The fist is around it, and a second fist grips the shaft on two-handed weapons.
    if (shape !== 'none') {
      const fist = person.gear.has('workGloves') || person.gear.has('woolGloves') ? GLOVE : SKIN;
      c.oval(grip[0], grip[1], 2.5, 2.4, fist);
      c.dot(OUTLINE, [Math.round(grip[0] - 0.5), Math.round(grip[1] + 0.6)]);
      if (both && col in SWUNG) {
        // Ahead of the first on a shaft, behind it on a handle.
        const { thrust, long } = DRAWN[shape];
        const along = thrust && long > 20 ? 6 : -3.5;
        const second: Spot = [grip[0] + way[0] * along, grip[1] + way[1] * along];
        c.oval(second[0], second[1], 2.3, 2.2, fist);
        c.dot(OUTLINE, [Math.round(second[0] - 0.5), Math.round(second[1] + 0.5)]);
      }
    }
  }
  c.outline(NOSE);
  return c.slots;
}

export interface FightSheet {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
  cell: { w: number; h: number };
  rows: ['down', 'up', 'side', 'near', 'far'];
}
export interface FightSlotSheet {
  width: number;
  height: number;
  slots: Uint8Array;
  cell: { w: number; h: number };
  rows: ['down', 'up', 'side', 'near', 'far'];
}
/** Every drawing of one person in a fight, in palette slots (1 byte per pixel). */
export function drawFightSlots(look: Look, shape: WeaponShape, both = false): FightSlotSheet {
  const person = personOf(look);
  const [width, height] = [FIGHT.w * FIGHT_COLUMNS.length, FIGHT.h * ROWS];
  const slots = new Uint8Array(width * height);
  for (let row = 0; row < ROWS; row++) for (const [col, name] of FIGHT_COLUMNS.entries()) {
    const cell = fightCell(person, row, name, shape, both);
    for (let y = 0; y < FIGHT.h; y++) slots.set(cell.subarray(y * FIGHT.w, (y + 1) * FIGHT.w), (row * FIGHT.h + y) * width + col * FIGHT.w);
  }
  return { width, height, slots, cell: FIGHT, rows: ['down', 'up', 'side', 'near', 'far'] };
}

/** Every drawing of one person in a fight, with what they hold: a row for each way they face. */
export function drawFight(look: Look, shape: WeaponShape, both = false): FightSheet {
  const palette = paletteOf(look);
  const { width, height, slots, cell, rows } = drawFightSlots(look, shape, both);
  const pixels = new Uint8ClampedArray(width * height * 4);
  const whole = new Uint32Array(pixels.buffer);
  const inks = new Uint32Array(new Uint8ClampedArray(palette.flatMap((v: Rgb, i) => [...v, i === 0 ? 0 : 255])).buffer);
  for (let i = 0; i < slots.length; i++) whole[i] = inks[slots[i] as number] as number;
  return { width, height, pixels, cell, rows };
}
