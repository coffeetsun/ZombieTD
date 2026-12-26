/** What stands in the streets and on the roofs. */
export const PROP_KINDS = ['lamp', 'tree', 'bush', 'car', 'bin', 'bench', 'busStop', 'bicycle', 'hydrant', 'bollard', 'vending', 'tank', 'acUnit', 'vent', 'railing', 'plant', 'hatch', 'skylight', 'duct', 'flowers', 'swing', 'slide', 'climber', 'seesaw', 'spring', 'bars', 'stepper', 'table', 'parkLamp', 'goal', 'hoop', 'net', 'fountain', 'statue', 'grave', 'hedge', 'stoneWall', 'tap', 'taxi', 'taxiSign', 'barrier', 'booth', 'parasol', 'lounger', 'carport'] as const;
export type PropKind = (typeof PROP_KINDS)[number];

/** Half of how long and wide those things are that are no round spot, in metres. Whoever stands on the ground goes around that box. */
export const BOXES: Readonly<Partial<Record<PropKind, readonly [halfLong: number, halfWide: number]>>> = {
  swing: [1.7, 0.7], slide: [1.7, 0.45], climber: [1.5, 1.5], seesaw: [1.4, 0.25], bars: [1.3, 0.12], stepper: [0.6, 0.4], table: [0.9, 0.8], goal: [1.5, 0.5], net: [6.2, 0.06], statue: [0.6, 0.6], grave: [0.35, 0.12], hedge: [1, 0.35], stoneWall: [1, 0.15], flowers: [0.6, 0.35], booth: [0.75, 0.75], carport: [2.2, 0.06],
};

/** Shapes of trees. A tree's variant is the place of its shape in this list, and as many again for a small one. Add at the end. */
export const TREE_SHAPES = ['round', 'needle', 'broad', 'column', 'spreading', 'twin', 'palm'] as const;

/** Whether somebody left the lights of a parked car on, or sits in it: the same cars each time, and few of them. */
export const hasLights = ({ x, z }: { x: number; z: number }): boolean => Math.abs(Math.round(x * 37 + z * 101)) % 11 === 0;

/** Body shapes of cars, in metres. Every car fits in 4.4 by 1.8. `hood` and `boot` are how long the parts before and behind the cabin are. */
export const CAR_BODIES = [
  { name: 'saloon', long: 4.4, wide: 1.78, high: 1.44, waist: 0.86, hood: 1.05, boot: 0.75, slope: 0.55, rear: 0.45 },
  { name: 'hatchback', long: 3.9, wide: 1.72, high: 1.5, waist: 0.9, hood: 0.85, boot: 0.12, slope: 0.55, rear: 0.3 },
  { name: 'boxy', long: 3.4, wide: 1.48, high: 1.72, waist: 0.92, hood: 0.5, boot: 0.04, slope: 0.28, rear: 0.08 },
  { name: 'tall', long: 4.4, wide: 1.8, high: 1.7, waist: 1.02, hood: 0.95, boot: 0.15, slope: 0.5, rear: 0.25 },
  { name: 'van', long: 4.4, wide: 1.72, high: 1.95, waist: 1.06, hood: 0.35, boot: 0.02, slope: 0.45, rear: 0.04 },
  { name: 'estate', long: 4.4, wide: 1.76, high: 1.48, waist: 0.88, hood: 1.0, boot: 0.1, slope: 0.55, rear: 0.35 },
] as const;

export const CAR_COLOURS = ['#e6e4dc', '#c9cbcc', '#8b9094', '#4a4e55', '#2b2c32', '#8c3a37', '#3c4f78', '#5f7d92', '#5b6650', '#b9a584', '#6d4a3c', '#dcd3a8'] as const;
