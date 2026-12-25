import { expect, test } from '@playwright/test';

const [SHIBUYA, SAPPORO, HARVARD, SINGAPORE] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=harvard-yard', 'place=marina-bay-sands'];

/** Offices, schools, hotels and malls. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['office-lobby', `${SAPPORO}&building=83&floor=0&x=134&z=-169&distance=16&pitch=48&yaw=30`],
  ['office-open', `${SAPPORO}&building=55&floor=1&x=-97.7&z=266.7&distance=19&pitch=50&yaw=30`],
  ['office-legal', `${SAPPORO}&building=30&floor=3&x=-146&z=-134.5&distance=15&pitch=50&yaw=30`],
  ['meeting-night', `${SAPPORO}&building=92&floor=2&x=87.4&z=-176.2&distance=15&pitch=52&yaw=30&hour=22`],
  ['four-firms', `${SAPPORO}&building=55&floor=3&x=-104.7&z=257.2&distance=52&pitch=80&yaw=0`],
  ['classroom', `${HARVARD}&building=11&floor=1&x=246&z=-28&distance=14&pitch=50&yaw=30`],
  ['science', `${HARVARD}&building=14&floor=2&x=115.8&z=-10&distance=14&pitch=50&yaw=30`],
  ['school-hall', `${HARVARD}&building=14&floor=0&x=111&z=21&distance=18&pitch=46&yaw=30`],
  ['canteen', `${HARVARD}&building=11&floor=0&x=263.7&z=-20.5&distance=15&pitch=50&yaw=30`],
  ['hotel-lobby', `${SAPPORO}&building=98&floor=0&x=242.9&z=-91.8&distance=17&pitch=50&yaw=30`],
  ['hotel-corridor', `${SINGAPORE}&building=109&floor=3&x=-50.9&z=111.8&distance=13&pitch=50&yaw=30`],
  ['hotel-double', `${SINGAPORE}&building=109&floor=3&x=-25.7&z=75.1&distance=11&pitch=50&yaw=30`],
  ['hotel-suite', `${SINGAPORE}&building=130&floor=6&x=-768&z=16&distance=13&pitch=50&yaw=30`],
  ['concourse', `${SAPPORO}&building=64&floor=0&x=-135&z=122&distance=22&pitch=45&yaw=210`],
  ['food-court', `${SHIBUYA}&building=66&floor=4&x=-84&z=118&distance=16&pitch=45&yaw=210`],
  ['department-store', `${SHIBUYA}&building=66&floor=1&x=-120&z=126.9&distance=20&pitch=48&yaw=210`],
] as const) {
  test(`work: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`work-${name}.png`);
  });
}
