import { expect, test, type Page } from '@playwright/test';
import { THING_WORDS } from '../../src/content/strings/things.ts';
import { S } from '../../src/content/strings/zh.ts';
import { fill } from '../../src/core/fill.ts';
import { inStickCorner } from '../../src/ui/stick.ts';
import { fakeMap, newGame } from './map.ts';

const [SHIBUYA, HOUSE] = ['place=shibuya-crossing&x=20&z=10&after=0.02&hour=10', 'place=levittown&building=13c3ebfc-9deb-4399-9195-47b38b7fa1ad&floor=1&after=0.02&hour=10&distance=9&pitch=46'];
const CORRIDOR = 'place=shibuya-crossing&building=d51414f3-f1dc-485b-934f-1c1651012526&floor=8&x=252.1&z=-121.35&after=0.02&hour=10&distance=8&pitch=48&yaw=110';
for (const [name, address] of [
  ['blow', `${SHIBUYA}&yaw=120&pitch=40&distance=8&hold=baseball-bat&foes=1&fight=hits`],
  ['held', `${CORRIDOR}&foes=2&fight=held&hud=play`],
  ['dead', `${SHIBUYA}&yaw=30&pitch=44&distance=13&dead=14&hold=crowbar`],
  ['body', `${HOUSE}&hud=body&wounds=bite:arm-left:0.6,deep:leg-right:0.7,bruise:chest:0.4&carry=disinfectant:1,towel:1,painkillers:1`],
  ['bandage', `${HOUSE}&hud=play&wounds=bite:arm-left:0.6&carry=bandage-roll:1&treats=bind`],
  ['fever', `${HOUSE}&hud=play&fever=1&wounds=bite:hand-right:0.8&treated=1`],
] as const) {
  test(`a fight: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`fight-${name}.png`);
  });
}

async function play(page: Page): Promise<void> {
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
  // It has begun, and they stand in the open street.
  await page.evaluate(() => window.__debug?.beginAt(400));
}
const fight = (page: Page) => page.evaluate(() => window.__debug?.fight() ?? null);
/** Time stands still, so that a finger finds what it means. */
const stands = (page: Page, on: boolean) => expect.poll(async () => {
  if ((await page.evaluate(() => window.__debug?.days()?.paused)) !== on) await page.keyboard.press('Space');
  return page.evaluate(() => window.__debug?.days()?.paused);
}).toBe(on);
/** Where on the page a spot is. */
async function onPage(page: Page, x: number, y: number, z: number): Promise<{ x: number; y: number }> {
  const [right, up] = await page.evaluate(([a, b, c]) => window.__debug?.seenAt(a as number, b as number, c as number) ?? [0, 0], [x, y, z]);
  const size = page.viewportSize() ?? { width: 1, height: 1 };
  return { x: ((right + 1) / 2) * size.width, y: ((1 - up) / 2) * size.height };
}

test('by touch: a tap on one of the turned sends them there, they fight by themselves until it lies, and a tap elsewhere breaks off', async ({ page }) => {
  await play(page);
  await page.evaluate(() => {
    window.__debug?.hold('crowbar');
    window.__debug?.foes(1, 5);
  });
  await stands(page, true);
  const foe = await page.evaluate(() => {
    const [debug, me] = [window.__debug, window.__debug?.person()];
    return debug?.bodies().map((b) => ({ ...b, far: Math.hypot(b.x - (me?.x ?? 0), b.z - (me?.z ?? 0)) })).sort((a, b) => a.far - b.far)[0];
  });
  if (!foe) throw new Error('nobody there');
  const chest = await onPage(page, foe.x, 0.9, foe.z);
  // This one stands in the corner of the thumb-stick, where a tap means nothing else.
  expect(inStickCorner(chest.x, chest.y, page.viewportSize() ?? { width: 1, height: 1 })).toBe(true);
  await page.touchscreen.tap(chest.x, chest.y);
  await expect.poll(async () => (await fight(page))?.target?.far ?? 99).toBeLessThan(6);
  // On the ground beside: they have changed their mind.
  const me = await page.evaluate(() => window.__debug?.person() ?? { x: 0, z: 0 });
  const ground = await onPage(page, me.x - (foe.x - me.x) * 0.5, 0, me.z - (foe.z - me.z) * 0.5);
  await page.touchscreen.tap(ground.x, ground.y);
  await expect.poll(async () => (await fight(page))?.target).toBeNull();
  await page.touchscreen.tap(chest.x, chest.y);
  await expect.poll(async () => (await fight(page))?.target !== null).toBe(true);
  await stands(page, false);
  const before = (await fight(page))?.dead ?? 0;
  await page.evaluate(() => window.__debug?.fightOut(60));
  const after = await fight(page);
  expect(after?.dead).toBe(before + 1);
  expect(after?.skills.blunt).toBeGreaterThan(0);
  expect(after?.target).toBeNull();
  // With both hands torn open they hold nothing any more, and are told so.
  await page.evaluate(() => {
    for (const hand of ['hand-left', 'hand-right'] as const) window.__debug?.wound('deep', hand, 1);
    window.__debug?.foes(1, 4);
    window.__debug?.attack();
  });
  await expect(page.getByText(S.cannotHold)).toBeVisible();
});

test('by touch: something is taken in the hand from the bag, and a wound is bound from the panel of the body', async ({ page }) => {
  await play(page);
  await page.evaluate(() => {
    window.__debug?.give('hatchet', 1);
    window.__debug?.give('bandage-roll', 1);
  });
  await page.getByRole('button', { name: S.bag, exact: true }).tap();
  await page.getByRole('button', { name: THING_WORDS.hatchet[0], exact: true }).tap();
  await page.getByRole('button', { name: S.holdIt, exact: true }).tap();
  await expect.poll(async () => (await fight(page))?.hand).toBe('hatchet');
  await page.getByRole('button', { name: S.close, exact: true }).tap();

  await page.evaluate(() => window.__debug?.wound('cut', 'leg-left', 0.5));
  const marks = page.getByRole('button', { name: fill(S.woundCount, { n: 1 }) });
  await marks.tap();
  const bandage = page.getByRole('button', { name: fill(S.doWith, { does: S.do_bind, with: THING_WORDS['bandage-roll'][0] }) });
  await bandage.tap();
  await expect.poll(() => page.evaluate(() => window.__debug?.days()?.doing)).toBe('bind');
  await page.evaluate(() => window.__debug?.play(10));
  expect((await fight(page))?.wounds[0]?.bound?.with).toBe('bandage');
  await expect(bandage).toBeHidden();
});

test('whoever is held cannot take the lift, and whoever fights and takes it leaves the fight behind', async ({ page }) => {
  await page.goto('/?shot=1&debug=1&ui=0&quality=low&place=marina-bay-sands&after=0.02');
  await page.locator('body[data-ready="1"]').waitFor();
  const told = await page.evaluate(() => {
    const debug = window.__debug;
    if (!debug) throw new Error('no debug');
    // The first building with a lift that has a second floor.
    let lift = null;
    for (let b = 0; b < 400 && !lift; b++) if (debug.enter(b, 1) && debug.enter(b, 0)) lift = debug.liftSpot();
    const own = debug.inside()?.building ?? -1;
    if (!lift || !debug.enter(own, 0, lift)) throw new Error('no lift');
    const floor = () => debug.person()?.inside?.floor;
    debug.foes(1, 1);
    debug.attack();
    for (let i = 0; i < 200 && debug.fight()?.held === 0; i++) debug.play(0.1);
    const held = debug.fight()?.held;
    debug.ride(1);
    debug.play(3);
    const stayed = floor();
    for (let i = 0; i < 200 && debug.fight()?.held !== 0; i++) debug.play(0.1);
    debug.attack();
    debug.ride(1);
    debug.play(20);
    return { held, stayed, target: debug.fight()?.target, then: floor() };
  });
  expect(told).toMatchObject({ held: 1, stayed: 0, target: null, then: 1 });
});

test('all that can be done for many wounds can be reached, also on a tablet held upright', async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 700 });
  await page.goto('/?shot=1&place=levittown&building=0&floor=0&hud=body&ui=1&wounds=bite:arm-left:0.6,scratch:hand-right:0.4,cut:foot-left:0.5,scratch:head:0.3&carry=disinfectant:1,bandage-roll:1');
  await page.locator('body[data-ready="1"]').waitFor();
  const [low, gap] = await page.locator('.bodily').evaluate((panel) => {
    panel.scrollTop = panel.scrollHeight;
    const [last, town] = [[...panel.querySelectorAll('.choices button')].at(-1), panel.querySelector(':scope > p.quiet')];
    return [panel.getBoundingClientRect().bottom - window.innerHeight, (town?.getBoundingClientRect().top ?? 0) - (last?.getBoundingClientRect().bottom ?? 0)];
  });
  expect(low).toBeLessThanOrEqual(0);
  expect(gap).toBeGreaterThanOrEqual(8);
});
