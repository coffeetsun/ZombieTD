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

/** Numbers of a large list that are written between two stops. New memory is slow to write to the first time. */
const WRITTEN = 500_000;

type Numbers = Uint8Array | Int8Array | Uint16Array | Int16Array;

/** Writes one number all through a large list. */
export function* fillAll<T extends Numbers>(list: T, value: number, now: { done: number; total: number }): Steps<T> {
  for (let i = 0; i < list.length; i += WRITTEN) {
    list.fill(value, i, i + WRITTEN);
    yield now;
  }
  return list;
}

/** Writes a large list over another of the same size. */
export function* copyAll<T extends Numbers>(from: T, to: T, now: { done: number; total: number }): Steps<T> {
  for (let i = 0; i < from.length; i += WRITTEN) {
    to.set(from.subarray(i, i + WRITTEN), i);
    yield now;
  }
  return to;
}
