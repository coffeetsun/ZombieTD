import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/outbreak.html`: the first morning in six pictures, the turned in a street, a hall and a home, forty
 * of them side by side, and the sheets of the spread for three landmarks. Start `npm run preview` first, then
 * `node scripts/outbreak-gallery.ts [address of the preview]`.
 */
const [SHIBUYA, STREET, FLAT] = ['place=shibuya-crossing', 'x=203&z=88&distance=34&pitch=42&yaw=20', 'building=d51414f3-f1dc-485b-934f-1c1651012526&floor=8&x=252.1&z=-121.35&after=6&hour=15'];
const MALL = 'building=86786c45-2ddc-42d8-8cec-7fb39b87eecf&floor=0';
const STILLS: readonly Still[] = [
  ['The first morning, 1 of 6. Eight o’clock, an hour and a half before it begins.', `${SHIBUYA}&${STREET}&hour=8`],
  ['2 of 6. Half an hour in. Somebody was bitten here, and whoever could run has run.', `${SHIBUYA}&${STREET}&after=0.5&hour=9.5`],
  ['3 of 6. An hour in.', `${SHIBUYA}&${STREET}&after=1&hour=10`],
  ['4 of 6. Two hours in.', `${SHIBUYA}&${STREET}&after=2&hour=11`],
  ['5 of 6. Four hours in, at one in the afternoon.', `${SHIBUYA}&${STREET}&after=4&hour=13`],
  ['6 of 6. The first night. More of them walk, and see less.', `${SHIBUYA}&${STREET}&after=13&hour=22`],
  ['A place to eat in a mall, four hours in.', `${SHIBUYA}&${MALL}&x=136&z=108&after=4&hour=13&distance=24&pitch=48&yaw=30`],
  ['A book shop beside it six hours in, and the street behind.', `${SHIBUYA}&${MALL}&x=147&z=71&after=6&hour=13&distance=26&pitch=50&yaw=30`],
  ['A home on the eighth floor. Somebody came back to it and shut the door.', `${SHIBUYA}&${FLAT}&distance=14&pitch=50&yaw=110`],
  ['Beside Sapporo station on the second day.', 'place=sapporo-station&x=-70&z=-82&after=24&hour=9&distance=34&pitch=38&yaw=200'],
  ['A street of houses in Levittown on the second day. Few lived here, and 27 of them walk its streets: far fewer than anywhere in a town.', 'place=levittown&x=-120&z=-150&after=26&hour=11&distance=34&pitch=36&yaw=30'],
];

const folder = mkdtempSync(join(tmpdir(), 'outbreak-'));
const run = (script: string, ...args: string[]): void => void execFileSync('node', [script, ...args], { stdio: 'inherit' });
run('scripts/turned-sheet.ts', folder, '4');
run('scripts/outbreak-sheet.ts', 'shibuya-crossing,marina-bay-sands,toa-payoh', '1', '0,2,6,24,72', folder);
/** Pictures as they are would make the page many times as large. */
const browser = await chromium.launch();
const small = async (name: string, wide: number): Promise<string> => {
  const page = await browser.newPage({ viewport: { width: wide, height: 200 } });
  await page.setContent(`<body style="margin:0"><img style="display:block;width:100%" src="data:image/png;base64,${readFileSync(join(folder, `${name}.png`)).toString('base64')}">`);
  await page.waitForFunction(() => document.images[0]?.complete);
  const picture = await page.screenshot({ type: 'jpeg', quality: 84, fullPage: true });
  await page.close();
  return picture.toString('base64');
};
const figure = async (name: string, caption: string, wide: number): Promise<string> => `<figure><img alt="" src="data:image/jpeg;base64,${await small(name, wide)}"><figcaption>${caption}</figcaption></figure>`;
const figures = [
  '<h2>Who they are</h2><p>Each was somebody of the place. The top and third rows are twenty people as they left home, and under each of them the same person since.</p>',
  await figure('turned-before', 'Before and since.', 1920),
  await figure('turned', 'Forty of them by chance, standing, walking and reaching.', 1920),
  '<h2>How it spreads</h2><p>From above, at 0, 2, 6, 24 and 72 hours. It begins in the ringed buildings.</p>',
  await figure('outbreak-shibuya-crossing', 'Shibuya.', 1500),
  await figure('outbreak-marina-bay-sands', 'Marina Bay.', 1500),
  await figure('outbreak-toa-payoh', 'Toa Payoh.', 1500),
];
await browser.close();
const NUMBERS: readonly (readonly string[])[] = JSON.parse(readFileSync(new URL('./outbreak-numbers.json', import.meta.url), 'utf8'));
const [head = [], ...rows] = NUMBERS;
const table = `<h2>What many of them cost</h2><p>Measured with <code>scripts/budget.ts … turned</code>, four hours in: a frame may have 150 calls and 400,000 triangles at High, half of that at Medium. How many frames a second an iPad makes of it nobody here can measure.</p><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
await makePage('outbreak', {
  title: 'The outbreak, part 2 step 3',
  heading: 'The outbreak and the turned',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. Who turns where follows from the place, the seed and the hour, so it is the same each time one comes back. Nobody can be hurt yet.',
  stills: STILLS,
  after: `${table}\n${figures.join('\n')}`,
});
