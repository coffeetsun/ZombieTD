import type { InsideFloor } from './surfaces.ts';

/**
 * What every sound is: its base loudness, how far it carries in metres (0 for close/non-positional sounds),
 * its priority when capping at 24 voices, and its approximate duration in seconds.
 */

export const MAX_VOICES = 26;
/** Sounds of a lower priority than `CLOSE` (steps and groans of a crowd) leave so many voices free for what happens to the person. */
export const [CLOSE, KEPT_FREE] = [5, 6];
/** Metres at which distant world sounds fade away in the open. */
export const HEAR_FAR = 40;

export interface SoundSpec {
  /** Base gain from 0 to 1 before distance attenuation and master volume. */
  gain: number;
  /** Max hearing distance in metres; 0 means non-positional (heard directly by the player). */
  far: number;
  /** Higher priority wins when capping voices at MAX_VOICES. */
  priority: number;
  /** Approximate duration in seconds for active-voice accounting. */
  duration: number;
}

export const SOUNDS = {
  // Player footsteps by surface underfoot.
  'step-road': { gain: 0.24, far: 0, priority: 5, duration: 0.09 },
  'step-pavement': { gain: 0.22, far: 0, priority: 5, duration: 0.08 },
  'step-grass': { gain: 0.20, far: 0, priority: 5, duration: 0.11 },
  'step-tile': { gain: 0.24, far: 0, priority: 5, duration: 0.08 },
  'step-wood': { gain: 0.25, far: 0, priority: 5, duration: 0.10 },
  'step-carpet': { gain: 0.14, far: 0, priority: 5, duration: 0.10 },
  'step-metal': { gain: 0.28, far: 0, priority: 5, duration: 0.14 },
  'step-platform': { gain: 0.24, far: 0, priority: 5, duration: 0.09 },
  'step-glass': { gain: 0.34, far: 0, priority: 6, duration: 0.17 },

  // Doors and lifts.
  'door-wood-open': { gain: 0.34, far: 18, priority: 6, duration: 0.26 },
  'door-wood-shut': { gain: 0.40, far: 20, priority: 6, duration: 0.20 },
  'door-metal-open': { gain: 0.36, far: 22, priority: 6, duration: 0.28 },
  'door-metal-shut': { gain: 0.44, far: 24, priority: 6, duration: 0.22 },
  'door-glass-open': { gain: 0.30, far: 18, priority: 6, duration: 0.22 },
  'door-glass-shut': { gain: 0.36, far: 20, priority: 6, duration: 0.18 },
  'door-slide': { gain: 0.28, far: 18, priority: 6, duration: 0.38 },
  'door-carriage': { gain: 0.38, far: 22, priority: 6, duration: 0.42 },
  'door-shutter': { gain: 0.44, far: 28, priority: 6, duration: 0.45 },
  'lift-door': { gain: 0.28, far: 16, priority: 6, duration: 0.35 },
  'lift-chime': { gain: 0.22, far: 18, priority: 6, duration: 0.45 },

  // The turned and door beating.
  'turned-groan': { gain: 0.90, far: HEAR_FAR, priority: 4, duration: 0.72 },
  'turned-hunt': { gain: 0.80, far: HEAR_FAR, priority: 5, duration: 0.65 },
  'turned-step': { gain: 0.40, far: 26, priority: 2, duration: 0.14 },
  'turned-lurch': { gain: 0.42, far: 18, priority: 7, duration: 0.28 },
  'door-beat': { gain: 0.56, far: HEAR_FAR, priority: 6, duration: 0.24 },
  'door-crash': { gain: 0.72, far: HEAR_FAR, priority: 8, duration: 0.58 },
  'door-beat-glass': { gain: 0.52, far: HEAR_FAR, priority: 6, duration: 0.26 },
  'glass-break': { gain: 0.70, far: HEAR_FAR, priority: 8, duration: 0.60 },
  'body-fall': { gain: 0.44, far: 26, priority: 7, duration: 0.28 },

  // Fighting.
  'swing-light': { gain: 0.55, far: 0, priority: 7, duration: 0.16 },
  'swing-heavy': { gain: 0.34, far: 0, priority: 7, duration: 0.24 },
  shove: { gain: 0.32, far: 0, priority: 7, duration: 0.18 },
  kick: { gain: 0.36, far: 0, priority: 7, duration: 0.18 },
  'hit-blunt': { gain: 0.54, far: 0, priority: 8, duration: 0.18 },
  'hit-blade': { gain: 0.46, far: 0, priority: 8, duration: 0.16 },
  'hit-clang': { gain: 0.58, far: 0, priority: 8, duration: 0.32 },
  'hit-shove': { gain: 0.40, far: 0, priority: 8, duration: 0.16 },
  'hit-kick': { gain: 0.48, far: 0, priority: 8, duration: 0.18 },
  'held-grab': { gain: 0.44, far: 0, priority: 9, duration: 0.24 },
  'held-free': { gain: 0.42, far: 0, priority: 9, duration: 0.24 },
  'wound-bite': { gain: 0.56, far: 0, priority: 9, duration: 0.22 },
  'wound-hit': { gain: 0.42, far: 0, priority: 8, duration: 0.18 },
  struggle: { gain: 0.32, far: 0, priority: 7, duration: 0.22 },
  'weapon-break': { gain: 0.50, far: 0, priority: 8, duration: 0.30 },

  // Locks, and what opens them.
  'lock-rattle': { gain: 0.34, far: 0, priority: 7, duration: 0.24 },
  'lock-turn': { gain: 0.34, far: 0, priority: 7, duration: 0.16 },
  'lock-pick': { gain: 0.26, far: 0, priority: 6, duration: 0.22 },
  'lock-snap': { gain: 0.36, far: 0, priority: 7, duration: 0.10 },
  'lock-pry': { gain: 0.46, far: 0, priority: 7, duration: 0.42 },
  'lock-knock': { gain: 0.42, far: 0, priority: 7, duration: 0.42 },

  // Climbing.
  'climb-ladder': { gain: 0.30, far: 0, priority: 6, duration: 0.16 },
  'climb-rope': { gain: 0.24, far: 0, priority: 6, duration: 0.26 },
  'climb-sill': { gain: 0.26, far: 0, priority: 6, duration: 0.18 },
  'climb-land': { gain: 0.32, far: 0, priority: 6, duration: 0.16 },
  'ladder-set': { gain: 0.40, far: 0, priority: 7, duration: 0.42 },
  'ladder-fall': { gain: 0.62, far: 0, priority: 8, duration: 0.80 },
  'rope-tie': { gain: 0.30, far: 0, priority: 6, duration: 0.40 },
  'pane-open': { gain: 0.32, far: 0, priority: 6, duration: 0.34 },
  'pane-shut': { gain: 0.36, far: 0, priority: 6, duration: 0.24 },

  // Guns. Nothing else is as loud.
  'shot-pistol': { gain: 0.95, far: 0, priority: 10, duration: 0.55 },
  'shot-shotgun': { gain: 1.00, far: 0, priority: 10, duration: 0.80 },
  'shot-rifle': { gain: 1.00, far: 0, priority: 10, duration: 0.95 },
  'gun-empty': { gain: 0.36, far: 0, priority: 9, duration: 0.07 },
  'gun-load': { gain: 0.34, far: 0, priority: 7, duration: 0.14 },

  // What is ridden and driven. How an engine, wheels, a chain and a train go on is in two beds.
  'car-door': { gain: 0.44, far: 0, priority: 7, duration: 0.22 },
  'car-chirp': { gain: 0.4, far: 0, priority: 8, duration: 0.3 },
  'engine-crank': { gain: 0.5, far: 0, priority: 8, duration: 0.75 },
  'engine-off': { gain: 0.42, far: 0, priority: 8, duration: 0.5 },
  horn: { gain: 0.72, far: 0, priority: 10, duration: 0.7 },
  crash: { gain: 0.95, far: 0, priority: 10, duration: 0.8 },
  bump: { gain: 0.46, far: 0, priority: 8, duration: 0.2 },
  'tyre-burst': { gain: 0.7, far: 0, priority: 9, duration: 0.5 },
  'tyre-skid': { gain: 0.42, far: 0, priority: 7, duration: 0.5 },
  'train-bell': { gain: 0.6, far: 0, priority: 9, duration: 1 },

  // Hands, switches, body and power transitions.
  'hand-rummage': { gain: 0.40, far: 0, priority: 5, duration: 0.32 },
  'hand-eat': { gain: 0.36, far: 0, priority: 5, duration: 0.24 },
  'hand-drink': { gain: 0.22, far: 0, priority: 5, duration: 0.28 },
  'hand-pour': { gain: 0.40, far: 0, priority: 5, duration: 0.36 },
  'hand-stove': { gain: 0.24, far: 0, priority: 5, duration: 0.38 },
  'hand-bandage': { gain: 0.34, far: 0, priority: 5, duration: 0.28 },
  'bag-zip': { gain: 0.45, far: 0, priority: 6, duration: 0.22 },
  'switch-click': { gain: 0.26, far: 0, priority: 6, duration: 0.06 },
  'breath-pant': { gain: 0.26, far: 0, priority: 6, duration: 0.45 },
  'power-down': { gain: 0.44, far: 0, priority: 9, duration: 1.1 },
  'power-up': { gain: 0.30, far: 0, priority: 8, duration: 0.6 },

  // Screen / UI.
  'ui-tick': { gain: 0.16, far: 0, priority: 10, duration: 0.04 },
  'ui-death': { gain: 0.42, far: 0, priority: 10, duration: 1.6 },
  'ui-wake': { gain: 0.30, far: 0, priority: 10, duration: 0.9 },
} as const satisfies Record<string, SoundSpec>;

