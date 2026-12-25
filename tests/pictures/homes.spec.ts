import { expect, test } from '@playwright/test';

const [SHIBUYA, SAPPORO, LEVITTOWN, MARINA] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=levittown', 'place=marina-bay-sands'];

/** Homes with what stands in them. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['living-room', `${SAPPORO}&building=2&floor=4&x=-251.5&z=-94.59&distance=11&pitch=48&yaw=120`],
  ['kitchen', `${SAPPORO}&building=3&floor=4&x=-131.22&z=-208.86&distance=8&pitch=48&yaw=30`],
  ['bedroom', `${SAPPORO}&building=4&floor=4&x=-245.84&z=-134.55&distance=9&pitch=48&yaw=30`],
  ['bathroom', `${SHIBUYA}&building=9&floor=2&x=-84.73&z=211.75&distance=7&pitch=50&yaw=200`],
  ['child', `${SAPPORO}&building=3&floor=4&x=-129.65&z=-199.68&distance=9&pitch=48&yaw=30`],
  ['studio', `${SHIBUYA}&building=9&floor=2&x=-73.53&z=215.55&distance=11&pitch=48&yaw=200`],
  ['house-ground', `${LEVITTOWN}&building=1&floor=0&x=-71.28&z=-130.44&distance=16&pitch=60&yaw=20`],
  ['house-above', `${MARINA}&building=9&floor=1&x=67.54&z=722.79&distance=14&pitch=55&yaw=20`],
  ['corridor', `${SHIBUYA}&building=9&floor=2&x=-93.83&z=218.25&distance=10&pitch=45&yaw=20`],
  ['lobby', `${SAPPORO}&building=1&floor=0&x=-133.96&z=-134.97&distance=10&pitch=45&yaw=120`],
  ['night', `${SAPPORO}&building=3&floor=4&x=-133.69&z=-203.24&distance=12&pitch=48&yaw=30&hour=21`],
  ['balcony', `${SAPPORO}&building=7&floor=4&x=-41.98&z=-152.46&distance=9&pitch=40&yaw=30`],
  ['twelve-flats', `${SAPPORO}&building=29&floor=4&x=-155&z=-199&distance=62&pitch=84&yaw=0`],
] as const) {
  test(`home: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`home-${name}.png`);
  });
}
