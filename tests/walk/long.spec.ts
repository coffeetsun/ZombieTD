import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { V } from '../../src/content/strings/vehicles.ts';
import type { ThingId } from '../../src/content/things.ts';
import { CAR } from '../../src/content/trains.ts';
import { fakeMap, tap, toConfirm } from '../pictures/map.ts';
import { driveTo, type Goal, type Went, withHands } from './hands.ts';
import { keptIn, listen, memoryOf, weightOf } from './stored.ts';

/**
 * Part 2 as a whole, played in the browser: three days in Levittown with all that there is to do, and a train in
 * Digbeth, because Levittown has none. What is needed for an act is given out of nowhere; the act itself goes the way
 * that it goes in play. It takes some minutes.
 */

// On a machine whose language is not set, Chromium names no file in Chinese.
test.use({ launchOptions: { env: { ...process.env, LC_ALL: 'C.UTF-8' } as Record<string, string> } });

/** The house that they live in, with a kitchen below and beds above, and one that they break into. */
const [HOME, OTHER] = ['13c3ebfc-9deb-4399-9195-47b38b7fa1ad', 'eff1acf2-650e-4184-a201-04fac61420f2'];
const [HALL, UPSTAIRS] = [{ building: HOME, floor: 0, x: 97, z: -160 }, { building: HOME, floor: 1, x: 97, z: -164 }];
/** Right before its front door. */
const PORCH = { x: 90.9, z: -161.2 };
/** Milliseconds of script in a frame on a machine that is busy with other things too: the budget on a tablet is 4. */
const FRAME = 12;

/** The machine paints in software: the picture is a stamp while nobody looks at it, and large where a finger has to find a button. */
const [STAMP, LARGE] = [{ width: 200, height: 150 }, { width: 640, height: 480 }];
/** What a finger does on the screen, with the screen large enough for it. */
async function byTouch(page: Page, does: () => Promise<void>): Promise<void> {
  await page.setViewportSize(LARGE);
  await does();
  await page.setViewportSize(STAMP);
}

const go = (page: Page, goal: Goal): Promise<Went> => page.evaluate((g) => window.__hands?.go(g) as Went, goal);
const there = async (page: Page, goal: Goal): Promise<void> => {
  const went = await go(page, goal);
  expect(went.ok, `${JSON.stringify(goal)}: ${JSON.stringify(went)}`).toBe(true);
};
const days = (page: Page) => page.evaluate(() => window.__debug?.days() ?? null);
const minute = async (page: Page): Promise<number> => (await days(page))?.minute ?? 0;
/** Fit for what comes next: this is not about needs, but for the steps that say so. */
const fit = (page: Page) => page.evaluate(() => window.__debug?.setBody({ food: 2000, water: 1800, rest: 12, stamina: 1, winded: false, health: 1, wounds: [], ill: [] }));
const isPlaying = (page: Page) => expect.poll(() => page.evaluate(() => (window.__debug?.person() ?? null) !== null), { timeout: 120_000 }).toBe(true);
/** Every thing that they have with them, by its name. */
const carried = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const c = window.__debug?.things()?.carry;
    return [...(c?.hands ?? []), ...(c?.pockets ?? []), ...(c?.back ? [c.back, ...(c.back.in ?? [])] : []), ...(c?.held ? [c.held] : [])].map((s) => `${s.id} ${s.n}`).sort();
  });
const has = async (page: Page, id: ThingId): Promise<boolean> => (await carried(page)).some((s) => s.startsWith(`${id} `));
/** The front door of their home shut and bolted behind them, from the inside. */
const boltDoor = (page: Page) =>
  page.evaluate((home) => {
    const d = window.__debug;
    const own = () => d?.doors().find((o) => o.name === `${home}:out:0`);
    const door = own();
    if (!d || !door) return null;
    const went = window.__hands?.go({ building: home, floor: 0, x: door.x + 0.8, z: door.z - 0.5, near: 0.5 });
    // To the end of the way. Another door is beside this one, and the nearest is meant.
    d.walkOn(1);
    if (own()?.open) d.turnDoor();
    d.walkOn(1);
    if (!own()?.locked) d.lockDoor();
    d.walkOn(0.5);
    return { ...own(), went, at: d.person(), beside: d.bodies().filter((b) => Math.hypot(b.x - door.x, b.z - door.z) < 3) };
  }, HOME);
