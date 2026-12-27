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
  // Not spread into arguments: a full-size place has more steps than a call may have of those.
  const ms = least.reduce((a, b) => Math.max(a, b), 0);
  return { ms, at: least.indexOf(ms), steps: least.length };
}
