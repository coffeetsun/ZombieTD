import { expect, test } from '@playwright/test';

const [SHIBUYA, JURONG, SAPPORO, DIGBETH, ESTATE, BOSTON] = ['place=shibuya-crossing', 'place=jurong-east', 'place=sapporo-station', 'place=digbeth', 'place=toa-payoh', 'place=bowdoin-square'];

/** Stations that can be boarded: platforms with their trains, over the street, near the ground and below it; a car from inside; and escalators. */
for (const [name, address] of [
  ['viaduct', `${JURONG}&deck=1&x=100&z=140&distance=30&pitch=36&yaw=50`],
  ['ground', `${DIGBETH}&deck=1&x=-255&z=-105&distance=24&pitch=32`],
  ['below', `${ESTATE}&building=2&floor=-2&x=-142&z=-3&distance=20&pitch=42&yaw=20`],
  ['car', `${JURONG}&deck=1&x=115.9&z=155.6&distance=12&pitch=40&yaw=90`],
  ['car-fled', `${SAPPORO}&deck=1&x=-9.7&z=27.6&distance=12&pitch=42&hour=22&after=5`],
  ['cab', `${JURONG}&deck=1&x=129.9&z=180.9&distance=9&pitch=45&yaw=200`],
  ['hall', `${BOSTON}&building=150&floor=-1&distance=22&pitch=45`],
  // Its trains stand right over it, and are not to be seen from here.
  ['hall-under-trains', `${SAPPORO}&building=11&floor=0&x=-10&z=28&pitch=40&distance=30`],
  ['escalators', `${JURONG}&building=36&floor=1&x=206.4&z=139.8&distance=16&pitch=42`],
  // The lift up from the hall, and steps down across the rails: only since the fifth way.
  ['lift', `${JURONG}&deck=1&x=130.5&z=197.2&distance=14&pitch=42&yaw=30`],
  ['across', `${SHIBUYA}&deck=1&x=133.8&z=225.6&distance=14&pitch=42&yaw=120`],
  // Some two weeks on there is no power: the steps stand, and it is dark.
  ['escalators-dead', `${JURONG}&building=36&floor=1&x=206.4&z=139.8&distance=16&pitch=42&after=400&torch=1`],
] as const) {
  test(`stations: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`stations-${name}.png`);
  });
}
