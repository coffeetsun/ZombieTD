import { afterEach, expect, test, vi } from 'vitest';
import { createHolds } from '../../../src/game/holds.ts';
import type { Hold } from '../../../src/sim/save/store.ts';

afterEach(() => vi.useRealTimers());

/** The locks of a browser with several tabs, as far as they are needed: `die` is a tab that crashes. */
function browser() {
  type Held = { tab: number; lost(why: Error): void };
  type Asked = { tab: number; grant(): void };
  const held = new Map<string, Held>();
  const waiting = new Map<string, Asked[]>();
  const next = (name: string): void => {
    held.delete(name);
    waiting.get(name)?.shift()?.grant();
  };
  const channels: { tab: number; dead: boolean; onmessage: ((e: { data: unknown }) => void) | null }[] = [];
  const tab = (id: number) => {
    const request = (name: string, options: LockOptions, act: (lock: Lock | null) => unknown): Promise<unknown> =>
      new Promise((resolve, reject) => {
        const grant = (): void => {
          const mine: Held = { tab: id, lost: reject };
          held.set(name, mine);
          void Promise.resolve(act({ name, mode: 'exclusive' })).then((value) => {
            if (held.get(name) === mine) next(name);
            resolve(value);
          });
        };
        if (options.steal) {
          held.get(name)?.lost(new DOMException('stolen', 'AbortError'));
          return grant();
        }
        if (!held.has(name)) return grant();
        if (options.ifAvailable) return void Promise.resolve(act(null)).then(resolve);
        const asked: Asked = { tab: id, grant };
        waiting.set(name, [...(waiting.get(name) ?? []), asked]);
        options.signal?.addEventListener('abort', () => {
          waiting.set(name, (waiting.get(name) ?? []).filter((w) => w !== asked));
          reject(new DOMException('no answer', 'AbortError'));
        });
      });
    const channel = () => {
      const own: (typeof channels)[number] = { tab: id, dead: false, onmessage: null };
      channels.push(own);
      return {
        set onmessage(act: (e: { data: unknown }) => void) {
          own.onmessage = act;
        },
        postMessage: (data: unknown) => {
          for (const c of channels) if (c !== own && !c.dead) queueMicrotask(() => c.onmessage?.({ data }));
        },
      };
    };
    return createHolds({ request } as unknown as LockManager, channel as never);
  };
  return {
    tab,
    freeze: (id: number) => channels.forEach((c) => c.tab === id && (c.dead = true)),
    die(id: number) {
      this.freeze(id);
      for (const [name, h] of [...held]) if (h.tab === id) next(name);
    },
  };
}
const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

test('a save open in one tab is not to be had in another until it is let go', async () => {
  const b = browser();
  const [one, two] = [b.tab(1), b.tab(2)];
  const mine = await one.hold('a');
  expect(mine).not.toBeNull();
  expect(await two.hold('a')).toBeNull();
  expect(await two.hold('b')).not.toBeNull();
  mine?.release();
  await settle();
  expect(await two.hold('a')).not.toBeNull();
});

test('a tab that is asked for its save keeps the last of the play, lets go, and is told', async () => {
  const b = browser();
  const [one, two] = [b.tab(1), b.tab(2)];
  const mine = (await one.hold('a')) as Hold;
  const log: string[] = [];
  mine.onAsked(async () => {
    await settle();
    log.push('kept');
  });
  mine.onLost(() => log.push('lost'));
  await two.take('a').then(() => log.push('taken'));
  expect(log).toEqual(['kept', 'lost', 'taken']);
  expect(await one.hold('a')).toBeNull();
});

test('a tab that does not answer loses its save, and hears of it', async () => {
  vi.useFakeTimers();
  const b = browser();
  const [one, two] = [b.tab(1), b.tab(2)];
  const mine = (await one.hold('a')) as Hold;
  let lost = 0;
  mine.onLost(() => lost++);
  b.freeze(1);
  let taken = false;
  void two.take('a').then(() => (taken = true));
  await vi.advanceTimersByTimeAsync(1000);
  expect(taken).toBe(false);
  await vi.advanceTimersByTimeAsync(2000);
  expect([taken, lost]).toEqual([true, 1]);
  // Letting go of what is lost takes nothing from the other tab.
  mine.release();
  await vi.advanceTimersByTimeAsync(10);
  expect(await one.hold('a')).toBeNull();
});

test('whoever asks after it is lost is told so at once', async () => {
  const b = browser();
  const mine = (await b.tab(1).hold('a')) as Hold;
  await b.tab(2).take('a');
  let lost = 0;
  mine.onLost(() => lost++);
  expect(lost).toBe(1);
});

test('letting go oneself is not losing it', async () => {
  const mine = (await browser().tab(1).hold('a')) as Hold;
  let lost = 0;
  mine.onLost(() => lost++);
  mine.release();
  await settle();
  expect(lost).toBe(0);
});

test('a tab that crashed leaves nothing locked', async () => {
  const b = browser();
  await b.tab(1).hold('a');
  b.die(1);
  expect(await b.tab(2).hold('a')).not.toBeNull();
});

test('without locks, or with ones that fail, everybody may play', async () => {
  expect(await createHolds(undefined, () => null).hold('a')).not.toBeNull();
  const broken = { request: () => Promise.reject(new Error('denied')) } as unknown as LockManager;
  expect(await createHolds(broken, () => null).hold('a')).not.toBeNull();
  expect(await createHolds(broken, () => null).take('a')).not.toBeNull();
});
