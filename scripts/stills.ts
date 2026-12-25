import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

export type Still = readonly [caption: string, address: string];
/** No picture is larger than this, in bytes. */
const MOST = 400_000;

/** One self-contained page of stills from the game under its captions, in `docs/look/`, from a preview that is running. */
export async function makePage(name: string, { title, heading, intro, stills }: { title: string; heading: string; intro: string; stills: readonly Still[] }): Promise<void> {
  const [server = 'http://localhost:4173'] = process.argv.slice(2);
  const browser = await chromium.launch();
  const shoot = async ([caption, address]: Still): Promise<string> => {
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
  figcaption { margin-top: 8px; }
</style>
<h1>${heading}</h1>
<p>${intro}</p>
${figures.join('\n')}
</html>
`,
  );
}
