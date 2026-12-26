import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { frameOf } from '../../src/sim/building/frame.ts';
import { inLift } from '../../src/sim/building/pickInside.ts';
import { propsAndMap } from '../../src/sim/city/props.ts';
import { newSave } from '../../src/sim/save/shape.ts';
import { solid, square, street, town } from '../helpers/places.ts';
import { tap } from './map.ts';

/** A block of flats of 12 floors over two basements, and somebody who left the game in its lift on the third floor. */
const place = town({
  radius: 200,
  buildings: [solid('block', [square(-13, 6, 26, 18)], 36, { kind: 'flats', basements: 2 }), solid('house', [square(30, 8, 10)], 6, { kind: 'house' })],
  streets: [street([-150, 0, 150, 0])],
});
const core = frameOf(place, 0, 5, propsAndMap(place, 5).doors)?.cores[0];
if (!core) throw new Error('no lift');
const [x, z] = inLift(core);
const save = { ...newSave('x', 'in a lift', 5), place, clock: { day: 1, minute: 600 }, player: { x, z, floor: 2, building: 'block', stair: null } };

test('the buttons in a lift: every floor is there, one rides down to a basement, and the game goes on there after it was left', async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 640 });
  await page.goto('/?debug=1');
  await page.getByRole('button', { name: S.importSave }).waitFor();
  const chosen = page.waitForEvent('filechooser');
  await tap(page, S.importSave);
  await (await chosen).setFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ game: 'moshi', version: 5, save })) });
  await tap(page, S.continue);
  const panel = page.locator('.lift');
  await expect(panel).toBeVisible({ timeout: 40_000 });
  await expect(panel.locator('button')).toHaveText(['12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', 'B1', 'B2']);
  await expect(panel.locator('[aria-current]')).toHaveText('3');
  // Only the panel: behind it the game goes on.
  const clip = await panel.boundingBox();
  if (!clip) throw new Error('no panel');
  await expect(page).toHaveScreenshot('lift-panel.png', { clip });
  await tap(page, 'B2');
  // On the way there are no buttons: it says which floor the car is at.
  await expect(panel.locator('.passing')).toBeVisible();
  await expect(panel.locator('button')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__debug?.floor())).toBe(-2);
  await expect(panel.locator('[aria-current]')).toHaveText('B2');
  await tap(page, S.backToTitle);
  await tap(page, S.continue);
  await expect(panel.locator('[aria-current]')).toHaveText('B2', { timeout: 40_000 });
  expect(await page.evaluate(() => window.__debug?.person()?.inside)).toEqual({ building: 0, floor: -2, stair: null });
  // Out of the car, the panel is gone.
  await page.evaluate(() => {
    const at = window.__debug?.person();
    if (at) window.__debug?.walkInto(0, -2, at.x + 6, at.z + 4);
  });
  await expect(panel).toBeHidden();
});
