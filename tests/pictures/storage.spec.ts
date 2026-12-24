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

test('saves that cannot be read are said so, and trying again brings them back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: S.newGame }).tap();
  await page.evaluate(() => {
    const real = IDBObjectStore.prototype.getAll;
    IDBObjectStore.prototype.getAll = function () {
      IDBObjectStore.prototype.getAll = real;
      throw new Error('connection lost');
    };
  });
  await page.getByRole('button', { name: S.backToTitle }).tap();
  await expect(page.getByText(S.readFailed)).toBeVisible();
  await page.getByRole('button', { name: S.retry }).tap();
  await expect(page.getByRole('button', { name: S.continue })).toBeVisible();
  await expect(page.getByText(S.readFailed)).toHaveCount(0);
});

test('storage that stops answering gives a message, and the title still works', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: S.newGame })).toBeVisible();
  await page.evaluate(() => {
    const request = () => ({ result: undefined });
    IDBDatabase.prototype.transaction = () =>
      ({ objectStore: () => ({ put: request, get: request, getAll: request }), abort() {} }) as unknown as IDBTransaction;
  });
  await page.getByRole('button', { name: S.newGame }).tap();
  await expect(page.getByText(S.notSaved)).toBeVisible();
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
});

test('an error inside a button is shown, and the next tap works', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const real = crypto.getRandomValues;
    crypto.getRandomValues = () => {
      crypto.getRandomValues = real;
      throw new Error('broken');
    };
  });
  await page.getByRole('button', { name: S.newGame }).tap();
  await expect(page.getByText(S.actionFailed)).toBeVisible();
  await page.getByRole('button', { name: S.newGame }).tap();
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
});
