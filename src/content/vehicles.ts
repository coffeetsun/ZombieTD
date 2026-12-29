import type { Kind } from './kinds.ts';
import type { Story } from './outbreak.ts';
import type { Region } from './regions.ts';
import type { ThingId } from './things.ts';
import type { Place, WoundKind } from './wounds.ts';

/**
 * Everything that is ridden and driven: how large, heavy, quick and thirsty each is, how it is found, what a crash does
 * to it and to whoever sits in it, and how loud it is. The rules in `src/sim/vehicle/` only use these numbers. Metres,
 * seconds, kilograms, litres, and shares from 0 to 1.
 */
export const VEHICLE_KINDS = ['bicycle', 'scooter', 'motorbike', 'saloon', 'hatchback', 'boxy', 'tall', 'van', 'estate'] as const;
export type VehicleKind = (typeof VEHICLE_KINDS)[number];
/** What it is driven like. */
export type VehicleClass = 'bicycle' | 'motorbike' | 'car';

export interface VehicleFacts {
  is: VehicleClass;
  long: number;
  wide: number;
  high: number;
  /** With nobody in it. */
  weighs: number;
  /** Metres a second on a road, and backwards. */
  top: number;
  back: number;
  /** Metres a second that it gains and loses in a second. */
  gains: number;
  brakes: number;
  /** The smallest circle that its middle goes on, as its radius, and how hard it can go round a bend before it slides out of it. */
  circle: number;
  grip: number;
  /** What is left of its pace beside the road: on pavements, lawns and squares. */
  rough: number;
  /** Litres that the tank holds, that a kilometre takes, and that an hour of the game takes with the engine on. */
  tank: number;
  each: number;
  idles: number;
  /** Litres of room on and before its seats. Its boot is `BOOTS` in `loot/room.ts`. */
  seats: number;
  /** How much of a blow its front takes before the engine does, in metres a second. */
  soft: number;
}
const car = (long: number, wide: number, high: number, weighs: number, top: number, gains: number, circle: number, tank: number, each: number, seats: number): VehicleFacts => ({
  is: 'car', long, wide, high, weighs, top, back: 4.5, gains, brakes: 7, circle, grip: 6, rough: 0.6, tank, each, idles: 0.8, seats, soft: 4,
});
export const VEHICLES: Readonly<Record<VehicleKind, VehicleFacts>> = {
  bicycle: { is: 'bicycle', long: 1.75, wide: 0.6, high: 1.05, weighs: 15, top: 6.6, back: 0.7, gains: 1.8, brakes: 4.2, circle: 1.5, grip: 3.6, rough: 0.8, tank: 0, each: 0, idles: 0, seats: 0, soft: 1 },
  scooter: { is: 'motorbike', long: 1.8, wide: 0.7, high: 1.15, weighs: 110, top: 13, back: 0.9, gains: 2.8, brakes: 5.4, circle: 1.9, grip: 4.6, rough: 0.6, tank: 6, each: 0.45, idles: 0.25, seats: 0, soft: 2 },
  motorbike: { is: 'motorbike', long: 2.1, wide: 0.8, high: 1.2, weighs: 190, top: 22, back: 0.9, gains: 4.4, brakes: 6.4, circle: 2.6, grip: 5.4, rough: 0.55, tank: 14, each: 0.7, idles: 0.45, seats: 0, soft: 2.5 },
  //             long  wide  high  weighs top gains circle tank each seats
  saloon: car(4.4, 1.78, 1.44, 1350, 21, 3.1, 5.1, 48, 1.2, 260),
  hatchback: car(3.9, 1.72, 1.5, 1100, 20, 3, 4.7, 40, 1, 240),
  boxy: car(3.4, 1.48, 1.72, 880, 17, 2.5, 4.3, 30, 0.8, 200),
  tall: car(4.4, 1.8, 1.7, 1700, 20, 2.8, 5.3, 58, 1.6, 300),
  van: car(4.4, 1.72, 1.95, 1750, 17, 2.1, 5.7, 60, 1.7, 190),
  estate: car(4.4, 1.76, 1.48, 1420, 21, 3, 5.2, 50, 1.2, 270),
};
/** From so many metres a second on it is called fast: louder, and somebody on a bicycle runs out of breath. */
export const FAST = 11;

/** Which version of the rules for how vehicles are found a save has. Another content of the tables below means another one. */
export const VEHICLES_RULE = 1;

