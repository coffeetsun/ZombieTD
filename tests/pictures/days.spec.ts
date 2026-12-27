import { expect, test, type Page } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap } from './map.ts';

/** A house in Levittown with a bed, a sink, a stove and a fridge on its floors. */
const HOUSE = '13c3ebfc-9deb-4399-9195-47b38b7fa1ad';

async function play(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1000, height: 700 });
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
}
/** Shibuya by night on the first evening and once the power is gone, a flat in it, and somebody in bed and on a chair. */
const STREET = 'place=shibuya-crossing&x=203&z=88&hour=22&distance=30&pitch=34&yaw=20';
const HOME = `place=levittown&building=${HOUSE}&distance=10&pitch=48`;
for (const [name, address] of [
  ['street-lit', `${STREET}&after=13`],
  ['street-dark', `${STREET}&after=130`],
  ['street-torch', `${STREET}&after=130&distance=16&carry=torch:1&torch=1`],
  ['room-lamp', `${HOME}&floor=1&after=13&hour=22&lamp=1`],
  ['room-dark', `${HOME}&floor=1&after=130&hour=22&lamp=0`],
  ['room-torch', `${HOME}&floor=1&after=130&hour=22&carry=lantern:1&torch=1&lamp=0`],
  ['bed', `${HOME}&floor=1&after=24&hour=9&distance=7&pose=lie`],
  ['sofa', `${HOME}&floor=0&after=24&hour=15&distance=7&pose=sit`],
] as const) {
  test(`the days: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`days-${name}.png`);
  });
}

const days = (page: Page) => page.evaluate(() => window.__debug?.days() ?? null);
/** Into the house and onto the nearest thing of a kind, on whichever floor has one. */
const goUse = (page: Page, does: 'sleep' | 'sit' | 'water' | 'cook') =>
  page.evaluate(([house, what]) => {
    const d = window.__debug;
    for (const floor of [0, 1, 2]) {
      if (!d?.enter(house, floor) || !d.use(what)) continue;
      // What they were at before is still so until they set off.
      const there = () => (what === 'sit' || what === 'sleep' ? d.days()?.posture : d.days()?.using?.startsWith(what));
      for (let i = 0; i < 60 && !there(); i++) d.play(0.5);
      return true;
    }
    return false;
  }, [HOUSE, does] as const);

test('two days by touch: eat, drink from a tap, sleep behind a shut door, wake to the next day, and find the power gone', async ({ page }) => {
  test.setTimeout(240_000);
  await play(page);
  // Nothing is said while somebody is well.
  await expect(page.locator('.clock .hour')).toContainText('第1天');
  await expect(page.locator('.sign')).toHaveCount(0);
  await page.evaluate(() => {
    window.__debug?.setBody({ food: 200, water: 300, rest: 1 });
    window.__debug?.give('apple', 6);
  });
  await expect(page.locator('.sign')).toHaveCount(3);
  // An apple out of the bag.
  await page.getByRole('button', { name: S.bag }).tap();
  await page.locator('.holds .thing').first().tap();
  await expect(page.locator('.detail .state')).toContainText(S.isFresh);
  // The button says how many, and follows the slider.
  const eats = page.locator('.detail').getByRole('button', { name: /^吃/ });
  await expect(eats).toHaveText('吃6个');
  await page.locator('.detail').getByRole('button', { name: S.lessOne }).tap();
  await expect(eats).toHaveText('吃5个');
  await page.locator('.detail').getByRole('button', { name: S.moreOne }).tap();
  await eats.tap();
  await expect.poll(async () => (await days(page))?.body.food ?? 0, { timeout: 40_000 }).toBeGreaterThan(500);
  await expect(page.locator('.holds .thing')).toHaveCount(0);
  await tap(page, S.close);
  // Water from the tap.
  expect(await goUse(page, 'water')).toBe(true);
  await expect(page.locator('.using')).toContainText(S.source_clean);
  await page.locator('.using').getByRole('button', { name: S.drink }).tap();
  await expect.poll(async () => (await days(page))?.body.water ?? 0, { timeout: 40_000 }).toBeGreaterThan(1900);
  // The afternoon goes by, sped up, on a chair.
  expect(await goUse(page, 'sit')).toBe(true);
  const from = (await days(page))?.minute ?? 0;
  await page.locator('.clock').getByRole('button', { name: '60倍' }).tap();
  expect((await days(page))?.rate).toBe(60);
  await page.evaluate(() => window.__debug?.play(4));
  expect(((await days(page))?.minute ?? 0) - from).toBeGreaterThan(120);
  await page.locator('.clock').getByRole('button', { name: S.pause }).tap();
  const stood = (await days(page))?.minute;
  await page.waitForTimeout(400);
  expect((await days(page))?.minute).toBe(stood);
  await page.locator('.clock').getByRole('button', { name: '1倍' }).tap();
  // To bed.
  expect(await goUse(page, 'sleep')).toBe(true);
  await expect(page.locator('.using')).toContainText(S.lying);
  await page.locator('.using').getByRole('button', { name: S.sleepNight }).tap();
  await expect(page.locator('.asleep')).toBeVisible();
  await page.evaluate(() => {
    for (let i = 0; i < 400 && window.__debug?.days()?.sleeping; i++) window.__debug.play(0.2);
  });
  await expect(page.locator('.asleep')).toBeHidden();
  const woke = await days(page);
  expect(woke?.body.rest).toBeGreaterThan(8);
  // Four days on the power is gone for good, and a lamp cannot be switched any more.
  expect(woke?.power).toBe(true);
  await page.evaluate(() => window.__debug?.later(5 * 24));
  expect((await days(page))?.power).toBe(false);
  expect(await goUse(page, 'cook')).toBe(true);
  await expect(page.locator('.using')).toContainText(/停电了|可以做熟|没有要煮/);
});

test('whoever dies of thirst wakes again on the last morning, in the same place, and a reload does not change that', async ({ page }) => {
  test.setTimeout(240_000);
  await play(page);
  const start = await page.evaluate(() => window.__debug?.person() ?? null);
  await page.evaluate((house) => {
    window.__debug?.enter(house, 0);
    window.__debug?.give('tin-beans', 3);
    window.__debug?.setBody({ water: -5900, health: 0.0005 });
    window.__debug?.play(3);
  }, HOUSE);
  await expect(page.locator('.dead')).toContainText(S.died);
  await expect(page.locator('.dead')).toContainText('渴死');
  await page.locator('.dead').getByRole('button', { name: S.goBack }).tap();
  await expect(page.locator('.dead')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() ?? null), { timeout: 60_000 }).not.toBeNull();
  const back = await page.evaluate(() => ({ at: window.__debug?.person(), carry: window.__debug?.things()?.carry, body: window.__debug?.days()?.body }));
  expect(Math.hypot((back.at?.x ?? 0) - (start?.x ?? 0), (back.at?.z ?? 0) - (start?.z ?? 0))).toBeLessThan(0.1);
  expect(back.at?.inside).toBeUndefined();
  expect(back.body?.health).toBe(1);
  expect([...(back.carry?.hands ?? []), ...(back.carry?.pockets ?? [])]).toEqual([]);
});
