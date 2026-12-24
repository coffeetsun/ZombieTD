import { SKY_KEYS, type SkyKey, type Weather, WEATHER_TABLE } from '../../content/sky.ts';
import type { Colour } from '../../core/colour.ts';

const HIGHEST = Math.PI / 3;
const LAMPS_BELOW = (3 * Math.PI) / 180;
/** Near the edge of the world the light of the sun and of the moon fades out, so that one can take over from the other. */
const FADE = (8 * Math.PI) / 180;
const DARKEST = 0.22;

/** Where the sun is, in radians: clockwise from north, and up from the edge of the world. */
export function sunAt(minute: number): { azimuth: number; elevation: number } {
  const turn = ((minute / 60 - 6) * Math.PI) / 12;
  return { azimuth: Math.PI / 2 + turn, elevation: Math.asin(Math.sin(HIGHEST) * Math.sin(turn)) };
}

export interface Sky {
  /** The light of the sun, or of the moon while the sun is down. */
  sun: Colour;
  sunStrength: number;
  sky: Colour;
  ground: Colour;
  ambient: number;
  /** The top of the sky as it is seen. Its edge has the colour of the fog. */
  zenith: Colour;
  fog: Colour;
  fogStart: number;
  fogEnd: number;
  /** The share of windows with a light behind them. */
  windowsLit: number;
  lampsOn: boolean;
  wet: number;
  cloud: number;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const mixed = (a: Colour, b: Colour, t: number): Colour => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function skyAt(minute: number, weather: Weather): Sky {
  const hour = (((minute / 60) % 24) + 24) % 24;
  const at = SKY_KEYS.findLastIndex((k) => k.hour <= hour);
  const a = SKY_KEYS[at] as SkyKey;
  const b = SKY_KEYS[(at + 1) % SKY_KEYS.length] as SkyKey;
  const t = (hour - a.hour) / ((b.hour > a.hour ? b.hour : 24) - a.hour);
  const w = WEATHER_TABLE[weather];
  const colour = (key: 'sun' | 'sky' | 'ground' | 'zenith' | 'fog'): Colour => {
    const clear = mixed(a[key], b[key], t);
    const light = 0.3 * clear[0] + 0.59 * clear[1] + 0.11 * clear[2];
    const [r, g, bl] = mixed(clear, [light * 0.98, light, light * 1.03], w.grey);
    return [Math.min(255, r * w.dim), Math.min(255, g * w.dim), Math.min(255, bl * w.dim)];
  };
  const { elevation } = sunAt(minute);
  const fade = Math.min(1, Math.abs(elevation) / FADE);
  return {
    sun: colour('sun'),
    sunStrength: mix(a.sunStrength, b.sunStrength, t) * w.sun * fade,
    sky: colour('sky'),
    ground: colour('ground'),
    ambient: Math.max(DARKEST, mix(a.ambient, b.ambient, t) * w.ambient),
    // Under cloud the top of the sky is as pale as its edge.
    zenith: mixed(colour('zenith'), colour('fog'), w.cloud * 0.75),
    fog: colour('fog'),
    fogStart: w.fogStart,
    fogEnd: w.fogEnd,
    windowsLit: Math.min(1, mix(a.windowsLit, b.windowsLit, t) + w.windows),
    lampsOn: elevation < LAMPS_BELOW,
    wet: w.wet,
    cloud: w.cloud,
  };
}
