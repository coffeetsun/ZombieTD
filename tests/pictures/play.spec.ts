import { expect, test, type Page } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap } from './map.ts';

type Finger = { x: number; y: number; id: number };
const person = (page: Page) => page.evaluate(() => window.__debug?.person() ?? { x: 0, z: 0 });
const yaw = (page: Page) => page.evaluate(() => window.__debug?.orbit().yaw ?? 0);

async function fingers(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  return { down: (...f: Finger[]) => send('touchStart', f), move: (...f: Finger[]) => send('touchMove', f), up: (...f: Finger[]) => send('touchEnd', f) };
}

async function play(page: Page): Promise<void> {
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
}

test('a thumb in the corner walks, while another finger turns the camera', async ({ page }) => {
  await play(page);
  const touch = await fingers(page);
  const [from, looked] = [await person(page), await yaw(page)];
  const thumb = { x: 130, y: 650, id: 1 };
  await touch.down(thumb);
  await touch.move({ ...thumb, y: 600 });
  await expect(page.locator('.stick.held')).toBeVisible();
  await expect.poll(async () => Math.hypot((await person(page)).x - from.x, (await person(page)).z - from.z)).toBeGreaterThan(1);
  expect(await yaw(page)).toBe(looked);
  await touch.down({ ...thumb, y: 600 }, { x: 800, y: 400, id: 2 });
  await touch.move({ ...thumb, y: 600 }, { x: 700, y: 400, id: 2 });
  await expect.poll(() => yaw(page)).toBeGreaterThan(looked + 0.3);
  await touch.up();
  await expect(page.locator('.stick.held')).toHaveCount(0);
  await page.waitForTimeout(200);
  const rest = await person(page);
  await page.waitForTimeout(300);
  expect(await person(page)).toEqual(rest);
});

test('where they stand is kept, and the quality too', async ({ page }) => {
  await play(page);
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => Math.hypot(...(Object.values(await person(page)) as [number, number]))).toBeGreaterThan(1);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(150);
  const stood = await person(page);
  const level = page.getByRole('button', { name: S.quality });
  const before = await level.textContent();
  await level.tap();
  const after = await level.textContent();
  expect(after).not.toBe(before);
  await tap(page, S.backToTitle);
  await page.getByRole('button', { name: S.continue }).waitFor();
  expect(await page.evaluate(() => window.__debug?.person())).toBeNull();
  await page.reload();
  await tap(page, S.continue);
  await expect(level).toHaveText(after ?? '');
  const back = await person(page);
  expect(back.x).toBeCloseTo(stood.x, 5);
  expect(back.z).toBeCloseTo(stood.z, 5);
});

test('after a while in the background and a turn of the screen, all is as it was', async ({ page }) => {
  await play(page);
  const before = await person(page);
  await page.keyboard.down('KeyW');
  // The page is hidden with a key held, and comes back much later.
  await page.evaluate(() => {
    const set = (state: string): void => {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    set('hidden');
    const until = performance.now() + 1500;
    while (performance.now() < until);
    set('visible');
  });
  await page.waitForTimeout(300);
  const after = await person(page);
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(1);
  await page.keyboard.up('KeyW');
  await page.setViewportSize({ width: 834, height: 1194 });
  await expect.poll(() => page.evaluate(() => document.querySelector('canvas')?.height)).toBe(1194);
  expect(await page.evaluate(() => window.__debug?.stats().triangles)).toBeGreaterThan(1000);
});

test('the look panel shows another hour and weather, and the clock of the game goes on by itself', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await play(page);
  const rain = page.getByRole('button', { name: S.weather_rain, exact: true });
  await expect(rain).toBeHidden();
  await tap(page, S.look);
  await page.locator('.look input').fill('23');
  await expect(page.locator('.look output')).toHaveText('23:00');
  await rain.tap();
  await expect(rain).toHaveAttribute('aria-pressed', 'true');
  await tap(page, S.look);
  await expect(rain).toBeHidden();
  // Only what is shown has changed: the save is still in the morning it was in.
  await tap(page, S.backToTitle);
  await tap(page, S.continue);
  await tap(page, S.look);
  await expect(page.locator('.look output')).toHaveText(/^08:/);
});

