import { expect, test } from 'vitest';
import { fill, type WalkMap } from '../../../../src/sim/city/walk.ts';

const count = (times: Uint8Array) => (i: number): void => void (times[i] = (times[i] as number) + 1);

test('two outlines side by side leave no square between them, even where their line goes through the middle of a row', () => {
  for (let origin = -40; origin < 40; origin += 0.7) {
    for (const cell of [0.2, 0.25, 0.125]) {
      const map: WalkMap = { cell, originX: origin, originZ: origin, width: 60, height: 60, blocked: new Uint8Array(3600), clear: new Int8Array(3600), cost: new Uint8Array(3600), decks: null, version: 0 };
      for (let k = 3; k < 56; k++) {
        const line = Math.round((origin + (k + 0.5) * cell) * 1000) / 1000;
        const times = new Uint8Array(3600);
        const [low, high] = [origin - 1, origin + 60 * cell + 1];
        fill(map, [[low, low, high, low, high, line, low, line]], count(times));
        fill(map, [[low, line, high, line, high, high, low, high]], count(times));
        expect(times.every((n) => n === 1), `${origin} ${cell} ${line}`).toBe(true);
      }
    }
  }
});
