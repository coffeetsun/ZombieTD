import { expect, test, type Page } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame } from './map.ts';

async function play(page: Page): Promise<void> {
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
}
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
  await expect(meter).toHaveAttribute('aria-valuenow', '5');
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  await expect(meter).toHaveAttribute('aria-valuenow', '0');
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
