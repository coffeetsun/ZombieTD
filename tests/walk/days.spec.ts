import { expect, test } from '@playwright/test';
import { feeds } from '../../src/sim/things/meal.ts';
import { type ThingId, THINGS } from '../../src/content/things.ts';

/** A house in Levittown: its kitchen is on the ground floor and its beds are above. */
const HOUSE = '13c3ebfc-9deb-4399-9195-47b38b7fa1ad';

test('levittown: somebody lives two days in a house: eats what they find, drinks from the tap, sleeps, wakes, and finds the power gone', async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 480, height: 320 });
  await page.goto('/?shot=1&debug=1&ui=0&quality=low&place=levittown&after=9&hour=18');
  await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
  const days = () => page.evaluate(() => window.__debug?.days() ?? null);
  /** Goes to the nearest thing of a kind on foot, and waits until they are at it. */
  const use = (does: 'sleep' | 'water' | 'sit'): Promise<boolean> => page.evaluate((what) => {
    const d = window.__debug;
    if (!d?.use(what)) return false;
    for (let i = 0; i < 80; i++) {
      d.walkOn(0.5);
      if (d.days()?.using || d.days()?.posture) return true;
    }
    return false;
  }, does);

  await page.evaluate((house) => {
    window.__debug?.enter(house, 0);
    window.__debug?.give('hiking-rucksack', 1);
    window.__debug?.give('tin-opener', 1);
  }, HOUSE);
  // Everything in the kitchen that can be eaten.
  const found = await page.evaluate(() => {
    const d = window.__debug;
    let n = 0;
    for (const { x, z } of d?.holders() ?? []) {
      if (!d?.look(x, z)) continue;
      for (let i = 0; i < 60 && d.things()?.open === null; i++) d.walkOn(0.5);
      if (d.things()?.open !== null) n += d.take(['food', 'drink']).taken;
    }
    return n;
  });
  expect(found).toBeGreaterThan(3);

  let day = 1;
  for (; day <= 2; day++) {
    await page.evaluate(() => window.__debug?.setBody({ food: 300, water: 300, rest: 1 }));
    const carry = await page.evaluate(() => window.__debug?.things()?.carry ?? null);
    const larder = [...(carry?.back?.in ?? []), ...(carry?.hands ?? []), ...(carry?.pockets ?? [])].map((s) => s.id as ThingId).filter((id) => THINGS[id].tags.includes('eat') && !THINGS[id].tags.includes('raw') && !THINGS[id].tags.includes('cook'));
    const best = larder.sort((a, b) => feeds(b) - feeds(a))[0] as ThingId;
    expect(await page.evaluate((id) => window.__debug?.eat(id) ?? false, best), best).toBe(true);
    await page.evaluate(() => window.__debug?.play(10));
    expect((await days())?.body.food).toBeGreaterThan(380);
    expect(await page.evaluate((house) => window.__debug?.enter(house, 0) ?? false, HOUSE)).toBe(true);
    expect(await use('water')).toBe(true);
    await page.evaluate(() => {
      window.__debug?.eat();
      window.__debug?.play(4);
    });
    expect((await days())?.body.water).toBeGreaterThan(1900);
    expect(await page.evaluate((house) => window.__debug?.enter(house, 1) ?? false, HOUSE)).toBe(true);
    expect(await use('sleep')).toBe(true);
    const night = await page.evaluate(() => {
      const d = window.__debug;
      const from = d?.days()?.minute ?? 0;
      d?.sleep();
      const fell = d?.days()?.sleeping;
      for (let i = 0; i < 60 && d?.days()?.sleeping; i++) d.play(1);
      return { fell, hours: ((d?.days()?.minute ?? 0) - from) / 60, ...d?.days() };
    });
    expect(night.fell).toBe(true);
    expect(night.sleeping).toBe(false);
    expect(night.hours).toBeGreaterThan(5);
    expect(1 + Math.floor((night.minute ?? 0) / 1440)).toBe(day + 1);
    expect(night.body?.rest).toBeGreaterThan(10);
    expect(night.power).toBe(true);
    // The day goes by on a chair until the evening.
    await page.evaluate((house) => window.__debug?.enter(house, 0), HOUSE);
    if (day === 1 && (await use('sit'))) {
      const later = await page.evaluate(() => {
        const d = window.__debug;
        const from = d?.days()?.minute ?? 0;
        for (let i = 0; i < 60 && (d?.days()?.minute ?? 0) < from + 10 * 60; i++) {
          d?.hurry(60);
          d?.play(1);
        }
        return ((d?.days()?.minute ?? 0) - from) / 60;
      });
      expect(later).toBeGreaterThan(5);
    }
  }
  await page.evaluate(() => window.__debug?.later(60));
  const after = await days();
  expect(after?.power).toBe(false);
  expect(after?.body.health).toBe(1);
});