export type SoundId = keyof typeof SOUNDS;

/** What a step sounds like on each floor that rooms wear. */
export const UNDERFOOT: Readonly<Record<InsideFloor, SoundId>> = {
  'floor-concrete': 'step-pavement',
  'floor-boards': 'step-wood',
  'floor-boards-dark': 'step-wood',
  'floor-boards-pale': 'step-wood',
  'floor-parquet': 'step-wood',
  'floor-carpet': 'step-carpet',
  'floor-carpet-red': 'step-carpet',
  'floor-carpet-sand': 'step-carpet',
  'floor-straw': 'step-carpet',
  'floor-rubber': 'step-carpet',
  'floor-tile': 'step-tile',
  'floor-lino': 'step-tile',
  'floor-lino-brown': 'step-tile',
  'floor-check': 'step-tile',
  'floor-small-tiles': 'step-tile',
  'floor-white': 'step-tile',
  'floor-dark-tiles': 'step-tile',
  'floor-terrazzo': 'step-tile',
  'floor-polished': 'step-tile',
  'floor-red-tiles': 'step-tile',
  'floor-hex': 'step-tile',
};

export const BEDS = ['rain', 'wind', 'hum', 'escalator', 'tap', 'breath', 'heartbeat', /** An engine, by how fast it turns; and wheels on a road, a chain, or a train on its rails. */ 'motor', 'wheels'] as const;
export type BedId = (typeof BEDS)[number];

export const SOUND_DEFAULTS = { muted: false, volume: 0.8 } as const;
