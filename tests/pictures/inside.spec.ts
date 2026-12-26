import { numberOf } from '../helpers/city.ts';
import { expect, test, type Page } from '@playwright/test';

const open = async (page: Page, address: string): Promise<void> => {
  await page.goto(`/?shot=1&ui=0&debug=1&${address}`);
  await page.locator('body[data-ready="1"]').waitFor();
};
const BLOCK = 'place=shibuya-crossing&building=939aea61-ddb2-4b95-a09d-af9e71b9e248';
const HOUSE = 'place=levittown&building=13c3ebfc-9deb-4399-9195-47b38b7fa1ad';

/** Recorded landmarks from within. Angles are in degrees and distances in metres. */
for (const [name, address] of [
  ['house-below', `${HOUSE}&floor=0&x=98&z=-162&distance=11&yaw=200`],
  ['house-above', `${HOUSE}&floor=1&distance=11&yaw=200`],
  // A flat camera in a small room: nobody hidden, and no wall across the picture.
  ['house-flat', `${HOUSE}&floor=1&distance=8&pitch=12&yaw=40`],
  ['shop', `${BLOCK}&floor=0&x=-188.1&z=-174.4&distance=9&pitch=32&yaw=140`],
  ['shop-night', `${BLOCK}&floor=0&x=-188.1&z=-174.4&distance=9&pitch=32&yaw=140&hour=22`],
  ['landing', `${BLOCK}&floor=1&x=-179.7&z=-175.4&distance=9&yaw=150`],
  ['tower-floor-6', 'place=shibuya-crossing&building=86786c45-2ddc-42d8-8cec-7fb39b87eecf&floor=6&x=163.4&z=100.8&distance=13&yaw=30'],
  ['hall', 'place=shibuya-crossing&building=81d6aff0-29e6-4a32-94a2-f3052982a365&floor=0&distance=24&pitch=30&yaw=80'],
  ['yard', 'place=marina-bay-sands&building=961112fa-b963-481b-81aa-ba01ab73da13&floor=1&x=-212.5&z=-63.5&distance=80&pitch=50'],
  // Rain falls outside the panes and not in the room, and the sun lies on the floor behind them.
  ['house-rain', `${HOUSE}&floor=0&x=98&z=-162&distance=20&pitch=30&yaw=200&weather=rain`],
  ['house-sun', `${HOUSE}&floor=0&x=98&z=-162&distance=11&pitch=50&yaw=200&hour=9`],
  ['basement', 'place=sapporo-station&building=f626ddb6-b0e0-498b-95cf-291ebc583a05&floor=-1&distance=12'],
] as const) {
  test(`inside: ${name}`, async ({ page }) => {
    await open(page, address);
    expect(await page.evaluate(() => window.__debug?.floor())).toBe(Number(new URLSearchParams(address).get('floor')));
    await expect(page).toHaveScreenshot(`inside-${name}.png`);
  });
}

test('inside: half way up a stair', async ({ page }) => {
  await open(page, `${HOUSE}&floor=0&x=98&z=-162&distance=9&yaw=200`);
  const at = await page.evaluate(() => {
    window.__debug?.walkInto('13c3ebfc-9deb-4399-9195-47b38b7fa1ad', 1, 97, -162);
    // Until they are past the middle of it.
    for (let i = 0; i < 40 && window.__debug?.floor() === 0; i++) window.__debug.play(0.4);
    return [window.__debug?.person(), window.__debug?.floor()] as const;
  });
  // Past the middle the storey above is the one that is seen.
  expect(at[0]?.inside).toMatchObject({ floor: 0, stair: { core: 0 } });
  expect(at[1]).toBe(1);
  // All that was played is painted first, in software: only then does the time for the comparison begin.
  await page.screenshot({ timeout: 60_000 });
  await expect(page).toHaveScreenshot('inside-stair.png');
});

test('a tap on a house walks to its door, the next goes in, one on the stair climbs it, one on the street walks out', async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 530 });
  await open(page, 'place=levittown&x=86&z=-164&distance=14.5&yaw=250');
  const after = (x: number, y: number, z: number, seconds: number) =>
    page.evaluate(
      ([px, py, pz, time]) => {
        const d = window.__debug;
        if (!d) return null;
        d.tap(...d.seenAt(px, py, pz));
        d.play(time);
        return { ...d.person(), away: d.orbit().distance };
      },
      [x, y, z, seconds] as const,
    );
  const door = await after(94, 4, -161, 8);
  expect(door?.inside ?? null).toBeNull();
  await expect(page).toHaveScreenshot('inside-front-door.png');
  const hall = await after(94, 2, -159, 5);
  expect(hall?.inside).toMatchObject({ building: numberOf('levittown', '13c3ebfc-9deb-4399-9195-47b38b7fa1ad'), floor: 0 });
  // The camera came closer.
  expect(hall?.away).toBeLessThan(10);
  const above = await after(99.9, 1.2, -158.8, 20);
  expect(above?.inside).toMatchObject({ floor: 1, stair: null });
  const out = await after(85, 0, -165, 45);
  expect(out?.inside ?? null).toBeNull();
  expect(out?.away).toBeGreaterThan(13);
});

test('a lift: walk in, choose a floor, step out up there, and the save remembers it', async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 640 });
  await open(page, `${BLOCK}&floor=0&x=-179.7&z=-175.4&distance=9&yaw=150`);
  const spot = await page.evaluate(() => window.__debug?.liftSpot());
  if (!spot) throw new Error('no lift');
  const state = await page.evaluate((s) => {
    const d = window.__debug;
    d?.walkInto('939aea61-ddb2-4b95-a09d-af9e71b9e248', 0, s.x, s.z);
    d?.play(12);
    const before = d?.person()?.inside;
    d?.ride(5);
    d?.play(4);
    return [before, d?.person()?.inside, d?.inside()?.floors.length] as const;
  }, spot);
  expect(state[0]).toMatchObject({ floor: 0 });
  expect(state[1]).toMatchObject({ floor: 5, stair: null });
  expect(state[2]).toBe(3);
  await expect(page).toHaveScreenshot('inside-lift.png');
});
