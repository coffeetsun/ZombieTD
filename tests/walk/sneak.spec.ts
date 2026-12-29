import { expect, test } from '@playwright/test';

/**
 * Two hours after it began, in Sapporo: out of a flat, a noise down the street, those who hear it drawn there, round
 * them on bent knees, into a shop, and its door shut behind. All by the real ways, and hardly anybody sees them.
 */
const FLAT = { building: 7, floor: 2 };
const SHOP = 46;
/** Right before its door, and round the ones that did not hear the noise. */
const [BEFORE, ROUND] = [{ x: -64, z: -205 }, [[-30, -165], [-21, -186], [-30, -208]]] as const;
const NOISE = { x: -58, z: -92 };

test('out of a flat, past a crowd that a noise has drawn away, into a shop, and the door shut behind', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 480, height: 320 });
  await page.goto('/?shot=1&debug=1&ui=0&quality=low&place=sapporo-station&after=2');
  await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
  const told = await page.evaluate(
    ([flat, shop, noise, before, round]) => {
      const debug = window.__debug;
      if (!debug) throw new Error('no debug');
      const near = (r: number): number => debug.bodies().filter((b) => b.floor === null && Math.hypot(b.x - noise.x, b.z - noise.z) < r).length;
      const go = (seconds: number, done: () => boolean, each: () => void = () => undefined): number => {
        let time = 0;
        for (; time < seconds && !done(); time++) {
          debug.walkOn(1);
          each();
        }
        return time;
      };
      if (!debug.enter(flat.building, flat.floor)) throw new Error('no flat');
      const home = debug.person();
      // Down the stairs, and on bent knees out to the street: upright somebody would see them step out.
      debug.walkTo(-45, -148);
      debug.walkOn(1);
      const out = go(200, () => debug.path() === null, () => debug.crouch(debug.person()?.inside?.floor === 0 || !debug.person()?.inside));
      const [quiet, around] = [debug.outbreak(), near(14)];
      debug.noiseAt('glass', noise.x, noise.z);
      debug.walkOn(1);
      const drawn = debug.outbreak()?.near.drawn ?? 0;
      // While they still gather there. Later some have looked about and come back this way.
      go(45, () => false);
      const gathered = near(14);
      let [hunted, closest] = [0, Infinity];
      const watch = (): void => {
        const [me, now] = [debug.person(), debug.outbreak()];
        hunted = Math.max(hunted, now?.near.hunting ?? 0);
        // Once seen there is no use in being slow.
        if (hunted > 0) debug.crouch(false);
        for (const b of debug.bodies()) if (me && !me.inside && b.floor === null) closest = Math.min(closest, Math.hypot(b.x - me.x, b.z - me.z));
      };
      let way = 0;
      for (const [x, z] of [...round, [before.x, before.z] as const]) {
        debug.walkTo(x, z);
        debug.walkOn(1);
        way += go(120, () => debug.path() === null, watch);
      }
      // Through the door, and a step on.
      const door = debug.doors().filter((d) => d.name.includes(':out:')).sort((p, q) => Math.hypot(p.x - before.x, p.z - before.z) - Math.hypot(q.x - before.x, q.z - before.z))[0];
      if (!door) throw new Error('no door');
      // Nobody had opened that shop yet when it began. Somebody with its key would: how a lock is opened is in `locks.spec.ts`.
      debug.unlock();
      debug.walkInto(shop, 0, door.x + (door.x - before.x) * 0.9, door.z + (door.z - before.z) * 0.9);
      debug.walkOn(1);
      way += go(30, () => debug.person()?.inside?.building === shop && debug.path() === null, watch);
      const me = debug.person();
      // The door they came by stands open behind them.
      const street = debug.doors().filter((d) => d.name.includes(':out:')).sort((a, b) => Math.hypot(a.x - (me?.x ?? 0), a.z - (me?.z ?? 0)) - Math.hypot(b.x - (me?.x ?? 0), b.z - (me?.z ?? 0)))[0];
      const was = street?.open;
      debug.turnDoor();
      debug.walkOn(1);
      // Whoever came after them stands before it now.
      debug.walkOn(20);
      const within = debug.bodies().filter((b) => b.building === shop && b.floor === 0).length;
      return { home, out, me, quiet, around, drawn, gathered, hunted, closest, way, before: was, within, after: debug.doors().find((d) => d.name === street?.name)?.open, street };
    },
    [FLAT, SHOP, NOISE, BEFORE, ROUND] as const,
  );
  console.log(`${told.drawn} heard it, ${told.gathered} came, ${told.hunted} saw them, the nearest ${told.closest.toFixed(1)} m off, and the way took ${told.way} s`);
  expect(told.home?.inside?.floor).toBe(FLAT.floor);
  expect(told.drawn).toBeGreaterThan(8);
  expect(told.gathered).toBeGreaterThan(told.around + 5);
  expect(told.me?.inside?.building).toBe(SHOP);
  // One that wanders may come so near that it sees them all the same, and a few more once they get up and hurry. Of a hundred it is not ten.
  expect(told.hunted).toBeLessThan(told.drawn / 10);
  expect([told.before, told.after]).toEqual([true, false]);
  expect(told.within).toBe(0);
});
