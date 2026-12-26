import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

export type Still = readonly [caption: string, address: string];
/** The same view in an older build and in this one, under one caption. `was` is its address there, when that differs. */
export interface Pair {
  caption: string;
  address: string;
  was?: string;
}
/** No picture is larger than this, in bytes. */
const MOST = 400_000;

/**
 * One self-contained page of stills from the game under its captions, in `docs/look/`, from a preview that is running.
 * What the player reads on the screen is shown when an address says `ui=1`. `after` is more of the page, below the stills.
 * `pairs` need a second address after the first, of a preview of the older build; without one they are left out.
 */
export async function makePage(name: string, { title, heading, intro, stills, pairs = [], most = MOST, after = '' }: { title: string; heading: string; intro: string; stills: readonly Still[]; pairs?: readonly Pair[]; most?: number; after?: string }): Promise<void> {
  const [server = 'http://localhost:4173', older] = process.argv.slice(2);
  const browser = await chromium.launch();
  const take = async (from: string, address: string, [width, height]: readonly [number, number]): Promise<string> => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await page.goto(`${from}/?shot=1&${address.includes('ui=1') ? '' : 'ui=0&'}${address}`);
    await page.locator('body[data-ready="1"]').waitFor({ timeout: 90_000 });
    const limit = (most * width * height) / (1194 * 834);
    let picture: Buffer = Buffer.alloc(limit + 1);
    for (let quality = 88; picture.length > limit && quality > 20; quality -= 7) picture = await page.screenshot({ type: 'jpeg', quality });
    await page.close();
    console.log(`${Math.round(picture.length / 1000)} KB  ${address}`);
    return `<img alt="" src="data:image/jpeg;base64,${picture.toString('base64')}">`;
  };
  const shoot = async ([caption, address]: Still): Promise<string> => `<figure>${await take(server, address, [1194, 834])}<figcaption>${caption}</figcaption></figure>`;
  const figures: string[] = [];
  if (older) for (const { caption, address, was = address } of pairs) {
    const both = await Promise.all([take(older, was, [796, 556]), take(server, address, [796, 556])]);
    figures.push(`<figure><div class="pair">${both.join('')}</div><figcaption>${caption}</figcaption></figure>`);
  }
  for (let i = 0; i < stills.length; i += 3) figures.push(...(await Promise.all(stills.slice(i, i + 3).map(shoot))));
  await browser.close();
  mkdirSync('docs/look', { recursive: true });
  writeFileSync(
    `docs/look/${name}.html`,
    `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  body { margin: 0 auto; padding: 24px 16px 64px; max-width: 1194px; background: #14161a; color: #d8d6cf; font: 16px/1.5 system-ui, sans-serif; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  p { margin: 0 0 24px; color: #9b9a94; }
  figure { margin: 0 0 32px; }
  img { display: block; width: 100%; border-radius: 4px; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  figcaption { margin-top: 8px; }
  h2 { font-size: 19px; margin: 48px 0 4px; }
  table { border-collapse: collapse; margin: 0 0 32px; font-variant-numeric: tabular-nums; }
  th, td { padding: 6px 14px 6px 0; border-bottom: 1px solid #2c2f35; text-align: left; font-weight: normal; }
  th { color: #9b9a94; }
</style>
<h1>${heading}</h1>
<p>${intro}</p>
${figures.join('\n')}
${after}</html>
`,
  );
}
