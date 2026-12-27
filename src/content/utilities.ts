/** Power and water: when they fail, and what still works then. Days are those of the calendar, the first morning being day 1. */

/** The day on which the power fails for good, and hours of short cuts and flickering before it. */
export const POWER = { fails: [4, 9], hour: [7, 23], warns: [26, 46], /** Minutes between two cuts and of one, near the end. */ between: [90, 420], cut: [4, 38] } as const;
/** The water fails between these days, so many days after the power, and runs brown for so many hours before. */
export const WATER_FAILS = { fails: [7, 14], after: [2, 5], brown: [20, 30] } as const;

/** Seconds that somebody needs to push panes apart that slid by themselves, and the share of their pace that is left meanwhile. */
export const PANES = { seconds: 2.2, pace: 0.12 } as const;
/** Real seconds between two flickers of the lamps while the power is failing, and how long one lasts. */
export const FLICKERS = { every: 7, lasts: 0.35 } as const;
