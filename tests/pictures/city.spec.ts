import { expect, test } from '@playwright/test';

const STREET = 'place=shibuya-crossing&x=-135.5&z=-80&distance=24&pitch=20&yaw=160';

/** Recorded landmarks from fixed spots at fixed hours. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['shibuya', 'place=shibuya-crossing'],
  ['levittown', 'place=levittown&x=94&z=-140'],
  ['sapporo', 'place=sapporo-station&x=40&z=-130'],
  ['long-wall', 'place=shibuya-crossing&x=-60&z=-62&distance=14&pitch=14&yaw=62'],
  ['from-120-m', 'place=shibuya-crossing&distance=120&pitch=40'],
  ['from-800-m', 'place=shibuya-crossing&distance=800&pitch=40'],
  ['dusk', 'place=levittown&x=94&z=-140&distance=34&pitch=30&hour=18.5'],
  ['night', `${STREET}&hour=23`],
  ['night-fog', 'place=shibuya-crossing&distance=30&pitch=25&hour=23&weather=fog'],
  ['rain', 'place=marina-bay-sands&x=-120&z=-60&distance=26&pitch=26&yaw=20&weather=rain'],
  ['cut-down', 'place=shibuya-crossing&x=-134.3&z=-60.8'],
  // Strips of glass in a hall of one storey, plant on roofs, and shutters half down in the small hours.
  ['hall-of-glass', 'place=bowdoin-square&x=-14&z=20&yaw=30&pitch=16&distance=46&hour=20'],
  ['roofs', 'place=toa-payoh&x=0&z=0&yaw=40&pitch=30&distance=90'],
  ['small-hours', `${STREET}&hour=2.5`],
  ['palms', 'place=marina-bay-sands&x=-689&z=207&yaw=30&pitch=14&distance=26'],
  ['lights-left-on', 'place=levittown&x=-50&z=70&yaw=60&pitch=25&distance=16&hour=21'],
  ['whole-place', 'place=marina-bay-sands&distance=1200&pitch=40'],
  // What step 10 put right: a railway on its columns, a park, cars in their bays, a drop-off and a ramp before a hotel, balconies.
  ['viaduct', 'place=jurong-east&x=-222&z=-306&yaw=100&pitch=26&distance=80'],
  ['park', 'place=toa-payoh&x=160&z=30&yaw=60&pitch=36&distance=75'],
  ['car-park', 'place=levittown&x=5&z=127&yaw=203&pitch=38&distance=85'],
  ['drop-off', 'place=marina-bay-sands&x=2&z=-90&yaw=-120&pitch=36&distance=52'],
  ['balconies', 'place=jurong-east&x=-335&z=-104&yaw=25&pitch=14&distance=28'],
] as const) {
  test(`the city: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`city-${name}.png`);
  });
}

/** The person sent somewhere, some seconds later. The seconds are played at once, always in the same steps. */
for (const [name, address, x, z, level, seconds] of [
  ['walk-the-way', 'place=levittown&x=80&z=-140&distance=14.5&pitch=40&yaw=290', 96, -161, 0, 12],
  ['walk-doorstep', 'place=levittown&x=80&z=-140&distance=10&pitch=24&yaw=290', 96, -161, 0, 40],
  ['walk-on-a-bridge', 'place=marina-bay-sands&x=100&z=90&distance=18&pitch=30&yaw=20', 66.2, 90.5, 1, 60],
] as const) {
  test(`the city: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&debug=1&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    const at = await page.evaluate(
      ([px, pz, on, time]) => {
        window.__debug?.walkTo(px, pz, on);
        window.__debug?.play(time);
        return window.__debug?.person();
      },
      [x, z, level, seconds] as const,
    );
    expect(at?.level).toBe(level);
    await expect(page).toHaveScreenshot(`city-${name}.png`);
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
