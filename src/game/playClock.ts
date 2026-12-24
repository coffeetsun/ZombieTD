/** Counts the seconds a save has been played. Times are in milliseconds. */
export interface PlayClock {
  pause(now: number): void;
  resume(now: number): void;
  seconds(now: number): number;
}

export function createPlayClock(before: number, now: number): PlayClock {
  let counted = before;
  let since: number | null = now;
  const seconds = (at: number): number => counted + (since === null ? 0 : (at - since) / 1000);
  return {
    seconds,
    pause(at) {
      counted = seconds(at);
      since = null;
    },
    resume(at) {
      since ??= at;
    },
  };
}
