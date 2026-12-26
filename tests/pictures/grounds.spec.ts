import { expect, test } from '@playwright/test';

const ESTATE = 'place=toa-payoh';

/** Blocks that stand open at street level. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['void-deck', `${ESTATE}&building=d377e8f1-323d-4897-b74c-6a5a240c68eb&floor=0&distance=22&pitch=42&yaw=170`],
  ['void-deck-street', `${ESTATE}&x=-262&z=31&distance=26&pitch=24&yaw=13`],
  ['void-deck-night', `${ESTATE}&x=-172&z=-200&distance=16&pitch=22&yaw=10&hour=20.5`],
  ['parking', 'place=harvard-yard&building=ad785db4-7bc7-4ecd-9997-37f03be22c4c&floor=0&distance=34&pitch=45&yaw=80'],
] as const) {
  test(`ground: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`ground-${name}.png`);
  });
}
