import type { WeaponShape } from '../../content/weapons.ts';
import type { Place } from '../../content/wounds.ts';
import type { Look } from '../../sim/person/look.ts';
import { fromCorner, fromFront, fromSide } from './body.ts';
import { Pixels } from './pixels.ts';
import { H, NOSE, paletteOf, type Person, personOf, type Pose, type Rgb, W } from './slots.ts';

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
function cellOf(person: Person, row: number, col: number, worn = false): Uint8Array {
  const cell = new Pixels(W, H);
  const moving = col >= IDLE;
  const running = col >= IDLE + WALK;
  const frame = running ? col - IDLE - WALK : col - IDLE;
  const stride = moving ? ((frame + 0.5) / WALK) * Math.PI * 2 : 0;
  const high = moving && Math.abs(Math.sin(stride)) > 0.8;
  const pose: Pose = { stride, moving, running, bob: 2 + (high ? 1 : 0) + (worn ? HANGS : 0), breath: col === 1 ? 1 : 0 };
  if (row === 2) fromSide(cell, person, pose);
  else if (row > 2) fromCorner(cell, person, pose, row === 4);
  else fromFront(cell, person, pose, row === 1);
  if (running && row > 1) lean(cell, row === 2 ? 0.09 : 0.055);
  if (worn) hang(cell);
  if (worn && row > 1) lean(cell, row === 2 ? STOOPS : STOOPS * 0.6, 40);
  cell.outline(NOSE);
  return cell.slots;
}

/** The columns of somebody who crouches: standing still, and four of walking. The rows are those of the sheet. */
export const CROUCHED = { still: 1, walk: 4 } as const;
/** How far their body is lowered, in pixels: their head is then at the height of a table with something on it. */
const LOWERED = 15;

/** One drawing of somebody low on bent knees. */
function crouchedCell(person: Person, row: number, col: number): Uint8Array {
  const cell = new Pixels(W, H);
  const moving = col >= CROUCHED.still;
  const stride = moving ? ((col - CROUCHED.still) / CROUCHED.walk) * Math.PI * 2 : 0;
  const pose: Pose = { stride, moving, running: false, crouched: true, bob: LOWERED + (moving && col % 2 === 0 ? -1 : 0), breath: 0 };
  if (row === 2) fromSide(cell, person, pose);
  else if (row > 2) fromCorner(cell, person, pose, row === 4);
  else fromFront(cell, person, pose, row === 1);
  if (row > 1) lean(cell, row === 2 ? 0.16 : 0.1, 60);
  cell.outline(NOSE);
  return cell.slots;
}

/** Every drawing of one person who crouches, in palette slots (1 byte per pixel). */
export function drawCrouchedSlots(look: Look, weapon: WeaponShape | null = null): SlotSheet {
  return laySlots(look, CROUCHED.still + CROUCHED.walk, crouchedCell, weapon);
}

/** Every drawing of one person who crouches. */
export function drawCrouched(look: Look, weapon: WeaponShape | null = null): Pick<Sheet, 'width' | 'height' | 'pixels' | 'cell' | 'rows'> {
  return lay(look, CROUCHED.still + CROUCHED.walk, crouchedCell, weapon);
}

/** Their head sinks between their shoulders: everything down to the neck comes so many pixels lower. */
function hang(c: Pixels, neck = 29, by = 2): void {
  for (let y = neck; y >= 0; y--) for (let x = 0; x < W; x++) {
    const above = y >= by ? (c.slots[(y - by) * W + x] as number) : 0;
    if (above > 0 || y < neck - 4) c.slots[y * W + x] = above;
  }
}

