import { expect, test } from '@playwright/test';
import { LANDMARKS, type Landmark } from '../helpers/landmarks.ts';
import { tripsIn } from './trips.ts';

/** Seconds of play that one way may take, and metres a second as the crow flies on top of that: a hospital may be at the other end of the place. */
const [PER_WAY, AT_LEAST] = [180, 1.5];
/** Somebody who stands this long at a stretch, in seconds, is stopped by something. The largest floors need nearly so long to be made. */
const STUCK = 25;

for (const name of [...LANDMARKS, 'lalibela', 'toa-payoh', 'jurong-east'] as readonly Landmark[]) {
  test(`${name}: in and out of twenty buildings by the real way`, async ({ page }) => {
    test.setTimeout(900_000);
    const trips = tripsIn(name);
    await page.setViewportSize({ width: 480, height: 320 });
    await page.goto(`/?shot=1&debug=1&ui=0&quality=low&place=${name}`);
    await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
    const wrong: string[] = [];
    let [played, frames, worst, entered] = [0, 0, 0, 0];
    const kinds = new Set<string>();
    for (const { building, kind, stops, door } of trips) {
      // To the door as somebody does who taps on a building, in, to each floor, and out again.
      for (const stop of [null, ...stops, null]) {
        const where = `${kind} ${building}, ${stop ? `floor ${stop.floor}` : 'before the door'}`;
        const way = await page.evaluate(
          ([b, s, out, least, speed, step, stuck]) => {
            const debug = window.__debug;
            if (!debug) throw new Error('no debug');
            const begin = debug.person();
            const most = least + (begin?.inside ? 0 : Math.hypot((begin?.x ?? 0) - out.x, (begin?.z ?? 0) - out.z) / speed);
            if (s) debug.walkInto(b, s.floor, s.x, s.z);
            else debug.walkTo(out.x, out.z, 0, true);
            let [time, sum, slowest, stood, still] = [0, 0, 0, 0, 0];
            const there = (): boolean => {
              const at = debug.person();
              return s ? at?.inside?.building === b && at.inside.floor === s.floor && !at.inside.stair && Math.hypot(at.x - s.x, at.z - s.z) < 1 : !at?.inside && Math.hypot((at?.x ?? 1e9) - out.x, (at?.z ?? 1e9) - out.z) < 1.5;
            };
            while (time < most && !there() && still < stuck) {
              // They run for an hour without a meal or a rest. Here it is about the ways: `days.spec.ts` is about needs.
              debug.setBody({ food: 2600, water: 2100, rest: 16, stamina: 1, winded: false, health: 1 });
              const on = debug.walkOn(step);
              [time, sum, slowest, stood] = [time + step, sum + on.mean * step, Math.max(slowest, on.worst), stood + on.stood];
              still = on.stood > step * 0.95 ? still + step : 0;
            }
            return { time, mean: sum / Math.max(step, time), worst: slowest, stood, there: there(), at: debug.person(), busy: debug.path() !== null };
          },
          [building, stop, door, PER_WAY, AT_LEAST, 1, STUCK] as const,
        );
        played += way.time;
        frames += way.mean * way.time;
        worst = Math.max(worst, way.worst);
        if (!way.there) wrong.push(`${where}: ${JSON.stringify(stop ?? door)} not reached, after ${way.time} s at ${JSON.stringify(way.at)}${way.busy ? ', still on the way' : ''}`);
        else if (stop) entered++;
      }
      kinds.add(kind);
    }
    console.log(`${name}: ${(played / 60).toFixed(1)} minutes, ${entered} floors of ${trips.length} buildings of ${kinds.size} kinds, a frame ${(frames / Math.max(1, played)).toFixed(1)} ms, the worst ${worst.toFixed(0)} ms`);
    expect(wrong, wrong.join('\n')).toEqual([]);
  });
}
