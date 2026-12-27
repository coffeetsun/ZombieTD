import { LOOKS, MUFFLED, NOISES, type NoiseKind, SEEN, SIGHT } from '../../content/zombies.ts';
import type { Spot } from '../city/levels.ts';
import { indexAt, type WalkMap } from '../city/walk.ts';

/** The light and the weather, as far as they matter to who hears and sees whom. */
export interface Air {
  /** How far it is night, and how hard it rains, both from 0 to 1. */
  night: number;
  rain: number;
}

/** What stands in the way of a look, square by square of a walk map. */
export interface Cover {
  map: WalkMap;
  /** 0 is seen over, 1 hides somebody who crouches, 2 hides everybody. */
  high: (i: number) => number;
  /** The same for two who are both on the upper level, on a platform or a bridge: what stands on the ground below hides neither. */
  above?: (i: number) => number;
}
/** A spot as eyes know it. Who does not say on which level it is means the ground. */
type Eye = { x: number; z: number; level?: 0 | 1 };

/** Whether nothing stands between two spots of one map. */
export function isSeen({ map, high: ground, above }: Cover, a: Eye, b: Eye, crouched: boolean): boolean {
  const high = above && a.level === 1 && b.level === 1 ? above : ground;
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const far = Math.hypot(dx, dz);
  const most = crouched ? 0 : 1;
  const count = Math.ceil(far / (map.cell * 0.8));
  // What one stands in oneself hides nothing.
  const [first, last] = [indexAt(map, a.x, a.z), indexAt(map, b.x, b.z)];
  for (let k = 1; k < count; k++) {
    const i = indexAt(map, a.x + (dx * k) / count, a.z + (dz * k) / count);
    if (i < 0 || i === first || i === last) continue;
    if (high(i) > most) return false;
  }
  return true;
}

export interface Shown {
  x: number;
  z: number;
  /** Metres a second. */
  speed: number;
  crouched: boolean;
  /** In a room, and not under a block that stands open. */
  indoors: boolean;
}

/** How far off somebody is noticed by one who looks their way, in metres. */
export function sightOf({ speed, crouched, indoors }: Pick<Shown, 'speed' | 'crouched' | 'indoors'>, { night, rain }: Air): number {
  const [light, dark] = indoors ? [SIGHT.room, SIGHT.roomAtNight] : [SIGHT.day, SIGHT.night];
  const dim = light + (dark - light) * night;
  const wet = indoors ? dim : Math.min(dim, SIGHT.day + (SIGHT.rain - SIGHT.day) * rain);
  return wet * (crouched ? SEEN.crouched : 1) * (speed < 0.1 ? SEEN.still : speed > 2.2 ? SEEN.running : 1);
}

/** Whether one who looks along `hx`, `hz` would notice somebody at that distance, if nothing is between. */
export function notices(from: { x: number; z: number; hx: number; hz: number }, who: Shown, air: Air): boolean {
  const [dx, dz] = [who.x - from.x, who.z - from.z];
  const far = Math.hypot(dx, dz);
  const reach = sightOf(who, air);
  if (far > reach) return false;
  const ahead = far < 1e-6 ? 1 : (dx * from.hx + dz * from.hz) / far;
  return ahead >= LOOKS || far <= reach * SEEN.behind;
}

/** Something that was heard, or could be. */
export interface Noise {
  kind: NoiseKind;
  at: Spot;
  /** Made by a person, and not by one of them. */
  byPerson: boolean;
}

/** How far a noise carries in the open in this weather, in metres. */
export const carries = (kind: NoiseKind, { rain }: Pick<Air, 'rain'>, indoors: boolean): number => NOISES[kind] * (indoors ? 1 : 1 - (1 - MUFFLED.rain) * rain);

/** Whether somebody `far` metres off hears it: behind a wall half as far, and half of that again for every floor between. */
export const isHeard = (reach: number, far: number, walled: boolean, floors: number): boolean => far <= reach * (walled ? MUFFLED.wall : 1) * MUFFLED.floor ** floors;
