import { expect, test } from 'vitest';
import { createKeeper } from '../../../src/game/keeper.ts';

/** Writes that end when they are told to. */
function writes(): { write: () => Promise<void>; begun: () => number; end: (fail?: boolean) => Promise<void> } {
  let begun = 0;
  let settle: { yes(): void; no(e: Error): void } | null = null;
  return {
    write: () => {
      begun++;
      return new Promise<void>((yes, no) => (settle = { yes, no }));
    },
    begun: () => begun,
    async end(fail = false) {
      if (fail) settle?.no(new Error('broken'));
      else settle?.yes();
      for (let i = 0; i < 8; i++) await Promise.resolve();
    },
  };
}

test('play is kept every minute of it', async () => {
  const w = writes();
  const keeper = createKeeper(w.write, 1000, 3);
  for (let s = 1000; s < 1060; s += 0.5) keeper.tick(s, 3);
  expect(w.begun()).toBe(0);
  keeper.tick(1060, 3);
  expect(w.begun()).toBe(1);
  await w.end();
  for (let s = 1060; s < 1120; s += 0.5) keeper.tick(s, 3);
  expect(w.begun()).toBe(1);
  keeper.tick(1120.1, 3);
  expect(w.begun()).toBe(2);
});

test('a floor stepped onto for the first time is kept at once, but not more than every ten seconds', async () => {
  const w = writes();
  const keeper = createKeeper(w.write, 0, 5);
  keeper.tick(2, 5);
  expect(w.begun()).toBe(0);
  keeper.tick(3, 6);
  expect(w.begun()).toBe(1);
  await w.end();
  // Up the stairs, floor after floor.
  keeper.tick(7, 7);
  keeper.tick(12.9, 8);
  expect(w.begun()).toBe(1);
  keeper.tick(13, 8);
  expect(w.begun()).toBe(2);
  await w.end();
  keeper.tick(24, 8);
  expect(w.begun()).toBe(2);
});

test('one write at a time: a newer one waits, and there is never more than one waiting', async () => {
  const w = writes();
  const keeper = createKeeper(w.write, 0, 0);
  let [first, last] = [false, false];
  void keeper.keep().then(() => (first = true));
  expect(w.begun()).toBe(1);
  void keeper.keep();
  void keeper.keep();
  void keeper.keep().then(() => (last = true));
  expect(w.begun()).toBe(1);
  await w.end();
  expect([first, last, w.begun()]).toEqual([true, false, 2]);
  await w.end();
  expect([last, w.begun()]).toEqual([true, 2]);
});

test('a write that fails does not hold up the next, and what was waiting is written', async () => {
  const w = writes();
  const keeper = createKeeper(w.write, 0, 0);
  const all = [keeper.keep(), keeper.keep()];
  await w.end(true);
  expect(w.begun()).toBe(2);
  await w.end();
  await Promise.all(all);
  void keeper.keep();
  expect(w.begun()).toBe(3);
});
