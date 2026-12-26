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
  else if (row > 2) fromCorner(cell, person, pose, row === 4);
  else fromFront(cell, person, pose, row === 1);
  if (running && row > 1) lean(cell, row === 2 ? 0.09 : 0.055);
  cell.outline(NOSE);
  return cell.slots;
}

/** A runner leans into the way they go. */
function lean(c: Pixels, share: number): void {
  for (let y = 0; y < 50; y++) {
    const by = Math.round((50 - y) * share);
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
  const height = H * ROWS.length;
  const pixels = new Uint8ClampedArray(width * height * 4);
  // Each pixel is written as one number, which is many times quicker than four.
  const whole = new Uint32Array(pixels.buffer);
  const inks = new Uint32Array(new Uint8ClampedArray(palette.flatMap((c, i) => [...c, i === 0 ? 0 : 255])).buffer);
  for (let row = 0; row < ROWS.length; row++) {
    for (let col = 0; col < cols; col++) {
      const slots = cellOf(person, row, col);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) whole[(row * H + y) * width + col * W + x] = inks[slots[y * W + x] as number] as number;
    }
  }
  return { width, height, pixels, cell: { w: W, h: H }, rows: ROWS, idle: IDLE, walk: WALK, run: RUN };
}
