import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap } from './map.ts';

const STREET = '/?shot=1&place=levittown&quality=low&ui=1';

for (const [name, url] of [
  ['bag', `${STREET}&open=bag&as=4&carry=rucksack:1&worn=glasses,dust-mask,woolly-hat`],
  ['helmet', `${STREET}&open=bag&as=4&carry=rucksack:1&worn=hard-hat,gas-mask`],
  ['body', `${STREET}&hud=body&as=5&wounds=cut:head:0.5,bite:arm-left:0.6`],
  ['searched', `${STREET}&as=5&dead=3&open=dead&after=8`],
  ['died', `${STREET}&hud=dead&as=3`],
] as const) {
  test(`a face on the screen: ${name}`, async ({ page }) => {
    await page.goto(url);
    await expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 60_000 });
    await expect(page).toHaveScreenshot(`face-${name}.png`);
  });
}

test('one who was put down and is searched has a face, the same when they are searched again, and the player another', async ({ page }) => {
  test.setTimeout(180_000);
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => (window.__debug?.person() ?? null) !== null), { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => {
    const d = window.__debug;
    d?.beginAt(400);
    d?.hold('crowbar');
    d?.foes(1, 2);
    d?.attack();
    d?.fightOut(60);
    // Whatever that did to them, they live to look.
    d?.setBody({ health: 1, wounds: [] });
  });
  expect(await page.evaluate(() => window.__debug?.fight()?.dead)).toBe(1);
  const pictureOf = (which: string): Promise<string> => page.locator(which).evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  const faces: string[] = [];
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => {
      window.__debug?.reach();
      window.__debug?.play(8);
    });
    const theirs = page.locator('.things .there > .portrait');
    await expect(theirs).toHaveAttribute('data-made', '1', { timeout: 60_000 });
    await expect(page.locator('.things .body .portrait')).toHaveAttribute('data-made', '1', { timeout: 60_000 });
    faces.push(await pictureOf('.things .there > .portrait'));
    expect(await pictureOf('.things .body .portrait')).not.toBe(faces[0]);
    // On the ground beside them lies nobody.
    await page.getByRole('tab', { name: S.onGround, exact: true }).tap();
    await expect(theirs).toBeHidden();
    await tap(page, S.close);
  }
  expect(faces[1]).toBe(faces[0]);
});
