import { expect, test } from '@playwright/test';

const [SHIBUYA, SAPPORO, LEVITTOWN, MARINA] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=levittown', 'place=marina-bay-sands'];

/** Homes with what stands in them. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['living-room', `${SAPPORO}&building=b257deaa-8ab3-4670-a6f2-73c15b3708a2&floor=3&x=-252.4&z=-130.3&distance=11&pitch=48&yaw=120`],
  ['kitchen', `${SAPPORO}&building=f626ddb6-b0e0-498b-95cf-291ebc583a05&floor=2&x=-132.5&z=-198.4&distance=9&pitch=48&yaw=30`],
  ['bedroom', `${SAPPORO}&building=b257deaa-8ab3-4670-a6f2-73c15b3708a2&floor=4&x=-245.84&z=-134.55&distance=9&pitch=48&yaw=30`],
  ['bathroom', `${SHIBUYA}&building=c354a767-386c-4dbd-bd0f-7e0bc159139f&floor=2&x=-84.73&z=211.75&distance=7&pitch=50&yaw=200`],
  ['child', `${SAPPORO}&building=b9c82e77-d7e7-48c5-9a37-b82db96e9cbb&floor=2&x=-157.6&z=-183&distance=9&pitch=48&yaw=30`],
  ['studio', `${SHIBUYA}&building=c354a767-386c-4dbd-bd0f-7e0bc159139f&floor=2&x=-73.53&z=215.55&distance=11&pitch=48&yaw=200`],
  ['house-ground', `${LEVITTOWN}&building=eff1acf2-650e-4184-a201-04fac61420f2&floor=0&x=-28.6&z=235.26&distance=16&pitch=60&yaw=20`],
  ['house-above', `${MARINA}&building=7b111072-47c6-4b06-8750-dfce3d9acf6e&floor=1&x=-28.7&z=139.2&distance=16&pitch=55&yaw=20`],
  ['corridor', `${SHIBUYA}&building=c354a767-386c-4dbd-bd0f-7e0bc159139f&floor=2&x=-93.83&z=218.25&distance=10&pitch=45&yaw=20`],
  ['lobby', `${SAPPORO}&building=d0afb1c8-30eb-43b1-99e8-50a086edaf5e&floor=0&x=-133.96&z=-134.97&distance=10&pitch=45&yaw=120`],
  ['night', `${SAPPORO}&building=f626ddb6-b0e0-498b-95cf-291ebc583a05&floor=4&x=-133.69&z=-203.24&distance=12&pitch=48&yaw=30&hour=21`],
  ['balcony', `${SAPPORO}&building=f84375b9-7ecd-48fe-8cc9-28f0f2571ead&floor=4&x=-41.98&z=-152.46&distance=9&pitch=40&yaw=30`],
  ['twelve-flats', `${SAPPORO}&building=b9c82e77-d7e7-48c5-9a37-b82db96e9cbb&floor=4&x=-155&z=-199&distance=62&pitch=84&yaw=0`],
] as const) {
  test(`home: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`home-${name}.png`);
  });
}
