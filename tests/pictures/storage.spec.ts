import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { newSave } from '../../src/sim/save/shape.ts';
import { fakeMap, newGame, tap, toConfirm } from './map.ts';

const SAVE_FILE = {
  name: 'save.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({ game: 'moshi', version: 5, save: newSave('x', 'from a file', 5) })),
};

test('without storage the title says so, and a place that cannot be kept is not started', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new Error('denied');
    };
  });
  await fakeMap(page);
  await page.goto('/');
  await expect(page.getByText(S.storageOff)).toBeVisible();
  await expect(page).toHaveScreenshot('title-no-storage.png');
  await toConfirm(page);
  await tap(page, S.next);
  await tap(page, S.done);
  await expect(page.getByText(S.notKept)).toBeVisible();
});

test('a device that cannot draw gets a message, not a blank page', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.getByText(S.noWebgl)).toBeVisible();
});

test('saves that cannot be read are said so, and trying again brings them back', async ({ page }) => {
  await fakeMap(page);
  await page.goto('/');
  await newGame(page);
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
  await page.locator('input[type=file]').setInputFiles(SAVE_FILE);
  await expect(page.getByText(S.notSaved)).toBeVisible();
  await tap(page, S.newGame);
  await expect(page.getByRole('heading', { name: S.searchTitle })).toBeVisible();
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
  await page.locator('input[type=file]').setInputFiles(SAVE_FILE);
  await expect(page.getByText(S.actionFailed)).toBeVisible();
  await tap(page, S.newGame);
  await expect(page.getByRole('heading', { name: S.searchTitle })).toBeVisible();
});
