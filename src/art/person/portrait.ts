import { DYED, EYES, HAIRS, HATS, type Sex, SKINS } from '../../content/faces.ts';
import { CLOTH_COLOURS } from '../../content/looks.ts';
import { blend, type Colour, colourOf, shade } from '../../core/colour.ts';
import type { Steps } from '../../core/steps.ts';
import type { Face, Laid, Layer, Tones } from '../../sim/person/face.ts';

/** How the cut parts of a face are repainted and laid over each other: numbers in, numbers out, for the game and for the scripts. */
const toneOf = (list: readonly Colour[], at: number): Colour => (list[at] ?? list[0]) as Colour;
const CLOTHS: readonly Colour[] = CLOTH_COLOURS.map(colourOf);

/** The colours the masters were drawn in. */
export const DRAWN_SKIN: Readonly<Record<Sex, Colour>> = { f: [221, 177, 145], m: [235, 199, 168] };
const HAIR_LIGHT = 186;
const BROW_LIGHT = 78;
const IRIS_LIGHT = 122;
const luma = (r: number, g: number, b: number): number => 0.3 * r + 0.59 * g + 0.11 * b;

/** From a line's near-black over the colour itself, where the drawing is as light as `usual`, to a shine. */
function dye(colour: Colour, light: number, usual: number): Colour {
  const v = light / usual;
  const line = blend(shade(colour, 0.2), [44, 28, 24], 0.4);
  if (v < 1) return blend(line, colour, Math.max(0, (v - 0.25) / 0.75) ** 1.15);
  return blend(colour, blend(colour, [255, 250, 240], 0.45), Math.min(1, (v - 1) / 0.3));
}

/** The skin of the dead: most of its warmth is gone, and some of its light. */
export function deadSkin(tone: Colour): Colour {
  const light = luma(...tone);
  return shade(blend(tone, [light * 0.98, light, light * 0.93], 0.62), 0.84);
}

/** How a spot of a layer looks in other tones. `skin`, `hair` and `other` are its shares; what is left keeps its colour. */
export function repaint(layer: Layer, sex: Sex, tones: Tones, rgb: Colour, skin: number, hair: number, other: number, dead = false): Colour {
  const light = luma(...rgb);
  const drawn = DRAWN_SKIN[sex];
  const own = toneOf(SKINS, tones.skin);
  const tone = dead ? deadSkin(own) : own;
  const hairTone = toneOf(HAIRS, layer === 'brows' && tones.hair === DYED ? 1 : tones.hair);
  let out: [number, number, number] = [0, 0, 0];
  const add = (c: readonly [number, number, number], share: number): void => { out = [out[0] + c[0] * share, out[1] + c[1] * share, out[2] + c[2] * share]; };
  const kept = Math.max(0, 1 - skin - hair - other);
  if (kept > 0) add(layer === 'clothes' && tones.cloth ? dye(toneOf(CLOTHS, tones.cloth.colour), light, tones.cloth.light) : rgb, kept);
  if (skin > 0) add([rgb[0] * tone[0] / drawn[0], rgb[1] * tone[1] / drawn[1], rgb[2] * tone[2] / drawn[2]], skin);
  if (hair > 0) add(layer === 'brows' ? shade(blend(hairTone, [52, 34, 28], 0.5), 0.45 + 0.55 * Math.min(1.15, light / BROW_LIGHT)) : dye(hairTone, light, HAIR_LIGHT), hair);
  if (other > 0) add(layer === 'eyes' || layer === 'dead-eyes' ? shade(toneOf(EYES, tones.eyes), light / IRIS_LIGHT) : dye(toneOf(HATS, tones.hat), light, HAIR_LIGHT), other);
  return [Math.min(255, out[0]), Math.min(255, out[1]), Math.min(255, out[2])];
}

/** A cut part, or as much of it as there is anything on: its place in the picture, four numbers a spot for colour, and four for the shares of paint. */
export interface Sheet {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly rgba: ArrayLike<number>;
  readonly paint: ArrayLike<number>;
}
/** A picture that is being put together. */
export interface Canvas {
  readonly w: number;
  readonly h: number;
  /** Three numbers a spot, and how much of what is seen there is bare skin: what lies on skin goes nowhere else. */
  readonly out: Float32Array;
  readonly bare: Float32Array;
}
export function groundOf(w: number, h: number, ground: Colour): Canvas {
  const out = new Float32Array(3 * w * h);
  for (let i = 0; i < out.length; i++) out[i] = ground[i % 3] as number;
  return { w, h, out, bare: new Float32Array(w * h) };
}

/** Rows between two stops. */
const ROWS = 24;
const at = (list: ArrayLike<number>, i: number): number => list[i] as number;

/** What a part with a hole takes something away from: a hat from hair that would stand higher than it, and a wound from the head. */
export const takesFrom = (by: Layer, layer: Layer): boolean => (by === 'wear' ? layer === 'hair' || layer === 'back' : layer === 'head');

/** Lays one part over what is there. `holes` say what others take away from it (`takesFrom`), a number a spot of the whole picture. */
export function* laySteps({ w, out, bare }: Canvas, { layer, on }: Laid, sheet: Sheet, face: Face, holes: readonly ArrayLike<number>[] = []): Steps<void> {
  const { rgba, paint } = sheet;
  const dead = face.dead !== undefined;
  for (let y = 0; y < sheet.h; y++) {
    for (let x = 0; x < sheet.w; x++) {
      const from = y * sheet.w + x;
      const i = (sheet.y + y) * w + sheet.x + x;
      let a = at(rgba, 4 * from + 3) / 255;
      if (a === 0) continue;
      if (on === 'skin') a *= at(bare, i);
      for (const hole of holes) a *= 1 - at(hole, i) / 255;
      if (a === 0) continue;
      const skin = at(paint, 4 * from) / 255;
      const colour = repaint(layer, face.sex, face.tones, [at(rgba, 4 * from), at(rgba, 4 * from + 1), at(rgba, 4 * from + 2)], skin, at(paint, 4 * from + 1) / 255, at(paint, 4 * from + 2) / 255, dead);
      for (let c = 0; c < 3; c++) out[3 * i + c] = at(out, 3 * i + c) * (1 - a) + at(colour, c) * a;
      if (on !== 'skin') bare[i] = at(bare, i) * (1 - a) + a * skin;
    }
    if (y % ROWS === ROWS - 1) yield { done: y, total: sheet.h };
  }
}