/** Two wheels that stand about, for each hectare of a town, by region: the map knows none. Bicycles, scooters, motorbikes. */
const TWO: Readonly<Partial<Record<Region, readonly [number, number, number]>>> = {
  japan: [2.2, 0.45, 0.2], taiwan: [0.7, 3.2, 0.3], china: [1.8, 1.8, 0.2], korea: [0.8, 0.8, 0.25], singapore: [0.8, 0.12, 0.35], malaysia: [0.3, 0.6, 0.9], hongkong: [0.3, 0.25, 0.4],
  'southeast-asia': [0.5, 2.6, 0.9], 'south-asia': [1.2, 1.2, 1.4], europe: [1, 0.3, 0.2], 'north-america': [0.5, 0.05, 0.1], 'latin-america': [0.5, 0.5, 0.7], africa: [0.5, 0.15, 0.7], oceania: [0.5, 0.05, 0.15], 'middle-east': [0.2, 0.3, 0.3],
};
export const twoWheels = (region: Region): readonly [bicycles: number, scooters: number, motorbikes: number] => TWO[region] ?? [0.7, 0.5, 0.4];
/** Never more of each kind than this, and never fewer than this in a place where anybody lives. */
export const TWO_WHEELS = { most: [170, 150, 60], least: [6, 2, 2] } as const;
/** Before whose doors they stand, by how often. What is not here has one now and then. */
export const LEFT_BY: Readonly<Partial<Record<Kind, number>>> = { station: 7, school: 5, flats: 3, house: 1.2, shop: 2.2, food: 2, supermarket: 4, mall: 4, office: 2, public: 2, hospital: 2, hotel: 1 };

/** How a vehicle is found: by what happened where it stands. */
export const FOUND = {
  /** How often it was left unlocked, and with its key in it. */
  open: { none: 0.03, early: 0.05, shut: 0.03, hurry: 0.5, turned: 0.22, died: 0.34 } satisfies Record<Story, number>,
  keyIn: { none: 0.008, early: 0.012, shut: 0.008, hurry: 0.26, turned: 0.1, died: 0.18 } satisfies Record<Story, number>,
  /** Of those that are open or have their key elsewhere, how often it lies on the ground beside the door. */
  dropped: { none: 0, early: 0.01, shut: 0, hurry: 0.09, turned: 0.09, died: 0.12 } satisfies Record<Story, number>,
  /** How full the tank is, from least to most; most are nearer the least. One in so many is as good as dry. */
  fuel: [0.06, 0.85],
  leans: 1.5,
  dry: 0.09,
  /** A battery that nobody charged: how often it is flat from the start, and so much more often with every day. */
  flat: 0.06,
  dies: 0.012,
  /** How often a tyre is flat. A bicycle has stood longer. */
  tyre: { bicycle: 0.24, motorbike: 0.07, car: 0.04 } satisfies Record<VehicleClass, number>,
  /** Bicycles that are chained to something, and scooters and motorbikes with their bars locked. */
  chained: 0.45,
} as const;

/** Breaking in and getting it to go: seconds of hands, and how often a first try does it. */
export const GETTING_IN = {
  /** The lock of a door by a pick, a window by a blow or an elbow, and the chain of a bicycle. */
  pick: { seconds: 7, sure: 0.24 },
  window: { seconds: 1.4, bare: 2.4, cuts: 0.45 },
  chain: { seconds: 6 },
  /** Under the wheel: each try, what somebody does who never did it, what practice adds, what a tool adds, and what one learns. */
  wire: { seconds: 11, sure: 0.1, skilled: 0.72, tool: 0.14, learns: [0.05, 0.16], /** How often a try that fails kills the battery. */ shorts: 0.035 },
  /** With its key. An engine that is hurt does not always start. */
  start: { seconds: 0.9, coughs: 0.6 },
  /** Filling a tank, sucking one out, pumping a tyre, and changing a battery. */
  pour: { seconds: 6 },
  siphon: { seconds: 9 },
  pump: { seconds: 8 },
  battery: { seconds: 14 },
} as const;
/** What helps to wire one, what fills a tank and how many litres are in one, and how many one can has room for. */
export const WIRES: ReadonlySet<ThingId> = new Set<ThingId>(['screwdriver', 'screwdriver-set', 'wire-cutters', 'pliers']);
export const CANS: Readonly<Partial<Record<ThingId, { litres: number; found: number }>>> = { 'petrol-can': { litres: 10, found: 700 } };
/** Tools that open a chain. */
export const CHAIN_CUTS: ReadonlySet<ThingId> = new Set<ThingId>(['bolt-cutters', 'hacksaw']);

