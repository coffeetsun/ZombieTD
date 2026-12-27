import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { runAll } from '../src/core/steps.ts';
import { beginSteps, spreadUntil } from '../src/sim/outbreak/spread.ts';
import { CAR } from '../src/content/trains.ts';
import { propsAndMap } from '../src/sim/city/props.ts';
import { inCar } from '../src/sim/city/trains.ts';
import { SQUARE } from '../src/sim/outbreak/streets.ts';
import type { Landmark } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';

/**
 * The spread over a landmark from above, at 0, 2, 6, 24 and 72 hours: how many turned there are on every 1,000 m² of
 * a stretch of street, or of all floors of a building. It begins in the ringed buildings.
 *   node scripts/outbreak-sheet.ts [landmarks, by commas] [seed=1] [hours=0,2,6,24,72] [folder=out]
 */
const [names = 'shibuya-crossing', seedText = '1', hoursText = '0,2,6,24,72', folder = 'out'] = process.argv.slice(2);
const seed = Number(seedText);
/** One hue, from what hardly stands out of the dark ground to what does most. */
const STEPS: readonly (readonly [from: number, colour: string])[] = [[60, '#ffd9cc'], [25, '#fb9a80'], [10, '#e4573d'], [4, '#b02f24'], [1, '#7a2420'], [1e-6, '#4d2323']];
const [GROUND, NOTHING, STREET, INK, QUIET] = ['#14161a', '#2b2f36', '#1d2026', '#ece8df', '#a9a69f'];
const colour = (n: number, m2: number): string => (n === 0 ? NOTHING : (STEPS.find(([from]) => (n * 1000) / Math.max(30, m2) >= from)?.[1] ?? NOTHING));
const path = (rings: readonly (readonly number[])[]): string => rings.map((r) => `M${r.map((v, i) => `${i > 0 && i % 2 === 0 ? 'L' : ''}${v.toFixed(1)}`).join(' ')}Z`).join('');

const browser = await chromium.launch();
mkdirSync(folder, { recursive: true });
for (const name of names.split(',') as Landmark[]) {
  const place = placeOf(name, seed);
  // Where trains stand is known once this was made.
  propsAndMap(place, seed);
  const spread = runAll(beginSteps(place, seed));
  const houses = place.buildings.length;
  const floors = spread.census.lots.map((l) => l.floors.reduce((sum, f) => sum + f.area, 1));
  const panels: string[] = [];
  for (const hour of hoursText.split(',').map(Number)) {
    spreadUntil(spread, spread.began + hour * 60);
    const parts: string[] = [];
    for (const [i, s] of spread.streets.stretches.entries()) {
      if (s.area === 0) continue;
      const n = spread.turned[houses + i] as number;
      parts.push(`<rect x="${s.col * SQUARE + 1}" y="${s.row * SQUARE + 1}" width="${SQUARE - 2}" height="${SQUARE - 2}" fill="${n === 0 ? STREET : colour(n, s.area)}"/>`);
    }
    for (const [i, b] of place.buildings.entries()) parts.push(`<path d="${path(b.rings)}" fill="${colour(spread.turned[i] as number, floors[i] as number)}" stroke="${GROUND}" stroke-width="1"/>`);
    for (const [i, { train }] of spread.trains.entries()) {
      const n = spread.turned[houses + spread.streets.stretches.length + i] as number;
      const box = (c: (typeof train.cars)[number]): number[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).flatMap(([u, v]) => inCar(c, (u * CAR.long) / 2, v * CAR.half));
      parts.push(`<path d="${path(train.cars.map(box))}" fill="${colour(n, train.cars.length * CAR.long * CAR.half * 2)}" stroke="${QUIET}" stroke-width="0.6"/>`);
    }
    for (const i of spread.starts) parts.push(`<path d="${path(place.buildings[i]?.rings ?? [])}" fill="none" stroke="${INK}" stroke-width="${place.radius / 130}"/>`);
    const sum = (from: number, to: number): number => spread.turned.slice(from, to).reduce((a, b) => a + b, 0);
    const homes = place.buildings.flatMap((b, i) => (b.kind === 'flats' || b.kind === 'house' ? [i] : [])).reduce((n, i) => n + (spread.turned[i] as number), 0);
    const [inside, out] = [sum(0, houses), sum(houses, spread.turned.length)];
    const alive = [spread.living, spread.bitten, spread.children].reduce((n, list) => n + list.reduce((a, b) => a + b, 0), 0);
    panels.push(`<figure><svg viewBox="${-place.radius} ${-place.radius} ${place.radius * 2} ${place.radius * 2}">${parts.join('')}</svg><figcaption><b>${hour} h</b> ${(inside + out).toLocaleString('en')} turned: ${out.toLocaleString('en')} in the streets, ${homes.toLocaleString('en')} in homes, ${(inside - homes).toLocaleString('en')} in other buildings. ${alive.toLocaleString('en')} still there, ${spread.gone.toLocaleString('en')} gone, ${spread.dead.toLocaleString('en')} dead.</figcaption></figure>`);
  }
  const clock = `${Math.floor(spread.began / 60)}:${String(spread.began % 60).padStart(2, '0')}`;
  const legend = [...STEPS].reverse().map(([from, c]) => `<span><i style="background:${c}"></i>${from < 1 ? 'a few' : `${from} and more`}</span>`).join('');
  const page = await browser.newPage({ viewport: { width: 1500, height: 1130 }, deviceScaleFactor: 1 });
  await page.setContent(`<style>body{margin:16px;background:${GROUND};color:${INK};font:15px/1.4 system-ui,sans-serif}h1{font-size:19px;margin:0 0 4px}p{margin:0 0 12px;color:${QUIET}}main{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}figure{margin:0}svg{display:block;width:100%;background:${GROUND}}figcaption{color:${QUIET};margin-top:6px}b{color:${INK}}span{margin-right:16px;white-space:nowrap}i{display:inline-block;width:14px;height:14px;margin-right:6px;vertical-align:-2px}</style>
    <h1>${name}: it begins at ${clock} in ${spread.starts.map((i) => place.buildings[i]?.kind).join(', ')} (ringed)</h1><p>Turned on every 1,000 m² of street, and of a building's floors: ${legend}</p><main>${panels.join('')}</main>`);
  writeFileSync(`${folder}/outbreak-${name}.png`, await page.screenshot({ fullPage: true }));
  await page.close();
  console.log(`${folder}/outbreak-${name}.png`);
}
await browser.close();
