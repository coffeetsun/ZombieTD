import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap } from './map.ts';

test('sound plays during walking, doors, and fighting with no errors and at most 24 voices', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);

  // Ensure sound is unmuted and audio context is unlocked by user gesture.
  await page.evaluate(() => window.__debug?.mute(false));
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyW');

  const afterWalk = await page.evaluate(() => window.__debug?.sounds() ?? []);
  expect(afterWalk.length).toBeLessThanOrEqual(24);
  expect(afterWalk.length).toBeGreaterThan(0);

  // Enter a building and toggle a door.
  await page.evaluate(() => {
    const d = window.__debug;
    if (!d) return;
    for (let b = 0; b < 30; b++) {
      if (!d.enter(b, 0)) continue;
      const doors = d.doors();
      if (doors.length > 0) {
        d.walkTo(doors[0]!.x, doors[0]!.z);
        d.play(1.5);
        d.turnDoor();
        break;
      }
    }
  });
  const afterDoor = await page.evaluate(() => window.__debug?.sounds() ?? []);
  expect(afterDoor.length).toBeLessThanOrEqual(24);

  // Spawn foes and fight with sound on.
  await page.evaluate(() => {
    const d = window.__debug;
    if (!d) return;
    d.foes(2, 2);
    d.hold('baseball-bat');
    d.attack(true);
    d.fightOut(4);
  });
  const afterFight = await page.evaluate(() => window.__debug?.sounds() ?? []);
  expect(afterFight.length).toBeLessThanOrEqual(24);

  // Sound settings UI: toggle mute and verify persistence in device settings across reload.
  const soundBtn = page.getByRole('button', { name: S.sound });
  await soundBtn.tap();
  await page.getByRole('button', { name: S.soundOff, exact: true }).tap();
  await expect(soundBtn).toHaveText(`${S.sound} ${S.soundOff}`);

  await tap(page, S.backToTitle);
  await page.getByRole('button', { name: S.continue }).waitFor();
  await page.reload();
  await tap(page, S.continue);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null)).toBe(true);
  await expect(page.getByRole('button', { name: `${S.sound} ${S.soundOff}` })).toBeVisible();

  expect(errors).toEqual([]);
});
