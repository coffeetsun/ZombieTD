/**
 * How many people around the pin make a place too full to begin in without being told. The rule is
 * `src/sim/outbreak/crowding.ts`; what it measures at every landmark, beside who lives there, is in `docs/NEXT.md`.
 */

/** Metres around the pin that are looked at, and the minute of the first morning: the middle of those at which it can begin. */
export const AROUND = 150;
export const COUNTED_AT = 9 * 60 + 30;

/**
 * Grown people on each hectare (100 by 100 m) from which on a place is crowded. Between the fullest landmark where most
 * live through two weeks (some 220) and the emptiest where most do not (some 540).
 */
export const CROWDED_FROM = 350;
