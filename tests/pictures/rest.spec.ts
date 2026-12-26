import { expect, test } from '@playwright/test';

const [DIGBETH, SHIBUYA, SINGAPORE, BOSTON, HARVARD] = ['place=digbeth', 'place=shibuya-crossing', 'place=marina-bay-sands', 'place=bowdoin-square', 'place=harvard-yard'];

/** Works, stations, car parks, public buildings, small ones and basements. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['warehouse', `${DIGBETH}&building=9c9f9b97-6e75-493e-96c9-47ac76d3bf52&floor=0&distance=20&pitch=42&yaw=60`],
  ['factory', `${DIGBETH}&building=38b00ed5-07d5-495a-bafe-62dc690819e1&floor=0&distance=20&pitch=44&yaw=30`],
  ['workshop', `${DIGBETH}&building=6996625f-dc94-49ff-ade4-521073087cd9&floor=0&x=39.5&z=-288.5&distance=16&pitch=40&yaw=30`],
  ['station-gates', `${SHIBUYA}&building=81d6aff0-29e6-4a32-94a2-f3052982a365&floor=0&x=161&z=243&distance=20&pitch=40&yaw=110`],
  ['metro', `${SINGAPORE}&building=41b09cbb-ff29-4001-bdba-88f904fa9e07&floor=0&distance=18&pitch=48&yaw=30`],
  ['deck-night', `${SINGAPORE}&building=77a197a7-becc-48db-bd3b-2553ac7ec927&floor=1&x=193&z=-773&distance=18&pitch=36&yaw=60&hour=23`],
  ['church', `${BOSTON}&building=fc55f9b3-b561-486f-823c-5dd8fd23d683&floor=0&distance=20&pitch=45&yaw=30`],
  ['temple', `${SHIBUYA}&building=61580917-74ae-4b83-9246-cef727d5593a&floor=0&distance=14&pitch=45&yaw=30`],
  ['library', `${BOSTON}&building=1228961b-4156-4948-83b6-6555022b7a52&floor=0&distance=18&pitch=45&yaw=30`],
  ['museum', `${HARVARD}&building=83a25236-1db9-49ce-8417-b1b86e0ac551&floor=0&x=224&z=60&distance=18&pitch=48&yaw=30`],
  ['theatre', `${SINGAPORE}&building=9de00120-c2df-46aa-b79c-aec13871627e&floor=0&x=-411&z=-638&distance=22&pitch=42&yaw=300`],
  ['court', `${BOSTON}&building=eee2e889-09a3-4b08-be14-04f8a7920367&floor=0&x=212&z=-172&distance=18&pitch=48&yaw=250`],
  ['shed', `${DIGBETH}&building=81cb94cc-7707-4db0-981a-16215b80446d&floor=0&distance=8&pitch=50&yaw=30`],
  ['kiosk', `${SHIBUYA}&building=28bbed9e-a790-44ee-869b-ab25ca504469&floor=0&distance=9&pitch=50&yaw=30`],
  ['cellar', 'place=levittown&building=3fa101d7-f8f7-47be-8437-d928514e5f23&floor=-1&distance=13&pitch=50&yaw=30'],
  ['ramp', 'place=jurong-east&building=a24f1411-35fd-443c-82d1-97e9fcb0c159&floor=-1&x=251.9&z=148.9&yaw=80&pitch=38&distance=24'],
  ['cages', `${SHIBUYA}&building=754b19eb-7125-4452-91b2-42f0bfb9ee68&floor=-1&distance=11&pitch=40&yaw=30`],
] as const) {
  test(`rest: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`rest-${name}.png`);
  });
}
