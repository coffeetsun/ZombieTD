import { expect, test } from 'vitest';
import { createSqueezer } from '../../../../src/game/squeeze.ts';
import { toFile } from '../../../../src/sim/save/file.ts';
import { newSave } from '../../../../src/sim/save/shape.ts';
import { morningOf } from '../../../../src/sim/save/morning.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { createRng } from '../../../../src/core/rng.ts';
import { THING_IDS, type ThingId } from '../../../../src/content/things.ts';
import { type Container, containersIn } from '../../../../src/sim/things/contents.ts';
import { createStuff } from '../../../../src/sim/things/stuff.ts';
import { frameIn } from '../../../helpers/city.ts';
import { furnishedIn } from '../../../helpers/furnished.ts';
import { placeOf } from '../../../helpers/places.ts';

test('a save with 5,000 opened cupboards and 2,000 piles put down is a few hundred kilobytes larger, and comes back the same', async () => {
  // The cupboards of six houses, over and over under the names of other houses: what is in them goes by that.
  const { buildings } = placeOf('levittown');
  const houses = buildings.flatMap((b, i) => (b.kind === 'house' && frameIn('levittown', i) ? [i] : [])).slice(0, 6).map((i) => {
    const { plan, frame, placed } = furnishedIn('levittown', i, 0) as NonNullable<ReturnType<typeof furnishedIn>>;
    return containersIn(plan, frame, 1, placed);
  });
  const floors: { place: string; list: Container[] }[] = [];
  for (let count = 0; count < 5000;) {
    const place = `${buildings[floors.length % buildings.length]?.id}:${Math.floor(floors.length / buildings.length)}`;
    const list = (houses[floors.length % houses.length] as Container[]).slice(0, 5000 - count).map((c) => ({ ...c, place }));
    count += list.length;
    floors.push({ place, list });
  }
  const stuff = createStuff(1);
  const rng = createRng(5);
  for (const c of floors.flatMap((f) => f.list)) {
    const there = stuff.open(c);
    const [luck, what] = [rng.next(), rng.next()];
    // Of ten, three are left as they were, three are emptied, and of four the best is taken and something else put in.
    if (luck < 0.3) continue;
    if (luck < 0.6) stuff.set(c, []);
    else stuff.set(c, [...there.slice(1), ...(luck > 0.9 ? [{ id: THING_IDS[Math.floor(what * THING_IDS.length)] as ThingId, n: 1 }] : [])]);
  }
  // In heaps, as somebody does who makes a store of one house after another.
  for (let i = 0; i < 2000; i++) stuff.lay(floors[Math.floor(i / 50) % floors.length]?.place as string, { x: rng.next() * 400, z: rng.next() * 400 }, { id: THING_IDS[(i * 7) % THING_IDS.length] as ThingId, n: 1 + (i % 3) });
  const before = { ...newSave('a', 'a', 1), place: placeOf('levittown') };
  const after = { ...before, ...stuff.kept() };
  expect(Object.values(after.opened).reduce((n, o) => n + Object.keys(o).length, 0)).toBe(5000);
  expect(Object.values(after.lying).reduce((n, o) => n + o.length, 0)).toBeGreaterThanOrEqual(2000);
  const inStorage = JSON.stringify(after).length - JSON.stringify(before).length;
  const squeezer = createSqueezer();
  const [small, large] = [await toFile(before, squeezer), await toFile(after, squeezer)].map((f) => f.byteLength) as [number, number];
  process.stdout.write(`5,000 opened and 2,000 put down: ${Math.round(inStorage / 1024)} KB more in storage, ${Math.round((large - small) / 1024)} KB more as a file of ${Math.round(large / 1024)} KB\n`);
  expect(inStorage).toBeLessThan(500_000);
  expect(large - small).toBeLessThan(150_000);
  // The morning beside it: everything but the place and the floors, once more.
  const morning = morningOf(after);
  const withMorning = (await toFile(after, squeezer, morning)).byteLength;
  process.stdout.write(`the morning beside it: ${Math.round(JSON.stringify(morning).length / 1024)} KB in storage, ${Math.round((withMorning - large) / 1024)} KB more as a file; beside a fresh game ${Math.round(JSON.stringify(morningOf(before)).length / 102.4) / 10} KB\n`);
  expect(JSON.stringify(morning).length).toBeLessThan(inStorage + 10_000);
  expect(withMorning - large).toBeLessThan(150_000);
  const back = parseSave(JSON.parse(JSON.stringify(after)));
  if (!back.ok) throw new Error(back.error);
  const again = createStuff(1, { opened: back.value.opened, lying: back.value.lying });
  for (const c of floors.slice(0, 20).flatMap((f) => f.list)) {
    expect(again.isOpen(c)).toBe(true);
    expect(again.open(c)).toEqual(stuff.open(c));
  }
});
