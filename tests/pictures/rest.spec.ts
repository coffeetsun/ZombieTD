import { expect, test } from '@playwright/test';

const [DIGBETH, SHIBUYA, SINGAPORE, BOSTON, HARVARD] = ['place=digbeth', 'place=shibuya-crossing', 'place=marina-bay-sands', 'place=bowdoin-square', 'place=harvard-yard'];

/** Works, stations, car parks, public buildings, small ones and basements. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['warehouse', `${DIGBETH}&building=96&floor=0&distance=20&pitch=42&yaw=60`],
  ['factory', `${DIGBETH}&building=136&floor=0&x=-42&z=-61&distance=17&pitch=48&yaw=30`],
  ['workshop', `${DIGBETH}&building=95&floor=0&x=39.5&z=-288.5&distance=16&pitch=40&yaw=30`],
  ['station-gates', `${SHIBUYA}&building=288&floor=0&x=161&z=243&distance=20&pitch=40&yaw=110`],
  ['metro', `${SINGAPORE}&building=21&floor=0&distance=18&pitch=48&yaw=30`],
  ['deck-night', `${SINGAPORE}&building=70&floor=1&x=193&z=-773&distance=18&pitch=36&yaw=60&hour=23`],
  ['church', `${BOSTON}&building=10&floor=0&distance=20&pitch=45&yaw=30`],
  ['temple', `${SHIBUYA}&building=431&floor=0&distance=14&pitch=45&yaw=30`],
  ['library', `${BOSTON}&building=20&floor=0&distance=18&pitch=45&yaw=30`],
  ['museum', `${HARVARD}&building=48&floor=0&x=224&z=60&distance=18&pitch=48&yaw=30`],
  ['theatre', `${SINGAPORE}&building=48&floor=0&x=-411&z=-638&distance=22&pitch=42&yaw=300`],
  ['court', `${BOSTON}&building=173&floor=0&x=212&z=-172&distance=18&pitch=48&yaw=250`],
  ['shed', `${DIGBETH}&building=86&floor=0&distance=8&pitch=50&yaw=30`],
  ['kiosk', `${SHIBUYA}&building=195&floor=0&distance=9&pitch=50&yaw=30`],
  ['cellar', `${DIGBETH}&building=116&floor=-1&distance=13&pitch=50&yaw=30`],
  ['cages', `${SHIBUYA}&building=172&floor=-1&distance=11&pitch=40&yaw=30`],
] as const) {
  test(`rest: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`rest-${name}.png`);
  });
}
