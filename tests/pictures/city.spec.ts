import { expect, test } from '@playwright/test';

/** Recorded landmarks from fixed spots. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['a whole place from far out', 'place=marina-bay-sands&distance=1200&pitch=40'],
  ['a building in front of the person is cut down', 'place=shibuya-crossing&x=-134.3&z=-60.8'],
  ['a station from above', 'place=sapporo-station&x=40&z=-130&distance=450&pitch=60'],
  ['a suburb at the default view', 'place=levittown&x=29.8&z=-77.3'],
  ['as close and as flat as the camera goes', 'place=shibuya-crossing&x=-104.8&z=-104.8&distance=4&pitch=12'],
] as const) {
  test(name, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`city-${name.split(' ').slice(-2).join('-')}.png`);
  });
}

test('the ground is a hole where there is water, at every level of quality', async ({ page }) => {
  for (const quality of ['high', 'medium', 'low']) {
    await page.goto(`/?shot=1&ui=0&place=marina-bay-sands&distance=1200&pitch=85&quality=${quality}`);
    await page.locator('body[data-ready="1"]').waitFor();
    const png = await page.screenshot();
    const blue = await page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height);
      const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
      ctx.drawImage(image, 0, 0);
      const { data: px } = ctx.getImageData(0, 0, image.width, image.height);
      let count = 0;
      for (let i = 0; i < px.length; i += 4) if ((px[i + 2] ?? 0) > (px[i] ?? 0) * 1.6) count++;
      return count / (px.length / 4);
    }, png.toString('base64'));
    expect(blue, quality).toBeGreaterThan(0.1);
  }
});
