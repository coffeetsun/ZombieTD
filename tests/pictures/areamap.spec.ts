import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap } from './map.ts';

// The cloud paints in software, and this one plays in a full-size window.
test.setTimeout(90_000);

test('the area map opens over the game, moves, and closes', async ({ page }) => {
  await fakeMap(page, 'shibuya-crossing');
  await page.goto('/');
  await newGame(page);
  await tap(page, S.areaMap);
  const map = page.locator('.areamap canvas');
  await expect(map).toBeVisible();
  await expect(page).toHaveScreenshot('areamap.png');

  const before = await map.screenshot();
  await page.mouse.move(600, 500);
  await page.mouse.down();
  await page.mouse.move(400, 300, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await map.screenshot()).equals(before)).toBe(false);

  await tap(page, S.close);
  await expect(map).toHaveCount(0);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
});

test('a save from before there were places has no map to open', async ({ page }) => {
  const { newSave } = await import('../../src/sim/save/shape.ts');
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'save.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ game: 'moshi', version: 3, save: newSave('x', 'from a file', 5) })),
  });
  await tap(page, S.continue);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
  await expect(page.getByRole('button', { name: S.areaMap })).toHaveCount(0);
});