test('a tap walks there, a drag only turns the camera, and steering takes over', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await play(page);
  const touch = await fingers(page);
  const path = () => page.evaluate(() => window.__debug?.path() ?? null);
  const looked = await yaw(page);
  const from = await person(page);
  await page.touchscreen.tap(450, 150);
  await expect.poll(async () => (await path())?.points.length ?? 0).toBeGreaterThan(1);
  expect(await yaw(page)).toBe(looked);
  await expect.poll(async () => Math.hypot((await person(page)).x - from.x, (await person(page)).z - from.z)).toBeGreaterThan(0.5);
  // The thumb takes over at once.
  const thumb = { x: 100, y: 400, id: 1 };
  await touch.down(thumb);
  await touch.move({ ...thumb, y: 350 });
  await expect.poll(path).toBeNull();
  await touch.up();
  // A finger that goes far is no tap.
  await touch.down({ x: 400, y: 200, id: 2 });
  await touch.move({ x: 300, y: 200, id: 2 });
  await touch.up();
  await expect.poll(() => yaw(page)).toBeGreaterThan(looked + 0.3);
  expect(await path()).toBeNull();
});

test('a tap on the area map closes it and walks there', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await play(page);
  await tap(page, S.areaMap);
  await expect(page.locator('.areamap canvas')).toBeVisible();
  await page.touchscreen.tap(420, 330);
  await expect(page.locator('.areamap')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__debug?.path()?.points.length ?? 0)).toBeGreaterThan(1);
});

test('a finger that the system took away without a word spoils nothing that comes after it', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 480 });
  await play(page);
  const touch = await fingers(page);
  const path = () => page.evaluate(() => window.__debug?.path() ?? null);
  const orbit = () => page.evaluate(() => window.__debug?.orbit() ?? { yaw: 0, pitch: 0, distance: 0 });
  // Somewhere on the picture, and with the thumb: both are still down as far as the page was told.
  const leave = (blur: boolean) =>
    page.evaluate((away) => {
      const stage = document.querySelector('#stage') as HTMLElement;
      stage.setPointerCapture = () => undefined;
      for (const [pointerId, clientX, clientY] of [[920, 500, 100], [921, 90, 400]] as const) stage.dispatchEvent(new PointerEvent('pointerdown', { pointerId, clientX, clientY, pointerType: 'touch', button: 0, buttons: 1, bubbles: true }));
      if (away) window.dispatchEvent(new Event('blur'));
    }, blur);
  for (const blur of [true, false]) {
    await leave(blur);
    await page.touchscreen.tap(450, 150);
    await expect.poll(path, `a tap, ${blur}`).not.toBeNull();
    await leave(blur);
    const before = await orbit();
    await touch.down({ x: 500, y: 200, id: 5 });
    await touch.move({ x: 440, y: 240, id: 5 });
    await touch.move({ x: 380, y: 280, id: 5 });
    await expect.poll(async () => (await orbit()).yaw, `a drag, ${blur}`).toBeGreaterThan(before.yaw + 0.2);
    expect((await orbit()).pitch).toBe(before.pitch);
    await touch.up();
    await leave(blur);
    // Below the clock, which reaches far to the left on a screen so small.
    await touch.down({ x: 300, y: 160, id: 6 });
    await touch.down({ x: 300, y: 160, id: 6 }, { x: 400, y: 160, id: 7 });
    await touch.move({ x: 250, y: 160, id: 6 }, { x: 450, y: 160, id: 7 });
    await expect.poll(async () => (await orbit()).distance, `a pinch, ${blur}`).toBeLessThan(before.distance * 0.7);
    await touch.move({ x: 300, y: 160, id: 6 }, { x: 400, y: 160, id: 7 });
    await touch.up();
  }
  // The thumb steers too, and does not turn the camera.
  await leave(false);
  const [from, looked] = [await person(page), (await orbit()).yaw];
  await touch.down({ x: 100, y: 400, id: 8 });
  await touch.move({ x: 100, y: 350, id: 8 });
  await expect.poll(async () => Math.hypot((await person(page)).x - from.x, (await person(page)).z - from.z)).toBeGreaterThan(0.5);
  expect((await orbit()).yaw).toBe(looked);
  await touch.up();
});
