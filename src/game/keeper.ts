/** Seconds of play. So often it is kept in any case, and at most so often because somewhere new was seen. */
const [EVERY, AFTER_NEW] = [60, 10];

/** Decides when a game that is being played is written to the save, and sees to it that one write is under way at a time. */
export interface Keeper {
  /** One frame of play: the seconds played in all, and how many floors somebody has stepped onto. */
  tick(seconds: number, floors: number): void;
  /**
   * Keeps it now, as it is. While a write is under way the next one waits for it, and what is asked for meanwhile is
   * that same one: it writes whatever is so when its turn comes. Settles when what there was at the call is written.
   */
  keep(): Promise<void>;
}

/** `write` begins at once, before it waits for anything: the page may be on its way out. */
export function createKeeper(write: () => Promise<void>, seconds: number, floors: number): Keeper {
  let [kept, seen] = [seconds, floors];
  let [keptNew, now] = [Number.NEGATIVE_INFINITY, { seconds, floors }];
  let going: Promise<void> | null = null;
  let next: Promise<void> | null = null;
  const start = (): Promise<void> => {
    [kept, seen] = [now.seconds, now.floors];
    // One that fails is told by whoever writes, and must not stop those after it.
    const mine = write().catch(() => undefined);
    going = mine;
    void mine.then(() => {
      if (going === mine) going = null;
    });
    return mine;
  };
  const keep = (): Promise<void> => {
    if (!going) return start();
    return (next ??= going.then(() => {
      next = null;
      return start();
    }));
  };
  return {
    tick(at, count) {
      now = { seconds: at, floors: count };
      const isNew = count > seen && at - keptNew >= AFTER_NEW;
      if (!isNew && at - kept < EVERY) return;
      if (isNew) keptNew = at;
      // A write that waits already will have this in it.
      if (!next) void keep();
      kept = at;
    },
    keep,
  };
}
