/** Long work cut into steps: each stop says how much is done. Run it all at once, or a little each frame. */
export type Steps<T> = Generator<{ done: number; total: number }, T, void>;

export function runAll<T>(steps: Steps<T>): T {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

/** Work that is a part of other work: at every stop it says how much of that is done. */
export function* partOf<T>(steps: Steps<T>, now: { done: number; total: number }): Steps<T> {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
    yield now;
  }
}
