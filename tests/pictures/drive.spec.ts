import { expect, type Page, test } from '@playwright/test';
import { keptIn } from '../walk/stored.ts';
import { fakeMap, newGame } from './map.ts';

/** Driving as it is played: a finger on a pedal, another at the wheel, out again, and the same car after the game was opened anew. */
const now = (page: Page) => page.evaluate(() => window.__debug?.vehicles() ?? null);
const finger = (page: Page, name: string, type: 'pointerdown' | 'pointerup') => page.locator(name).dispatchEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: false, bubbles: true, button: 0 });

test('a finger on the pedal drives off, the other pedal stops, and one gets out and finds the car there again', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 440 });
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
  // No pedals for whoever is on their feet.
  await expect(page.locator('.pedal.gas')).toBeHidden();
  const id = await page.evaluate(() => window.__debug?.boardHere('car', Math.PI / 2, true) ?? null);
  test.skip(id === null, 'no car in this place');
  await expect(page.locator('.pedal.gas')).toBeVisible();
  const start = await page.evaluate(() => window.__debug?.person() ?? null);
  await finger(page, '.pedal.gas', 'pointerdown');
  await expect.poll(async () => (await now(page))?.speed ?? 0, { timeout: 30_000 }).toBeGreaterThan(1.5);
  await finger(page, '.pedal.gas', 'pointerup');
  await finger(page, '.pedal.brake', 'pointerdown');
  await expect.poll(async () => (await now(page))?.speed ?? 9, { timeout: 30_000 }).toBeLessThan(0.3);
  await finger(page, '.pedal.brake', 'pointerup');
  await expect.poll(async () => Math.abs((await now(page))?.speed ?? 9), { timeout: 30_000 }).toBeLessThan(0.3);
  const there = await page.evaluate(() => window.__debug?.person() ?? null);
  expect(Math.hypot((there?.x ?? 0) - (start?.x ?? 0), (there?.z ?? 0) - (start?.z ?? 0))).toBeGreaterThan(0.5);
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await now(page))?.aboard).toBe(null);
  await expect(page.locator('.pedal.gas')).toBeHidden();
  const left = (await now(page))?.near.find((v) => v.id === id);
  expect(left).toBeDefined();
  // Out to the title, and in again.
  await page.evaluate(() => void window.dispatchEvent(new Event('pagehide')));
  // Once it is written, however long this machine takes for that.
  const written = async (): Promise<number> => {
    const at = (await keptIn(page))[0]?.save.vehicles.changed[id as string]?.at;
    return at ? Math.hypot(at.x - (left?.x ?? 0), at.z - (left?.z ?? 0)) : 1e9;
  };
  await expect.poll(written, { timeout: 30_000 }).toBeLessThan(0.05);
  await page.reload();
  await page.getByRole('button', { name: '继续' }).first().click();
  await expect.poll(() => page.evaluate(() => (window.__debug?.person() ?? null) !== null), { timeout: 40_000 }).toBe(true);
  const again = (await now(page))?.near.find((v) => v.id === id);
  expect(Math.hypot((again?.x ?? 1e9) - (left?.x ?? 0), (again?.z ?? 1e9) - (left?.z ?? 0))).toBeLessThan(0.05);
});
