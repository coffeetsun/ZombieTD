/**
 * The turned of the first weeks: slow, half blind, and they hear well. Every number of how they sense and move is
 * here, and the rules in `src/sim/zombie/` only use them. Metres, seconds, and shares from 0 to 1.
 */

/** How far a noise carries in the open. The last ones are for what comes later: tools, glass, cars and guns. */
export const NOISES = {
  /** Somebody who crouches, walks and runs. */
  creep: 1.2,
  walk: 3.2,
  run: 9,
  /** A door that is opened or pushed shut. */
  door: 7,
  /** One of them beating on a door, and a door that gives. */
  beat: 22,
  crash: 40,
  /** A fight: hands and feet, a blow that lands, metal on something, somebody who falls, and somebody who struggles to get free. */
  scuffle: 6,
  blow: 10,
  clang: 16,
  fall: 9,
  struggle: 13,
  /** Looking through cupboards. */
  search: 5,
  force: 40,
  glass: 60,
  /** What is ridden and driven: with its engine on and standing, going, and going fast; whatever runs into something; its horn; and a train. */
  bicycle: 4,
  idles: 32,
  scooter: 70,
  motorbike: 110,
  car: 100,
  fast: 140,
  wreck: 120,
  horn: 150,
  train: 170,
  shot: 250,
} as const;
export type NoiseKind = keyof typeof NOISES;
/** What is left of it behind a wall, for each floor up or down, and in the heaviest rain out of doors. */
export const MUFFLED = { wall: 0.5, floor: 0.5, rain: 0.4 } as const;

/** How far they see somebody who walks: by day in the open, and at night. Rain takes as much as the night. In a room it is never as light as outside. */
export const SIGHT = { day: 25, night: 8, rain: 8, room: 15, roomAtNight: 9 } as const;
/** What is left of that for somebody who stands still, who crouches, who runs; and behind their back, where they notice only what is close. */
export const SEEN = { still: 0.7, crouched: 0.42, running: 1.25, behind: 0.2 } as const;
/** They see this far to both sides of where they look: the cosine of the angle. */
export const LOOKS = -0.05;
/** Metres from which a lamp behind a window or a torch draws them at night. */
export const LIGHTS = 30;
/** Metres over the floor that the eyes of somebody are who stands, and all of somebody who crouches. */
export const [EYES, CROUCHED] = [1.5, 1.05] as const;

/** Metres a second. The player walks 1.4. */
export const PACE = { wander: 0.36, drawn: 0.72, hunt: 0.98 } as const;
/** Nobody is quite as fast as the next: from this share of those to this. */
export const PACES = [0.82, 1.12] as const;
/** Seconds that one of them takes for the stairs of one floor. */
export const CLIMBS = 38;
/** Metres from their middle to their side, how near two of them come to each other, and how much room each likes. */
export const BODY = { round: 0.25, apart: 0.46, likes: 0.72 } as const;

/** Seconds and metres of what they do and for how long. */
export const MIND = {
  /** They notice at once, or after so long at most. */
  wakes: 0.9,
  /** After losing sight of somebody they still know where they went. */
  knows: 3,
  /** Nearer than this to a noise that a person made, they know that somebody is there and not only something. */
  close: 8,
  /** They beat on a door for so long after they last knew of somebody behind it, and those beside them for a part of that. */
  beats: 75,
  joins: 0.6,
  /** They look about where a noise was, or where they lost somebody, before they stand still again. */
  searches: 24,
  /** One that wanders walks for so long and stands for so long. */
  walks: [4, 13],
  stands: [5, 30],
  /** So near to where they wanted to go is there. */
  there: 1.4,
  /** They give up on a way that leads nowhere. */
  stuck: 9,
} as const;
/** The share of those who stand that walk about, by day, at night, and by day indoors. */
export const RESTLESS = { day: 0.16, night: 0.62, room: 0.1 } as const;