/** Up to bed, the windows shut, and through the night to the next morning. */
async function sleepsWell(page: Page): Promise<void> {
  await there(page, UPSTAIRS);
  const night = await page.evaluate(() => {
    const d = window.__debug;
    if (!d) return null;
    // Until it is late, on the edge of the bed.
    const evening = Math.floor((d.days()?.minute ?? 0) / 1440) * 1440 + 21 * 60;
    d.use('sleep');
    window.__hands?.until(() => d.days()?.posture === 'lie', 60);
    for (let i = 0; i < 400 && (d.days()?.minute ?? 0) < evening; i++) {
      d.hurry(60);
      d.play(0.5);
    }
    d.hurry(1);
    for (const { name } of d.panes().filter((p) => p.open)) {
      d.goPane(name);
      window.__hands?.until(() => d.climb()?.before === 'pane', 30);
      d.climbDoes('shut');
    }
    const open = d.panes().filter((p) => p.open || p.broken).map((p) => p.name);
    d.setBody({ rest: 3 });
    const found = d.use('sleep');
    window.__hands?.until(() => d.days()?.posture === 'lie', 60);
    const from = d.days()?.minute ?? 0;
    const closed = d.days()?.closed;
    d.sleep();
    const fell = d.days()?.sleeping;
    for (let i = 0; i < 120 && d.days()?.sleeping; i++) d.play(1);
    return { found, closed, open, fell, hours: ((d.days()?.minute ?? 0) - from) / 60, ...d.days() };
  });
  expect(night, JSON.stringify(night)).toMatchObject({ found: true, closed: true, fell: true, sleeping: false });
  expect(night?.hours).toBeGreaterThan(5);
  expect(night?.body?.rest).toBeGreaterThan(9);
}

async function begin(page: Page, name: 'levittown' | 'digbeth'): Promise<void> {
  page.setDefaultTimeout(60_000);
  await page.setViewportSize(LARGE);
  await withHands(page);
  await fakeMap(page, name);
  await page.goto('/?debug=1');
  await toConfirm(page);
  await tap(page, S.next);
  await tap(page, S.done);
  await isPlaying(page);
  // The machine paints in software, and nothing here looks at the picture.
  const level = page.getByRole('button', { name: S.quality });
  for (let i = 0; i < 3 && !(await level.textContent())?.includes(S.quality_low); i++) await level.tap();
  await page.setViewportSize(STAMP);
}

