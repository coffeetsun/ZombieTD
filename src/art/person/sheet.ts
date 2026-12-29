import type { WeaponShape } from '../../content/weapons.ts';
import type { Look } from '../../sim/person/look.ts';
import { fromCorner, fromFront, fromSide } from './body.ts';
import { Pixels } from './pixels.ts';
import { H, type Joints, NOSE, paletteOf, type Person, personOf, type Pose, type Rgb, type Strikes, W } from './slots.ts';

/** Every drawing of one person: a row for each way they face, first standing, then walking, then running. */
export interface Sheet {
  width: number;
  height: number;
  /** Red, green, blue and see-through, for each pixel. */
  pixels: Uint8ClampedArray;
  cell: { w: 48; h: 72 };
  /** Toward the camera, away from it, to the right, and to the right half toward it and half away. To the left they are turned over. */
  rows: ['down', 'up', 'side', 'near', 'far'];
  idle: 2;
  walk: 6;
  run: 6;
}

const ROWS: Sheet['rows'] = ['down', 'up', 'side', 'near', 'far'];
const [IDLE, WALK, RUN] = [2, 6, 6] as const;

/** How far somebody who is worn out hangs down, in pixels, and how far they lean over their feet. */
const [HANGS, STOOPS] = [4, 0.1];

/** One drawing in palette slots. */
function cellOf(person: Person, row: number, col: number, worn = false, joints?: Joints): Uint8Array {
  const cell = new Pixels(W, H);
  const moving = col >= IDLE;
  const running = col >= IDLE + WALK;
  const frame = running ? col - IDLE - WALK : col - IDLE;
  const stride = moving ? ((frame + 0.5) / WALK) * Math.PI * 2 : 0;
  const high = moving && Math.abs(Math.sin(stride)) > 0.8;
  const pose: Pose = { stride, moving, running, bob: 2 + (high ? 1 : 0) + (worn ? HANGS : 0), breath: col === 1 ? 1 : 0, ...(joints ? { joints } : {}) };
  if (row === 2) fromSide(cell, person, pose);
  else if (row > 2) fromCorner(cell, person, pose, row === 4);
  else fromFront(cell, person, pose, row === 1);
  if (running && row > 1) lean(cell, row === 2 ? 0.09 : 0.055, joints);
  if (worn) hang(cell, joints);
  if (worn && row > 1) lean(cell, row === 2 ? STOOPS : STOOPS * 0.6, joints, 40);
  cell.outline(NOSE);
  return cell.slots;
}

/** The columns of somebody who crouches: standing still, and four of walking. The rows are those of the sheet. */
export const CROUCHED = { still: 1, walk: 4 } as const;
/** How far their body is lowered, in pixels: their head is then at the height of a table with something on it. */
const LOWERED = 15;

/** One drawing of somebody low on bent knees. */
function crouchedCell(person: Person, row: number, col: number, joints?: Joints): Uint8Array {
  const cell = new Pixels(W, H);
  const moving = col >= CROUCHED.still;
  const stride = moving ? ((col - CROUCHED.still) / CROUCHED.walk) * Math.PI * 2 : 0;
  const pose: Pose = { stride, moving, running: false, crouched: true, bob: LOWERED + (moving && col % 2 === 0 ? -1 : 0), breath: 0, ...(joints ? { joints } : {}) };
  if (row === 2) fromSide(cell, person, pose);
  else if (row > 2) fromCorner(cell, person, pose, row === 4);
  else fromFront(cell, person, pose, row === 1);
  if (row > 1) lean(cell, row === 2 ? 0.16 : 0.1, joints, 60);
  cell.outline(NOSE);
  return cell.slots;
}

