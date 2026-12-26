import { expect, test } from '@playwright/test';

const [SHIBUYA, SAPPORO, HARVARD, SINGAPORE] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=harvard-yard', 'place=marina-bay-sands'];

/** Offices, schools, hotels and malls. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['office-lobby', `${SAPPORO}&building=3805b1e5-afa1-4d84-a1a9-c3385a51903e&floor=0&x=134&z=-169&distance=16&pitch=48&yaw=30`],
  ['office-open', `${SAPPORO}&building=5162386b-2896-42f3-95e2-32737f8ea35c&floor=1&x=-97.7&z=266.7&distance=19&pitch=50&yaw=30`],
  ['office-legal', `${SAPPORO}&building=149ee9e0-b754-4c3b-87b9-9f7d8dd96dbf&floor=3&x=-146&z=-134.5&distance=15&pitch=50&yaw=30`],
  ['meeting-night', `${SAPPORO}&building=022f9e7e-e873-408b-95d9-f50b5887df2e&floor=2&x=87.4&z=-176.2&distance=15&pitch=52&yaw=30&hour=22`],
  ['four-firms', `${SAPPORO}&building=5162386b-2896-42f3-95e2-32737f8ea35c&floor=3&x=-104.7&z=257.2&distance=52&pitch=80&yaw=0`],
  ['classroom', `${HARVARD}&building=92513c36-94ba-48a0-a32c-500b5315f922&floor=1&x=246&z=-28&distance=14&pitch=50&yaw=30`],
  ['science', `${HARVARD}&building=d4ee8c41-5229-48bf-bd43-3b20afc460f2&floor=2&x=115.8&z=-10&distance=14&pitch=50&yaw=30`],
  ['school-hall', `${HARVARD}&building=d4ee8c41-5229-48bf-bd43-3b20afc460f2&floor=0&x=111&z=21&distance=18&pitch=46&yaw=30`],
  ['canteen', `${HARVARD}&building=92513c36-94ba-48a0-a32c-500b5315f922&floor=0&x=263.7&z=-20.5&distance=15&pitch=50&yaw=30`],
  ['hotel-lobby', `${SAPPORO}&building=c17941e2-7ed8-4648-ad96-aa92a9ea8283&floor=0&x=242.9&z=-91.8&distance=17&pitch=50&yaw=30`],
  ['hotel-corridor', `${SINGAPORE}&building=7d232bb7-aed7-4f8c-b4a8-f26a0fc0366c&floor=3&x=-50.9&z=111.8&distance=13&pitch=50&yaw=30`],
  ['hotel-double', `${SINGAPORE}&building=7d232bb7-aed7-4f8c-b4a8-f26a0fc0366c&floor=3&x=-25.7&z=75.1&distance=11&pitch=50&yaw=30`],
  ['hotel-suite', `${SINGAPORE}&building=c0a6ec89-c631-477b-a861-190d100ae8b7&floor=6&x=-768&z=16&distance=13&pitch=50&yaw=30`],
  ['concourse', `${SAPPORO}&building=862c6075-de84-4186-9d44-c0274100a3fa&floor=0&x=-135&z=122&distance=22&pitch=45&yaw=210`],
  ['food-court', `${SHIBUYA}&building=90d817ee-b8cf-478d-9205-0bb9f431115b&floor=6&x=-98.6&z=-190.7&distance=18&pitch=45&yaw=300`],
  ['department-store', `${SHIBUYA}&building=28365600-1fac-437a-bc6e-873114dfbb2e&floor=4&x=-2&z=216&distance=18&pitch=46&yaw=210`],
] as const) {
  test(`work: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`work-${name}.png`);
  });
}
