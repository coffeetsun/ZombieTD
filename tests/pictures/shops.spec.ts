import { expect, test } from '@playwright/test';

const [SHIBUYA, SAPPORO, LEVITTOWN, BOSTON] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=levittown', 'place=bowdoin-square'];

/** Shops, places to eat, a hospital, police and firemen. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['convenience', `${SHIBUYA}&building=82b6dfc2-e44e-42ba-83c2-cc1302c9986e&floor=1&x=-238.3&z=-61.2&distance=12&pitch=52&yaw=30`],
  ['pharmacy', `${SHIBUYA}&building=6e6ecba1-6019-4310-beea-21226ded85a0&floor=0&x=-215&z=180.2&distance=14&pitch=52&yaw=30`],
  ['hardware', `${SHIBUYA}&building=5113e76b-2a2c-4009-9403-7a93b0868506&floor=1&x=-220.3&z=-156.1&distance=12&pitch=52&yaw=30`],
  ['clothes', `${SHIBUYA}&building=66799df8-b9c1-458f-b7e2-4c109ba15769&floor=0&x=-210.3&z=-80.5&distance=12&pitch=52&yaw=210`],
  ['noodles', `${SHIBUYA}&building=7da3db31-ec78-4b41-a353-9b37ac7717a5&floor=1&x=-41.3&z=-249.9&distance=13&pitch=52&yaw=30`],
  ['restaurant', `${SHIBUYA}&building=5951d75f-fae4-444f-96f9-4005cbb2bfee&floor=1&x=-191.2&z=92.8&distance=17&pitch=58&yaw=30`],
  ['bar-night', `${SHIBUYA}&building=d6e4101a-634c-40c6-8ee6-583776c1454a&floor=2&x=-241.7&z=-15.6&distance=10&pitch=46&yaw=30&hour=22`],
  ['supermarket', `${LEVITTOWN}&building=1595b2b3-6d2d-4a0b-84f7-2ee178cc0a74&floor=0&distance=26&pitch=52&yaw=30`],
  ['street-above', `${SHIBUYA}&building=dae4c9b0-ea85-4341-a937-96e7fca33a33&floor=0&distance=42&pitch=78&yaw=20`],
  ['hospital-reception', `${BOSTON}&building=cfad3ad8-b4c3-478f-baf7-d9ec54e8036b&floor=0&x=-75.8&z=-85.1&distance=20&pitch=50&yaw=30`],
  ['ward', `${BOSTON}&building=0941991c-1a78-4e49-ad5b-616bba1e1896&floor=4&x=-286.07&z=-159.88&distance=14&pitch=52&yaw=30`],
  ['theatre', `${BOSTON}&building=0941991c-1a78-4e49-ad5b-616bba1e1896&floor=1&x=-281.87&z=-146.28&distance=13&pitch=50&yaw=30`],
  ['police-cells', `${BOSTON}&building=1f34378b-6250-434e-85c2-064a8e4fc731&floor=0&x=270.78&z=-5.58&distance=19&pitch=60&yaw=200`],
  ['engine-hall', `${BOSTON}&building=707eadf9-aeea-494c-9c01-7e0282a6d6b3&floor=0&x=-160.6&z=91.11&distance=20&pitch=50&yaw=30`],
  ['flat-doors', `${SAPPORO}&building=f626ddb6-b0e0-498b-95cf-291ebc583a05&floor=4&x=-133.69&z=-203.24&distance=14&pitch=55&yaw=30`],
  ['deep-block', `${SAPPORO}&building=b9c82e77-d7e7-48c5-9a37-b82db96e9cbb&floor=4&x=-168&z=-200&distance=48&pitch=80&yaw=0`],
] as const) {
  test(`shop: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`shop-${name}.png`);
  });
}