/** The columns of somebody on two wheels: feet still, six of going round, and with their feet on a board or on pegs. The rows are those of the sheet. */
export const RIDING = { still: 1, round: 6, sits: 7 } as const;
/** One drawing of somebody who rides. */
function ridingCell(person: Person, row: number, col: number, joints?: Joints): Uint8Array {
  const cell = new Pixels(W, H);
  const sits = col === RIDING.sits;
  const round = !sits && col >= RIDING.still;
  const stride = sits ? 0 : round ? ((col - RIDING.still) / RIDING.round) * Math.PI * 2 + 0.5 : Math.PI / 2;
  const pose: Pose = { stride, moving: round, running: false, rides: sits ? 'sits' : 'pedals', bob: 2, breath: 0, ...(joints ? { joints } : {}) };
  if (row === 2) fromSide(cell, person, pose);
  else if (row > 2) fromCorner(cell, person, pose, row === 4);
  else fromFront(cell, person, pose, row === 1);
  if (row > 1 && !sits) lean(cell, row === 2 ? 0.14 : 0.08, joints, 46);
  cell.outline(NOSE);
  return cell.slots;
}
/** Every drawing of one person on two wheels, in palette slots. Nothing is in their hands but the bars. */
export const drawRidingSlots = (look: Look): SlotSheet => laySlots(look, RIDING.still + RIDING.round + 1, ridingCell);
/** The drawing of somebody who sits in a car, as large as every other, and the row that the top of their head is in. */
export const SEATED = { w: W, h: H, head: 2 } as const;
/** Somebody in the seat of a car or a train with their hands before them, seen as this row shows them. */
export function drawSeatedSlots(look: Look, row: number): { slots: Uint8Array; joints: Joints } {
  const joints: Joints = {};
  return { slots: ridingCell(personOf(look), row, RIDING.sits, joints), joints };
}
/** The columns of somebody on a ladder or a rope: one hand over the other, and one foot. After them one who goes over a sill or a fence. */
export const CLIMBS = 2;
export const OVER = CLIMBS;
/** One drawing of somebody who climbs. The arm that reaches up is on the side of the leg that hangs down. */
function climbingCell(person: Person, row: number, col: number, joints?: Joints): Uint8Array {
  if (col === OVER) return overCell(person, row, joints);
  const cell = new Pixels(W, H);
  const [high, low] = [[2.55, 2.95], [1.75, 2.75]] as const;
  const strikes: Strikes = col === 0 ? { right: high, left: low } : { right: low, left: high };
  const pose: Pose = { stride: col === 0 ? Math.PI / 2 : (Math.PI * 3) / 2, moving: true, running: row < 2, bob: 3, breath: 0, strikes, ...(joints ? { joints } : {}) };
  const one: Person = { ...person, weapon: null };
  if (row === 2) fromSide(cell, one, pose);
  else if (row > 2) fromCorner(cell, one, pose, row === 4);
  else fromFront(cell, one, pose, row === 1);
  cell.outline(NOSE);
  return cell.slots;
}
/** Both hands on the sill before them, one knee over it, and low, because of what is over their head. */
function overCell(person: Person, row: number, joints?: Joints): Uint8Array {
  const cell = new Pixels(W, H);
  const strikes: Strikes = { right: [0.85, 0.55], left: [0.62, 0.35], kick: [1.3, 0.1] };
  const pose: Pose = { stride: 0, moving: false, running: false, crouched: row < 2, bob: row < 2 ? LOWERED - 4 : 4, breath: 0, strikes, ...(joints ? { joints } : {}) };
  const one: Person = { ...person, weapon: null };
  if (row === 2) fromSide(cell, one, pose);
  else if (row > 2) fromCorner(cell, one, pose, row === 4);
  else fromFront(cell, one, pose, row === 1);
  if (row > 1) lean(cell, row === 2 ? 0.26 : 0.16, joints, 52);
  cell.outline(NOSE);
  return cell.slots;
}
/** Every drawing of one person who climbs, in palette slots. */
export const drawClimbingSlots = (look: Look): SlotSheet => laySlots(look, CLIMBS + 1, climbingCell);

/** Every drawing of one person who crouches, in palette slots (1 byte per pixel). */
export function drawCrouchedSlots(look: Look, weapon: WeaponShape | null = null): SlotSheet {
  return laySlots(look, CROUCHED.still + CROUCHED.walk, crouchedCell, weapon);
}

/** Every drawing of one person who crouches. */
export function drawCrouched(look: Look, weapon: WeaponShape | null = null): Pick<Sheet, 'width' | 'height' | 'pixels' | 'cell' | 'rows'> {
  return lay(look, CROUCHED.still + CROUCHED.walk, crouchedCell, weapon);
}

/** Their head sinks between their shoulders: everything down to the neck comes so many pixels lower. */
function hang(c: Pixels, joints?: Joints, neck = 29, by = 2): void {
  for (const at of Object.values(joints ?? {})) if (at[1] < neck) at[1] += by;
  for (let y = neck; y >= 0; y--) for (let x = 0; x < W; x++) {
    const above = y >= by ? (c.slots[(y - by) * W + x] as number) : 0;
    if (above > 0 || y < neck - 4) c.slots[y * W + x] = above;
  }
}

