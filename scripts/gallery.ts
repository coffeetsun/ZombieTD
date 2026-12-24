import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

/**
 * Makes `docs/look/gallery.html`, one page with twelve stills of the look for the owner to judge.
 * Start `npm run preview` first, then `node scripts/gallery.ts [address of the preview]`.
 */
const [server = 'http://localhost:4173'] = process.argv.slice(2);
const MOST = 400_000;
const STREET = 'place=shibuya-crossing&x=-60&z=-62&distance=17&pitch=14&yaw=62';
const CROSSING = 'place=shibuya-crossing&distance=34&pitch=26';

const STILLS: readonly (readonly [caption: string, address: string])[] = [
  ['Shibuya, a side street at 07:00: low sun, a few windows still lit.', `${STREET}&hour=7`],
  ['The same street at 12:00.', `${STREET}&hour=12`],
  ['The same street at 18:30: the sun is down, shops and signs come on.', `${STREET}&hour=18.5`],
  ['The same street at 23:00: light falls out of the shops onto the pavement.', `${STREET}&hour=23`],
  ['The Shibuya crossing in clear weather, with the crossings where the map has them.', `${CROSSING}&weather=clear`],
  ['Overcast.', `${CROSSING}&weather=overcast`],
  ['Rain: wet ground, streaks, rings where drops land.', `${CROSSING}&weather=rain`],
  ['Fog.', `${CROSSING}&weather=fog`],
  ['A suburb: Levittown at 09:00.', 'place=levittown&x=94&z=-140&distance=34&pitch=30&hour=9'],
  ['Beside the station in Sapporo, at noon.', 'place=sapporo-station&x=40&z=-130&distance=60&pitch=30&yaw=200'],
  ['Far view: Shibuya from 260 m at 19:30.', 'place=shibuya-crossing&distance=260&pitch=32&hour=19.5'],
  ['A weak spot: buildings in front of you are cut to a metre, and until there are insides (step 6) that is a bare floor.', 'place=shibuya-crossing&x=-134.3&z=-60.8'],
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
  'docs/look/gallery.html',
  `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The look outside, step 4</title>
<style>
  body { margin: 0 auto; padding: 24px 16px 64px; max-width: 1194px; background: #14161a; color: #d8d6cf; font: 16px/1.5 system-ui, sans-serif; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  p { margin: 0 0 24px; color: #9b9a94; }
  figure { margin: 0 0 32px; }
  img { display: block; width: 100%; border-radius: 4px; }
  figcaption { margin-top: 8px; }
</style>
<h1>The look outside</h1>
<p>Stills from the game itself at High, from the recorded public landmarks. In play, 外观 changes the hour and the weather.</p>
${figures.join('\n')}
</html>
`,
);