/** A runner leans into the way they go. */
function lean(c: Pixels, share: number, from = 50): void {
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

/** A visible wound or bandage on one part of the person, drawn as a lightweight overlay. */
export interface WoundMark {
  place: Place;
  bound: boolean;
}

/** Pixel coordinates `[x, y, w, h]` of each wound place on a 48x72 cell, for each of the 5 rows (`down`, `up`, `side`, `near`, `far`). */
const WOUND_AT: Readonly<Record<Place, readonly (readonly [number, number, number, number] | null)[]>> = {
  head: [[21, 10, 6, 3], [21, 10, 6, 3], [22, 10, 6, 3], [22, 10, 6, 3], [20, 10, 6, 3]],
  chest: [[20, 29, 8, 4], [20, 29, 8, 4], [23, 29, 5, 4], [22, 29, 7, 4], [19, 29, 7, 4]],
  belly: [[20, 38, 8, 4], [20, 38, 8, 4], [23, 38, 5, 4], [22, 38, 7, 4], [19, 38, 7, 4]],
  'arm-left': [[31, 32, 4, 4], [13, 32, 4, 4], [21, 32, 4, 4], [29, 32, 4, 4], [15, 32, 4, 4]],
  'arm-right': [[13, 32, 4, 4], [31, 32, 4, 4], [24, 32, 4, 4], [17, 32, 4, 4], [29, 32, 4, 4]],
  'hand-left': [[32, 41, 4, 3], [12, 41, 4, 3], [22, 41, 4, 3], [30, 41, 4, 3], [14, 41, 4, 3]],
  'hand-right': [[12, 41, 4, 3], [32, 41, 4, 3], [26, 41, 4, 3], [16, 41, 4, 3], [30, 41, 4, 3]],
  'leg-left': [[26, 53, 5, 4], [17, 53, 5, 4], [22, 53, 5, 4], [25, 53, 5, 4], [19, 53, 5, 4]],
  'leg-right': [[17, 53, 5, 4], [26, 53, 5, 4], [24, 53, 5, 4], [20, 53, 5, 4], [25, 53, 5, 4]],
  'foot-left': [[26, 65, 5, 3], [17, 65, 5, 3], [23, 65, 5, 3], [26, 65, 5, 3], [19, 65, 5, 3]],
  'foot-right': [[17, 65, 5, 3], [26, 65, 5, 3], [24, 65, 5, 3], [19, 65, 5, 3], [26, 65, 5, 3]],
};

/** Draws a 1-column, 5-row transparent overlay sheet (48x360) of wounds and bandages so the base sheet is never rebuilt. */
export function drawWoundsOverlay(marks: readonly WoundMark[]): Pick<Sheet, 'width' | 'height' | 'pixels' | 'cell' | 'rows'> {
  const width = W;
  const height = H * ROWS.length;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const put = (row: number, x: number, y: number, r: number, g: number, b: number, a = 255): void => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const at = ((row * H + y) * width + x) * 4;
    pixels[at] = r;
    pixels[at + 1] = g;
    pixels[at + 2] = b;
    pixels[at + 3] = a;
  };
  // Draw unbound wounds first so bandages cleanly cover the same place.
  const ordered = [...marks].sort((a, b) => Number(a.bound) - Number(b.bound));
  for (const { place, bound } of ordered) {
    const spots = WOUND_AT[place];
    for (let row = 0; row < ROWS.length; row++) {
      const box = spots[row];
      if (!box) continue;
      const [x0, y0, bw, bh] = box;
      if (bound) {
        for (let dy = 0; dy < bh; dy++) {
          for (let dx = 0; dx < bw; dx++) {
            const edge = dy === 0 || dy === bh - 1;
            const stripe = (dx + dy) % 3 === 0;
            if (edge) put(row, x0 + dx, y0 + dy, 178, 172, 160);
            else if (stripe) put(row, x0 + dx, y0 + dy, 212, 206, 194);
            else put(row, x0 + dx, y0 + dy, 236, 231, 220);
          }
        }
      } else {
        const cx = x0 + Math.floor(bw / 2);
        const cy = y0 + Math.floor(bh / 2);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (Math.abs(dx) === 1 && Math.abs(dy) === 1) continue;
            const core = dx === 0 && dy === 0;
            put(row, cx + dx, cy + dy, core ? 152 : 108, core ? 22 : 16, core ? 24 : 18);
          }
        }
      }
    }
  }
  return { width, height, pixels, cell: { w: W, h: H }, rows: ROWS };
}
