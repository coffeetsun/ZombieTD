import { expect, test } from '@playwright/test';

/** Locks, clothes that protect and guns, as they stand there in play. */
const STREET = 'place=shibuya-crossing&x=20&z=10&after=0.02&hour=10&pitch=38&hud=play';
for (const [name, address] of [
  ['front', 'place=levittown&x=96&z=-155&after=26&hour=10&distance=9&pitch=32&yaw=180&hud=play&lock=home&carry=crowbar:1,lock-picks:1'],
  ['rack', 'place=bowdoin-square&building=1f34378b-6250-434e-85c2-064a8e4fc731&floor=0&after=26&hour=10&distance=9&pitch=50&yaw=200&hud=play&x=280&z=-6&lock=rack-guns&carry=crowbar:1'],
  ['worn', `${STREET}&distance=7&yaw=300&worn=motorcycle-helmet,leather-jacket,work-gloves,knee-pads,work-boots&hold=crowbar`],
  ['aims', `${STREET}&distance=14&yaw=250&hold=pistol&foes=3&far=7&fight=aims`],
  ['shoots', `${STREET}&distance=11&yaw=250&hold=shotgun&rounds=5&foes=3&far=4&fight=shoots`],
] as const) {
  test(`locks and guns: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`locks-${name}.png`);
  });
}
