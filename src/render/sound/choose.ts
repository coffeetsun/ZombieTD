import { CLOSE, KEPT_FREE, MAX_VOICES, SOUNDS, type SoundId } from '../../content/sounds.ts';
import { MUFFLED } from '../../content/zombies.ts';

/**
 * Pure voice selection: computes distance attenuation, wall/floor muffling, stereo pan,
 * and caps the result to at most `MAX_VOICES` (nearest and loudest first). No Web Audio APIs.
 */

export interface Listener {
  x: number;
  z: number;
  /** Floor the listener is on, or null outside. */
  floor: number | null;
  /** Building index the listener is in, or null outside. */
  building: number | null;
  /** Camera yaw in radians, matching `rowFor` in `src/render/person.ts`. */
  yaw: number;
}

export interface SoundRequest {
  id: SoundId;
  /** World coordinates for positional sounds; omit for close/non-positional sounds. */
  x?: number | undefined;
  z?: number | undefined;
  floor?: number | null | undefined;
  building?: number | null | undefined;
  /** True when a wall stands between the source and the listener. */
  walled?: boolean | undefined;
  /** Optional gain multiplier (default 1). */
  gain?: number | undefined;
  /** Optional pitch multiplier (default 1). */
  pitch?: number | undefined;
}

export interface ChosenVoice {
  id: SoundId;
  gain: number;
  pan: number;
  pitch: number;
  score: number;
  distance: number;
}

/** Voices below this gain are dropped as inaudible. */
const MIN_GAIN = 0.008;
/** Maximum stereo pan magnitude so sounds stay natural on headphones and iPad speakers. */
const MAX_PAN = 0.9;
/** Metres within which pan eases smoothly toward centre. */
const PAN_NEAR = 0.5;

/** Stereo pan from -1 (left) to +1 (right) relative to the camera's yaw. */
export function panFor(listener: Pick<Listener, 'x' | 'z' | 'yaw'>, x: number, z: number): number {
  const dx = x - listener.x;
  const dz = z - listener.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-4) return 0;
  const right = dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw);
  const raw = right / dist;
  const scale = dist < PAN_NEAR ? dist / PAN_NEAR : 1;
  return Math.max(-MAX_PAN, Math.min(MAX_PAN, raw * scale * MAX_PAN));
}

/** Number of floors between listener and source, and whether a wall separates them by building. */
export function separation(
  listener: Pick<Listener, 'floor' | 'building'>,
  source: Pick<SoundRequest, 'floor' | 'building' | 'walled'>,
): { walled: boolean; floors: number } {
  const sBuild = source.building ?? null;
  const sFloor = source.floor ?? null;
  const sameBuilding = listener.building !== null && sBuild === listener.building;
  const diffBuilding = (listener.building ?? -1) !== (sBuild ?? -1);
  const walled = Boolean(source.walled) || diffBuilding;
  const floors = sameBuilding ? Math.abs((listener.floor ?? 0) - (sFloor ?? 0)) : Math.abs(sFloor ?? 0) + Math.abs(listener.floor ?? 0);
  return { walled, floors };
}

/** Distance and barrier attenuation from 0 to 1, following `MUFFLED` from `src/content/zombies.ts`. */
export function attenuation(distance: number, maxFar: number, walled: boolean, floors: number): number {
  if (maxFar <= 0) return 1;
  const muffle = (walled ? MUFFLED.wall : 1) * MUFFLED.floor ** Math.abs(floors);
  const reach = maxFar * muffle;
  if (reach <= 0 || distance >= reach) return 0;
  const t = 1 - Math.max(0, distance) / reach;
  return t * t * muffle;
}

/**
 * Picks up to `limit - activeCount` audible voices from `requests`, preferring higher priority,
 * louder, and nearer sounds. Pure function with no Web Audio dependency.
 */
export function chooseVoices(
  requests: readonly SoundRequest[],
  listener: Listener,
  activeCount = 0,
  limit = MAX_VOICES,
): ChosenVoice[] {
  const out: ChosenVoice[] = [];
  chooseVoicesInto(requests, listener, out, activeCount, limit);
  return out;
}

/** Zero-allocation variant for the per-frame game loop: writes into `out` (cleared first). */
export function chooseVoicesInto(
  requests: readonly SoundRequest[],
  listener: Listener,
  out: ChosenVoice[],
  activeCount = 0,
  limit = MAX_VOICES,
): number {
  out.length = 0;
  const room = Math.max(0, limit - Math.max(0, activeCount));
  if (room === 0 || requests.length === 0) return 0;

  for (let i = 0; i < requests.length; i++) {
    const req = requests[i] as SoundRequest;
    const spec = SOUNDS[req.id];
    const scale = req.gain ?? 1;
    if (scale <= 0) continue;

    let distance = 0;
    let pan = 0;
    let atten = 1;
    if (spec.far > 0 && req.x !== undefined && req.z !== undefined) {
      distance = Math.hypot(req.x - listener.x, req.z - listener.z);
      const sep = separation(listener, req);
      atten = attenuation(distance, spec.far, sep.walled, sep.floors);
      if (atten <= 0) continue;
      pan = panFor(listener, req.x, req.z);
    }

    const gain = Math.min(1, spec.gain * scale * atten);
    if (gain < MIN_GAIN) continue;

    const score = spec.priority * 10 + gain * 12 - distance * 0.05;
    out.push({
      id: req.id,
      gain,
      pan,
      pitch: req.pitch ?? 1,
      score,
      distance,
    });
  }

  if (out.length > 1) out.sort((a, b) => b.score - a.score);
  // A crowd may not take the last voices from a blow or a door.
  let kept = 0;
  for (let i = 0; i < out.length && kept < room; i++) {
    const v = out[i] as ChosenVoice;
    if (SOUNDS[v.id].priority < CLOSE && kept >= room - KEPT_FREE) continue;
    out[kept++] = v;
  }
  out.length = kept;
  return kept;
}
