import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';

test('without storage the title says so and the game still starts', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new Error('denied');
    };
  });
  await page.goto('/');
  await expect(page.getByText(S.storageOff)).toBeVisible();
  await expect(page).toHaveScreenshot('title-no-storage.png');
  await page.getByRole('button', { name: S.newGame }).tap();
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
});

test('a device that cannot draw gets a message, not a blank page', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.getByText(S.noWebgl)).toBeVisible();
});
