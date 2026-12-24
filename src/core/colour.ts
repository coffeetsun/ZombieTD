/** Red, green and blue from 0 to 255, as they are written in the tables. */
export type Colour = readonly [r: number, g: number, b: number];

export const colourOf = (hex: string): Colour => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

export const shade = ([r, g, b]: Colour, by: number): Colour => {
  const channel = (v: number): number => Math.min(255, Math.round(v * by));
  return [channel(r), channel(g), channel(b)];
};

/** The first colour with this share of the second in it. */
export const blend = (a: Colour, b: Colour, share: number): Colour => {
  const channel = (i: 0 | 1 | 2): number => Math.round(a[i] + (b[i] - a[i]) * share);
  return [channel(0), channel(1), channel(2)];
};
