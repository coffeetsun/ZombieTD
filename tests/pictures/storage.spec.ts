import { expect, type Page, test } from '@playwright/test';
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

/** The saves as they lie in the database. */
const kept = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ savedAt: number; save: { playedSeconds: number; player: { building: string | null }; floors: object } }[]>((resolve) => {
        const request = indexedDB.open('moshi');
        request.onsuccess = () => {
          const all = request.result.transaction('saves').objectStore('saves').getAll();
          all.onsuccess = () => {
            request.result.close();
            resolve(all.result);
          };
        };
      }),
  );
const small = { width: 640, height: 480 };

test('play is kept while it goes on: a floor stepped onto at once, and the rest when the page goes away', async ({ page }) => {
  await page.setViewportSize(small);
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
  expect(await page.evaluate(() => [...Array(20).keys()].some((b) => window.__debug?.enter(b, 0)))).toBe(true);
  await expect.poll(async () => Object.keys((await kept(page))[0]?.save.floors ?? {}).length).toBe(1);
  const first = (await kept(page))[0];
  expect(first?.save.player.building).not.toBeNull();
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect.poll(async () => (await kept(page))[0]?.save.playedSeconds ?? 0).toBeGreaterThan((first?.save.playedSeconds ?? 0) + 1);
});

test('a save open in one tab says so in another, which can take it over with all its play', async ({ page, context }) => {
  await page.setViewportSize(small);
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
  const other = await context.newPage();
  await other.setViewportSize(small);
  await other.goto('/?debug=1');
  await tap(other, S.continue);
  await expect(other.getByText(S.openElsewhere)).toBeVisible();
  await tap(other, S.cancel);
  await tap(other, S.continue);
  await expect(other.getByText(S.openElsewhere)).toBeVisible();
  const before = (await kept(page))[0]?.savedAt ?? 0;
  await tap(other, S.takeOver);
  await expect(other.getByRole('button', { name: S.backToTitle })).toBeVisible();
  // The first one kept what it had, and has stopped.
  await expect(page.getByText(S.takenOver)).toBeVisible();
  expect(await page.evaluate(() => window.__debug?.person())).toBeNull();
  const taken = (await kept(other))[0]?.savedAt ?? 0;
  expect(taken).toBeGreaterThan(before);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.waitForTimeout(300);
  expect((await kept(other))[0]?.savedAt).toBe(taken);
  // A tab that is gone leaves nothing locked.
  await other.close();
  await tap(page, S.continue);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
});

test('storage that does not answer at the start is said so, and trying again shows the saves', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles(SAVE_FILE);
  await expect(page.getByRole('button', { name: S.continue })).toBeVisible();
  await page.addInitScript(() => {
    const real = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function () {
      IDBFactory.prototype.open = real;
      return {} as IDBOpenDBRequest;
    };
  });
  await page.reload();
  await expect(page.getByText(S.readFailed)).toBeVisible();
  await expect(page.getByText(S.storageOff)).toHaveCount(0);
  await tap(page, S.retry);
  await expect(page.getByRole('button', { name: S.continue })).toBeVisible();
});
