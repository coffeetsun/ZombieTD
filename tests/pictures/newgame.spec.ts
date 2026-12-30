import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, searchFor, tap, toConfirm, toPin } from './map.ts';

const UPRIGHT = { width: 834, height: 1194 };

test('the search screen', async ({ page }) => {
  await page.goto('/');
  await tap(page, S.newGame);
  await expect(page.getByRole('heading', { name: S.searchTitle })).toBeVisible();
  await expect(page).toHaveScreenshot('newgame-search.png');
  await tap(page, S.backToTitle);
  await expect(page.getByRole('heading', { name: S.title })).toBeVisible();
});

test('results, with one that is too large to pick', async ({ page }) => {
  await fakeMap(page, 'marina-bay-sands');
  await page.goto('/');
  await searchFor(page);
  await expect(page.locator('.results button').nth(1)).toBeDisabled();
  await expect(page.getByText(S.tooLarge)).toBeVisible();
  await expect(page).toHaveScreenshot('newgame-results.png');
});

test('a search that finds nothing says so, and another can follow', async ({ page }) => {
  await fakeMap(page);
  await page.goto('/');
  await searchFor(page, 'nothing');
  await expect(page.getByText(S.searchEmpty)).toBeVisible();
  // the service allows one request a second
  await page.waitForTimeout(1100);
  await page.getByRole('searchbox').fill('Levittown');
  await page.getByRole('searchbox').press('Enter');
  await expect(page.locator('.results button')).toHaveCount(2);
});

test('the pin on its small map', async ({ page }) => {
  const map = await fakeMap(page, 'marina-bay-sands');
  await page.goto('/');
  await toPin(page);
  expect(new Set(map.asked)).toEqual(new Set(['transportation', 'base']));
  await expect(page).toHaveScreenshot('newgame-pin.png');
});

test('a place to confirm, by kind and by height', async ({ page }) => {
  await fakeMap(page, 'marina-bay-sands');
  await page.goto('/');
  await toConfirm(page);
  await expect(page).toHaveScreenshot('newgame-kinds.png');
  await tap(page, S.byHeight);
  await expect(page).toHaveScreenshot('newgame-heights.png');
  await page.setViewportSize(UPRIGHT);
  await expect(page).toHaveScreenshot('newgame-upright.png');
});

test('a line that drops halfway keeps what came, and trying again finishes', async ({ page }) => {
  const map = await fakeMap(page, 'marina-bay-sands');
  await page.goto('/');
  await toPin(page);
  map.breaks = (theme) => theme === 'places';
  await tap(page, S.here);
  await expect(page.getByText(S.fetchOffline)).toBeVisible();
  await expect(page).toHaveScreenshot('newgame-problem.png');
  map.breaks = () => false;
  map.asked.length = 0;
  await tap(page, S.retry);
  await expect(page.getByRole('heading', { name: S.confirmTitle })).toBeVisible();
  expect(new Set(map.asked)).toEqual(new Set(['places']));
});

test('dragging the map moves the pin, and far enough reads a new one', async ({ page }) => {
  const map = await fakeMap(page);
  await page.goto('/');
  await toPin(page);
  const before = map.asked.length;
  await page.mouse.move(400, 400);
  await page.mouse.down();
  await page.mouse.move(300, 400, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect(map.asked.length).toBe(before);
  // Levittown was recorded 300 m around, so the circle 2 km off holds too little.
  for (let i = 0; i < 2; i++) {
    await page.mouse.move(700, 400);
    await page.mouse.down();
    await page.mouse.move(100, 400, { steps: 4 });
    await page.mouse.up();
  }
  await expect(page.getByText(S.pinNote.slice(0, 8))).toBeVisible();
  await tap(page, S.here);
  await expect(page.getByText(S.tooFewBuildings)).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveValue('Marina');
});

test('a started game is kept with its place, and opens with no internet', async ({ page, context }) => {
  await fakeMap(page);
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await newGame(page);
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    return (await Promise.all(names.map(async (n) => (await (await caches.open(n)).keys()).map((r) => r.url)))).flat();
  });
  expect(cached.length).toBeGreaterThan(0);
  expect(cached.filter((url) => /amazonaws|nominatim/.test(url))).toEqual([]);

  await context.setOffline(true);
  await page.reload();
  await tap(page, S.continue);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
});

test('a device that will not keep the place says so, and lists no save', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await fakeMap(page);
  await page.goto('/');
  await toConfirm(page);
  await tap(page, S.next);
  await tap(page, S.done);
  await expect(page.getByText(S.notKept)).toBeVisible();
  await expect(page.getByRole('button', { name: S.done, exact: true })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole('button', { name: S.newGame })).toBeVisible();
  await expect(page.getByRole('button', { name: S.continue })).toHaveCount(0);
});

