/** What somebody can carry. Weights are grams as they are felt: a good rucksack bears a part of what is in it. */
export const LOADS = {
  /** Up to here one walks and runs as if one had nothing. */
  easy: 12_000,
  /** Over this nobody runs. */
  runs: 25_000,
  /** And over this nobody takes more. */
  most: 40_000,
  /** The share of their usual pace that is left at the most. In between it falls evenly. */
  slowest: 0.55,
} as const;

/** Litres in the hands: loose things, and one large thing by itself. With a bag in one hand there is only the other. */
export const HANDS = { both: { loose: 14, one: 90 }, other: { loose: 5, one: 14 } } as const;
