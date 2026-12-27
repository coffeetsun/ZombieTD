import { expect, test } from '@playwright/test';
import type { ThingId } from '../../src/content/things.ts';

/**
 * A morning in Levittown, two hours after it began: out of the house with a bat, one of them put down in the street, a
 * second that comes, away from it and into the house, the door shut behind, and a wound cleaned and bound.
 */
const HOUSE = '13c3ebfc-9deb-4399-9195-47b38b7fa1ad';

test('levittown: out with a bat, one put down, a second comes, back into the house, the door shut, and a wound treated', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 480, height: 320 });
  await page.goto('/?shot=1&debug=1&ui=0&quality=low&place=levittown&after=2');
  await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
  const told = await page.evaluate(
    ([house, bat, bandage, cleans]) => {
      const debug = window.__debug;
      if (!debug) throw new Error('no debug');
      const go = (seconds: number, done: () => boolean, step = 0.5): number => {
        let time = 0;
        for (; time < seconds && !done(); time += step) debug.walkOn(step);
        return time;
      };
      const far = (a: { x: number; z: number }, b: { x: number; z: number } | null): number => Math.hypot(a.x - (b?.x ?? 0), a.z - (b?.z ?? 0));
      if (!debug.enter(house, 0)) throw new Error('no house');
      debug.give('rucksack', 1);
      debug.give(bandage, 1);
      debug.give(cleans, 1);
      debug.hold(bat);
      const own = debug.inside()?.building ?? -1;
      const within = debug.person();
      const front = debug.doors().filter((d) => d.name.includes(':out:')).sort((a, b) => far(a, within) - far(b, within))[0];
      if (!front || !within) throw new Error('no door');
      // Out by the front door, a few metres on.
      const [dx, dz] = [front.x - within.x, front.z - within.z];
      const way = Math.hypot(dx, dz);
      const street = { x: front.x + (dx / way) * 7, z: front.z + (dz / way) * 7 };
      debug.walkTo(street.x, street.z);
      debug.walkOn(0.2);
      go(60, () => debug.path() === null && !debug.person()?.inside);
      const out = debug.person();

      // One comes, and they go for it.
      debug.foes(1, 6);
      debug.attack();
      const reached = go(20, () => debug.fight()?.doing === 'blow', 0.1);
      debug.fightOut(60);
      const first = { ...debug.fight(), stamina: debug.days()?.body.stamina ?? 0 };

      // A second is there: this time they go home, and it comes after them.
      debug.foes(1, 6);
      debug.walkInto(house, 0, within.x, within.z);
      debug.walkOn(0.2);
      const home = go(60, () => debug.person()?.inside?.building === own && far(front, debug.person()) > 0.7, 0.1);
      const hunting = debug.outbreak()?.near.hunting ?? 0;
      const was = debug.doors().find((d) => d.name === front.name)?.open;
      if (was) debug.turnDoor();
      debug.walkOn(0.3);
      const shut = debug.doors().find((d) => d.name === front.name)?.open;
      debug.walkOn(15);
      const indoors = debug.bodies().filter((b) => b.building === own && b.floor === 0).length;
      const beaten = debug.outbreak()?.reaching ?? 0;

      // What it cost, or what somebody else would have got of it.
      const got = debug.fight()?.wounds.length ?? 0;
      const open = (): number => (debug.fight()?.wounds ?? []).findIndex((w) => w.kind !== 'bruise');
      if (open() < 0) debug.wound('cut', 'arm-left', 0.4);
      const which = open();
      debug.treat(which, 'clean');
      const cleaned = go(30, () => debug.days()?.doing === null, 0.5);
      debug.treat(which, 'bind');
      const bound = go(30, () => debug.days()?.doing === null, 0.5);
      return { own, out, reached, first, home, hunting, was, shut, indoors, beaten, got, cleaned, bound, wound: debug.fight()?.wounds[which], skills: debug.fight()?.skills, health: debug.days()?.body.health };
    },
    [HOUSE, 'baseball-bat', 'bandage-roll', 'disinfectant'] as const satisfies readonly [string, ThingId, ThingId, ThingId],
  );
  console.log(`struck after ${told.reached.toFixed(1)} s, breath left ${told.first.stamina.toFixed(2)}, home after ${told.home.toFixed(1)} s, wounds of the fight ${told.got}, health ${told.health?.toFixed(2)}`);
  expect(told.out?.inside).toBeUndefined();
  expect(told.first.dead).toBe(1);
  expect(told.first.target).toBeNull();
  expect(told.first.hand).toBe('baseball-bat');
  expect(told.hunting).toBeGreaterThan(0);
  expect([told.was, told.shut]).toEqual([true, false]);
  expect(told.indoors).toBe(0);
  expect(told.wound?.clean).not.toBeNull();
  expect(told.wound?.bound?.with).toBe('bandage');
  expect(told.skills?.blunt).toBeGreaterThan(0);
  expect(told.skills?.treat).toBeGreaterThan(0);
});