/** A runner leans into the way they go. */
function lean(c: Pixels, share: number, joints?: Joints, from = 50): void {
  for (const at of Object.values(joints ?? {})) at[0] += Math.round(Math.max(0, from - at[1]) * share);
  for (let y = 0; y < from; y++) {
    const by = Math.round((from - y) * share);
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

/** Palette-indexed sheet (1 byte per pixel) for compact R8 GPU textures. */
export interface SlotSheet {
  width: number;
  height: number;
  slots: Uint8Array;
  cell: { w: 48; h: 72 };
  rows: Sheet['rows'];
}

/** A 64-entry RGBA8 palette row for a living person's slot textures (256 bytes). */
export const PERSON_INKS = 64;
export function paletteInks(look: Look): Uint8Array {
  const palette = paletteOf(look);
  const out = new Uint8Array(PERSON_INKS * 4);
  for (let i = 1; i < palette.length && i < PERSON_INKS; i++) {
    const [r, g, b] = palette[i] as Rgb;
    out.set([r, g, b, 255], i * 4);
  }
  return out;
}

/** Palette-indexed sheet of one person, with `worn` and optional held weapon. */
export function drawSheetSlots(look: Look, worn = false, weapon: WeaponShape | null = null): SlotSheet & Pick<Sheet, 'idle' | 'walk' | 'run'> {
  return { ...laySlots(look, IDLE + WALK + RUN, (person, row, col) => cellOf(person, row, col, worn), weapon), idle: IDLE, walk: WALK, run: RUN };
}

/** With `worn` of somebody who can hardly go on, and with what they have in their hand to fight with. */
export function drawSheet(look: Look, worn = false, weapon: WeaponShape | null = null): Sheet {
  return { ...lay(look, IDLE + WALK + RUN, (person, row, col) => cellOf(person, row, col, worn), weapon), idle: IDLE, walk: WALK, run: RUN };
}

function laySlots(look: Look, cols: number, draw: (person: Person, row: number, col: number) => Uint8Array, weapon: WeaponShape | null = null): SlotSheet {
  const person: Person = { ...personOf(look), weapon };
  const width = W * cols;
  const height = H * ROWS.length;
  const slots = new Uint8Array(width * height);
  for (let row = 0; row < ROWS.length; row++) {
    for (let col = 0; col < cols; col++) {
      const cell = draw(person, row, col);
      for (let y = 0; y < H; y++) slots.set(cell.subarray(y * W, (y + 1) * W), (row * H + y) * width + col * W);
    }
  }
  return { width, height, slots, cell: { w: W, h: H }, rows: ROWS };
}

/** So many columns of drawings of one person beside each other, a row for each way they face. */
function lay(look: Look, cols: number, draw: (person: Person, row: number, col: number) => Uint8Array, weapon: WeaponShape | null = null): Pick<Sheet, 'width' | 'height' | 'pixels' | 'cell' | 'rows'> {
  const palette = paletteOf(look);
  const { width, height, slots, cell, rows } = laySlots(look, cols, draw, weapon);
  const pixels = new Uint8ClampedArray(width * height * 4);
  // Each pixel is written as one number, which is many times quicker than four.
  const whole = new Uint32Array(pixels.buffer);
  const inks = new Uint32Array(new Uint8ClampedArray(palette.flatMap((c, i) => [...c, i === 0 ? 0 : 255])).buffer);
  for (let i = 0; i < slots.length; i++) whole[i] = inks[slots[i] as number] as number;
  return { width, height, pixels, cell, rows };
}

/** Where the parts of their body are in one drawing of the sheet, or of the one for somebody who crouches. */
export function jointsOf(look: Look, row: number, col: number, how: 'stands' | 'worn' | 'crouches' | 'rides' | 'climbs'): Joints {
  const joints: Joints = {};
  if (how === 'climbs') climbingCell(personOf(look), row, col, joints);
  else if (how === 'crouches') crouchedCell(personOf(look), row, col, joints);
  else if (how === 'rides') ridingCell(personOf(look), row, col, joints);
  else cellOf(personOf(look), row, col, how === 'worn', joints);
  return joints;
}
