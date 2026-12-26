import { expect, test, type Page } from '@playwright/test';
import { fakeMap, newGame } from './map.ts';

/** Which way they go, turned so that ahead is up the screen: from -180 to 180 degrees, 0 is away from the camera and 90 to the right. */
async function wayGone(page: Page): Promise<{ far: number; degrees: number }> {
  return page.evaluate(async () => {
    const debug = window.__debug;
    if (!debug) throw new Error('no debug');
    const from = debug.person();
    const began = performance.now();
    while (performance.now() - began < 5000) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = debug.person();
      if (from && now && Math.hypot(now.x - from.x, now.z - from.z) > 0.6) break;
    }
    const to = debug.person();
    if (!from || !to) throw new Error('nobody');
    const { yaw } = debug.orbit();
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const [ahead, right] = [-dx * Math.sin(yaw) - dz * Math.cos(yaw), dx * Math.cos(yaw) - dz * Math.sin(yaw)];
    return { far: Math.hypot(dx, dz), degrees: (Math.atan2(right, ahead) * 180) / Math.PI };
  });
}
const shown = (page: Page) => page.evaluate(() => window.__debug?.view());

async function play(page: Page): Promise<void> {
  await page.setViewportSize({ width: 480, height: 360 });
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
}

test('two keys at once go half way between them, and the person is drawn that way', async ({ page }) => {
  await play(page);
  for (const [keys, degrees, view] of [
    [['KeyW', 'KeyD'], 45, { row: 'far', flip: false }],
    [['ArrowUp', 'ArrowLeft'], -45, { row: 'far', flip: true }],
    [['ArrowDown', 'ArrowRight'], 135, { row: 'near', flip: false }],
    [['KeyS', 'KeyA'], -135, { row: 'near', flip: true }],
  ] as const) {
    await page.keyboard.down(keys[0]);
    await page.waitForTimeout(120);
    await page.keyboard.down(keys[1]);
    await page.waitForTimeout(60);
    const { far, degrees: gone } = await wayGone(page);
    expect(far, keys.join()).toBeGreaterThan(0.5);
    expect(Math.abs(gone - degrees), `${keys.join()}: ${gone}`).toBeLessThan(4);
    expect(await shown(page), keys.join()).toEqual(view);
    // The first is let go: the second alone goes on.
    await page.keyboard.up(keys[0]);
    await page.waitForTimeout(100);
    expect(Math.abs(Math.abs((await wayGone(page)).degrees) - 90), `${keys[1]} alone`).toBeLessThan(4);
    await page.keyboard.up(keys[1]);
  }
});
