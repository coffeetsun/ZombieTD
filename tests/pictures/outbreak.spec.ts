import { expect, test, type Page } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame } from './map.ts';

async function play(page: Page): Promise<void> {
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
}
const [SHIBUYA, FLAT] = ['place=shibuya-crossing', 'building=d51414f3-f1dc-485b-934f-1c1651012526&floor=8&x=252.1&z=-121.35&after=6&hour=13&distance=12&pitch=50&yaw=110'];
for (const [name, address] of [
  ['street', `${SHIBUYA}&x=203&z=88&after=1&hour=10&distance=34&pitch=42&yaw=20`],
  ['hall', `${SHIBUYA}&building=86786c45-2ddc-42d8-8cec-7fb39b87eecf&floor=0&x=136&z=108&after=4&hour=13&distance=24&pitch=48&yaw=30`],
  ['family', `${SHIBUYA}&${FLAT}`],
] as const) {
  test(`the turned: ${name}`, async ({ page }) => {
    await page.goto(`/?shot=1&ui=0&${address}`);
    await page.locator('body[data-ready="1"]').waitFor();
    await expect(page).toHaveScreenshot(`outbreak-${name}.png`);
  });
}

test('the turned: a door is beaten', async ({ page }) => {
  await page.goto(`/?shot=1&debug=1&ui=0&${SHIBUYA}&${FLAT}`);
  await page.locator('body[data-ready="1"]').waitFor();
  // Somebody is heard before the door of a home that holds one who turned.
  const beating = await page.evaluate(() => {
    const debug = window.__debug;
    for (let n = 0; n < 4; n++) {
      debug?.noiseAt('clang', 252.1, -121.35);
      debug?.play(3);
    }
    return debug?.outbreak()?.near.beating;
  });
  expect(beating).toBe(1);
  await expect(page).toHaveScreenshot('outbreak-door.png');
});

/** Beside the first door between two rooms of some house that is shut or open. */
const besideDoor = (page: Page) =>
  page.evaluate(() => {
    const debug = window.__debug;
    if (!debug) throw new Error('no debug');
    for (let building = 0; building < 40; building++) {
      if (!debug.enter(building, 0)) continue;
      for (const door of debug.doors().filter((d) => d.kind === 'inner')) {
        for (const [dx, dz] of [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]] as const) {
          debug.enter(building, 0, { x: door.x + dx, z: door.z + dz });
          const me = debug.person();
          if (me && Math.hypot(me.x - door.x - dx, me.z - door.z - dz) < 0.05) return door;
        }
      }
    }
    throw new Error('no door');
  });

test('by touch: a door is opened and shut with its button, and by walking through, and stays as it was left', async ({ page }) => {
  await play(page);
  const door = await besideDoor(page);
  const isOpen = () => page.evaluate((name) => window.__debug?.doors().find((d) => d.name === name)?.open, door.name);
  const button = page.getByRole('button', { name: door.open ? S.shutDoor : S.openDoor, exact: true });
  await button.tap();
  await expect.poll(isOpen).toBe(!door.open);
  await page.getByRole('button', { name: door.open ? S.openDoor : S.shutDoor, exact: true }).tap();
  await expect.poll(isOpen).toBe(door.open);
  // Shut it, and go through to the other side.
  if (await isOpen()) await page.getByRole('button', { name: S.shutDoor, exact: true }).tap();
  await expect.poll(isOpen).toBe(false);
  const over = await page.evaluate((d) => {
    const debug = window.__debug;
    const [me, at] = [debug?.person(), debug?.inside()];
    if (!debug || !me || !at) throw new Error('not inside');
    debug.walkInto(at.building, 0, 2 * d.x - me.x, 2 * d.z - me.z);
    debug.play(8);
    return Math.hypot((debug.person()?.x ?? 0) - me.x, (debug.person()?.z ?? 0) - me.z);
  }, door);
  expect(over).toBeGreaterThan(1.5);
  expect(await isOpen()).toBe(true);
});