/** At arm's length they stop, reach and press. The more of them there are in reach, the slower somebody gets on. From so many in the way on they are held, and only part them bit by bit, by this share of their pace. */
export const PRESS = { reach: 0.85, slows: [1, 0.72, 0.52, 0.4, 0.32], held: 3, ahead: 0.75, parts: 0.12 } as const;

/**
 * At arm's length they lurch: they draw back first, which one sees, and whoever is still there after so many seconds is
 * grabbed. A blow in that time stops it, and so does a step away.
 */
export const LURCH = {
  /** On a stair they reach nobody who is so many metres higher or lower: the flights lie over each other. */
  over: 1.2,
  /** Metres from which they begin, and within which they catch somebody. */
  from: 0.95,
  catches: 1.12,
  /** Seconds that they draw back, and the share of it that is left behind somebody's back. */
  winds: [0.8, 1.15],
  behind: 0.6,
  /** Seconds that they stand before somebody until the first, and after one that caught nothing. */
  first: 0.55,
  again: [1.3, 2.6],
} as const;
/** One that is struck stops for so many seconds, so many metres further back. A shove throws them further, and for less long. */
export const STAGGERS = { lasts: [0.9, 1.4], back: 0.34, shoveLasts: [0.45, 0.85], shoved: 0.62 } as const;
/** One that is thrown down: seconds to fall, to lie there, and to get up. */
export const FALLS = { falls: 0.45, lies: [3.2, 5.4], rises: 1.5, back: 0.3 } as const;
/** Held by them. */
export const HOLD = {
  /** How near they come to somebody whom they hold, in metres. */
  near: 0.52,
  /** Seconds until somebody with all their breath is free of one, what is left of their strength without any, and how much longer each further one makes it. */
  free: 1.9,
  weak: 0.24,
  each: 0.7,
  /** From behind they are harder to get rid of. */
  behind: 1.45,
  /** The share of all breath that a second of it costs. */
  breath: 0.06,
  /** For so many seconds nothing happens. Then each of them bites or scratches so often in so many seconds. */
  first: 0.6,
  draws: 0.5,
  bites: 0.085,
  scratches: 0.09,
  /** How deep the bruise of one is that clothes turned, from least to most. */
  turned: [0.2, 0.6],
  /** What is left of their strength when nothing is left of their blows. */
  hurt: 0.6,
  /** Seconds between two times that the struggle is heard. */
  heard: 1.6,
  /** The share of them that fall when they are thrown off. The others stagger. */
  falls: 0.28,
  /** Held by so many with no breath left, somebody goes down under them: health a second, for each of them. */
  overrun: { by: 3, takes: 0.03 },
} as const;
/** Metres within which others that are up count as beside somebody who fights. */
export const BESIDE = 1.5;
/** Seconds without any of them near until somebody has a shove to spare again, and what near is. */
export const SPARE = { after: 5, near: 2.6 } as const;

/** Those who were put down stay where they fell, so many of them; and of so many more only the stain. */
export const DEAD = { most: 240, stains: 400 } as const;

/** How much harm one of them takes until it lies for good, from the least to the most (`harm` in `weapons.ts`). */
export const TAKES_SO_MUCH = [78, 128] as const;

/** One of them beats this often on a door, in seconds, and from so near, in metres. */
export const BEATS = { every: [1.1, 1.9], reach: 0.95 } as const;

/** Metres around the person within which they are bodies, how far one may go before it is a number again, and how many there are at most. */
export const NEAR = { within: 120, beyond: 138, most: 420 } as const;
/** Somebody who looks that way must not see one appear: only behind something, or further off than this. */
export const APPEARS_FROM = 46;
/** The same on the floor that somebody is on, where one looks over the walls: further off than this one may come out of another room. */
export const APPEARS_INSIDE = 17;
/** Bodies that have left their own street or floor are remembered one by one, so many of them. */
export const STRAYS = 320;
/** Of those in streets further off that hear a noise, the share that comes a stretch nearer. */
export const COMES = 0.4;
/** Seconds that they take for a stretch of street: another noise before that does not bring those further off nearer still. */
export const CALLED_AGAIN = 40;
