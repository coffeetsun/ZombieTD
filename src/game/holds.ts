import type { Hold, Holds } from '../sim/save/store.ts';

/** Milliseconds that a tab has to keep its play and let go of a save. One that is asleep never answers. */
const ANSWER_MS = 2000;
const CHANNEL = 'moshi';

type Channel = Pick<BroadcastChannel, 'postMessage'> & { onmessage: ((e: MessageEvent) => void) | null };
const channelOf = (): Channel | null => (typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL));

/** One save that is held here. */
class Held implements Hold {
  private keep: (() => Promise<unknown>) | null = null;
  private tell: (() => void) | null = null;
  private state: 'held' | 'lost' | 'released' = 'held';
  private readonly free: () => void;
  constructor(free: () => void) {
    this.free = free;
  }
  onAsked(keep: () => Promise<unknown>): void {
    this.keep = keep;
  }
  onLost(act: () => void): void {
    if (this.state === 'lost') act();
    else this.tell = act;
  }
  release(): void {
    if (this.state === 'held') this.state = 'released';
    this.free();
  }
  lose(): void {
    if (this.state !== 'held') return;
    this.state = 'lost';
    this.tell?.();
    this.free();
  }
  async giveUp(): Promise<void> {
    await this.keep?.().catch(() => undefined);
    this.lose();
  }
}

/**
 * One tab at a time plays a save. The browser's own locks say which: they end with the tab, however it ends. Where there
 * are none everybody may play, and the store alone sees to it that nobody writes over what is newer.
 */
export function createHolds(locks: LockManager | undefined = globalThis.navigator?.locks, open: () => Channel | null = channelOf): Holds {
  const held = new Map<string, Held>();
  let channel: Channel | null = null;
  const listen = (): Channel | null => {
    if (channel) return channel;
    channel = open();
    if (channel) channel.onmessage = ({ data }: { data: unknown }) => {
      const id = typeof data === 'object' && data !== null && 'take' in data ? data.take : null;
      if (typeof id === 'string') void held.get(id)?.giveUp();
    };
    return channel;
  };
  const grasp = (id: string, options: LockOptions): Promise<Held | null> =>
    new Promise((resolve, reject) => {
      if (!locks) return resolve(new Held(() => undefined));
      let mine: Held | null = null;
      const had = (lock: Lock | null): Promise<void> | undefined => {
        if (!lock) return void resolve(null);
        return new Promise<void>((free) => {
          mine = new Held(() => {
            if (held.get(id) === mine) held.delete(id);
            free();
          });
          held.set(id, mine);
          resolve(mine);
        });
      };
      // It fails when another tab takes the save, or before there is anything to take.
      Promise.resolve(locks.request(`save:${id}`, options, had)).catch((error: unknown) => (mine ? mine.lose() : reject(error)));
    });
  /** Locks that do not work are as good as none. */
  const anyway = (): Held => new Held(() => undefined);
  return {
    async hold(id) {
      listen();
      return grasp(id, { ifAvailable: true }).catch(anyway);
    },
    async take(id) {
      listen()?.postMessage({ take: id });
      const patience = new AbortController();
      const waiting = setTimeout(() => patience.abort(), ANSWER_MS);
      try {
        return (await grasp(id, { signal: patience.signal })) ?? anyway();
      } catch {
        return (await grasp(id, { steal: true }).catch(anyway)) ?? anyway();
      } finally {
        clearTimeout(waiting);
      }
    },
  };
}
