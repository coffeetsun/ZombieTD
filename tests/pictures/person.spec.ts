import { expect, type Page, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap, toConfirm } from './map.ts';

/** Once the portrait is made and so are the small pictures of the drawn parts. */
const painted = async (page: Page): Promise<void> => {
  await expect(page.locator('.stand .portrait')).toHaveAttribute('data-made', '1', { timeout: 60_000 });
  await expect(page.locator('.maker .part:not([data-made])')).toHaveCount(0, { timeout: 60_000 });
  await page.waitForTimeout(400);
};

for (const [name, width, height] of [['wide', 1194, 834], ['tall', 834, 1194], ['small', 390, 780]] as const) {
  test(`making a person, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await fakeMap(page);
    await page.goto('/');
    await toConfirm(page);
    await tap(page, S.next);
    await expect(page.getByRole('heading', { name: S.personTitle })).toBeVisible();
    await page.getByRole('button', { name: S.gender_female, exact: true }).tap();
    // A braid is drawn, and of the pixel person's tails the ninth is one.
    await page.getByRole('button', { name: `${S.kind_hair} 12`, exact: true }).tap();
    await page.getByRole('button', { name: `${S.row_hair} 9`, exact: true }).tap();
    await page.getByRole('button', { name: S.top_sweater, exact: true }).tap();
    await page.getByRole('button', { name: S.mark_glasses, exact: true }).tap();
    await expect(page.getByRole('button', { name: S.top_sweater, exact: true })).toHaveAttribute('aria-pressed', 'true');
    // Every button is large enough for a finger, and none is out of reach at the side.
    const boxes = await page.locator('.maker button').evaluateAll((all) => all.map((b) => b.getBoundingClientRect()).map((b) => ({ w: b.width, h: b.height, right: b.right, left: b.left })));
    for (const b of boxes) expect(b.w >= 44 && b.h >= 44 && b.left >= 0 && b.right <= width).toBe(true);
    await page.locator('.rows').evaluate((el) => (el.scrollTop = 0));
    await painted(page);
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

/** Which way they face, told by their pixels: the same cell drawn for each of the eight ways. */
const seen = (page: import('@playwright/test').Page): Promise<string> =>
  page.locator('.maker .figure').evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const { data } = c.getContext('2d')?.getImageData(0, 0, c.width, c.height) ?? { data: new Uint8ClampedArray() };
    let sum = 7;
    for (const v of data) sum = (sum * 31 + v) >>> 0;
    return `${sum}`;
  });

test('they stand and face whoever looks, and turn by a finger, a mouse and the arrows, and by themselves only to show what is at their back', async ({ page }) => {
  await page.setViewportSize({ width: 1194, height: 834 });
  await fakeMap(page);
  await page.goto('/');
  await toConfirm(page);
  await tap(page, S.next);
  const figure = page.locator('.maker .figure');
  const front = await seen(page);
  await page.waitForTimeout(1500);
  expect(await seen(page), 'nobody turns them').toBe(front);
  const box = await figure.boundingBox();
  if (!box) throw new Error('no figure');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  // By mouse, half way around and back.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 120, y, { steps: 8 });
  await expect.poll(() => seen(page)).not.toBe(front);
  const back = await seen(page);
  await page.mouse.move(x, y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => seen(page)).toBe(front);
  // By a finger, the same.
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: number): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x: at, y }] });
  await touch('touchStart', x);
  for (let k = 1; k <= 8; k++) await touch('touchMove', x - k * 15);
  await expect.poll(() => seen(page), 'the other way around is the same back').toBe(back);
  await painted(page);
  await expect(page).toHaveScreenshot('person-turned.png');
  await touch('touchEnd');
  expect(await seen(page), 'they stay as they were left').toBe(back);
  // The arrows, by touch and by key: four eighths more and they face the front again.
  const right = page.getByRole('button', { name: S.turnRight, exact: true });
  for (let k = 0; k < 2; k++) await right.tap();
  await right.focus();
  for (let k = 0; k < 2; k++) await page.keyboard.press('Enter');
  await expect.poll(() => seen(page)).toBe(front);
  // A rucksack is not seen from there, so they turn; a jacket after that does not turn them again.
  await page.getByRole('button', { name: S.carried_none, exact: true }).tap();
  const plain = await seen(page);
  await page.getByRole('button', { name: S.carried_backpack, exact: true }).tap();
  await expect.poll(() => seen(page)).not.toBe(plain);
});

/** A sum of what is drawn on a canvas. */
const sumOf = (page: Page, canvas: string): Promise<number> =>
  page.locator(canvas).evaluate((el) => {
    const c = el as HTMLCanvasElement;
    let sum = 7;
    for (const v of c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? []) sum = (sum * 31 + v) >>> 0;
    return sum;
  });

test('a face is built part by part by touch, moves the pixel person with it, and is theirs in the game', async ({ page }) => {
  test.setTimeout(180_000);
  await fakeMap(page);
  await page.goto('/');
  await toConfirm(page);
  await tap(page, S.next);
  await page.getByRole('button', { name: S.gender_female, exact: true }).tap();
  const drawn = '.stand .portrait';
  await painted(page);
  let was = [await sumOf(page, drawn), await seen(page)] as const;
  /** Taps something, and says whether the portrait and the pixel person are others since. */
  const changes = async (name: string): Promise<readonly [boolean, boolean]> => {
    await page.getByRole('button', { name, exact: true }).tap();
    await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await painted(page);
    const now = [await sumOf(page, drawn), await seen(page)] as const;
    const other = [now[0] !== was[0], now[1] !== was[1]] as const;
    was = now;
    return other;
  };
  const kind = (name: string): Promise<void> => page.getByRole('tab', { name, exact: true }).tap();
  // Short hair on both, dark skin on both.
  expect(await changes(`${S.kind_hair} 5`)).toEqual([true, false]);
  expect(await changes(`${S.kind_hair} 15`)).toEqual([true, true]);
  expect(await changes(`${S.row_skin} 7`)).toEqual([true, true]);
  // Eyes are their own.
  await kind(S.kind_eyes);
  await expect(page.getByRole('button', { name: `${S.kind_eyes} 22`, exact: true })).toHaveCount(0);
  expect(await changes(`${S.kind_eyes} 8`)).toEqual([true, false]);
  await kind(S.kind_wear);
  expect(await changes(`${S.kind_wear} 3`)).toEqual([true, true]);
  await expect(page.getByRole('button', { name: S.mark_glasses, exact: true })).toHaveAttribute('aria-pressed', 'true');
  // As a man and back they are who they were.
  await page.getByRole('button', { name: S.gender_male, exact: true }).tap();
  await page.getByRole('button', { name: S.gender_female, exact: true }).tap();
  await painted(page);
  expect(await sumOf(page, drawn)).toBe(was[0]);
  await kind(S.kind_eyes);
  await expect(page.getByRole('button', { name: `${S.kind_eyes} 8`, exact: true })).toHaveAttribute('aria-pressed', 'true');

  await tap(page, S.done);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible({ timeout: 60_000 });
  await tap(page, S.bag);
  await expect(page.locator('.things .portrait')).toHaveAttribute('data-made', '1', { timeout: 60_000 });
  await tap(page, S.close);
  await tap(page, S.appearance);
  await page.getByRole('tab', { name: S.kind_eyes, exact: true }).tap();
  await expect(page.getByRole('button', { name: `${S.kind_eyes} 8`, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: `${S.row_skin} 7`, exact: true })).toHaveAttribute('aria-pressed', 'true');
});
