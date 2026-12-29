import { expect, test } from '@playwright/test';

/** What is ridden and driven, as it stands there in play. */
const ROAD = 'place=levittown&x=0&z=0';
for (const [name, address] of [
  ['locked', `${ROAD}&vehicle=car&hud=drive&yaw=20&pitch=40&distance=10&carry=petrol-can:1,siphon-hose:1`],
  ['seat', `${ROAD}&vehicle=saloon&ride=1&turn=0&hud=drive-more&yaw=300&pitch=35&distance=11&after=30&hour=9`],
  ['night', `${ROAD}&vehicle=van&ride=1&turn=0&engine=1&go=3&hud=drive&yaw=300&pitch=35&distance=16&hour=22&after=300`],
  ['ramp', 'place=sapporo-station&x=102.1&z=-93.5&vehicle=hatchback&ride=1&turn=-100&engine=1&go=3.2&yaw=30&pitch=45&distance=15&hud=drive'],
  ['bicycle', `${ROAD}&vehicle=bicycle&ride=1&turn=0&go=2&yaw=0&pitch=30&distance=7`],
  ['motorbike', `${ROAD}&vehicle=motorbike&ride=1&turn=40&engine=1&yaw=20&pitch=30&distance=7`],
  ['cab', 'place=digbeth&x=-14&z=266&vehicle=train&hud=drive&yaw=30&pitch=35&distance=14'],
  ['train', 'place=jurong-east&x=100&z=150&deck=1&vehicle=train&go=9&yaw=-30&pitch=30&distance=26&after=4'],
] as const) {
  test(`driving: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`driving-${name}.png`);
  });
}
