export type Quality = 'high' | 'medium' | 'low';

export const QUALITIES: readonly Quality[] = ['high', 'medium', 'low'];

export interface QualityFacts {
  /** Buildings further than this from the person are left out, in metres. A camera further away sees further. */
  draw: number;
  shadows: boolean;
  /** Most drawn pixels behind one screen point. */
  ratio: number;
  /** Where the haze begins, in metres past the person. */
  fog: number;
}

export const QUALITY: Record<Quality, QualityFacts> = {
  high: { draw: 900, shadows: true, ratio: 2, fog: 500 },
  medium: { draw: 600, shadows: false, ratio: 1.5, fog: 350 },
  low: { draw: 400, shadows: false, ratio: 1, fog: 250 },
};

/** How many drawn pixels stand behind one screen point. */
export const pixelRatio = (quality: Quality, deviceRatio: number): number =>
  quality === 'low' ? 1 : Math.min(deviceRatio, QUALITY[quality].ratio);

/** The level for a device seen for the first time, by how many things it can do at once. */
export const firstQuality = (cores: number | undefined): Quality => ((cores ?? 0) >= 8 ? 'high' : 'medium');

export const nextQuality = (quality: Quality): Quality => QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length] as Quality;
