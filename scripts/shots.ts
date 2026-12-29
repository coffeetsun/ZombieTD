import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { Spot } from '../src/sim/city/levels.ts';
import { Crowd } from '../src/sim/zombie/crowd.ts';
import { spreadUntil } from '../src/sim/outbreak/spread.ts';
import { cityOf } from '../tests/helpers/city.ts';
import { sceneIn } from '../tests/helpers/crowd.ts';
import type { Landmark } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * What shots do to a street, over minutes and over days, for tuning `NOISES.shot` and `COMES` in `src/content/zombies.ts`:
 *   node scripts/shots.ts [landmarks, by commas] [shots at once, by commas] [hours since it began]
 * Somebody who crouches in the open street in the middle shoots so often within a few seconds: how many stand within
 * 15, 40 and 120 metres of there before, and one, three and ten minutes later. Then, for a week, the same every noon:
 * how many the counts have within 120 metres each morning, beside what they would have had without a shot.
 */
const [names = 'levittown,harvard-yard,digbeth,shibuya-crossing', shotsText = '1,6', hoursText = '26'] = process.argv.slice(2);
if (names.includes(',')) {
  const run = promisify(execFile);
  const all = await Promise.all(names.split(',').map((n) => run(process.execPath, [import.meta.filename, n, shotsText, hoursText]).then((o) => o.stdout.trimEnd())));
  console.log('| Place | Shots | Within 15 m, before and after 1, 3, 10 min | Within 40 m | Within 120 m | After them | Within 120 m each morning for a week, a volley every noon | Without |\n|---|---|---|---|---|---|---|---|');
  console.log(all.join('\n'));
  process.exit();
}
const place = placeOf(names as Landmark);
const city = cityOf(names as Landmark);
const { map } = city;
/** An open spot of street near the middle. */
const here = ((): Spot => {
  for (let far = 0; far < 500; far += 2) for (let a = 0; a < 6.28; a += 0.4) {
    const [x, z] = [Math.cos(a) * far, Math.sin(a) * far];
    const i = Math.floor((z - map.originZ) / map.cell) * map.width + Math.floor((x - map.originX) / map.cell);
    if ((map.clear[i] ?? 0) >= 100) return { x, z, level: 0 };
  }
  throw new Error('no open ground');
})();
const STEP = 0.1;
/** They stay where they are, as somebody on a low roof would: nobody gets hold of them. */
const person = { at: here, speed: 0, crouched: true };
const near = (crowd: Crowd, within: number): number => crowd.bodies.filter((b) => !b.at.inside && Math.hypot(b.at.x - here.x, b.at.z - here.z) < within).length;
for (const shots of shotsText.split(',').map(Number)) {
  const scene = sceneIn(place, here, { before: (s) => spreadUntil(s, s.began + Number(hoursText) * 60) }, city);
  const { crowd } = scene;
  const seen: number[][] = [];
  const looks = (): void => void seen.push([15, 40, 120].map((m) => near(crowd, m)));
  let [time, after] = [0, 0];
  const goes = (seconds: number): void => {
    for (; seconds > 0; seconds -= STEP) {
      crowd.step(STEP, person);
      time += STEP;
    }
  };
  goes(4);
  looks();
  for (let n = 0; n < shots; n++) (crowd.noise('shot', here, true), goes(2));
  for (const minutes of [1, 3, 10]) {
    goes(minutes * 60 - after);
    after = minutes * 60;
    looks();
    if (minutes === 1) seen.push([crowd.bodies.filter((b) => b.state === 'hunting' || b.state === 'beating').length, crowd.bodies.filter((b) => b.state === 'drawn').length]);
  }
  const [before, one, state, three, ten] = seen as [number[], number[], number[], number[], number[]];
  const line = (k: number): string => [before, one, three, ten].map((s) => s[k]).join(', ');
  // The days: only the counts, which is what a street holds when somebody comes back to it.
  const week = (shoots: number): number[] => {
    const own = sceneIn(place, here, { before: (s) => spreadUntil(s, s.began + 20 * 60) }, city);
    const out: number[] = [];
    let { crowd: now } = own;
    for (let day = 1; day <= 7; day++) {
      spreadUntil(own.spread, own.spread.began + (20 + day * 24) * 60);
      now = new Crowd(own.world, day, { shifts: now.shifts, strays: now.kept(), dead: now.dead.kept?.() } as never);
      now.step(STEP, person);
      out.push(near(now, 120));
      for (let n = 0; n < shoots; n++) (now.noise('shot', here, true), now.step(STEP, person));
      for (let t = 0; t < 40; t += STEP) now.step(STEP, person);
    }
    return out;
  };
  console.log(`| ${names} | ${shots} | ${line(0)} | ${line(1)} | ${line(2)} | ${state[0]} hunt, ${state[1]} come | ${week(shots).join(', ')} | ${week(0).join(', ')} |`);
}
