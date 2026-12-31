import { type Canvas, groundOf, laySteps, type Sheet, takesFrom } from '../art/person/portrait.ts';
import { packName } from '../content/faces.ts';
import type { Colour } from '../core/colour.ts';
import type { Steps } from '../core/steps.ts';
import { type Face, layersOf } from '../sim/person/face.ts';

/**
 * Makes portraits out of the drawn parts: fetches the packs that a face needs, opens only its own parts, and lays them
 * over each other a little each frame. What was made is kept for a while, small ones and large ones apart.
 */

/** A piece of the square picture, in shares of its side: left, top, width, height. */
export type View = readonly [left: number, top: number, width: number, height: number];
/** The side of a drawn part, in pixels. */
const SIDE = 640;
const GROUND: Colour = [78, 86, 94];

/** Milliseconds of a frame that go into portraits: a share of what a frame takes on this device, so that nobody waits long where frames are slow. */
const EACH_FRAME = { least: 5, share: 0.25, most: 120 } as const;
/** So many made pictures and opened parts are kept, in bytes. */
const [PICTURES_KEPT, PARTS_KEPT] = [8_000_000, 16_000_000];

interface Pack { readonly blob: Blob; readonly index: Readonly<Record<string, readonly [number, number]>>; readonly from: number }
const packs = new Map<string, Promise<Pack>>();
function packOf(name: string): Promise<Pack> {
  let pack = packs.get(name);
  if (!pack) {
    pack = (async () => {
      const answer = await fetch(`${import.meta.env.BASE_URL}portraits/${name}.pack`);
      if (!answer.ok) throw new Error(`portraits/${name}.pack: ${answer.status}`);
      const blob = await answer.blob();
      const length = new DataView(await blob.slice(0, 4).arrayBuffer()).getUint32(0, true);
      return { blob, index: JSON.parse(await blob.slice(4, 4 + length).text()) as Pack['index'], from: 4 + length };
    })();
    packs.set(name, pack);
    // Without a line now, another try may have one.
    pack.catch(() => packs.delete(name));
  }
  return pack;
}

/** The oldest go when there is too much. */
class Kept<T> {
  private readonly all = new Map<string, { is: T; bytes: number }>();
  private bytes = 0;
  private readonly most: number;
  constructor(most: number) {
    this.most = most;
  }
  get(key: string): T | undefined {
    const own = this.all.get(key);
    if (!own) return undefined;
    this.all.delete(key);
    this.all.set(key, own);
    return own.is;
  }
  empty(): void {
    this.all.clear();
    this.bytes = 0;
  }
  add(key: string, is: T, bytes: number): void {
    if (this.all.has(key)) return;
    this.all.set(key, { is, bytes });
    this.bytes += bytes;
    for (const [old, { bytes: less }] of this.all) {
      if (this.bytes <= this.most || old === key) break;
      this.all.delete(old);
      this.bytes -= less;
    }
  }
}

let table: OffscreenCanvasRenderingContext2D | null = null;
/** The numbers of a picture, or of a piece of it at another size. */
function pixels(img: ImageBitmap, [left, top, width, height]: View, w: number, h: number): Uint8ClampedArray {
  table ??= new OffscreenCanvas(SIDE, SIDE).getContext('2d', { willReadFrequently: true });
  if (!table) throw new Error('no canvas');
  table.clearRect(0, 0, w, h);
  table.imageSmoothingQuality = 'high';
  table.drawImage(img, left * img.width, top * img.height, width * img.width, height * img.height, 0, 0, w, h);
  return table.getImageData(0, 0, w, h).data;
}
/** Only the box in which there is anything. Null when there is nothing. */
function trimmed(rgba: Uint8ClampedArray, paint: Uint8ClampedArray, w: number, h: number): Sheet | null {
  let [x0, y0, x1, y1] = [w, h, -1, -1];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[4 * (y * w + x) + 3] === 0) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  }
  if (x1 < 0) return null;
  const [bw, bh] = [x1 - x0 + 1, y1 - y0 + 1];
  const box = (from: Uint8ClampedArray): Uint8ClampedArray => {
    const to = new Uint8ClampedArray(4 * bw * bh);
    for (let y = 0; y < bh; y++) to.set(from.subarray(4 * ((y0 + y) * w + x0), 4 * ((y0 + y) * w + x1 + 1)), 4 * y * bw);
    return to;
  };
  return { x: x0, y: y0, w: bw, h: bh, rgba: box(rgba), paint: box(paint) };
}

type Opened = { sheet: Sheet | null; hole: Uint8ClampedArray | null };
const parts = new Kept<Opened>(PARTS_KEPT);

