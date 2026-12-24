import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';

test('opens and plays with no internet', async ({ page, context, baseURL }) => {
  const asked: string[] = [];
  const failed: string[] = [];
  context.on('request', (r) => asked.push(r.url()));
  context.on('requestfailed', (r) => failed.push(r.url()));

  await page.goto('/');
  await page.evaluate(async () => {
    const { active } = await navigator.serviceWorker.ready;
    if (active === null || active.state === 'activated') return;
    await new Promise<void>((resolve) => active.addEventListener('statechange', () => active.state === 'activated' && resolve()));
  });
  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole('heading', { name: S.title })).toBeVisible();
  // Choosing a place opens, though a search would need the internet.
  await page.getByRole('button', { name: S.newGame }).tap();
  await expect(page.getByRole('heading', { name: S.searchTitle })).toBeVisible();
  // The address with a question mark opens too.
  await page.goto('/?debug=1');
  await expect(page.getByRole('heading', { name: S.title })).toBeVisible();

  expect(failed).toEqual([]);
  expect(asked.filter((url) => !url.startsWith(baseURL ?? '') && !url.startsWith('data:'))).toEqual([]);
});
