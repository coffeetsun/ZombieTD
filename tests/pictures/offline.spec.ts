import { expect, type Page, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap } from './map.ts';

/** Waits until the game's own files are kept on the device. */
const installed = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const { active } = await navigator.serviceWorker.ready;
    if (active === null || active.state === 'activated') return;
    await new Promise<void>((resolve) => active.addEventListener('statechange', () => active.state === 'activated' && resolve()));
  });

test('opens and plays with no internet', async ({ page, context, baseURL }) => {
  const asked: string[] = [];
  const failed: string[] = [];
  context.on('request', (r) => asked.push(r.url()));
  context.on('requestfailed', (r) => failed.push(r.url()));

  await page.goto('/');
  await installed(page);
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

test('a kept game goes on with no internet: into a building, a thing put down, and the same after another start', async ({ page, context, baseURL }) => {
  test.setTimeout(240_000);
  const isPlaying = () => expect.poll(() => page.evaluate(() => (window.__debug?.person() ?? null) !== null), { timeout: 90_000 }).toBe(true);
  const wrong: string[] = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  await page.setViewportSize({ width: 640, height: 480 });
  await fakeMap(page);
  await page.goto('/?debug=1');
  await installed(page);
  await newGame(page);
  await isPlaying();
  await tap(page, S.backToTitle);
  await expect(page.getByRole('button', { name: S.continue })).toBeVisible();

  // From here on nothing answers, the recorded map neither.
  await context.setOffline(true);
  await page.unrouteAll();
  const asked: string[] = [];
  const failed: string[] = [];
  context.on('request', (r) => asked.push(r.url()));
  context.on('requestfailed', (r) => failed.push(r.url()));
  await page.reload();
  await tap(page, S.continue);
  await isPlaying();
  const left = await page.evaluate(() => {
    const d = window.__debug;
    if (!d || ![...Array(60).keys()].some((b) => d.enter(b, 0) && d.holders().length > 0)) return null;
    // What lies in a cupboard is drawn from pictures of the game's own.
    const [first] = d.holders();
    if (first) d.look(first.x, first.z);
    for (let i = 0; i < 60 && d.things()?.open === null; i++) d.walkOn(0.5);
    const open = d.things()?.open ?? null;
    d.lay('candle', 4);
    d.play(1);
    return { open, building: d.inside()?.building, at: d.person() };
  });
  expect(left?.open).not.toBeNull();
  await page.keyboard.press('Escape');
  await tap(page, S.backToTitle);
  await expect(page.getByRole('button', { name: S.continue })).toBeVisible();
  await page.reload();
  await tap(page, S.continue);
  await isPlaying();
  const again = await page.evaluate(() => ({ building: window.__debug?.inside()?.building, piles: window.__debug?.things()?.piles ?? [] }));
  expect(again.building).toBe(left?.building);
  expect(again.piles.map((s) => [s.id, s.n])).toContainEqual(['candle', 4]);
  expect(failed).toEqual([]);
  expect(asked.filter((url) => !url.startsWith(baseURL ?? '') && !url.startsWith('data:') && !url.startsWith('blob:'))).toEqual([]);
  expect(wrong).toEqual([]);
});
