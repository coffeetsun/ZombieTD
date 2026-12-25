import { expect, test } from '@playwright/test';

const [SHIBUYA, SAPPORO, LEVITTOWN, BOSTON] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=levittown', 'place=bowdoin-square'];

/** Shops, places to eat, a hospital, police and firemen. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['convenience', `${SHIBUYA}&building=6&floor=1&x=-238.3&z=-61.2&distance=12&pitch=52&yaw=30`],
  ['pharmacy', `${SHIBUYA}&building=127&floor=0&x=-229.7&z=160.9&distance=12&pitch=52&yaw=30`],
  ['hardware', `${SHIBUYA}&building=106&floor=1&x=-220.3&z=-156.1&distance=12&pitch=52&yaw=30`],
  ['clothes', `${SHIBUYA}&building=15&floor=0&x=-210.3&z=-80.5&distance=12&pitch=52&yaw=210`],
  ['noodles', `${SHIBUYA}&building=0&floor=1&x=-41.3&z=-249.9&distance=13&pitch=52&yaw=30`],
  ['restaurant', `${SHIBUYA}&building=11&floor=1&x=-191.2&z=92.8&distance=17&pitch=58&yaw=30`],
  ['bar-night', `${SHIBUYA}&building=12&floor=2&x=-241.7&z=-15.6&distance=10&pitch=46&yaw=30&hour=22`],
  ['supermarket', `${LEVITTOWN}&building=7&floor=0&distance=26&pitch=52&yaw=30`],
  ['street-above', `${SHIBUYA}&building=64&floor=0&distance=42&pitch=78&yaw=20`],
  ['hospital-reception', `${BOSTON}&building=103&floor=0&x=-277.94&z=-107.52&distance=20&pitch=50&yaw=30`],
  ['ward', `${BOSTON}&building=296&floor=3&x=-278.27&z=-128.48&distance=14&pitch=50&yaw=30`],
  ['theatre', `${BOSTON}&building=296&floor=1&x=-281.87&z=-146.28&distance=13&pitch=50&yaw=30`],
  ['police-cells', `${BOSTON}&building=226&floor=0&x=270.78&z=-5.58&distance=19&pitch=60&yaw=200`],
  ['engine-hall', `${BOSTON}&building=73&floor=0&x=-160.6&z=91.11&distance=20&pitch=50&yaw=30`],
  ['flat-doors', `${SAPPORO}&building=3&floor=4&x=-133.69&z=-203.24&distance=14&pitch=55&yaw=30`],
  ['deep-block', `${SAPPORO}&building=29&floor=4&x=-168&z=-200&distance=48&pitch=80&yaw=0`],
] as const) {
  test(`shop: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`shop-${name}.png`);
  });
}
