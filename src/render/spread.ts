import type { Steps } from '../core/steps.ts';

/** Work longer than this in one go, in milliseconds, would stop the picture. */
const SLICE = 10;

export interface Pace {
  now(): number;
  /** Lets the page draw and answer touches. */
  pause(): Promise<void>;
}

export const FRAMES: Pace = {
  now: () => performance.now(),
  pause: () => new Promise((resolve) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => resolve()) : setTimeout(resolve, 0))),
};

/** Runs long work a little each frame. */
export async function spread<T>(steps: Steps<T>, onStep: (done: number, total: number) => void, pace: Pace = FRAMES): Promise<T> {
  let began = pace.now();
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
    onStep(next.value.done, next.value.total);
    if (pace.now() - began < SLICE) continue;
    await pace.pause();
    began = pace.now();
  }
}
