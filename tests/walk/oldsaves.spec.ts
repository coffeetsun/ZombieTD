import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { createSqueezer } from '../../src/game/squeeze.ts';
import { toFile } from '../../src/sim/save/file.ts';
import { parseSave } from '../../src/sim/save/migrate.ts';
import { SAVE_VERSION, type Save } from '../../src/sim/save/shape.ts';
import { tap } from '../pictures/map.ts';
import { withHands } from './hands.ts';
import { keptIn, listen } from './stored.ts';

/** Saves as games of older versions wrote them: each is brought in as a file, stepped into, walked in and written again. 13 to 14 changed nothing, so the one of 14 is that of 13 with another number. */
const OLD: readonly (readonly [version: number, file: string])[] = [
  [8, 'v8-levittown'],
  [9, 'v9-lalibela'],
  [10, 'v10-lalibela'],
  [11, 'v11-lalibela'],
  [12, 'v12-lalibela'],
  [13, 'v13-lalibela'],
  [14, 'v13-lalibela'],
  [15, 'v15-lalibela'],
  [16, 'v16-lalibela'],
];

/** Everything that somebody has with them, as names and numbers. */
const listOf = ({ hands, pockets, back, shoulder, hand, held }: Save['carry']): string[] => [...hands, ...pockets, ...[back, shoulder, hand].flatMap((b) => (b ? [b, ...(b.in ?? [])] : [])), ...(held ? [held] : [])].map((s) => `${s.id} ${s.n}`).sort();

for (const [version, file] of OLD) {
  test(`a save of version ${version} opens, is walked in, and is written as one of version ${SAVE_VERSION}`, async ({ page }) => {
    test.setTimeout(300_000);
    page.setDefaultTimeout(60_000);
    const raw = { ...(JSON.parse(gunzipSync(readFileSync(new URL(`../unit/sim/save/fixtures/${file}.json.gz`, import.meta.url))).toString()) as Save), version };
    const read = parseSave(raw);
    if (!read.ok || !read.value.place) throw new Error('the fixture cannot be read');
    const old = read.value;
    const wrong = listen(page);
    await withHands(page);
    await page.setViewportSize({ width: 640, height: 480 });
    await page.goto('/?debug=1');
    await page.locator('input[type=file]').setInputFiles({ name: 'old.moshi', mimeType: 'application/octet-stream', buffer: Buffer.from(await toFile(raw, createSqueezer())) });
    await expect(page.getByText(S.imported)).toBeVisible();
    await tap(page, S.continue);
    await expect.poll(() => page.evaluate(() => (window.__debug?.person() ?? null) !== null), { timeout: 120_000 }).toBe(true);

    const state = () => page.evaluate(() => ({ at: window.__debug?.person(), carry: window.__debug?.things()?.carry, piles: window.__debug?.things()?.piles ?? [], building: window.__debug?.inside()?.building ?? null, minute: window.__debug?.days()?.minute ?? 0, dead: window.__debug?.fight()?.dead ?? 0, rigs: window.__debug?.climb()?.rigs ?? [] }));
    const opened = await state();
    // On the floor, in the building and on the spot that it says, unless something stands there by now.
    expect(opened.building).toBe(old.place?.buildings.findIndex((b) => b.id === old.player.building));
    expect(opened.at?.inside?.floor).toBe(old.player.floor);
    expect(Math.hypot((opened.at?.x ?? 1e9) - old.player.x, (opened.at?.z ?? 1e9) - old.player.z)).toBeLessThan(0.6);
    expect(listOf(opened.carry as Save['carry'])).toEqual(listOf(old.carry));
    const own = `${old.player.building}:${old.player.floor}`;
    expect(opened.piles.map((s) => `${s.id} ${s.n} ${s.x} ${s.z}`)).toEqual((old.lying[own] ?? []).map((s) => `${s.id} ${s.n} ${s.x} ${s.z}`));
    expect(opened.minute - ((old.clock.day - 1) * 1440 + old.clock.minute)).toBeLessThan(10);
    expect(opened.dead).toBe(old.outbreak.dead.length);
    expect(opened.rigs).toHaveLength(old.climbing.rigs.length);

    // A few steps through the room, and something put down there.
    const walked = await page.evaluate(() => {
      const d = window.__debug;
      const from = d?.person();
      const hands = window.__hands;
      if (!d || !from?.inside || !hands) return null;
      d.setBody({ health: 1, stamina: 1, winded: false });
      let far = 0;
      const { building, floor } = from.inside;
      const all = [...d.holders()].slice(0, 8);
      for (const { x, z } of all) {
        // Those of 13 to 15 stand on the very threshold of a door that is shut and locked, where nobody can be who plays: one step, and they are locked out with a crowbar in their hand.
        for (let i = 0; i < 40 && !d.person()?.inside; i++) {
          d.walkInto(building, floor, x, z);
          hands.until(() => d.person()?.inside?.floor === floor || d.lock().lock !== null, 20);
          if (d.lock().lock) d.atLock(d.lock().offers[0]?.how ?? '');
          hands.until(() => !d.days()?.doing, 30);
        }
        d.look(x, z);
        hands.until(() => d.things()?.open !== null, 20);
        const at = d.person();
        far = Math.max(far, Math.hypot((at?.x ?? 0) - from.x, (at?.z ?? 0) - from.z));
        if (far > 1.5) break;
      }
      d.lay('candle', 3);
      return { far, open: d.things()?.open ?? null };
    });
    expect(walked?.far, JSON.stringify(walked)).toBeGreaterThan(0.8);
    // What they looked into lies over the buttons.
    await page.keyboard.press('Escape');
    const left = await state();
    await tap(page, S.backToTitle);
    await expect(page.getByRole('button', { name: S.continue, exact: true })).toBeVisible();

    const [written] = await keptIn(page);
    if (!written) throw new Error('nothing is kept');
    const { save } = written;
    expect(save.version).toBe(SAVE_VERSION);
    expect(parseSave({ ...save, place: old.place }).ok).toBe(true);
    expect(save.player.building).toBe(left.at?.inside ? old.place?.buildings[left.at.inside.building]?.id : null);
    expect(Math.hypot(save.player.x - (left.at?.x ?? 1e9), save.player.z - (left.at?.z ?? 1e9))).toBeLessThan(0.3);
    expect(listOf(save.carry)).toEqual(listOf(old.carry));
    // What lay anywhere lies there still, and the candles beside it.
    for (const [place, piles] of Object.entries(old.lying)) expect(save.lying[place], place).toEqual(expect.arrayContaining(piles.map((s) => expect.objectContaining({ id: s.id, n: s.n, x: s.x, z: s.z }))));
    expect(save.lying[own]?.some((s) => s.id === 'candle' && s.n === 3)).toBe(true);
    for (const [name, floor] of Object.entries(old.floors)) expect(save.floors[name], name).toEqual(floor);
    expect(save).toMatchObject({ doorsRule: old.doorsRule, thingsRule: old.thingsRule, person: old.person, seed: old.seed, unlocked: old.unlocked });

    // And once more, from what was written.
    await tap(page, S.continue);
    await expect.poll(() => page.evaluate(() => (window.__debug?.person() ?? null) !== null), { timeout: 120_000 }).toBe(true);
    const again = await state();
    expect(again.at?.inside).toEqual(left.at?.inside);
    expect(again.piles.some((s) => s.id === 'candle' && s.n === 3)).toBe(true);
    expect(wrong).toEqual([]);
  });
}
