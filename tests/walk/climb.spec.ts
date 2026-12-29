import { expect, test } from '@playwright/test';
import { fakeMap, newGame } from '../pictures/map.ts';

/** Climbing as it is played: a window is opened by a finger, a rope tied and climbed down, the game left half way and opened again, and a ladder set. */
const HOUSE = 'eff1acf2-650e-4184-a201-04fac61420f2';

test('down a rope from a bedroom, out of the game and in again, and up a ladder', async ({ page }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(30_000);
  const wrong: string[] = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  await fakeMap(page, 'levittown');
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null), { timeout: 90_000 }).toBe(true);
  await page.evaluate((house) => {
    const d = window.__debug as NonNullable<Window['__debug']>;
    d.give('rope', 1);
    d.enter(house, 1, { x: -30, z: 243 });
    // One in eight stands open by luck, and most are latched.
    for (const { name } of d.panes()) d.setPane(name, 'shut');
    d.play(1);
  }, HOUSE);
  // The button says what is near, and its menu what can be done.
  await page.getByRole('button', { name: '窗户', exact: true }).tap();
  await expect(page.getByRole('heading', { name: '窗户' })).toBeVisible();
  await page.getByRole('button', { name: '推开' }).tap();
  await page.getByRole('button', { name: '放下绳子' }).tap();
  await page.evaluate(() => window.__debug?.play(12));
  await page.getByRole('button', { name: '顺着绳子下去' }).tap();
  const half = await page.evaluate(() => {
    const d = window.__debug as NonNullable<Window['__debug']>;
    for (let i = 0; i < 30 && (d.climb()?.on?.kind !== 'rope' || d.person()?.inside || d.climb()!.height > 2); i++) d.play(0.5);
    return { ...d.climb(), minute: d.days()?.minute };
  });
  expect(half.on?.kind).toBe('rope');
  expect(half.height).toBeGreaterThan(0.5);
  // Out to the title and back: the hands are where they were.
  await page.getByRole('button', { name: '返回标题' }).tap();
  await page.getByRole('button', { name: /继续/ }).first().tap();
  await expect.poll(() => page.evaluate(() => window.__debug?.climb()?.rigs.length ?? 0), { timeout: 90_000 }).toBe(1);
  const again = await page.evaluate(() => {
    const d = window.__debug as NonNullable<Window['__debug']>;
    const was = d.climb();
    const { x, z } = d.person() as { x: number; z: number };
    // On down, by where they are sent.
    d.walkTo(x, z + 4);
    d.play(12);
    return { was, now: d.climb(), person: d.person() };
  });
  expect(again.was?.on?.kind).toBe('rope');
  expect(again.was?.height).toBeLessThan(half.height as number + 0.2);
  expect([again.now?.on, again.person?.inside ?? null]).toEqual([null, null]);
  // A ladder against the wall beside it, up to the window that is open, and in.
  const up = await page.evaluate(() => {
    const d = window.__debug as NonNullable<Window['__debug']>;
    d.give('ladder', 1);
    d.walkTo(-26.9, 247.2);
    d.play(12);
    for (let i = 0; i < 8 && d.climb()?.near !== 'wall'; i++) d.play(0.5);
    const { near } = d.climb() ?? {};
    d.climbUse();
    d.climbDoes('ladder');
    const { rigs } = d.climb() ?? {};
    d.climbUse();
    d.climbDoes('up', 'ladder');
    d.play(15);
    const hangs = d.climb();
    return { near, rigs: rigs?.map((r) => r.kind), hangs };
  });
  expect(up.near).toBe('wall');
  expect(up.rigs).toEqual(['rope', 'ladder']);
  // That one is shut: they hang before it.
  expect(up.hangs?.on?.kind).toBe('ladder');
  expect(up.hangs?.before).toBe('pane');
  expect(wrong).toEqual([]);
});
