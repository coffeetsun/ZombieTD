import { clampOrbit, DEFAULT_ORBIT } from '../render/orbit.ts';
import { QUALITIES, type Quality } from '../render/quality.ts';

/** A fixed still picture, asked for in the address. */
export interface Shot {
  yaw: number;
  pitch: number;
  distance: number;
  quality: Quality;
  ui: boolean;
  /** A recorded landmark to stand in, or null for the grey scene. */
  place: string | null;
  /** Where in it to stand, in metres from its middle. */
  x: number;
  z: number;
}

/** Reads `?shot=1&yaw=&pitch=&distance=&quality=&ui=&place=&x=&z=`. Angles in the address are in degrees. */
export function parseShot(search: string): Shot | null {
  const query = new URLSearchParams(search);
  if (query.get('shot') !== '1') return null;
  const number = (key: string, scale: number, fallback: number): number => {
    const text = query.get(key) ?? '';
    const value = text.trim() === '' ? Number.NaN : Number(text) * scale;
    return Number.isFinite(value) ? value : fallback;
  };
  const degrees = Math.PI / 180;
  const { yaw, pitch, distance } = clampOrbit({
    ...DEFAULT_ORBIT,
    yaw: number('yaw', degrees, DEFAULT_ORBIT.yaw),
    pitch: number('pitch', degrees, DEFAULT_ORBIT.pitch),
    distance: number('distance', 1, DEFAULT_ORBIT.distance),
  });
  const quality = QUALITIES.find((q) => q === query.get('quality')) ?? 'high';
  const named = query.get('place') ?? '';
  const place = /^[a-z-]+$/.test(named) ? named : null;
  return { yaw, pitch, distance, quality, ui: query.get('ui') !== '0', place, x: number('x', 1, 0), z: number('z', 1, 0) };
}
