import { z } from 'zod';
import { CLIMBING, type ClimbKind } from '../../content/climbing.ts';
import type { Inside, Spot } from '../city/levels.ts';

/**
 * Somewhere that is no floor. A person can be on a climb, a line through the air from one place to stand to another with a
 * pace of its own, or up on a roof. Whoever is there has a height of their own and stands on no walk map of a street or
 * a storey. Nothing here says how they came there, so what jumps, walks on walls or flies later is a climb as well.
 */

/** A spot of such a line: the feet of whoever is there, in metres over the street. From here to the next they count as being `inside`. */
export interface AirPoint {
  x: number;
  y: number;
  z: number;
  inside: Inside | null;
}

/** Never changed once it is made: two are the same way when they have one name. */
export interface Climb {
  kind: ClimbKind;
  name: string;
  /** From its lower or outer end to its upper or inner one. */
  line: readonly AirPoint[];
  /** Where one steps onto it and off. Null for an end that hangs in the air. */
  ends: readonly [Spot | null, Spot | null];
  /** The way out of the wall that it leads up, one metre long, or along it for what is climbed over. */
  nx: number;
  nz: number;
}

/** A flat roof, by its building and which of its solids it lies on. */
export interface Roof {
  building: number;
  solid: number;
  y: number;
}

/** On a climb, so many metres along it, or on a roof. */
export type Air = { climb: Climb; gone: number; roof?: undefined } | { roof: Roof; climb?: undefined };

const far = (a: AirPoint, b: AirPoint): number => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const longs = new WeakMap<Climb, number>();
export function longOf(climb: Climb): number {
  const known = longs.get(climb);
  if (known !== undefined) return known;
  const long = climb.line.slice(1).reduce((sum, p, i) => sum + far(climb.line[i] as AirPoint, p), 0);
  longs.set(climb, long);
  return long;
}

/** The point so many metres along it. */
export function pointOn({ line }: Climb, gone: number): AirPoint {
  let left = Math.max(0, gone);
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1] as AirPoint, line[i] as AirPoint];
    const long = far(a, b);
    if (left > long && i < line.length - 1) {
      left -= long;
      continue;
    }
    const t = long < 1e-9 ? 1 : Math.min(1, left / long);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, inside: a.inside };
  }
  return line[0] as AirPoint;
}

/** Somebody so far along a climb. */
export function onClimb(climb: Climb, gone: number): Spot {
  const at = Math.max(0, Math.min(longOf(climb), gone));
  const { x, z, inside } = pointOn(climb, at);
  return { x, z, level: 0, ...(inside ? { inside } : {}), air: { climb, gone: at } };
}
export const onRoof = (roof: Roof, x: number, z: number): Spot => ({ x, z, level: 0, air: { roof } });

/** Metres over the street of somebody in the air, or null for somebody on their feet. */
export const airHeight = ({ air }: Pick<Spot, 'air'>): number | null => (!air ? null : air.climb ? pointOn(air.climb, air.gone).y : air.roof.y);
/** Hands from the street, or from the floor below, do not come so high. */
const REACH = 1.35;
export const isAloft = (s: Pick<Spot, 'air'>, over = 0): boolean => (airHeight(s) ?? -Infinity) > over + REACH;

/** Which end of a climb is nearer to going that way, seen from above: 1 for its upper or inner one. 0 where that says nothing. */
export function wayAlong({ line, nx, nz, kind }: Climb, dx: number, dz: number): 1 | 0 | -1 {
  const [a, b] = [line[0] as AirPoint, line.at(-1) as AirPoint];
  const [x, z] = kind === 'over' ? [b.x - a.x, b.z - a.z] : [-nx, -nz];
  const long = Math.hypot(x, z) * Math.hypot(dx, dz);
  const by = long < 1e-9 ? 0 : (x * dx + z * dz) / long;
  return by > 0.25 ? 1 : by < -0.25 ? -1 : 0;
}

/** The spots of a way along it, from one end to the other. */
export function alongClimb(climb: Climb, up: boolean, gone = up ? 0 : longOf(climb)): Spot[] {
  const end = climb.ends[up ? 1 : 0];
  return [onClimb(climb, gone), onClimb(climb, up ? longOf(climb) : 0), ...(end ? [end] : [])];
}
/** Seconds that it takes somebody who has nothing with them. */
export const secondsOn = (climb: Climb, up: boolean): number => longOf(climb) / CLIMBING[climb.kind][up ? 'up' : 'down'];

const InsideSchema = z.object({ building: z.number().int().min(0), floor: z.number().int(), stair: z.null() });
const RoofSchema = z.object({ building: z.number().int().min(0), solid: z.number().int().min(0), y: z.number() });
const PointSchema = z.object({ x: z.number(), y: z.number(), z: z.number(), inside: InsideSchema.nullable() });
const EndSchema = z.object({ x: z.number(), z: z.number(), level: z.union([z.literal(0), z.literal(1)]), inside: InsideSchema.optional(), air: z.object({ roof: RoofSchema }).optional() }).nullable();
/** A climb as a save has it: all of it, so that somebody half way up a wall is there whatever became of the pane over them. */
export const ClimbSchema: z.ZodType<Climb> = z.object({
  kind: z.enum(Object.keys(CLIMBING) as [ClimbKind, ...ClimbKind[]]),
  name: z.string(),
  line: z.array(PointSchema).min(2),
  ends: z.tuple([EndSchema, EndSchema]),
  nx: z.number(),
  nz: z.number(),
}) as z.ZodType<Climb>;
export const AirSchema: z.ZodType<Air> = z.union([z.object({ climb: ClimbSchema, gone: z.number().min(0) }), z.object({ roof: RoofSchema })]) as z.ZodType<Air>;

const cm = (v: number): number => Math.round(v * 100) / 100;
const tidySpot = (s: Spot | null): Spot | null => s && { ...s, x: cm(s.x), z: cm(s.z) };
/** The same to the centimetre, as it is made and kept. */
export const tidy = (c: Climb): Climb => ({ ...c, line: c.line.map((p) => ({ ...p, x: cm(p.x), y: cm(p.y), z: cm(p.z) })), ends: [tidySpot(c.ends[0]), tidySpot(c.ends[1])], nx: Math.round(c.nx * 1e4) / 1e4, nz: Math.round(c.nz * 1e4) / 1e4 });
