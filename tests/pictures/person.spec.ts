import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap, toConfirm } from './map.ts';

test.setTimeout(90_000);

for (const [name, width, height] of [['wide', 1194, 834], ['tall', 834, 1194], ['small', 390, 780]] as const) {
  test(`making a person, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await fakeMap(page);
    await page.goto('/');
    await toConfirm(page);
    await tap(page, S.next);
    await expect(page.getByRole('heading', { name: S.personTitle })).toBeVisible();
    await page.getByRole('button', { name: S.gender_female, exact: true }).tap();
    await page.getByRole('button', { name: `${S.row_hair} 9`, exact: true }).tap();
    await page.getByRole('button', { name: S.top_sweater, exact: true }).tap();
    await page.getByRole('button', { name: S.mark_glasses, exact: true }).tap();
    await expect(page.getByRole('button', { name: S.top_sweater, exact: true })).toHaveAttribute('aria-pressed', 'true');
    // Every button is large enough for a finger, and none is out of reach at the side.
    const boxes = await page.locator('.maker button').evaluateAll((all) => all.map((b) => b.getBoundingClientRect()).map((b) => ({ w: b.width, h: b.height, right: b.right, left: b.left })));
    for (const b of boxes) expect(b.w >= 44 && b.h >= 44 && b.left >= 0 && b.right <= width).toBe(true);
    await page.locator('.rows').evaluate((el) => (el.scrollTop = 0));
    await page.waitForTimeout(400);
    await expect(page).toHaveScreenshot(`person-${name}.png`);
  });
}

test('the person who was made is the one in the game, and can be changed there', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await fakeMap(page);
  await page.goto('/');
  await newGame(page);
  await tap(page, S.appearance);
  await page.getByRole('button', { name: S.gender_female, exact: true }).tap();
  await tap(page, S.done);
  await expect(page.locator('.maker')).toHaveCount(0);
  await tap(page, S.appearance);
  await expect(page.getByRole('button', { name: S.gender_female, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await tap(page, S.random);
  // Going back leaves them as they were.
  await tap(page, S.back);
  await tap(page, S.backToTitle);
  await tap(page, S.continue);
  await tap(page, S.appearance);
  await expect(page.getByRole('button', { name: S.gender_female, exact: true })).toHaveAttribute('aria-pressed', 'true');
});