test('by touch: crouched they go half as fast, and the meter shows how loud they are', async ({ page }) => {
  await play(page);
  const gone = () =>
    page.evaluate(() => {
      const debug = window.__debug;
      const from = debug?.person();
      if (!debug || !from) throw new Error('no person');
      debug.walkTo(from.x + 12, from.z);
      debug.play(3);
      const to = debug.person() ?? from;
      debug.walkTo(to.x, to.z);
      debug.play(0.1);
      return Math.hypot(to.x - from.x, to.z - from.z);
    });
  const upright = await gone();
  await page.getByRole('button', { name: S.crouch, exact: true }).tap();
  await expect(page.getByRole('button', { name: S.standUp, exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await gone()).toBeCloseTo(upright / 2, 0);
  await page.getByRole('button', { name: S.standUp, exact: true }).tap();
  const meter = page.getByRole('meter', { name: S.loudness });
  await expect(meter).toHaveAttribute('aria-valuenow', '0');
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  // The fifth bar is for what is louder than running.
  await expect(meter).toHaveAttribute('aria-valuenow', '4');
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  await expect(meter).toHaveAttribute('aria-valuenow', '0');
});

test('by touch: the right thumb crouches and stands up again while the left one steers', async ({ page }) => {
  await play(page);
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const { height } = page.viewportSize() ?? { height: 834 };
  const left = { x: 150, y: height - 150, id: 1 };
  await send('touchStart', [left]);
  const steered = { ...left, y: left.y - 60 };
  await send('touchMove', [steered]);
  const speeds = () => page.getByRole('meter', { name: S.loudness }).getAttribute('aria-valuenow').then(Number);
  await expect.poll(speeds).toBeGreaterThan(0);
  const press = async (name: string): Promise<void> => {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox();
    if (!box) throw new Error('no button');
    const right = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 2 };
    await send('touchStart', [steered, right]);
    // The one that is lifted.
    await send('touchEnd', [right]);
  };
  await press(S.crouch);
  await expect(page.getByRole('button', { name: S.standUp, exact: true })).toBeVisible();
  await press(S.standUp);
  await expect(page.getByRole('button', { name: S.crouch, exact: true })).toBeVisible();
  // A tap of one finger alone is still one tap, and so is a key.
  await send('touchEnd', []);
  await page.getByRole('button', { name: S.crouch, exact: true }).tap();
  await expect(page.getByRole('button', { name: S.standUp, exact: true })).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByRole('button', { name: S.standUp, exact: true })).toBeVisible();
  await page.getByRole('button', { name: S.standUp, exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: S.crouch, exact: true })).toBeVisible();
});

test('whoever looks through a cupboard is heard as long as it lasts', async ({ page }) => {
  // A small screen: nobody looks at it, and a picture is drawn for every bit of play.
  await page.setViewportSize({ width: 300, height: 200 });
  await page.goto(`/?shot=1&debug=1&ui=0&quality=low&${SHIBUYA}&${FLAT}`);
  await page.locator('body[data-ready="1"]').waitFor();
  const heard = await page.evaluate(() => {
    const debug = window.__debug;
    const me = debug?.person();
    if (!debug || !me) throw new Error('nobody there');
    const far = (o: { x: number; z: number }): number => Math.hypot(o.x - me.x, o.z - me.z);
    // The nearest thing that they can get to.
    if (!debug.holders().sort((a, b) => far(a) - far(b)).some((o) => debug.look(o.x, o.z))) throw new Error('nothing to look into');
    // Every `play` draws a picture, and a machine without a graphics card is slow at that: so only a few.
    for (let n = 0; n < 40 && debug.things()?.search == null; n++) debug.play(0.4);
    const loud: number[] = [];
    for (let n = 0; n < 14 && debug.things()?.search != null; n++) {
      debug.play(0.1);
      loud.push(debug.outbreak()?.loud ?? 0);
    }
    return loud;
  });
  expect(heard.length).toBeGreaterThan(5);
  // Five metres off, where a step is three. It fades between two sounds, of which one comes in that time.
  expect(Math.max(...heard)).toBeGreaterThan(4);
});

test('a new game is quiet at eight, and is told when and where it begins', async ({ page }) => {
  await play(page);
  const now = () => page.evaluate(() => window.__debug?.outbreak() ?? null);
  const start = await now();
  expect(start?.now).toBeLessThan(485);
  expect(start?.begins).toBeGreaterThanOrEqual(510);
  expect(start?.begins).toBeLessThanOrEqual(630);
  expect(start?.drawn).toBe(0);
  await page.evaluate(() => window.__debug?.beginAt((window.__debug.outbreak()?.now ?? 0) + 2));
  await expect(page.locator('.notice')).toHaveText(new RegExp(S.itBegins.replace('{way}', `(${S.ways.split(' ').join('|')})`)));
});
