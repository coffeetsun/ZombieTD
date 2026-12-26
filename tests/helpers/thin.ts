import type { RawFeatures } from '../../src/sim/place/raw.ts';

/** What a map may not know. */
export const LOSSES = ['heights', 'kinds', 'points', 'names'] as const;
export type Loss = (typeof LOSSES)[number];

/** The same features as a poorer map would have them: without heights and floors, without words for what a building is, without shops and trees, without names. */
export function thin(raw: RawFeatures, ...what: readonly Loss[]): RawFeatures {
  const less = new Set(what);
  return {
    ...raw,
    buildings: raw.buildings.map((b) => ({
      ...b,
      ...(less.has('heights') ? { height: undefined, minHeight: undefined, floors: undefined } : {}),
      ...(less.has('kinds') ? { subtype: undefined, cls: undefined } : {}),
      ...(less.has('names') ? { name: undefined } : {}),
    })),
    points: less.has('points') ? [] : less.has('names') ? raw.points.map((p) => ({ ...p, name: undefined })) : raw.points,
  };
}