test('levittown: three days with all that there is to do, a death, and the game taken out and brought into another browser', async ({ page, browser }) => {
  test.setTimeout(1_500_000);
  const wrong = listen(page);
  await begin(page, 'levittown');

  await test.step('the first morning: a lock is picked, the house searched, and food carried', async () => {
    await page.evaluate(() => {
      window.__debug?.give('hiking-rucksack', 1);
      for (let i = 0; i < 3; i++) window.__debug?.give('lock-picks', 1);
    });
    const went = await go(page, HALL);
    expect(went.lock).toBe('home');
    const picked = await page.evaluate(() => {
      const d = window.__debug;
      if (!d) return null;
      const offers = d.lock().offers.map((o) => o.how);
      let tries = 0;
      for (; tries < 120 && d.lock().lock; tries++) {
        d.atLock('pick');
        window.__hands?.until(() => !d.days()?.doing, 30);
      }
      return { offers, tries, lock: d.lock().lock, skill: d.fight()?.skills.pick ?? 0 };
    });
    expect(picked?.offers).toContain('pick');
    expect(picked).toMatchObject({ lock: null });
    expect(picked?.skill).toBeGreaterThan(0);
    await there(page, HALL);
    const found = await page.evaluate(() => {
      const d = window.__debug;
      if (!d) return null;
      let [searched, taken] = [0, 0];
      const missed: string[] = [];
      const all = d.holders();
      for (const { piece, x, z } of all) {
        if (!d.look(x, z) || !window.__hands?.until(() => d.things()?.open !== null, 60)) {
          missed.push(piece);
          continue;
        }
        searched++;
        taken += d.take(['food', 'drink']).taken;
      }
      return { all: all.length, searched, taken, missed };
    });
    expect(found?.missed).toEqual([]);
    expect(found?.searched).toBeGreaterThan(15);
    expect(found?.taken).toBeGreaterThan(20);
    expect(await has(page, 'raw-chicken')).toBe(true);
    console.log(`the lock took ${picked?.tries} goes; ${found?.searched} places searched, ${found?.taken} things to eat and drink`);
  });

  await test.step('a meal is cooked and eaten, and water drunk from the tap', async () => {
    expect(await page.evaluate(() => (window.__debug?.use('cook') ?? false) && (window.__hands?.until(() => window.__debug?.days()?.using === 'cook') ?? false))).toBe(true);
    await byTouch(page, () => page.locator('.using').getByRole('button', { name: '生鸡肉' }).tap());
    const fed = await page.evaluate(() => {
      const d = window.__debug;
      if (!d) return null;
      const free = () => window.__hands?.until(() => !d.days()?.doing);
      free();
      const cooked = d.things()?.carry.back?.in?.find((s) => s.id === 'raw-chicken')?.c;
      d.setBody({ food: 300, water: 300 });
      const eats = d.eat('raw-chicken');
      free();
      const food = d.days()?.body.food ?? 0;
      d.use('water');
      window.__hands?.until(() => d.days()?.using === 'water');
      d.eat();
      free();
      return { cooked, eats, food, water: d.days()?.body.water ?? 0, ill: d.days()?.body.ill };
    });
    expect(fed).toMatchObject({ cooked: 1, eats: true, ill: [] });
    expect(fed?.food).toBeGreaterThan(700);
    expect(fed?.water).toBeGreaterThan(1500);
  });

  const door = await boltDoor(page);
  expect(door, JSON.stringify(door)).toMatchObject({ open: false, locked: true });
  await test.step('the day goes by on a chair, hurried', async () => {
    const from = await minute(page);
    expect(await page.evaluate(() => (window.__debug?.use('sit') ?? false) && (window.__hands?.until(() => window.__debug?.days()?.posture === 'sit') ?? false))).toBe(true);
    await page.evaluate(() => {
      const d = window.__debug;
      const until = (d?.days()?.minute ?? 0) + 120;
      for (let i = 0; i < 60 && (d?.days()?.minute ?? 0) < until; i++) {
        d?.hurry(60);
        d?.play(1);
      }
      d?.hurry(1);
    });
    expect((await minute(page)) - from).toBeGreaterThan(100);
  });
  // More than an hour has gone by, one house was seen in full, and it has begun outside.
  await there(page, HALL);
  const first = { ...(await memoryOf(page)), frame: await frameOf(page) };
  expect(await page.evaluate(() => (window.__debug?.outbreak()?.turned ?? 0))).toBeGreaterThan(5);

  await sleepsWell(page);
  expect(1 + Math.floor((await minute(page)) / 1440)).toBe(2);

  await test.step('the second day: one of them is put down, a wound treated, and another left behind a shut door', async () => {
    await fit(page);
    await page.evaluate(() => {
      const d = window.__debug;
      d?.give('bandage-roll', 1);
      d?.give('disinfectant', 1);
      d?.hold('baseball-bat');
    });
    await there(page, PORCH);
    const fought = await page.evaluate(([x, z]) => {
      const d = window.__debug;
      const hands = window.__hands;
      if (!d || !hands) return null;
      // The door shut behind them, or somebody waits within when they come back.
      d.walkOn(1);
      if (d.doors().some((o) => o.name.endsWith(':out:0') && o.open && Math.hypot(o.x - x, o.z - z) < 2)) d.turnDoor();
      hands.go({ x: x - 6, z });
      const before = d.fight()?.dead ?? 0;
      d.foes(1, 5);
      d.attack();
      const struck = hands.until(() => d.fight()?.doing === 'blow', 20, 0.1);
      d.fightOut(90);
      const won = { struck, dead: (d.fight()?.dead ?? 0) - before, skill: d.fight()?.skills.blunt ?? 0, target: d.fight()?.target };
      if (!d.fight()?.wounds.some((w) => w.kind !== 'bruise')) d.wound('cut', 'arm-left', 0.4);
      const which = d.fight()?.wounds.findIndex((w) => w.kind !== 'bruise') ?? 0;
      for (const does of ['clean', 'bind'] as const) {
        const isDone = (): boolean => (does === 'clean' ? d.fight()?.wounds[which]?.clean : d.fight()?.wounds[which]?.bound) != null;
        for (let i = 0; i < 8 && !isDone(); i++) {
          // Somebody else may come meanwhile, and hands that are held treat nothing.
          if (d.fight()?.held || d.outbreak()?.near.hunting) {
            d.setBody({ stamina: 1, winded: false, health: 1 });
            d.attack();
            d.fightOut(30);
          }
          d.treat(which, does);
          hands.until(() => !d.days()?.doing, 40);
        }
      }
      return { ...won, wound: d.fight()?.wounds[which], treat: d.fight()?.skills.treat ?? 0 };
    }, [PORCH.x, PORCH.z] as const);
    expect(fought?.struck).toBe(true);
    expect(fought?.dead).toBeGreaterThan(0);
    expect(fought?.skill).toBeGreaterThan(0);
    expect(fought?.wound?.clean).not.toBeNull();
    expect(fought?.wound?.bound?.with).toBe('bandage');
    expect(fought?.treat).toBeGreaterThan(0);
    const flees = () => page.evaluate(([home, x, z]) => {
      const d = window.__debug;
      const hands = window.__hands;
      if (!d || !hands) return null;
      // Nobody is after them yet, and nobody is in the house.
      for (let i = 0; i < 6 && (d.fight()?.held || d.outbreak()?.near.hunting); i++) {
        d.setBody({ stamina: 1, winded: false, health: 1 });
        d.attack();
        d.fightOut(30);
        d.walkOn(0.5);
      }
      d.setBody({ stamina: 1, winded: false, health: 1 });
      // Away from the house, so that the next one comes from the street.
      hands.go({ x: x - 1, z, near: 0.4 });
      hands.go({ x: x - 6, z, near: 0.4 });
      const dead = d.fight()?.dead ?? 0;
      d.foes(1, 6);
      const hunted = hands.until(() => (d.outbreak()?.near.hunting ?? 0) > 0, 3, 0.1);
      const own = d.doors().find((o) => o.name === `${home}:out:0`);
      if (!own) return null;
      const home_ = hands.go({ building: home, floor: 0, x: own.x + 0.8, z: own.z - 0.5, near: 0.4 });
      // It is right behind them: the door goes shut at the first moment that nobody stands in it.
      hands.until(() => {
        if (d.doors().find((o) => o.name === own.name)?.open) d.turnDoor();
        return !d.doors().find((o) => o.name === own.name)?.open;
      }, 1, 0.1);
      d.lockDoor();
      d.walkOn(12);
      const { building } = d.inside() ?? {};
      return { hunted, home: home_, door: d.doors().find((o) => o.name === own.name), within: d.bodies().filter((b) => b.building === building && b.floor === 0).length, more: (d.fight()?.dead ?? 0) - dead, near: d.bodies().filter((b) => Math.hypot(b.x - own.x, b.z - own.z) < 6).length };
    }, [HOME, PORCH.x, PORCH.z] as const);
    let fled = await flees();
    // Others that were near may stop them, or slip in with them: those are dealt with, and they go once more.
    for (let i = 0; i < 5 && fled && (!fled.home.ok || fled.within > 0 || fled.more > 0); i++) fled = await flees();
    expect(fled?.hunted, JSON.stringify([fled, await page.evaluate(() => [window.__debug?.bodies(), window.__debug?.outbreak()])])).toBe(true);
    expect(fled?.home.ok, JSON.stringify(fled)).toBe(true);
    expect(fled?.door).toMatchObject({ open: false });
    expect(fled).toMatchObject({ within: 0, more: 0 });
    expect(fled?.near).toBeGreaterThan(0);
  });

  await test.step('by bicycle to another house, whose door is levered open', async () => {
    await fit(page);
    const on = await page.evaluate(() => {
      const d = window.__debug;
      const hands = window.__hands;
      if (!d || !hands) return null;
      // Whoever waits before the door is dealt with first.
      for (let i = 0; i < 6 && d.outbreak()?.near.hunting; i++) {
        d.setBody({ stamina: 1, winded: false, health: 1, wounds: [] });
        d.attack();
        d.fightOut(30);
        d.walkOn(1);
      }
      hands.go({ x: 100, z: -115, near: 3 });
      const id = d.goTo('bicycle');
      hands.until(() => (d.vehicles()?.before ?? d.vehicles()?.aboard ?? null) !== null, 60);
      return { id, now: d.vehicles()?.aboard, from: d.person() };
    });
    expect(on?.now, JSON.stringify(on)).toBe(on?.id);
    const ride = await driveTo(page, 'levittown', on?.id ?? '', { x: -18, z: 252 }, 6);
    expect(ride.left, JSON.stringify(ride)).toBeLessThan(13);
    expect(await page.evaluate(() => window.__hands?.getOut())).toBe(true);
    await page.evaluate(() => {
      window.__debug?.walkOn(1);
      window.__debug?.give('crowbar', 1);
      window.__debug?.hold('crowbar');
    });
    const went = await go(page, { building: OTHER, floor: 0, x: -30, z: 243 });
    expect(went.lock, JSON.stringify(went)).toBe('home');
    const forced = await page.evaluate(() => {
      const d = window.__debug;
      if (!d) return null;
      let tries = 0;
      for (; tries < 60 && d.lock().lock; tries++) {
        d.setBody({ stamina: 1, winded: false });
        d.atLock('pry');
        window.__hands?.until(() => !d.days()?.doing, 40);
      }
      return { tries, lock: d.lock().lock };
    });
    expect(forced?.lock).toBeNull();
    await there(page, { building: OTHER, floor: 0, x: -30, z: 243, near: 2 });
    console.log(`${ride.long} m by bicycle in ${ride.seconds.toFixed(0)} s, and the lever took ${forced?.tries} goes`);
  });

  await test.step('down a rope from a bedroom, up a ladder into the room beside it, and out by a window below', async () => {
    await fit(page);
    const rope = await page.evaluate((other) => {
      const d = window.__debug;
      const hands = window.__hands;
      if (!d || !hands) return null;
      // Whoever fled into a bedroom has locked it.
      for (const [x, z] of [[-26.4, 244.1], [-29.9, 244.1]] as const) hands.go({ building: other, floor: 1, x, z, near: 1.2, forces: true });
      // Their hands are full with a ladder later.
      d.hold();
      d.give('rope', 1);
      const panes = ['w-2689,24535', 'w-2988,24503'].map((w) => `${other}:1:${w}`);
      const opened = panes.map((name) => {
        const isThere = d.goPane(name) && hands.until(() => d.climb()?.before === 'pane', 30);
        if (d.climb()?.offers.some((o) => o.how === 'open')) d.climbDoes('open');
        return isThere && d.panes().find((p) => p.name === name)?.open;
      });
      d.climbDoes('rope');
      const tied = d.climb()?.rigs.map((r) => r.kind);
      d.climbDoes('down', 'rope');
      const on = hands.until(() => d.climb()?.on?.kind === 'rope', 20);
      const high = d.climb()?.height ?? 0;
      const down = hands.until(() => !d.climb()?.on && !d.person()?.inside, 60);
      return { opened, tied, on, high, down };
    }, OTHER);
    expect(rope).toMatchObject({ opened: [true, true], tied: ['rope'], on: true, down: true });
    expect(rope?.high).toBeGreaterThan(1);
    const ladder = await page.evaluate(() => {
      const d = window.__debug;
      const hands = window.__hands;
      if (!d || !hands) return null;
      d.give('ladder', 1);
      hands.go({ x: -26.9, z: 247.2, near: 0.5 });
      d.walkOn(1);
      const { near } = d.climb() ?? {};
      d.climbUse();
      d.climbDoes('ladder');
      const set = d.climb()?.rigs.map((r) => r.kind);
      d.climbUse();
      d.climbDoes('up', 'ladder');
      const up = hands.until(() => d.person()?.inside?.floor === 1 && !d.climb()?.on, 60);
      return { near, set, up };
    });
    expect(ladder).toEqual({ near: 'wall', set: ['rope', 'ladder'], up: true });
    const out = await page.evaluate((other) => {
      const d = window.__debug;
      const hands = window.__hands;
      if (!d || !hands) return null;
      hands.go({ building: other, floor: 0, x: -29, z: 242, near: 2 });
      const pane = d.panes().find((p) => p.opens && !p.barred && p.sill < 1.5);
      if (!pane) return null;
      d.goPane(pane.name);
      hands.until(() => d.climb()?.before === 'pane', 30);
      if (d.climb()?.offers.some((o) => o.how === 'open')) d.climbDoes('open');
      d.climbDoes('through');
      return { out: hands.until(() => !d.person()?.inside && !d.climb()?.on, 30), open: d.panes().find((p) => p.name === pane.name)?.open ?? null };
    }, OTHER);
    expect(out?.out).toBe(true);
  });

  let car = '';
  await test.step('a car is broken into and wired, driven across the place and into a wall', async () => {
    await fit(page);
    const got = await page.evaluate(() => {
      const d = window.__debug;
      const hands = window.__hands;
      if (!d || !hands) return null;
      d.hold('crowbar');
      const id = d.goTo('car');
      hands.until(() => (d.vehicles()?.before ?? d.vehicles()?.aboard ?? null) !== null, 90);
      if (d.vehicles()?.offers.includes('smash')) d.atVehicle('smash');
      hands.until(() => !d.days()?.doing, 40);
      d.atVehicle('on');
      hands.until(() => d.vehicles()?.aboard !== null, 20);
      let tries = 0;
      for (; tries < 90 && !d.vehicles()?.runs; tries++) {
        d.atVehicle(d.vehicles()?.offers.includes('engine') ? 'engine' : 'wire');
        hands.until(() => !d.days()?.doing, 60);
      }
      return { id, tries, ...d.vehicles(), near: null };
    });
    expect(got, JSON.stringify(got)).toMatchObject({ aboard: got?.id, runs: true });
    car = got?.id ?? '';
    let metres = 0;
    for (const to of [{ x: -150, z: 0 }, { x: 0, z: -300 }, { x: 70, z: -180 }]) {
      const drive = await driveTo(page, 'levittown', car, to, 11);
      metres += drive.long - drive.left;
      expect(drive.left, JSON.stringify([to, drive, await page.evaluate(() => [window.__debug?.vehicles(), window.__debug?.person(), window.__debug?.bodies(), window.__debug?.days()?.body])])).toBeLessThan(13);
    }
    const crash = await page.evaluate(() => {
      const d = window.__debug;
      if (!d) return null;
      const was = d.vehicles()?.state?.engine ?? 0;
      let fastest = 0;
      // Straight on and faster, until something stands in the way.
      for (let i = 0; i < 300 && (d.vehicles()?.state?.engine ?? 0) >= was; i++) {
        d.drive(0, 1, 0.1, false);
        fastest = Math.max(fastest, d.vehicles()?.speed ?? 0);
      }
      d.drive(0, 0, 1);
      return { was, now: d.vehicles()?.state, fastest, health: d.days()?.body.health, wounds: d.fight()?.wounds.length };
    });
    expect(crash?.now?.engine).toBeLessThan(crash?.was ?? 0);
    expect(crash?.fastest).toBeGreaterThan(5);
    expect(await page.evaluate(() => window.__hands?.getOut())).toBe(true);
    console.log(`wired at the ${got?.tries}. go, ${metres.toFixed(0)} m by car, into a wall at ${crash?.fastest.toFixed(1)} m/s: engine ${crash?.now?.engine.toFixed(2)}, health ${crash?.health?.toFixed(2)}, wounds ${crash?.wounds}`);
  });

  await fit(page);
  await there(page, HALL);
  await page.evaluate(() => window.__debug?.lay('tin-beans', 7));
  expect(await boltDoor(page)).toMatchObject({ open: false, locked: true });
  await sleepsWell(page);
  expect(1 + Math.floor((await minute(page)) / 1440)).toBe(3);
  await test.step('the third day: a death in the street, and the morning again', async () => {
    const morning = { minute: await minute(page), carried: await carried(page), at: await page.evaluate(() => window.__debug?.person()) };
    await page.evaluate(() => window.__debug?.setBody({ stamina: 1, winded: false, health: 1, wounds: [] }));
    await there(page, PORCH);
    const end = await page.evaluate(() => {
      const d = window.__debug;
      const hands = window.__hands;
      if (!d || !hands) return null;
      d.give('umbrella', 1);
      // Out in the street, badly hurt, among five of them, and nobody strikes back.
      let tries = 0;
      for (; tries < 6 && d.days()?.body.health !== 0; tries++) {
        d.setBody({ health: 0.03 });
        d.foes(5, 2.5);
        hands.until(() => d.days()?.body.health === 0, 40);
      }
      return { tries, health: d.days()?.body.health, held: d.fight()?.held, near: d.outbreak()?.near };
    });
    expect(end, JSON.stringify(end)).toMatchObject({ health: 0 });
    await expect(page.locator('.dead')).toContainText(S.died, { timeout: 90_000 });
    await byTouch(page, () => page.locator('.dead').getByRole('button', { name: S.goBack }).tap());
    await expect(page.locator('.dead')).toHaveCount(0);
    await isPlaying(page);
    const again = { minute: await minute(page), carried: await carried(page), at: await page.evaluate(() => window.__debug?.person()) };
    expect(again.minute - morning.minute).toBeLessThan(1);
    expect(again.carried).toEqual(morning.carried);
    expect(Math.hypot((again.at?.x ?? 1e9) - (morning.at?.x ?? 0), (again.at?.z ?? 1e9) - (morning.at?.z ?? 0))).toBeLessThan(1);
    expect(again.at?.inside).toMatchObject({ floor: 1 });
    expect((await days(page))?.body.health).toBe(1);
  });

  const rounds: Awaited<ReturnType<typeof memoryOf>>[] = [];
  await test.step('the third day over again, on foot through much of the place, two times round', async () => {
    for (const nth of [1, 2]) {
      let [ways, mean, worst] = [0, 0, 0];
      // Not through the east, where two dozen of them stand in one street.
      for (const to of [{ x: 150, z: -300 }, { x: -200, z: -100 }, { x: -200, z: 200 }, { x: 100, z: 300 }]) {
        await fit(page);
        const went = await go(page, { ...to, near: 12, most: 500 });
        expect(went.ok, `${JSON.stringify(to)}: ${JSON.stringify(went)}`).toBe(true);
        [ways, mean, worst] = [ways + 1, mean + went.mean, Math.max(worst, went.worst)];
      }
      await fit(page);
      await there(page, HALL);
      rounds.push(await memoryOf(page));
      console.log(`round ${nth}: a frame ${(mean / ways).toFixed(1)} ms without the picture, the worst ${worst.toFixed(0)} ms; ${JSON.stringify(rounds.at(-1))}`);
      expect(mean / ways).toBeLessThan(FRAME);
    }
  });
  const frame = await frameOf(page);
  const [once, twice] = rounds as [(typeof rounds)[number], (typeof rounds)[number]];
  console.log(`after the first hour ${JSON.stringify(first)}; after three days, a death and twice round the place ${JSON.stringify({ ...twice, frame })}`);
  // More of the place has been seen than in the first hour, so there is more to remember, within limits.
  expect(twice.geometries).toBeLessThan(first.geometries * 1.5 + 20);
  expect(twice.textures).toBeLessThan(first.textures * 1.5 + 10);
  expect(twice.heap).toBeLessThan(first.heap * 1.4 + 20);
  // What was seen before costs nothing more.
  expect(twice.geometries - once.geometries).toBeLessThan(15);
  expect(twice.textures - once.textures).toBeLessThan(5);
  expect(twice.heap - once.heap).toBeLessThan(6);
  expect(Math.max(first.frame, frame)).toBeLessThan(FRAME);

  expect(await boltDoor(page)).toMatchObject({ open: false, locked: true });
  await sleepsWell(page);
  expect(1 + Math.floor((await minute(page)) / 1440)).toBe(4);

  await test.step('out as a file, into another browser, and on with the same things in the same places', async () => {
    await there(page, HALL);
    const now = async (p: Page) => ({ carried: await carried(p), piles: await p.evaluate(() => window.__debug?.things()?.piles ?? []), at: await p.evaluate(() => window.__debug?.person()), body: (await days(p))?.body, minute: await minute(p), door: await p.evaluate((h) => window.__debug?.doors().find((o) => o.name === `${h}:out:0`), HOME), dead: await p.evaluate(() => window.__debug?.fight()?.dead) });
    const before = await now(page);
    expect(before.piles.some((s) => s.id === 'tin-beans' && s.n === 7)).toBe(true);
    await page.setViewportSize(LARGE);
    await tap(page, S.backToTitle);
    await tap(page, S.saves);
    const weighs = await weightOf(page);
    console.log(`the save ${weighs.save} KB, its place ${weighs.place} KB, its morning ${weighs.morning} KB: ${weighs.parts.filter(([, kb]) => kb >= 0.5).map(([name, kb]) => `${name} ${kb}`).join(', ')}`);
    expect(weighs.save).toBeLessThan(600);
    await tap(page, S.export);
    const downloading = page.waitForEvent('download');
    await tap(page, S.download);
    const bytes = await readFile(await (await downloading).path());
    console.log(`as a file ${(bytes.length / 1024).toFixed(0)} KB`);
    expect(bytes.length).toBeLessThan(400 * 1024);
    const [own] = await keptIn(page);

    const context = await browser.newContext({ viewport: { width: 640, height: 480 }, hasTouch: true });
    const other = await context.newPage();
    other.setDefaultTimeout(60_000);
    const wrongThere = listen(other);
    await withHands(other);
    await other.goto('/?debug=1');
    await other.locator('input[type=file]').setInputFiles({ name: 'a.moshi', mimeType: 'application/octet-stream', buffer: bytes });
    await expect(other.getByText(S.imported)).toBeVisible();
    const [brought] = await keptIn(other);
    expect({ ...brought?.save, backup: null }).toEqual({ ...own?.save, backup: null });
    await tap(other, S.continue);
    await isPlaying(other);
    await other.setViewportSize(STAMP);
    const after = await now(other);
    expect(after.carried).toEqual(before.carried);
    expect(after.piles).toEqual(before.piles);
    expect(after.door).toEqual(before.door);
    expect(after.dead).toBe(before.dead);
    expect(after.at?.inside).toEqual(before.at?.inside);
    expect(Math.hypot((after.at?.x ?? 1e9) - (before.at?.x ?? 0), (after.at?.z ?? 1e9) - (before.at?.z ?? 0))).toBeLessThan(0.5);
    expect(after.minute - before.minute).toBeLessThan(5);
    // The rope and the ladder still hang where they were left, and the car stands where it hit the wall.
    expect(brought?.save.climbing.rigs.map((r) => r.kind)).toEqual(['rope', 'ladder']);
    expect(brought?.save.vehicles.changed[car]?.at).toBeDefined();
    // It goes on.
    await there(other, PORCH);
    expect(wrongThere).toEqual([]);
    await context.close();
  });
  expect(wrong).toEqual([]);
});

