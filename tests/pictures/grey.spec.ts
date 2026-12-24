import { expect, test, type Page } from '@playwright/test';

const ready = (page: Page) => page.locator('body[data-ready="1"]').waitFor();

test('the grey scene up close', async ({ page }) => {
  await page.goto('/?shot=1&ui=0');
  await ready(page);
  await expect(page).toHaveScreenshot('grey-close.png');
});

test('the grey scene from above', async ({ page }) => {
  await page.goto('/?shot=1&ui=0&distance=120&pitch=70');
  await ready(page);
  await expect(page).toHaveScreenshot('grey-above.png');
});

const drawn = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    return { width: canvas?.width, height: canvas?.height, shownWidth: canvas?.clientWidth, shownHeight: canvas?.clientHeight };
  });

for (const { screen, quality, ratio } of [
  { screen: 1, quality: 'high', ratio: 1 },
  { screen: 2, quality: 'high', ratio: 2 },
  { screen: 2, quality: 'medium', ratio: 1.5 },
  { screen: 2, quality: 'low', ratio: 1 },
]) {
  test(`turning a ${screen}x screen at ${quality} fills the new shape`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL: baseURL ?? '', viewport: { width: 1194, height: 834 }, deviceScaleFactor: screen });
    const page = await context.newPage();
    await page.goto(`/?shot=1&ui=0&quality=${quality}`);
    await ready(page);
    expect(await drawn(page)).toEqual({ width: 1194 * ratio, height: 834 * ratio, shownWidth: 1194, shownHeight: 834 });
    await page.setViewportSize({ width: 834, height: 1194 });
    await expect.poll(() => drawn(page)).toEqual({ width: 834 * ratio, height: 1194 * ratio, shownWidth: 834, shownHeight: 1194 });
    await context.close();
  });
}

test('the picture is not stretched after turning', async ({ page }) => {
  await page.goto('/?shot=1&ui=0');
  await ready(page);
  await page.setViewportSize({ width: 834, height: 1194 });
  await expect(page).toHaveScreenshot('grey-upright.png');
});
