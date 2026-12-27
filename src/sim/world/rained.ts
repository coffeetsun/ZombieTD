import { WEATHER_TABLE } from '../../content/sky.ts';
import { weatherAt } from './weather.ts';

/** Minutes for which a weather holds at least, and days that are looked back. */
const [STEP, BACK] = [180, 30];
/** Hours of full rain between two minutes, counted from the first midnight. */
export function rainedBetween(seed: number, from: number, to: number): number {
  let sum = 0;
  for (let at = Math.max(from, to - BACK * 1440); at < to; ) {
    const next = Math.min(to, (Math.floor(at / STEP) + 1) * STEP);
    sum += ((next - at) / 60) * WEATHER_TABLE[weatherAt(seed, 1 + Math.floor(at / 1440), at % 1440)].rain;
    at = next;
  }
  return sum;
}
