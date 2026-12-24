export type Quality = 'high' | 'medium' | 'low';

export const QUALITIES: readonly Quality[] = ['high', 'medium', 'low'];

/** How many drawn pixels stand behind one screen point. */
export function pixelRatio(quality: Quality, deviceRatio: number): number {
  if (quality === 'high') return Math.min(deviceRatio, 2);
  if (quality === 'medium') return Math.min(deviceRatio, 1.5);
  return 1;
}
