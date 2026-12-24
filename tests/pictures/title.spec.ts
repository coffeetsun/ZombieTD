import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { newSave } from '../../src/sim/save/shape.ts';

const tap = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).tap();
const rows = (page: Page) => page.locator('.saves li');

/** Starts a new game and comes back to the title. */
async function playOnce(page: Page): Promise<void> {
  await tap(page, S.newGame);
  await tap(page, S.backToTitle);
  await expect(page.getByRole('button', { name: S.continue })).toBeVisible();
}

test('the title with no saves', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: S.title })).toBeVisible();
  await expect(page.getByRole('button', { name: S.continue })).toHaveCount(0);
  await expect(page).toHaveScreenshot('title.png');
});

test('a new game is kept, listed and goes on after opening the game again', async ({ page }) => {
  await page.goto('/');
  await playOnce(page);
  await page.reload();
  await tap(page, S.saves);
  await expect(rows(page)).toHaveCount(1);
  await expect(page).toHaveScreenshot('title-saves.png');
  await tap(page, S.continue);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
});

test('a save goes out to a file and to the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await playOnce(page);
  await tap(page, S.saves);
  await tap(page, S.export);

  const downloading = page.waitForEvent('download');
  await tap(page, S.download);
  const file = await (await downloading).path();
  await tap(page, S.copy);
  await expect(page.getByText(S.copied)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await readFile(file, 'utf8'));
  expect(JSON.parse(await readFile(file, 'utf8'))).toMatchObject({ game: 'moshi', version: 1 });
});

test('a save comes in from a file, a cut one does not, and deleting asks first', async ({ page }) => {
  const text = JSON.stringify({ game: 'moshi', version: 1, save: newSave('x', 'from a file', 5) });
  const file = (part: string) => ({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(part) });
  await page.goto('/');
  const input = page.locator('input[type=file]');
  await input.setInputFiles(file(text.slice(0, 60)));
  await expect(page.getByText(S.damaged)).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  await input.setInputFiles(file(text));
  await expect(page.getByText(S.imported)).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await tap(page, S.remove);
  await expect(rows(page)).toHaveCount(1);
  await tap(page, S.confirmRemove);
  await expect(rows(page)).toHaveCount(0);
});

test('a finger turns the camera in the game', async ({ page }) => {
  await page.goto('/?debug=1');
  await tap(page, S.newGame);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
  const yaw = () => page.evaluate(() => window.__debug?.orbit().yaw);
  const before = await yaw();
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 600, y: 500 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 500, y: 500 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(yaw).not.toBe(before);
});