const picture = async ({ blob, index, from }: Pack, name: string): Promise<ImageBitmap | null> => {
  const at = index[name];
  return at ? createImageBitmap(blob.slice(from + at[0], from + at[1], 'image/webp'), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) : null;
};
type Images = readonly [colour: ImageBitmap | null, paint: ImageBitmap | null, hole: ImageBitmap | null];
async function images(name: string): Promise<Images> {
  const pack = await packOf(packName(name));
  const own = name.slice(2);
  return Promise.all([picture(pack, own), picture(pack, `${own}.paint`), picture(pack, `${own}.hole`)]);
}
/** All parts of a face as numbers, at the size that is asked for. One that is not there is nothing: another version may have more. */
async function openAll(names: readonly string[], { view, w, h }: Wanted): Promise<Opened[]> {
  const keyed = names.map((name) => {
    const key = `${name} ${view.join()} ${w} ${h}`;
    const had = parts.get(key);
    // The browser opens them all at once, off this thread.
    return { key, had, coming: had ? null : images(name) };
  });
  // One that fails is told of below, and the others are not left without anybody who listens.
  for (const { coming } of keyed) coming?.catch(() => undefined);
  const out: Opened[] = [];
  for (const { key, had, coming } of keyed) {
    if (!coming) {
      out.push(had as Opened);
      continue;
    }
    const [colour, paint, hole] = await coming;
    /** Reading a large picture takes a few milliseconds, so there may be a stop between any two. */
    const timed = async <T>(does: () => T): Promise<T> => {
      const began = performance.now();
      const is = does();
      await rests(performance.now() - began);
      return is;
    };
    const opened: Opened = { sheet: null, hole: null };
    if (colour && paint) {
      const rgba = await timed(() => pixels(colour, view, w, h));
      const shares = await timed(() => pixels(paint, view, w, h));
      opened.sheet = await timed(() => trimmed(rgba, shares, w, h));
    }
    if (hole) opened.hole = (await timed(() => pixels(hole, view, w, h))).filter((_, i) => i % 4 === 0);
    for (const img of [colour, paint, hole]) img?.close();
    parts.add(key, opened, (opened.sheet ? 8 * opened.sheet.w * opened.sheet.h : 0) + (opened.hole?.length ?? 0));
    out.push(opened);
  }
  return out;
}

function* laid(face: Face, own: readonly Opened[], w: number, h: number): Steps<ImageData> {
  const made: Canvas = groundOf(w, h, GROUND);
  const all = layersOf(face);
  for (const [i, layer] of all.entries()) {
    const holes = all.flatMap((by, k) => (takesFrom(by.layer, layer.layer) ? (own[k]?.hole ?? []) : []));
    const sheet = own[i]?.sheet;
    if (sheet) yield* laySteps(made, layer, sheet, face, holes);
    yield { done: i, total: own.length };
  }
  const out = new ImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    for (let c = 0; c < 3; c++) out.data[4 * i + c] = made.out[3 * i + c] as number;
    out.data[4 * i + 3] = 255;
  }
  return out;
}

export interface Wanted {
  readonly face: Face;
  readonly view: View;
  /** Pixels of the picture. */
  readonly w: number;
  readonly h: number;
  done(picture: ImageData): void;
}
const pictures = new Kept<ImageData>(PICTURES_KEPT);
const keyOf = ({ face, view, w, h }: Wanted): string => `${JSON.stringify(face)} ${view.join()} ${w} ${h}`;

const waiting: Wanted[] = [];
let busy: Promise<void> | null = null;
/** How many were made and what it cost, for whoever measures. */
export const took = { portraits: 0, /** Milliseconds of work in all, and in the fullest frame. */ work: 0, longest: 0 };

let [spent, frame, budget] = [0, 0, EACH_FRAME.least as number];
/** When the frame before this one began. */
let last = 0;
/** Counts what was worked, and waits for the next frame once this one has had its share. */
async function rests(worked: number): Promise<void> {
  if (performance.now() - frame > 1000) [spent, frame, last] = [0, performance.now(), performance.now()];
  spent += worked;
  took.work += worked;
  took.longest = Math.max(took.longest, spent);
  if (spent < budget) return;
  const now = await new Promise(requestAnimationFrame);
  budget = Math.max(EACH_FRAME.least, Math.min(EACH_FRAME.most, (now - last - spent) * EACH_FRAME.share));
  [spent, frame, last] = [0, performance.now(), now];
}

async function make(one: Wanted): Promise<void> {
  const key = keyOf(one);
  let ready = pictures.get(key);
  if (!ready) {
    const own = await openAll(layersOf(one.face).map(({ name }) => name), one);
    const steps = laid(one.face, own, one.w, one.h);
    while (!ready) {
      const began = performance.now();
      while (!ready && spent + performance.now() - began < budget) {
        const next = steps.next();
        if (next.done) ready = next.value;
      }
      await rests(performance.now() - began);
      // Nobody waits for it any more.
      if (!wanted.has(one)) return;
    }
    took.portraits++;
    pictures.add(key, ready, 4 * one.w * one.h);
  }
  one.done(ready);
}
const wanted = new Set<Wanted>();
let keeps = false;

async function work(): Promise<void> {
  for (let one = waiting.shift(); one; one = waiting.shift()) {
    // A picture that cannot be made is left out: the rest of the screen says all the same.
    if (wanted.has(one)) await make(one).catch(() => undefined);
    wanted.delete(one);
  }
  busy = null;
  if (!keeps) parts.empty();
}

/** Asks for a portrait. What comes back lets go of it. One that is there already comes at once. */
export function askPortrait(one: Wanted, first = false): () => void {
  const ready = pictures.get(keyOf(one));
  if (ready) {
    one.done(ready);
    return () => undefined;
  }
  wanted.add(one);
  if (first) waiting.unshift(one);
  else waiting.push(one);
  busy ??= work();
  return () => void wanted.delete(one);
}
/** The opened parts are worth their memory only while a face is being changed. Otherwise they go once all that was asked for is made. */
export function keepParts(on: boolean): void {
  keeps = on;
  if (!on) parts.empty();
}
/** When nothing is being made any more, for stills. */
export async function portraitsDone(): Promise<void> {
  while (busy) await busy;
}
