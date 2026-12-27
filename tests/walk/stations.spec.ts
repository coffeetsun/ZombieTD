import { expect, test, type Page } from '@playwright/test';
import { CAR } from '../../src/content/trains.ts';
import { runAll } from '../../src/core/steps.ts';
import { type Car, carAt, inCar, type Train, trainsAt, trainsBelow } from '../../src/sim/city/trains.ts';
import { inStreet, stationsOf } from '../helpers/boarding.ts';
import type { Landmark } from '../helpers/landmarks.ts';

interface At {
  x: number;
  z: number;
  /** On a platform or a train in the open; below ground the building and its floor. */
  building: number | null;
  floor: number;
}

/** Sends the person there and lets them play until they are, or for so many seconds. */
async function goTo(page: Page, { x, z, building, floor }: At, most = 420): Promise<{ off: number; at: unknown; seconds: number }> {
  return page.evaluate(
    ([gx, gz, b, f, longest]) => {
      const debug = window.__debug;
      if (!debug) throw new Error('no debug');
      if (b !== null) debug.walkInto(b, f, gx, gz);
      else debug.walkTo(gx, gz, f as 0 | 1, true);
      const off = (): number => {
        const at = debug.person();
        const right = b !== null ? at?.inside?.building === b && at.inside.floor === f && !at.inside.stair : !at?.inside && at?.level === f;
        return at && right ? Math.hypot(at.x - gx, at.z - gz) : 999;
      };
      let seconds = 0;
      for (; seconds < longest && off() > 1; seconds++) {
        debug.setBody({ food: 2600, water: 2100, rest: 16, stamina: 1, winded: false, health: 1 });
        debug.walkOn(1);
      }
      return { off: off(), at: debug.person(), seconds };
    },
    [x, z, building, floor, most] as const,
  );
}

const open = async (page: Page, name: Landmark): Promise<void> => {
  await page.setViewportSize({ width: 480, height: 320 });
  await page.goto(`/?shot=1&debug=1&ui=0&quality=low&place=${name}`);
  await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
};
const doorsOpen = (page: Page): Promise<string[]> => page.evaluate(() => (window.__debug?.doors() ?? []).filter((d) => d.kind === 'carriage' && d.open).map((d) => d.name));

/** Through a train from its first car to its last by the way inside, and off it again. */
async function through(page: Page, train: Train, spot: (x: number, z: number) => At): Promise<void> {
  const seen: (number | null)[] = [];
  for (const c of train.cars) {
    const way = await goTo(page, spot(...inCar(c, 0, 0)), 120);
    expect(way.off, JSON.stringify(way)).toBeLessThanOrEqual(1);
    const at = way.at as { x: number; z: number };
    seen.push(carAt(train, at.x, at.z));
  }
  expect(seen).toEqual(train.cars.map((_, i) => i));
  const last = train.cars.at(-1) as Car;
  const off = await goTo(page, spot(...inCar(last, CAR.doors[2], train.side * 2.6)), 120);
  expect(off.off, JSON.stringify(off)).toBeLessThanOrEqual(1);
}

for (const name of ['jurong-east', 'sapporo-station', 'shibuya-crossing', 'digbeth'] as const) {
  test(`${name}: from the street onto a platform, through a train and out of its other end`, async ({ page }) => {
    test.setTimeout(600_000);
    const station = stationsOf(name);
    const [train] = trainsAt(station.place, station.boarding);
    if (!train) throw new Error('no train');
    const [first] = train.cars as [Car];
    const from = inStreet(station, first);
    if (!from) throw new Error('no street');
    await open(page, name);
    expect((await goTo(page, { ...from, building: null, floor: 0 }, 600)).off).toBeLessThanOrEqual(1);
    const spot = (x: number, z: number): At => ({ x, z, building: null, floor: 1 });
    const on = await goTo(page, spot(...inCar(first, CAR.doors[1], train.side * 2.6)), 600);
    expect(on.off, JSON.stringify(on)).toBeLessThanOrEqual(1);
    // It is shut, and a tap on it opens it; a second one leads in.
    const door = inCar(first, CAR.doors[1], train.side * CAR.half);
    expect(await doorsOpen(page)).toEqual([]);
    const face = await page.evaluate(([nx, nz]) => {
      // Look at it from the platform's side.
      const debug = window.__debug;
      if (!debug) throw new Error('no debug');
      debug.setOrbit({ ...debug.orbit(), yaw: Math.atan2(nx, nz) });
      return debug.orbit().yaw;
    }, [first.dz * train.side, -first.dx * train.side] as const);
    const tapped = async (): Promise<void> => {
      await page.evaluate((yaw) => window.__debug?.setOrbit({ ...(window.__debug.orbit()), yaw }), face);
      await page.evaluate(([x, y, z]) => {
        const debug = window.__debug;
        if (!debug) throw new Error('no debug');
        debug.play(0.1);
        debug.tap(...debug.seenAt(x, y, z));
        debug.play(5);
      }, [door[0], first.y + 0.9, door[1]] as const);
    };
    await tapped();
    expect(await doorsOpen(page)).toEqual([`train:${train.id}:0:1`]);
    await tapped();
    const at = await page.evaluate(() => window.__debug?.person());
    expect(at && carAt(train, at.x, at.z), JSON.stringify(at)).toBe(0);
    await through(page, train, spot);
    const back = await goTo(page, { ...from, building: null, floor: 0 }, 600);
    expect(back.off, JSON.stringify(back)).toBeLessThanOrEqual(1);
  });
}

test('toa-payoh: from the street through the gates and down to the train, through it and back', async ({ page }) => {
  test.setTimeout(600_000);
  const station = stationsOf('toa-payoh');
  const house = runAll(station.insides.houseSteps(2));
  const metro = house?.frame.metro;
  const [train] = house ? trainsBelow(house.frame) : [];
  if (!metro || !train) throw new Error('no train');
  const from = inStreet(station, metro);
  if (!from) throw new Error('no street');
  await open(page, 'toa-payoh');
  expect((await goTo(page, { ...from, building: null, floor: 0 }, 600)).off).toBeLessThanOrEqual(1);
  await through(page, train, (x, z) => ({ x, z, building: 2, floor: metro.floor }));
  expect((await goTo(page, { ...from, building: null, floor: 0 }, 600)).off).toBeLessThanOrEqual(1);
});
