import { type Weather, WEATHERS, WEIGHTS } from '../../content/sky.ts';
import { createRng } from '../../core/rng.ts';

export { type Weather, WEATHERS } from '../../content/sky.ts';

/** Minutes for which the weather holds. */
const BLOCK = 180;
/** The blocks that begin at three and at six in the morning. */
const FOGGY: readonly number[] = [1, 2];

export function weatherAt(seed: number, day: number, minute: number): Weather {
  const block = Math.floor(minute / BLOCK);
  const may = WEATHERS.filter((w) => w !== 'fog' || FOGGY.includes(block));
  let left = createRng(seed).fork('weather', day, block).next() * may.reduce((sum, w) => sum + WEIGHTS[w], 0);
  for (const weather of may) {
    left -= WEIGHTS[weather];
    if (left < 0) return weather;
  }
  return 'clear';
}
