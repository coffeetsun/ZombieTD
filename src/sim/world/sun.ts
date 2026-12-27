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
  rain: number;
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
  const { elevation } = sunAt(minute);
  // Cloud greys the day. At night there is little to grey: the dark stays blue, and mist glows with the town's lamps.
  const day = Math.max(0, Math.min(1, (elevation + FADE) / (2.5 * FADE)));
  const [grey, dim] = [w.grey * mix(0.35, 1, day), mix(1, w.dim, day)];
  const colour = (key: 'sun' | 'sky' | 'ground' | 'zenith' | 'fog'): Colour => {
    const clear = mixed(a[key], b[key], t);
    const light = 0.3 * clear[0] + 0.59 * clear[1] + 0.11 * clear[2];
    const [r, g, bl] = mixed(clear, [light * 0.98, light, light * 1.03], grey);
    const by = dim * (key === 'fog' ? mix(w.glow, 1, day) : 1);
    return [Math.min(255, r * by), Math.min(255, g * by), Math.min(255, bl * by)];
  };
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
    rain: w.rain,
  };
}

/** Hours: shops begin to close, the last that close have, and the first and the last open again. Some never close. */
const [CLOSING, CLOSED, OPENING, OPEN] = [20, 23, 6.5, 8.5];
const CLOSE = 0.55;
/** The share of shopfronts with their shutter down, all of it or half. */
export function shutAt(minute: number): number {
  const hour = (((minute / 60) % 24) + 24) % 24;
  if (hour >= CLOSING) return CLOSE * Math.min(1, (hour - CLOSING) / (CLOSED - CLOSING));
  return hour < OPENING ? CLOSE : CLOSE * Math.max(0, (OPEN - hour) / (OPEN - OPENING));
}

/** The first sky with this share of the second in it. Lamps are those of the first. */
export function blendSky(a: Sky, b: Sky, share: number): Sky {
  const colour = (key: 'sun' | 'sky' | 'ground' | 'zenith' | 'fog'): Colour => mixed(a[key], b[key], share);
  const number = (key: 'sunStrength' | 'ambient' | 'fogStart' | 'fogEnd' | 'windowsLit' | 'wet' | 'cloud' | 'rain'): number => mix(a[key], b[key], share);
  return {
    sun: colour('sun'),
    sunStrength: number('sunStrength'),
    sky: colour('sky'),
    ground: colour('ground'),
    ambient: number('ambient'),
    zenith: colour('zenith'),
    fog: colour('fog'),
    fogStart: number('fogStart'),
    fogEnd: number('fogEnd'),
    windowsLit: number('windowsLit'),
    lampsOn: a.lampsOn,
    wet: number('wet'),
    cloud: number('cloud'),
    rain: number('rain'),
  };
}

/** The same sky over a place without power: all panes are dark, and at night the glow that a town throws up is gone. `power` is from 0 to 1. */
export function withoutPower(sky: Sky, night: number, power: number): Sky {
  if (power >= 1) return sky;
  const gone = (1 - power) * night;
  const darker = (c: Colour, by: number): Colour => [c[0] * by, c[1] * by, c[2] * by];
  return { ...sky, windowsLit: power <= 0 ? 0 : sky.windowsLit, lampsOn: sky.lampsOn && power > 0, ambient: sky.ambient * (1 - 0.58 * gone), sunStrength: sky.sunStrength * (1 - 0.35 * gone), fog: darker(sky.fog, 1 - 0.55 * gone), zenith: darker(sky.zenith, 1 - 0.35 * gone) };
}