/** What it does to a machine to be driven into something, by the metres a second that it stops from. */
export const CRASH = {
  /** Slower than this it is a bump. */
  from: 2.2,
  /** Stopping from this many over what its front takes ruins an engine, and it goes up like this. */
  ruins: 13,
  steep: 1.5,
  /** The share of it for something hit with the back or the side. */
  aside: 0.4,
  /** How often the windscreen goes, for every metre a second over the first. */
  glass: 0.07,
  /** A tyre: over a kerb at more than this, for every metre a second over it, and in a crash. */
  kerb: { from: 8, each: 0.006 },
  tyre: 0.02,
  /** Below this much an engine is hurt: it does not pull, and stops now and then. */
  hurt: 0.45,
} as const;

/** And to whoever sits in it. Somebody on two wheels is thrown off. */
export const THROWN = {
  /** Slower than this nothing happens to them: in a car with a belt on, without one, and on two wheels. */
  belted: 8.5,
  loose: 5.5,
  rider: 3.2,
  /** How often the belt was on. */
  belt: 0.72,
  /** Metres a second over that at which the worst of the wounds below comes, and at which there are two. */
  worst: 14,
  twice: 6,
  /** Health for every metre a second over that, and so much more for each one after `kills`. */
  health: 0.022,
  kills: 12,
  dies: 0.09,
  /** What they come away with, from the least to the worst: by how hard it was, each with where it may be. */
  comes: [
    ['bruise', ['chest', 'arm-left', 'arm-right', 'leg-left', 'leg-right', 'head']],
    ['sprain', ['hand-left', 'hand-right', 'leg-left', 'leg-right']],
    ['cut', ['head', 'hand-left', 'hand-right', 'arm-left', 'arm-right']],
    ['deep', ['head', 'leg-left', 'leg-right', 'chest']],
    ['break', ['arm-left', 'arm-right', 'leg-left', 'leg-right']],
  ] as readonly (readonly [WoundKind, readonly Place[]])[],
  /** Off two wheels skin goes first. */
  slides: [
    ['scratch', ['hand-left', 'hand-right', 'leg-left', 'leg-right', 'arm-left', 'arm-right']],
    ['bruise', ['arm-left', 'arm-right', 'leg-left', 'leg-right', 'chest']],
    ['cut', ['leg-left', 'leg-right', 'arm-left', 'arm-right', 'head']],
    ['sprain', ['hand-left', 'hand-right', 'leg-left', 'leg-right']],
    ['deep', ['head', 'leg-left', 'leg-right']],
    ['break', ['arm-left', 'arm-right', 'leg-left', 'leg-right']],
  ] as readonly (readonly [WoundKind, readonly Place[]])[],
  /** Seconds that they lie there. */
  down: 1.6,
} as const;

/** One of the turned before a machine that moves. */
export const RUNS_DOWN = {
  /** Slower than this it only pushes them; from the second on they fall. */
  pushes: 1.2,
  falls: 2.6,
  /** Harm for each metre a second over the first, for something that weighs this much, and the least share of that for a light one. */
  harm: 13,
  weighs: 1100,
  light: 0.35,
  /** What each costs: the share of its pace for a car and for something light, and of its engine for each metre a second. */
  slows: [0.07, 0.5],
  engine: 0.0016,
  glass: 0.012,
  /** On two wheels one falls when one is hit faster than this. */
  topples: 3.4,
  /** Seconds until the same one is hit again. */
  again: 0.7,
} as const;

/** Those who beat on a car with somebody in it: blows until a window gives, when one hears them. */
export const WINDOWS = { blows: 26 } as const;
/** How well one sleeps on the seats of a car, against a bed. */
export const CAR_SEATS = 0.6;

/** How the camera goes: metres that it is further back at full pace, and how many seconds after a finger turned it it comes round behind again. */
export const CHASE = { back: [6, 13], after: 2.2, turns: 0.9 } as const;

/** A train that somebody drives: metres a second, how it gains and loses them, and how far before the end of its rails it stops. */
export const TRAIN = { top: 11, gains: 0.8, brakes: 0.9, before: 2.5, /** Seconds of hands at the controls. */ starts: 3, /** The share of trains with an engine of their own, by which they go without the power of the line. */ own: 0.3, /** Metres a second on its battery, which lasts as far as the next platform: nobody is left between two of them for good. */ crawls: 5, /** Harm to whoever stands on the rails before it, and seconds between two times that it is heard. */ harm: 99, heard: 1.1 } as const;

/** The lamps of what has an engine: how far they light the road, how bright they are, and from how far off they draw the turned at night. */
export const HEADLAMPS = { reach: 34, bright: 1.25, ahead: true, seen: 60 } as const;
