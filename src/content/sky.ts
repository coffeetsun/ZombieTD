import type { Colour } from '../core/colour.ts';

export const WEATHERS = ['clear', 'overcast', 'rain', 'fog'] as const;
export type Weather = (typeof WEATHERS)[number];

/** How often each comes, against the others. */
export const WEIGHTS: Record<Weather, number> = { clear: 5, overcast: 3, rain: 2, fog: 1 };

/** The sky in clear weather at one hour. Between two hours it is blended. */
export interface SkyKey {
  hour: number;
  /** The sun's light, or the moon's while the sun is down. */
  sun: Colour;
  sunStrength: number;
  /** Light from above, and light thrown back by the ground. */
  sky: Colour;
  ground: Colour;
  ambient: number;
  /** The top of the sky as it is seen, and its edge, which the haze fades into. */
  zenith: Colour;
  fog: Colour;
  windowsLit: number;
}

export const SKY_KEYS: readonly SkyKey[] = [
  { hour: 0, sun: [150, 176, 224], sunStrength: 0.2, sky: [120, 142, 196], ground: [84, 84, 112], ambient: 0.38, zenith: [14, 18, 34], fog: [34, 40, 60], windowsLit: 0.22 },
  { hour: 5, sun: [156, 176, 220], sunStrength: 0.18, sky: [126, 146, 196], ground: [90, 88, 112], ambient: 0.38, zenith: [22, 28, 50], fog: [54, 58, 80], windowsLit: 0.12 },
  { hour: 6.5, sun: [255, 190, 138], sunStrength: 0.62, sky: [186, 190, 214], ground: [150, 134, 126], ambient: 0.52, zenith: [92, 118, 158], fog: [206, 178, 164], windowsLit: 0.3 },
  { hour: 8, sun: [255, 226, 188], sunStrength: 0.86, sky: [206, 220, 236], ground: [160, 150, 136], ambient: 0.64, zenith: [104, 144, 184], fog: [190, 204, 212], windowsLit: 0.12 },
  { hour: 12, sun: [255, 244, 222], sunStrength: 0.84, sky: [222, 229, 236], ground: [166, 158, 142], ambient: 0.72, zenith: [98, 146, 192], fog: [186, 204, 214], windowsLit: 0.05 },
  { hour: 16.5, sun: [255, 222, 176], sunStrength: 0.88, sky: [206, 214, 230], ground: [166, 150, 130], ambient: 0.64, zenith: [100, 138, 182], fog: [198, 202, 204], windowsLit: 0.1 },
  { hour: 18, sun: [255, 158, 104], sunStrength: 0.6, sky: [172, 164, 196], ground: [138, 114, 112], ambient: 0.5, zenith: [74, 82, 130], fog: [212, 150, 126], windowsLit: 0.4 },
  { hour: 19.5, sun: [150, 168, 216], sunStrength: 0.2, sky: [128, 142, 194], ground: [92, 86, 112], ambient: 0.41, zenith: [26, 32, 62], fog: [70, 66, 96], windowsLit: 0.68 },
  { hour: 22, sun: [150, 176, 224], sunStrength: 0.2, sky: [120, 142, 196], ground: [84, 84, 112], ambient: 0.38, zenith: [14, 18, 36], fog: [36, 42, 64], windowsLit: 0.5 },
];

/** What a weather does to the clear sky. */
export interface WeatherFacts {
  /** The share of the sun that comes through, and of the light from all around. */
  sun: number;
  ambient: number;
  /** How far every colour goes toward grey, and how light that grey is. */
  grey: number;
  dim: number;
  /** How much lighter the haze is at night than in clear weather. */
  glow: number;
  /** Metres. */
  fogStart: number;
  fogEnd: number;
  /** More windows are lit on a dark day. */
  windows: number;
  /** How wet the ground is, and how much of the sky is cloud, from 0 to 1. */
  wet: number;
  cloud: number;
  /** How hard it rains, from 0 to 1. */
  rain: number;
}

export const WEATHER_TABLE: Record<Weather, WeatherFacts> = {
  clear: { glow: 1, sun: 1, ambient: 1, grey: 0, dim: 1, fogStart: 1500, fogEnd: 4000, windows: 0, wet: 0, cloud: 0.15, rain: 0 },
  overcast: { glow: 1.15, sun: 0.16, ambient: 1.2, grey: 0.7, dim: 0.88, fogStart: 260, fogEnd: 1100, windows: 0.08, wet: 0, cloud: 1, rain: 0 },
  rain: { glow: 1.25, sun: 0.05, ambient: 1.04, grey: 0.72, dim: 0.8, fogStart: 90, fogEnd: 620, windows: 0.18, wet: 1, cloud: 1, rain: 1 },
  fog: { glow: 2.1, sun: 0.12, ambient: 1.16, grey: 0.8, dim: 0.98, fogStart: 15, fogEnd: 120, windows: 0.14, wet: 0.3, cloud: 1, rain: 0 },
};
