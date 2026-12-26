import { expect, test } from '@playwright/test';
import { FEEDS } from '../../src/content/things/food.ts';
import { frameIn } from '../helpers/city.ts';
import { placeOf } from '../helpers/places.ts';
import { tripsIn } from './trips.ts';

/** Seconds of play that one cupboard and the way to it may take. */
const EACH = 60;

test('levittown: a house is searched from room to room and its food carried out, and it is as it was left', async ({ page }) => {
  test.setTimeout(600_000);
  const trip = tripsIn('levittown').find((t) => t.kind === 'house') as ReturnType<typeof tripsIn>[number];
  const floors = (frameIn('levittown', trip.building)?.storeys ?? []).map((s) => s.floor).filter((f) => f >= 0);
  await page.setViewportSize({ width: 480, height: 320 });
  await page.goto(`/?shot=1&debug=1&ui=0&quality=low&place=levittown&x=${trip.door.x}&z=${trip.door.z}`);
  await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
  await page.evaluate(() => window.__debug?.give('hiking-rucksack', 1));

  /** On foot, and how long it took. */
  const go = (floor: number | null, x: number, z: number): Promise<number | null> => page.evaluate(([b, f, px, pz]) => {
    const d = window.__debug;
    if (!d) return null;
    if (f === null) d.walkTo(px, pz, 0, true);
    else d.walkInto(b, f, px, pz);
    for (let time = 0; time < 180; time++) {
      const at = d.person();
      if (at && (at.inside?.floor ?? null) === f && !at.inside?.stair && Math.hypot(at.x - px, at.z - pz) < 1.5) return time;
      d.walkOn(1);
    }
    return null;
  }, [trip.building, floor, x, z] as const);

  let [searched, food, stayed] = [0, 0, 0];
  const wrong: string[] = [];
  for (const floor of floors) {
    const stop = trip.stops.find((s) => s.floor === floor);
    if (!stop) continue;
    expect(await go(floor, stop.x, stop.z), `the way to floor ${floor}`).not.toBeNull();
    for (const { piece, x, z } of await page.evaluate(() => window.__debug?.holders() ?? [])) {
      const met = await page.evaluate(([px, pz, most]) => {
        const d = window.__debug;
        if (!d?.look(px, pz)) return null;
        let time = 0;
        for (; time < most && d.things()?.open === null; time += 0.5) d.walkOn(0.5);
        return d.things()?.open === null ? null : { time, ...d.take(['food', 'drink']) };
      }, [x, z, EACH] as const);
      if (!met) wrong.push(`${piece} at ${x.toFixed(1)}, ${z.toFixed(1)} on floor ${floor} was not opened`);
      else [searched, food, stayed] = [searched + 1, food + met.taken, stayed + met.left];
    }
  }
  expect(wrong, wrong.join('\n')).toEqual([]);
  expect(searched).toBeGreaterThan(12);
  expect(food).toBeGreaterThan(5);

  const out = await go(null, trip.door.x, trip.door.z);
  expect(out, 'the way out').not.toBeNull();
  const down = await page.evaluate(() => ({ carried: window.__debug?.things()?.carry, n: window.__debug?.unload(), piles: window.__debug?.things()?.piles ?? [] }));
  expect(down.n).toBe(food);
  expect(down.piles.reduce((sum, p) => sum + p.n, 0)).toBe(food);
  expect(down.piles.some((p) => p.id in FEEDS)).toBe(true);

  // Whoever comes back finds what was opened open at once, and nothing in it that was taken.
  const stop = trip.stops[0] as (typeof trip.stops)[number];
  expect(await go(stop.floor, stop.x, stop.z)).not.toBeNull();
  const again = await page.evaluate((most) => {
    const d = window.__debug;
    const [first] = d?.holders() ?? [];
    if (!d || !first) return null;
    d.look(first.x, first.z);
    let rings = 0;
    for (let time = 0; time < most && d.things()?.open === null; time += 0.1) {
      d.walkOn(0.1);
      if (d.things()?.search !== null) rings++;
    }
    return { open: d.things()?.open === first.piece, rings };
  }, EACH);
  expect(again).toEqual({ open: true, rings: 0 });
  console.log(`house ${placeOf('levittown').buildings[trip.building]?.id}: ${searched} searched, ${food} of food and drink carried out, ${stayed} had no room, the way out ${out} s`);
});
