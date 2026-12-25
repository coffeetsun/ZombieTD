import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

/**
 * Makes `docs/look/homes.html`, one page with twelve stills of furnished homes for the owner to judge.
 * Start `npm run preview` first, then `node scripts/homes-gallery.ts [address of the preview]`.
 */
const [server = 'http://localhost:4173'] = process.argv.slice(2);
const MOST = 400_000;
const [SHIBUYA, SAPPORO, LEVITTOWN, MARINA] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=levittown', 'place=marina-bay-sands'];

const STILLS: readonly (readonly [caption: string, address: string])[] = [
  ['A family’s living room, fourth floor in Sapporo: a heated table, a piano, a corner to play in.', `${SAPPORO}&building=2&floor=4&x=-251.5&z=-94.59&distance=11&pitch=48&yaw=120`],
  ['A one-room flat in Shibuya. Somebody sleeps on the floor and reads a lot.', `${SHIBUYA}&building=9&floor=2&x=-73.53&z=215.55&distance=11&pitch=48&yaw=200`],
  ['One floor of one block from above: twenty-odd homes, and no two alike.', `${SAPPORO}&building=29&floor=4&x=-155&z=-199&distance=62&pitch=84&yaw=0`],
  ['The corridor outside. Every flat has its number; some have a mat, a parcel, a bicycle.', `${SHIBUYA}&building=9&floor=2&x=-93.83&z=218.25&distance=10&pitch=45&yaw=20`],
  ['The lobby of a block, with letter boxes, a notice board and a bench.', `${SAPPORO}&building=1&floor=0&x=-133.96&z=-134.97&distance=10&pitch=45&yaw=120`],
  ['A family flat at 21:00. Lamps are lit where the windows are lit from outside.', `${SAPPORO}&building=3&floor=4&x=-133.69&z=-203.24&distance=12&pitch=48&yaw=30&hour=21`],
  ['A child’s room with a bunk bed.', `${SAPPORO}&building=3&floor=4&x=-129.65&z=-199.68&distance=9&pitch=48&yaw=30`],
  ['A kitchen with its washing machine, and the bathroom beside it.', `${SAPPORO}&building=3&floor=4&x=-131.22&z=-208.86&distance=8&pitch=48&yaw=30`],
  ['A house in Levittown, ground floor.', `${LEVITTOWN}&building=1&floor=0&x=-71.28&z=-130.44&distance=16&pitch=60&yaw=20`],
  ['Upstairs in another house, where an old couple lives.', `${MARINA}&building=9&floor=1&x=67.54&z=722.79&distance=14&pitch=55&yaw=20`],
  ['On a balcony, with the room behind it and the street below.', `${SAPPORO}&building=7&floor=4&x=-41.98&z=-152.46&distance=9&pitch=40&yaw=30`],
  ['A weak spot: the middle of a very deep block has no windows, so it is storage, and there is too much of it.', `${SAPPORO}&building=29&floor=4&x=-158&z=-200&distance=22&pitch=55&yaw=20`],
];

const browser = await chromium.launch();
const shoot = async ([caption, address]: (typeof STILLS)[number]): Promise<string> => {
  const page = await browser.newPage({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2 });
  await page.goto(`${server}/?shot=1&ui=0&${address}`);
  await page.locator('body[data-ready="1"]').waitFor({ timeout: 90_000 });
  let picture: Buffer = Buffer.alloc(MOST + 1);
  for (let quality = 88; picture.length > MOST && quality > 20; quality -= 7) picture = await page.screenshot({ type: 'jpeg', quality });
  await page.close();
  console.log(`${Math.round(picture.length / 1000)} KB  ${caption}`);
  return `<figure><img alt="" src="data:image/jpeg;base64,${picture.toString('base64')}"><figcaption>${caption}</figcaption></figure>`;
};
const figures: string[] = [];
for (let i = 0; i < STILLS.length; i += 3) figures.push(...(await Promise.all(STILLS.slice(i, i + 3).map(shoot))));
await browser.close();

mkdirSync('docs/look', { recursive: true });
writeFileSync(
  'docs/look/homes.html',
  `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Homes, step 7</title>
<style>
  body { margin: 0 auto; padding: 24px 16px 64px; max-width: 1194px; background: #14161a; color: #d8d6cf; font: 16px/1.5 system-ui, sans-serif; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  p { margin: 0 0 24px; color: #9b9a94; }
  figure { margin: 0 0 32px; }
  img { display: block; width: 100%; border-radius: 4px; }
  figcaption { margin-top: 8px; }
</style>
<h1>Homes</h1>
<p>Stills from the game itself at High, from the recorded public landmarks. Every home is made from its building and the seed, so it is the same each time one comes back.</p>
${figures.join('\n')}
</html>
`,
);
