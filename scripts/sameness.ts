import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { LANDMARKS, type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { type Pair, pairsOf, type Unit } from '../tests/helpers/sameness.ts';
import { sampledUnits } from '../tests/helpers/sampled.ts';
import { frameIn } from '../tests/helpers/city.ts';
import { planFloor } from '../src/sim/building/rules/index.ts';
import type { FloorPlan } from '../src/sim/building/plan.ts';

/**
 * How alike the rooms of a place are, by role: `node scripts/sameness.ts [landmarks, by commas] [address of a preview]`.
 * With a preview running (`npm run preview`) the worst pair of each role is photographed side by side into `out/sameness/`.
 */
const [names = '', server = ''] = process.argv.slice(2);
/** No two of a role should be more alike than this. */
const BAR = 0.6;
const wanted = names === '' ? [...LANDMARKS] : RECORDED.filter((l) => names.split(',').includes(l));
const all: { landmark: Landmark; pair: Pair }[] = [];
for (const landmark of wanted) for (const pair of pairsOf(sampledUnits(landmark))) all.push({ landmark, pair });

const byRole = Map.groupBy(all, ({ pair }) => pair.role);
const rows = [...byRole].map(([role, list]) => {
  const sorted = list.toSorted((a, b) => b.pair.sameness - a.pair.sameness);
  const [worst] = sorted as [(typeof list)[number]];
  return { role, sorted, worst, over: list.filter(({ pair }) => pair.sameness > BAR).length };
});
rows.sort((a, b) => b.worst.pair.sameness - a.worst.pair.sameness);
const at = (u: Unit): string => `${u.building}/${u.floor}/${u.room}`;
console.log('| Role | Pairs | Over 0.6 | Worst | One in a hundred over | Half under | The worst two |\n|---|---|---|---|---|---|---|');
for (const { role, sorted, worst, over } of rows) {
  const share = (s: number): string => (sorted[Math.floor((sorted.length - 1) * s)] as (typeof sorted)[number]).pair.sameness.toFixed(2);
  console.log(`| ${role} | ${sorted.length} | ${over} | ${share(0)} | ${share(0.01)} | ${share(0.5)} | ${worst.landmark} ${at(worst.pair.a)} and ${at(worst.pair.b)} |`);
}

if (server !== '') {
  mkdirSync('out/sameness', { recursive: true });
  const browser = await chromium.launch();
  for (const { role, worst } of rows) {
    const halves = await Promise.all([worst.pair.a, worst.pair.b].map(async (u) => {
      const frame = frameIn(worst.landmark, u.building);
      const plan = frame && (planFloor(frame, u.floor, 1) as FloorPlan);
      const ring = plan?.rooms[u.room]?.ring ?? [0, 0];
      const [xs, zs] = [ring.filter((_, i) => i % 2 === 0), ring.filter((_, i) => i % 2 === 1)];
      const [x, z] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
      const page = await browser.newPage({ viewport: { width: 700, height: 600 } });
      await page.goto(`${server}/?shot=1&ui=0&place=${worst.landmark}&building=${u.building}&floor=${u.floor}&x=${x.toFixed(2)}&z=${z.toFixed(2)}&distance=${Math.min(24, 5 + Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))).toFixed(1)}&pitch=62`);
      await page.locator('body[data-ready="1"]').waitFor({ timeout: 90_000 });
      const shot = await page.screenshot({ type: 'png' });
      await page.close();
      return shot.toString('base64');
    }));
    const page = await browser.newPage({ viewport: { width: 1410, height: 600 } });
    await page.setContent(`<body style="margin:0;display:flex;gap:10px;background:#fff">${halves.map((b) => `<img src="data:image/png;base64,${b}">`).join('')}</body>`);
    await page.screenshot({ path: `out/sameness/${role.replaceAll(' ', '-')}.png` });
    await page.close();
  }
  await browser.close();
}