/** Milliseconds of script in a frame, worked out and handed over. The quickest of a few looks: what another program on the same machine takes is not the game's. */
async function frameOf(page: Page): Promise<number> {
  const took: number[] = [];
  for (let i = 0; i < 8; i++) {
    // The painter has to have finished, or his time is counted too.
    await page.waitForTimeout(150);
    took.push((await page.evaluate(() => window.__debug?.measure(2))) ?? Infinity);
  }
  return Math.round(Math.min(...took) * 100) / 100;
}

/** The train that stands nearest to the middle of Digbeth: where one stands on its platform, and in the cab that has rails before it. */
const [PLATFORM, CAB, STREET] = [{ x: -5.13, z: 271.5, level: 1 }, { x: -29.52, z: 251.83, level: 1 }, { x: 33.18, z: 278.11, level: 0 }] as const;

test('digbeth: from the street into a train, away in it, the game left and opened again, and back to the platform', async ({ page }) => {
  test.setTimeout(900_000);
  const wrong = listen(page);
  await begin(page, 'digbeth');
  await there(page, { ...PLATFORM, most: 600 });
  await there(page, { ...CAB, near: 0.3 });
  const train = () => page.evaluate(() => window.__debug?.train() ?? null);
  const at = () => page.evaluate(() => window.__debug?.person() ?? null);
  /** The lever by a finger, and what came of it. */
  const pulls = async (name: string): Promise<void> => {
    await byTouch(page, () => page.locator('.using').getByRole('button', { name }).tap());
  };
  const from = await at();
  await page.evaluate(() => window.__debug?.lay('apple', 2));
  await pulls(V.trainStart);
  const went = await page.evaluate(() => {
    const d = window.__debug;
    const hands = window.__hands;
    const began = hands?.until(() => d?.train()?.moving != null, 30);
    const { left = 0, id = '' } = d?.train()?.moving ?? {};
    let fastest = 0;
    const ended = hands?.until(() => {
      fastest = Math.max(fastest, d?.train()?.moving?.speed ?? 0);
      return d?.train()?.moving === null;
    }, 300);
    return { began, ended, left, id, fastest, kept: d?.train()?.kept ?? {}, piles: d?.things()?.piles ?? [], at: d?.person() };
  });
  expect(went).toMatchObject({ began: true, ended: true });
  expect(went.left).toBeGreaterThan(100);
  expect(went.fastest).toBeGreaterThan(5);
  // They went along, and so did what they had laid down.
  expect(Math.hypot((went.at?.x ?? 0) - (from?.x ?? 0), (went.at?.z ?? 0) - (from?.z ?? 0))).toBeGreaterThan(100);
  const [pile] = went.piles.filter((s) => s.id === 'apple');
  expect(Math.hypot((pile?.x ?? 1e9) - (went.at?.x ?? 0), (pile?.z ?? 1e9) - (went.at?.z ?? 0))).toBeLessThan(1.5);
  console.log(`${went.left.toFixed(0)} m by train, ${went.fastest.toFixed(1)} m/s at the most`);

  // Out to the title and in again: train, person and apples are where they were.
  await page.setViewportSize(LARGE);
  await tap(page, S.backToTitle);
  await tap(page, S.continue);
  await isPlaying(page);
  await page.setViewportSize(STAMP);
  const again = await at();
  expect(Math.hypot((again?.x ?? 1e9) - (went.at?.x ?? 0), (again?.z ?? 1e9) - (went.at?.z ?? 0))).toBeLessThan(0.3);
  expect(again?.level).toBe(1);
  expect((await train())?.kept).toEqual(went.kept);
  expect((await page.evaluate(() => window.__debug?.things()?.piles ?? [])).filter((s) => s.id === 'apple')).toEqual([pile]);

  // Back, from the cab at its other end, and halted where it came from: at buffers in the open there is no other way off.
  const cab = await page.evaluate(([beyond, half]) => {
    const d = window.__debug;
    const own = d?.person();
    if (!d || !own) return null;
    const doors = d.doors().filter((o) => o.kind === 'carriage').map((o) => ({ ...o, car: o.name.split(':').at(-2) }));
    const far = (o: { x: number; z: number }): number => Math.hypot(o.x - own.x, o.z - own.z);
    const [last] = doors.toSorted((p, q) => far(q) - far(p));
    const [first] = doors.filter((o) => o.car === last?.car).toSorted((p, q) => far(p) - far(q));
    if (!last || !first) return null;
    const long = Math.hypot(last.x - first.x, last.z - first.z);
    const [ux, uz] = [(last.x - first.x) / long, (last.z - first.z) / long];
    // The middle of the car is on the side of its doors where they stand.
    const side = Math.sign((own.x - first.x) * -uz + (own.z - first.z) * ux);
    return { x: last.x + ux * beyond - uz * half * side, z: last.z + uz * beyond + ux * half * side };
  }, [CAR.cab + 0.4 - (CAR.doors.at(-1) ?? 0), CAR.half] as const);
  if (!cab) throw new Error('no other cab');
  await there(page, { ...cab, level: 1, near: 0.3 });
  await pulls(V.trainStart);
  const back = await page.evaluate(([x, z]) => {
    const d = window.__debug;
    const hands = window.__hands;
    const began = hands?.until(() => d?.train()?.moving != null, 30);
    const far = (): number => Math.hypot((d?.person()?.x ?? 1e9) - x, (d?.person()?.z ?? 1e9) - z);
    // It rolls on for a while once the lever is let go of.
    const near = hands?.until(() => far() < 45, 300, 0.1);
    return { began, near, offers: d?.train()?.offers };
  }, [PLATFORM.x, PLATFORM.z] as const);
  expect(back).toMatchObject({ began: true, near: true, offers: ['train-stop'] });
  await pulls(V.trainStop);
  expect(await page.evaluate(() => window.__hands?.until(() => window.__debug?.train()?.moving === null, 60))).toBe(true);
  await there(page, { ...STREET, near: 3, most: 600 });
  expect(wrong).toEqual([]);
});
