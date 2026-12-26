import { expect, test } from '@playwright/test';

const [SHIBUYA, SAPPORO, LEVITTOWN] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=levittown'];

/** Homes with what stands in them. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['living-room', `${SAPPORO}&building=f84375b9-7ecd-48fe-8cc9-28f0f2571ead&floor=2&x=-42.9&z=-155.2&distance=11&pitch=48&yaw=120`],
  ['kitchen', `${SAPPORO}&building=f626ddb6-b0e0-498b-95cf-291ebc583a05&floor=2&x=-132.5&z=-198.4&distance=9&pitch=48&yaw=30`],
  ['bedroom', `${SAPPORO}&building=96d69a75-9b65-45f9-b71f-eb8cbe6b1257&floor=2&x=-249.6&z=-90.9&distance=9&pitch=48&yaw=30`],
  ['bathroom', `${SHIBUYA}&building=c354a767-386c-4dbd-bd0f-7e0bc159139f&floor=2&x=-84.73&z=211.75&distance=7&pitch=50&yaw=200`],
  ['child', `${SAPPORO}&building=b9c82e77-d7e7-48c5-9a37-b82db96e9cbb&floor=2&x=-157.6&z=-183&distance=9&pitch=48&yaw=30`],
  ['studio', `${SHIBUYA}&building=c354a767-386c-4dbd-bd0f-7e0bc159139f&floor=2&x=-73.53&z=215.55&distance=11&pitch=48&yaw=200`],
  ['house-ground', `${LEVITTOWN}&building=eff1acf2-650e-4184-a201-04fac61420f2&floor=0&x=-28.6&z=235.26&distance=16&pitch=60&yaw=20`],
  ['house-above', `${LEVITTOWN}&building=e0a26ff6-9693-44dc-93b3-1f2f674abfb9&floor=1&distance=16&pitch=55&yaw=20`],
  ['corridor', `${SHIBUYA}&building=c354a767-386c-4dbd-bd0f-7e0bc159139f&floor=2&x=-93.83&z=218.25&distance=10&pitch=45&yaw=20`],
  ['lobby', `${SAPPORO}&building=d0afb1c8-30eb-43b1-99e8-50a086edaf5e&floor=0&x=-133.96&z=-134.97&distance=10&pitch=45&yaw=120`],
  ['night', `${SAPPORO}&building=f626ddb6-b0e0-498b-95cf-291ebc583a05&floor=4&x=-133.69&z=-203.24&distance=12&pitch=48&yaw=30&hour=21`],
  ['balcony', `${SAPPORO}&building=f84375b9-7ecd-48fe-8cc9-28f0f2571ead&floor=2&x=-42.4&z=-152.3&distance=9&pitch=40&yaw=30`],
  ['twelve-flats', `${SAPPORO}&building=b9c82e77-d7e7-48c5-9a37-b82db96e9cbb&floor=4&x=-155&z=-199&distance=62&pitch=84&yaw=0`],
] as const) {
  test(`home: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`home-${name}.png`);
  });
}
