import { expect, test, type Page } from '@playwright/test';
import { THING_WORDS } from '../../src/content/strings/things.ts';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap } from './map.ts';

const open = async (page: Page, address: string): Promise<void> => {
  await page.goto(`/?shot=1&debug=1&${address}`);
  await page.locator('body[data-ready="1"]').waitFor();
};
const HOUSE = 'place=levittown&building=13c3ebfc-9deb-4399-9195-47b38b7fa1ad&floor=0&x=97&z=-160';
const LOAD = 'carry=hiking-rucksack,messenger-bag,tin-beans:14,rice-bag:2,axe,book:3,water-bottle-large:4';

/** The words on it are the device's own, so only their places are compared: the pictures are made where they were kept. */
for (const [name, address] of [
  ['searched', `${HOUSE}&open=fridge&carry=rucksack,tin-soup:3,lighter,hammer&distance=9`],
  ['bag', `${HOUSE}&open=bag&${LOAD}&lay=tin-soup:30,apple:2,teddy-bear&choose=9`],
  ['lying', `${HOUSE}&ui=0&lay=tin-soup:30,book:3,axe,apple:2,teddy-bear,rice-bag:2,petrol-can,torch,shirt:2&distance=7&pitch=45&carry=hiking-rucksack,holdall`],
] as const) {
  test(`things: ${name}`, async ({ page }) => {
    await open(page, address);
    if (name !== 'lying') await expect(page.locator('.things .thing').first()).toBeVisible();
    await expect(page).toHaveScreenshot(`things-${name}.png`);
  });
}

