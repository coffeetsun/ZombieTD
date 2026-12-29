import { expect, test } from '@playwright/test';
import { fakeMap, newGame } from '../pictures/map.ts';

/** Locks and guns as they are played: a front door that does not open, a shoulder that opens it, and a gun that is loaded and shot. */

test('a locked house is broken into, and a pistol loaded and shot', async ({ page }) => {
  test.setTimeout(240_000);
  const wrong: string[] = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  await fakeMap(page, 'levittown');
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null), { timeout: 90_000 }).toBe(true);
  const { sent, front } = await page.evaluate(() => {
    const d = window.__debug as NonNullable<Window['__debug']>;
    // It has just begun, so that somebody can be there to be shot at.
    d.beginAt(470);
    d.walkTo(97, -160);
    for (let i = 0; i < 300 && (i < 3 || d.path()); i++) d.walkOn(1);
    d.walkOn(2);
    const p = d.person() as { x: number; z: number };
    const [door] = d.doors().filter((o) => o.name.includes(':out:')).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    if (!door) return { sent: false, front: '' };
    // Whatever its story: locked from outside, with nobody within to be woken.
    d.unlock(undefined, true);
    d.walkInto(door.name.split(':')[0] as string, 0, door.x + (door.x - p.x), door.z + (door.z - p.z));
    for (let i = 0; i < 40 && (i < 3 || d.path()); i++) d.walkOn(1);
    return { sent: true, front: d.lock().lock ?? '' };
  });
  expect(sent).toBe(true);
  expect(front).not.toBe('');
  expect(await page.evaluate(() => window.__debug?.person()?.inside ?? null)).toBeNull();
  // The menu says what can be done, and a finger does it.
  await expect(page.getByRole('heading', { name: '锁着的门' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: /肩膀/ }).tap();
  const open = await page.evaluate(() => {
    const d = window.__debug as NonNullable<Window['__debug']>;
    let tries = 0;
    for (; tries < 90 && d.lock().lock; tries++) {
      d.setBody({ stamina: 1, winded: false, wounds: [] });
      if (!d.days()?.doing) d.atLock('body');
      d.play(1);
    }
    return { tries, lock: d.lock().lock, broken: d.doors().some((o) => o.name.includes(':out:') && (o.broken || o.open)) };
  });
  expect(open.lock).toBeNull();
  expect(open.tries).toBeGreaterThan(2);
  expect(open.broken).toBe(true);
  // In, and a round after the other into a pistol.
  const loads = await page.evaluate(() => {
    const d = window.__debug as NonNullable<Window['__debug']>;
    d.setBody({ stamina: 1, winded: false, wounds: [], health: 1 });
    d.hold('pistol');
    d.rounds(1);
    d.give('pistol-ammo', 1);
    d.play(0.2);
    return d.fight()?.rounds ?? null;
  });
  expect(loads).toMatchObject({ in: 1, holds: 12 });
  await expect(page.getByRole('button', { name: '装弹 1/12' })).toBeVisible();
  await page.getByRole('button', { name: '装弹 1/12' }).tap();
  const shot = await page.evaluate(() => {
    const d = window.__debug as NonNullable<Window['__debug']>;
    d.play(8);
    const loaded = d.fight()?.rounds?.in ?? 0;
    d.play(12);
    const full = d.fight()?.rounds;
    // Away from the wall, so that they look down the garden.
    const p = d.person() as { x: number; z: number };
    const [door] = d.doors().filter((o) => o.name.includes(':out:')).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    if (door) d.walkTo(door.x + (p.x - door.x) * 7, door.z + (p.z - door.z) * 7);
    d.play(6);
    d.foes(1, 5);
    d.play(0.1);
    d.attack();
    let loud = 0;
    for (let i = 0; i < 60 && (d.fight()?.rounds?.in ?? 0) > 0 && d.fight()?.target; i++) {
      d.play(0.5);
      loud = Math.max(loud, d.outbreak()?.loud ?? 0);
    }
    return { loaded, full, after: d.fight()?.rounds?.in ?? 0, dead: d.fight()?.dead ?? 0, loud };
  });
  expect(shot.loaded).toBeGreaterThan(3);
  expect(shot.full).toMatchObject({ in: 12, more: 13 });
  expect(shot.after).toBeLessThan(12);
  expect(shot.dead).toBeGreaterThan(0);
  expect(shot.loud).toBeGreaterThan(200);
  expect(wrong).toEqual([]);
});
