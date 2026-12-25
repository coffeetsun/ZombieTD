/**
 * Which fingers are on an element. The system can take a finger away without a word: a swipe from the edge, a call,
 * another app. One that stayed in the list would make a pinch of every drag after it, so everybody who follows fingers
 * does it here.
 */
export interface FingerWatch<T> {
  /** A finger came down: what is to be known of it while it is there, or null for one that is none of ours. */
  down(e: PointerEvent): T | null;
  move?(e: PointerEvent, was: T): void;
  /** It is not there any more. With `lifted` somebody took it off the glass, without it was lost on the way. */
  gone(id: number, was: T, lifted: PointerEvent | null): void;
}

/** Gives back the fingers that are down, by their ids. What is known of one may be set anew. */
export function followFingers<T>(el: HTMLElement, watch: FingerWatch<T>, signal?: AbortSignal): Map<number, T> {
  const held = new Map<number, T>();
  /** The last finger that came down, whether or not it is one of ours. */
  let last: PointerEvent | null = null;
  const on = signal ? { signal } : {};
  const forget = (id: number, lifted: PointerEvent | null = null): void => {
    const was = held.get(id);
    if (was === undefined) return;
    held.delete(id);
    watch.gone(id, was, lifted);
  };
  const all = (): void => {
    for (const id of [...held.keys()]) forget(id);
  };
  const begin = (e: PointerEvent): void => {
    last = e;
    const mark = watch.down(e);
    if (mark !== null) held.set(e.pointerId, mark);
  };
  el.addEventListener('pointerdown', begin, on);
  // Right after that comes a count of what is on the glass. When it is this finger alone, all others we know of are
  // gone, and it is looked at again as the first. (`isPrimary` would say so sooner, but not surely on every device.)
  el.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || last?.pointerType !== 'touch') return;
      const stale = [...held.keys()].filter((id) => id !== last?.pointerId);
      if (stale.length === 0) return;
      stale.forEach((id) => forget(id));
      held.delete(last.pointerId);
      begin(last);
    },
    { ...on, passive: true },
  );
  el.addEventListener(
    'pointermove',
    (e) => {
      const was = held.get(e.pointerId);
      if (was !== undefined) watch.move?.(e, was);
    },
    on,
  );
  el.addEventListener('pointerup', (e) => forget(e.pointerId, e), on);
  for (const type of ['pointercancel', 'lostpointercapture'] as const) el.addEventListener(type, (e) => forget(e.pointerId), on);
  // Tests of gestures run where there is no page.
  if (typeof window !== 'undefined') window.addEventListener('blur', all, on);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', all, on);
  return held;
}
