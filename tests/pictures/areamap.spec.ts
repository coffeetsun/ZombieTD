import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap } from './map.ts';

test('the area map opens over the game, moves, and closes', async ({ page }) => {
  await fakeMap(page, 'shibuya-crossing');
  await page.goto('/');
  await newGame(page);
  await tap(page, S.areaMap);
  const map = page.locator('.areamap canvas');
  await expect(map).toBeVisible();
  await expect(page).toHaveScreenshot('areamap.png');

  const before = await map.screenshot();
  await page.mouse.move(600, 500);
  await page.mouse.down();
  await page.mouse.move(400, 300, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await map.screenshot()).equals(before)).toBe(false);

  await tap(page, S.close);
  await expect(map).toHaveCount(0);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
});

test('a save from before there were places has no map to open', async ({ page }) => {
  const { newSave } = await import('../../src/sim/save/shape.ts');
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'save.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ game: 'moshi', version: 5, save: newSave('x', 'from a file', 5) })),
  });
  await tap(page, S.continue);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
  await expect(page.getByRole('button', { name: S.areaMap })).toHaveCount(0);
});

test('maps and the person screen leave nothing running when they close', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await page.addInitScript(() => {
    const count = { observers: 0, listeners: 0, painted: 0 };
    Object.assign(window, { count });
    const Real = window.ResizeObserver;
    window.ResizeObserver = class extends Real {
      constructor(act: ResizeObserverCallback) {
        super(act);
        count.observers++;
      }
      override disconnect(): void {
        count.observers--;
        super.disconnect();
      }
    };
    const paint = OffscreenCanvas.prototype.getContext;
    OffscreenCanvas.prototype.getContext = function (this: OffscreenCanvas, ...args: Parameters<typeof paint>) {
      count.painted++;
      return paint.apply(this, args);
    } as typeof paint;
    const add = window.addEventListener.bind(window);
    window.addEventListener = (type: string, act: EventListenerOrEventListenerObject, on?: boolean | AddEventListenerOptions) => {
      if (type === 'blur') {
        count.listeners++;
        if (typeof on === 'object') on.signal?.addEventListener('abort', () => count.listeners--);
      }
      add(type, act, on);
    };
  });
  const count = () => page.evaluate(() => ({ ...(window as unknown as { count: { observers: number; listeners: number; painted: number } }).count }));
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
  // The maps of the new game are gone by now.
  const before = await count();
  expect(before.observers).toBe(0);
  for (let i = 0; i < 3; i++) {
    await tap(page, S.areaMap);
    await expect(page.locator('.areamap canvas')).toBeVisible();
    expect((await count()).observers).toBe(1);
    if (i < 2) await tap(page, S.close);
    else await page.touchscreen.tap(420, 330);
    await expect(page.locator('.areamap')).toHaveCount(0);
  }
  expect(await count()).toEqual(before);
  // Closed at once, while its small pictures are still being painted.
  const painted = await page.evaluate(async ([open, back]) => {
    const button = (name: string | undefined) => [...document.querySelectorAll('button')].find((b) => b.textContent === name);
    const { count: seen } = window as unknown as { count: { painted: number } };
    button(open)?.click();
    [...document.querySelectorAll<HTMLButtonElement>('.maker button')].find((b) => b.textContent === back)?.click();
    const then = seen.painted;
    await new Promise((resolve) => setTimeout(resolve, 600));
    return [then, seen.painted];
  }, [S.appearance, S.back]);
  expect(painted[1]).toBe(painted[0]);
  await tap(page, S.backToTitle);
  await page.getByRole('button', { name: S.continue }).waitFor();
  expect((await count()).observers).toBe(0);
});
