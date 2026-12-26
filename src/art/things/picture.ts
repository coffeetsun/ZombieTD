import type { Colour } from '../../core/colour.ts';
import { PALETTE, inRamp, type RampName } from '../../content/palette.ts';
import { PICTURES } from '../../content/thingPictures.ts';
import type { ThingId } from '../../content/things.ts';
import { Pixels, type Ramp } from '../person/pixels.ts';
import { type Paints, SHAPES_DRAWN } from './shapes.ts';

/** A plain picture is so many pixels wide and high. */
export const SKETCH = 48;

type Rgb = readonly [number, number, number];
/** Dark to light around a colour of the palette: shadows lean to violet and lights to yellow, as on a person. */
function ramp([r, g, b]: Rgb): Rgb[] {
  const toward = (goal: Rgb, share: number): Rgb => [r + (goal[0] - r) * share, g + (goal[1] - g) * share, b + (goal[2] - b) * share].map(Math.round) as unknown as Rgb;
  return [toward([22, 12, 34], 0.52), toward([34, 18, 44], 0.25), [r, g, b], toward([255, 240, 205], 0.3)];
}
const colour = (name: string): Rgb => {
  const [of, at] = name.split(' ') as [RampName, string];
  return PALETTE[inRamp(of, Number(at))] as Rgb;
};

const SHARED = ['metal 3', 'wood 2', 'asphalt 0', 'paint 2', 'brick 3'] as const;

/** The plain picture of a thing, drawn by code, in its own colour or `dyed` in another: `SKETCH` pixels square, red, green, blue and see-through. */
export function drawThing(id: ThingId, dyed?: Colour): Uint8ClampedArray<ArrayBuffer> {
  const [shape, a, b = a, c = a] = PICTURES[id];
  const inks: Rgb[] = [[0, 0, 0], [23, 16, 22]];
  const known = new Map<string, Ramp>();
  const add = (name: string): Ramp => {
    const had = known.get(name);
    if (had) return had;
    const first = inks.length;
    inks.push(...ramp(colour(name)));
    const made: Ramp = [first, first + 1, first + 2, first + 3];
    known.set(name, made);
    return made;
  };
  const [steel, wood, dark, white, skin] = SHARED.map(add) as [Ramp, Ramp, Ramp, Ramp, Ramp];
  if (dyed) {
    known.set(a, [inks.length, inks.length + 1, inks.length + 2, inks.length + 3]);
    inks.push(...ramp(dyed));
  }
  const paints: Paints = { a: add(a), b: add(b), c: add(c), steel, wood, dark, white, skin };
  const p = new Pixels(SKETCH, SKETCH);
  SHAPES_DRAWN[shape](p, paints);
  p.outline();
  const out = new Uint8ClampedArray(SKETCH * SKETCH * 4);
  p.slots.forEach((slot, i) => slot > 0 && out.set([...(inks[slot] as Rgb), 255], i * 4));
  return out;
}
