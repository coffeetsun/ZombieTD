import { expect, test } from '@playwright/test';

/** Windows, a ladder, a rope and a roof. Angles are in degrees and distances in metres. */
const HOUSE = 'building=eff1acf2-650e-4184-a201-04fac61420f2';
const STILLS: readonly (readonly [name: string, address: string])[] = [
  ['broken', 'place=levittown&x=-26.9&z=247&distance=9&pitch=30&yaw=20&after=5&glass=broken'],
  ['ladder', 'place=levittown&x=-29.9&z=247&distance=12&pitch=30&yaw=30&after=5&climb=ladder&share=0.45'],
  ['rope', `place=levittown&${HOUSE}&floor=1&x=-30&z=243&distance=11&pitch=45&yaw=200&after=5&climb=rope&share=-1&hud=play`],
  ['roof', 'place=toa-payoh&x=203&z=-107.2&distance=12&pitch=35&yaw=300&after=5&climb=roof&share=0.5'],
];

for (const [name, address] of STILLS) {
  test(`climbing: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=${address.includes('hud=') ? 1 : 0}&${address}`);
    await expect(page.locator('body[data-ready="1"]')).toBeVisible({ timeout: 80_000 });
    await expect(page).toHaveScreenshot(`climbing-${name}.png`);
  });
}
