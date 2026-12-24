/** Long work cut into steps: each stop says how much is done. Run it all at once, or a little each frame. */
export type Steps<T> = Generator<{ done: number; total: number }, T, void>;

export function runAll<T>(steps: Steps<T>): T {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}
