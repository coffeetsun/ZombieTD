/** The game's clock: the day, and the minute of it from 0 up to 1440. */
export interface Clock {
  day: number;
  minute: number;
}

const DAY = 1440;
/** A day of the game is 40 real minutes. */
const MINUTES_A_SECOND = DAY / 2400;

/** The clock after so many seconds of play. */
export function advance(clock: Clock, realSeconds: number): Clock {
  if (!(realSeconds > 0) || !Number.isFinite(realSeconds)) return { day: clock.day, minute: clock.minute };
  const minutes = clock.minute + realSeconds * MINUTES_A_SECOND;
  const days = Math.floor(minutes / DAY);
  // A rest that rounds up to a whole day would not be a minute of any day.
  const minute = Math.min(minutes - days * DAY, DAY - 1e-9);
  return { day: clock.day + days, minute };
}

export const hourOf = (clock: Clock): number => clock.minute / 60;
