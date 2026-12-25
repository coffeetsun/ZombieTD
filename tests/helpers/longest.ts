import type { Steps } from '../../src/core/steps.ts';

/**
 * The longest step of some work, in milliseconds. A busy machine holds up any step now and then, but not the same one
 * each time, so the shortest of a few runs counts.
 */
export function longest(work: () => Steps<unknown>, runs: number): { ms: number; at: number; steps: number } {
  const least: number[] = [];
  for (let run = 0; run < runs; run++) {
    const steps = work();
    for (let n = 0; ; n++) {
      const began = performance.now();
      const { done } = steps.next();
      least[n] = Math.min(least[n] ?? Infinity, performance.now() - began);
      if (done) break;
    }
  }
  const ms = Math.max(...least);
  return { ms, at: least.indexOf(ms), steps: least.length };
}
