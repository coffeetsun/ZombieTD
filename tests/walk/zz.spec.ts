import { expect, test } from '@playwright/test';
import { fakeMap, newGame } from '../pictures/map.ts';
const OUT = '/tmp/claude-0/s/501021820069/scratchpad/shots';
test('look', async ({ page }) => {
  test.setTimeout(240_000);
  page.on('pageerror', (e) => console.log('ERR', e.message));
  await fakeMap(page, 'levittown');
  await page.goto('/?debug=1');
  await newGame(page);
  await expect.poll(() => page.evaluate(() => window.__debug?.person() !== null), { timeout: 90000 }).toBe(true);
  const told = await page.evaluate(async () => {
    const d = window.__debug!;
    const out: unknown[] = [];
    d.walkTo(97, -160);
    d.walkOn(3); for (let i = 0; i < 300 && d.path(); i++) d.walkOn(1);
    d.walkOn(2);
    out.push(d.person(), d.doors().slice(0, 12), d.lock());
    return out;
  });
  console.log(JSON.stringify(told, null, 1).slice(0, 5000));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/a.png` });
  const next = await page.evaluate(() => {
    const d = window.__debug!;
    const p = d.person()!;
    const front = d.doors().filter((o) => o.name.includes(':out:')).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]!;
    d.unlock(front.name, true);
    d.walkInto(front.name.split(':')[0]!, 0, front.x + (front.x - p.x) * 2, front.z + (front.z - p.z) * 2);
    d.walkOn(3); for (let i = 0; i < 20; i++) d.walkOn(1);
    return [d.person(), d.lock(), front, d.path()];
  });
  console.log(JSON.stringify(next, null, 1).slice(0, 3000));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/b.png` });
  await page.getByRole('button', { name: /肩膀/ }).tap();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/c.png` });
  const after = await page.evaluate(() => {
    const d = window.__debug!;
    const wear: unknown[] = [];
    for (let i = 0; i < 40 && d.lock().lock; i++) { d.setBody({ stamina: 1, winded: false }); d.play(1); if (!d.days()!.doing) d.atLock('body'); wear.push(d.days()!.doing); }
    return [d.person(), d.lock(), d.doors().filter((o) => o.name.includes(':out:')), wear.length, d.outbreak()?.loud];
  });
  console.log(JSON.stringify(after));
  await page.screenshot({ path: `${OUT}/d.png` });
});
