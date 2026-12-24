import { type Colour, colourOf } from '../core/colour.ts';

/**
 * Every colour the city is painted with, in ramps from dark to light. Muted and a little cold, to sit with the
 * person's clothes and skin: shadows lean to violet and lights to yellow, as theirs do. The strong warm colours are
 * kept for lamps, signs and lit windows.
 */
const HEX = {
  ink: ['#1a161d'],
  concrete: ['#3f3d46', '#5d5c63', '#7a7a7d', '#95948f', '#b1aea2'],
  plaster: ['#8c7f70', '#aa9c86', '#c4b79f', '#d9cfb8'],
  brick: ['#4c2f33', '#6d4241', '#8a5849', '#a5745c'],
  tile: ['#46585b', '#647a7b', '#849996', '#a9b9ae'],
  glass: ['#1f2833', '#2f3e4d', '#465b6b', '#69818e', '#9cb2b5'],
  asphalt: ['#2f3037', '#3d3e45', '#484a50', '#54565b', '#64666a'],
  paint: ['#a9a79c', '#cbc8ba', '#e4e0d0'],
  yellow: ['#8f7236', '#bd9a4a'],
  leaf: ['#27352f', '#364a35', '#4a6140', '#637a49', '#839256'],
  earth: ['#453a35', '#62534a', '#7f6e5b', '#9b8a70'],
  water: ['#23394a', '#30505f', '#436c78', '#7499a0'],
  metal: ['#394049', '#57616b', '#7e8890', '#a7aeaf'],
  warmLight: ['#b0703a', '#e2a04e', '#f4cb7f', '#fcecc0'],
  red: ['#5b2a30', '#9a413c'],
  blue: ['#2c3956', '#445a83', '#718bab'],
  green: ['#2c5449', '#4d8069'],
  wood: ['#3d2d2b', '#624739', '#876850'],
} as const;

export type RampName = keyof typeof HEX;

export const PALETTE: readonly Colour[] = Object.values(HEX).flat().map(colourOf);

/** For each ramp, where its colours are in the palette. */
export const RAMPS: Readonly<Record<RampName, readonly number[]>> = (() => {
  let next = 0;
  return Object.fromEntries(Object.entries(HEX).map(([name, list]) => [name, list.map(() => next++)])) as unknown as Record<RampName, number[]>;
})();

/** One colour of a ramp, counted from the dark end. Past either end it is the last one. */
export const inRamp = (name: RampName, at: number): number => {
  const ramp = RAMPS[name];
  return ramp[Math.max(0, Math.min(ramp.length - 1, at))] as number;
};