test('zooming with a wheel in a corner leaves the pin on its spot', async ({ page }) => {
  await fakeMap(page, 'marina-bay-sands');
  await page.goto('/');
  await toPin(page);
  const map = page.locator('canvas.flat');
  /** The map after coming closer with the mouse here. */
  const closerAt = async (x: number, y: number): Promise<Buffer> => {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -600);
    await page.waitForTimeout(300);
    const picture = await map.screenshot();
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(300);
    return picture;
  };
  const middle = await closerAt(417, 417);
  expect((await closerAt(100, 100)).equals(middle)).toBe(true);
});

test('a double tap on the way to the download does not cancel it', async ({ page }) => {
  await fakeMap(page, 'marina-bay-sands');
  await page.goto('/');
  await toPin(page);
  const here = await page.getByRole('button', { name: S.here, exact: true }).boundingBox();
  await page.evaluate(() => {
    // Holds the download on its first screen.
    const real = window.fetch;
    window.fetch = (...args) => new Promise((resolve) => setTimeout(resolve, 1500)).then(() => real(...args));
  });
  await tap(page, S.here);
  const back = await page.locator('[data-at="downloading"] .choices button').boundingBox();
  if (!here || !back) throw new Error('no buttons');
  expect(back.x).toBeGreaterThanOrEqual(here.x + here.width);
});

test('a crowded place says so before the person is made, and another place keeps that person', async ({ page }) => {
  const map = await fakeMap(page, 'marina-bay-sands');
  await page.goto('/');
  await toConfirm(page);
  const next = await page.getByRole('button', { name: S.next, exact: true }).boundingBox();
  await tap(page, S.next);
  const head = page.getByRole('heading', { name: S.crowdedTitle });
  await expect(head).toBeVisible();
  await expect(page.getByText(S.crowdedHardest)).toBeVisible();
  await expect(page).toHaveScreenshot('newgame-crowded.png');
  // A double tap on the way here answers nothing.
  if (!next) throw new Error('no button');
  await page.touchscreen.tap(next.x + next.width / 2, next.y + next.height / 2);
  await expect(head).toBeVisible();

  // They stay, and make somebody.
  await tap(page, S.stayHere);
  const woman = page.getByRole('button', { name: S.gender_female, exact: true });
  await expect(woman).toHaveAttribute('aria-pressed', 'false');
  await woman.tap();
  // Back and on again asks no second time.
  await tap(page, S.back);
  await tap(page, S.next);
  await expect(woman).toHaveAttribute('aria-pressed', 'true');

  // Another place after all: nothing is read again until a pin is set, and a new place is asked about anew.
  await tap(page, S.back);
  const before = map.asked.length;
  await tap(page, S.chooseAgain);
  await expect(page.getByRole('searchbox')).toHaveValue('Marina');
  expect(map.asked.length).toBe(before);
  // the search service allows one request a second
  await page.waitForTimeout(1100);
  await tap(page, S.search);
  await page.locator('.results button').first().tap();
  await tap(page, S.here);
  await tap(page, S.next);
  await expect(head).toBeVisible();
  await tap(page, S.elsewhere);
  await expect(page.getByRole('searchbox')).toHaveValue('Marina');
  await page.waitForTimeout(1100);
  await tap(page, S.search);
  await page.locator('.results button').first().tap();
  await tap(page, S.here);
  await tap(page, S.next);
  await tap(page, S.stayHere);
  await expect(woman).toHaveAttribute('aria-pressed', 'true');
  await tap(page, S.done);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
});

test('the warning on an upright screen keeps clear of where the last button was', async ({ page }) => {
  await page.setViewportSize(UPRIGHT);
  await fakeMap(page, 'marina-bay-sands');
  await page.goto('/');
  await toConfirm(page);
  const next = await page.getByRole('button', { name: S.next, exact: true }).boundingBox();
  await tap(page, S.next);
  await expect(page).toHaveScreenshot('newgame-crowded-upright.png');
  const stay = await page.getByRole('button', { name: S.stayHere, exact: true }).boundingBox();
  if (!next || !stay) throw new Error('no buttons');
  expect(stay.y + stay.height).toBeLessThan(next.y);
});

test('a quiet place says nothing', async ({ page }) => {
  await fakeMap(page);
  await page.goto('/');
  await toConfirm(page);
  await tap(page, S.next);
  await expect(page.getByRole('heading', { name: S.personTitle })).toBeVisible();
  await expect(page.getByText(S.crowdedTitle)).toHaveCount(0);
});