test('the panel by touch: a tap takes, a hold asks how many, and all of it at once', async ({ page }) => {
  await open(page, `${HOUSE}&open=fridge&carry=rucksack`);
  const there = page.locator('.there .thing');
  const before = await there.count();
  expect(before).toBeGreaterThan(3);
  const first = (await there.first().getAttribute('aria-label')) ?? '';
  await there.first().tap();
  await expect(there).toHaveCount(before - 1);
  await expect(page.locator('.holds .thing').filter({ hasText: first.split(' ')[0] ?? '' })).toHaveCount(1);
  // A finger that stays chooses, and moves nothing.
  const many = page.locator('.there .thing', { has: page.locator('.n') }).first();
  const cdp = await page.context().newCDPSession(page);
  const box = await many.boundingBox();
  const at = { x: (box?.x ?? 0) + 40, y: (box?.y ?? 0) + 40, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
  await expect(page.locator('.detail h3')).toBeVisible();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(there).toHaveCount(before - 1);
  await page.getByRole('button', { name: S.lessOne }).tap();
  await page.getByRole('button', { name: S.take, exact: true }).tap();
  // One of them stays.
  await expect(there).toHaveCount(before - 1);
  await page.getByRole('button', { name: S.takeAll }).tap();
  await expect(there).toHaveCount(0);
  await expect(page.locator('.there')).toContainText(S.nothingHere);
  // And back into it.
  await page.locator('.holds .thing:not(.bag)').first().tap();
  await expect(there).toHaveCount(1);
});

test('a coat is put on, a rucksack taken off and put down, and the person shows it', async ({ page }) => {
  await open(page, `${HOUSE}&open=bag&carry=rucksack,apple:2&lay=winter-coat`);
  const look = () => page.evaluate(() => window.__debug?.things()?.look);
  await page.locator('.there .thing').first().tap();
  await expect(page.locator('.detail')).toContainText(THING_WORDS['winter-coat'][1]);
  await page.getByRole('button', { name: S.putOn, exact: true }).tap();
  expect((await look())?.top).toBe(3);
  await expect(page.locator('.holds')).toContainText(THING_WORDS.jacket[0]);
  await page.locator('.thing.bag').tap();
  await page.getByRole('button', { name: S.putDown, exact: true }).tap();
  expect((await look())?.carried).toEqual([]);
  await expect(page.locator('.there .thing')).toHaveCount(1);
  await page.locator('.there .thing').tap();
  await page.getByRole('button', { name: S.carryIt }).tap();
  expect((await look())?.carried).toEqual([0]);
  await expect(page.locator('.holds')).toContainText(THING_WORDS.apple[0]);
});

test('in play: a tap on the fridge walks there and searches it, what is taken is kept, and the bag opens and shuts', async ({ page }) => {
  // Two games are opened and much is walked: painted in software, beside others, that takes long.
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 760, height: 530 });
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
  const seen = await page.evaluate(() => {
    const d = window.__debug;
    // Into the kitchen: from another room a wall would hide the fridge.
    if (!d?.enter('13c3ebfc-9deb-4399-9195-47b38b7fa1ad', 0, { x: 96.7, z: -159.5 })) return null;
    const [p] = d.pieces('fridge');
    if (!p) return null;
    d.tap(...d.seenAt(p.x, p.y, p.z));
    let ring = 0;
    for (let i = 0; i < 160 && d.things()?.open === null; i++) {
      d.play(0.25);
      ring = Math.max(ring, d.things()?.search ?? 0);
    }
    return { ring, open: d.things()?.open };
  });
  expect(seen?.open).toBe('fridge');
  expect(seen?.ring).toBeGreaterThan(0.3);
  await expect(page.locator('.things.looting')).toBeVisible();
  await page.locator('.there .thing').first().tap();
  await expect(page.locator('.holds .thing')).toHaveCount(1);
  const carried = await page.evaluate(() => window.__debug?.things()?.carry);
  await page.getByRole('button', { name: S.close }).tap();
  await expect(page.locator('.things')).toHaveCount(0);
  await page.keyboard.press('b');
  await expect(page.locator('.things')).toBeVisible();
  // What they have is put down, and lies there.
  await page.locator('.holds .thing').first().tap();
  await page.getByRole('button', { name: S.putDown, exact: true }).tap();
  expect(await page.evaluate(() => window.__debug?.things()?.piles.length)).toBe(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.things')).toHaveCount(0);
  // Opened on the way somewhere, it stays: they stop for it.
  const from = await page.evaluate(() => window.__debug?.person() ?? null);
  const gone = await page.evaluate(() => {
    const d = window.__debug;
    const at = d?.person();
    if (!d || !at) return null;
    d.walkInto('13c3ebfc-9deb-4399-9195-47b38b7fa1ad', 0, at.x - 2.5, at.z + 2.5);
    d.play(0.3);
    const on = d.person();
    return Math.hypot((on?.x ?? at.x) - at.x, (on?.z ?? at.z) - at.z);
  });
  expect(gone).toBeGreaterThan(0.1);
  await page.getByRole('button', { name: S.bag }).tap();
  await page.waitForTimeout(1500);
  await expect(page.locator('.things')).toBeVisible();
  await page.evaluate(() => window.__debug?.play(1));
  expect(await page.evaluate(() => window.__debug?.path() ?? null)).toBeNull();
  await page.keyboard.press('Escape');
  // And back to the fridge.
  await page.evaluate((at) => {
    window.__debug?.walkInto('13c3ebfc-9deb-4399-9195-47b38b7fa1ad', 0, at?.x ?? 0, at?.z ?? 0);
    window.__debug?.play(3);
  }, from);
  await tap(page, S.backToTitle);
  await page.getByRole('button', { name: S.continue }).waitFor();
  await tap(page, S.continue);
  await expect.poll(() => page.evaluate(() => window.__debug?.things()?.piles.length ?? 0)).toBe(1);
  expect(carried?.hands.length || carried?.pockets.length).toBe(1);
  // The key takes what lies at their feet first, and then looks into the nearest thing: searched once, it opens at once.
  const again = await page.evaluate(() => {
    const d = window.__debug;
    d?.reach();
    d?.play(0.2);
    const left = d?.things()?.piles.length;
    d?.reach();
    for (let i = 0; i < 12 && d?.things()?.open === null; i++) d?.play(0.25);
    return { left, open: d?.things()?.open };
  });
  expect(again).toEqual({ left: 0, open: 'fridge' });
});
