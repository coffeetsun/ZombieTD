import { chromium, type Page } from '@playwright/test';
import { THING_IDS } from '../src/content/things.ts';
import { area } from '../src/core/poly.ts';
import { rad } from '../src/render/orbit.ts';
import type { Quality } from '../src/render/quality.ts';
import { runAll } from '../src/core/steps.ts';
import { outbreakSteps } from '../src/game/outbreak.ts';
import { floorsOf } from '../src/sim/outbreak/gather.ts';
import { cityOf, frameIn } from '../tests/helpers/city.ts';
import { type Landmark, RECORDED } from '../tests/helpers/landmarks.ts';
import { placeOf } from '../tests/helpers/places.ts';
import { onPlatform, stationsOf } from '../tests/helpers/boarding.ts';
import { metroOf } from '../src/sim/building/metro.ts';
import { trainsAt } from '../src/sim/city/trains.ts';

/**
 * What the picture costs where a place is fullest, in the largest insides, and four hours after it began where the
 * turned stand closest, in a street and in a hall:
 * `node scripts/budget.ts [landmarks, by commas] [medium,low,high] [address of a preview] [turned|night|stations|driving]`:
 * with `driving` only a car at speed through the street where the turned stand closest, with the time of single frames; with `stations` only platforms with their trains; with the other two only the views with the turned, and with a fight among them, or only those at night without power and with a torch, on the sixth day.
 * Ask for one level at a time when the script time matters: they are measured beside each other, and paint on the same processor. What is over is told by triangles and calls.
 * Start `npm run preview` first. The budget is 400,000 triangles, 150 calls, 4 ms of script and 64 MB of textures at
 * High, and half of the first two at Medium.
 */
const [names = '', levels = 'medium,low,high', server = 'http://localhost:4173', only = ''] = process.argv.slice(2);
const wanted = names === '' ? [...RECORDED] : RECORDED.filter((l) => names.split(',').includes(l));
const BUDGET = { high: [400_000, 150], medium: [200_000, 75], low: [200_000, 75] } as const;

/** The spot in the streets with the most wall around it. */
function densest(name: Landmark): { x: number; z: number } {
  const place = placeOf(name);
  const all = place.buildings.map((b) => ({ x: b.rings[0]?.[0] ?? 0, z: b.rings[0]?.[1] ?? 0, worth: Math.sqrt(Math.abs(area(b.rings[0] ?? []))) * Math.min(12, b.floors.length) + 20 }));
  let best = { x: 0, z: 0, worth: -1 };
  for (const s of place.streets) for (let i = 0; i < s.pts.length; i += 2) {
    const [x, z] = [s.pts[i] as number, s.pts[i + 1] as number];
    if (Math.hypot(x, z) > place.radius * 0.8 || s.cls === 'rail') continue;
    const worth = all.reduce((sum, b) => (Math.hypot(b.x - x, b.z - z) < 90 ? sum + b.worth : sum), 0);
    if (worth > best.worth) best = { x, z, worth };
  }
  return best;
}

/** The largest floors, one of each kind of building at most: the ground floor, and the one above it of what is not a hall. */
function largest(name: Landmark, most: number): { building: number; floor: number; what: string }[] {
  const all = placeOf(name).buildings.map((b, building) => ({ b, building, size: Math.abs(area(b.rings[0] ?? [])) })).sort((x, y) => y.size - x.size);
  const seen = new Set<string>();
  const out: { building: number; floor: number; what: string }[] = [];
  for (const { b, building, size } of all) {
    if (out.length >= most) break;
    if (seen.has(b.kind)) continue;
    const storeys = frameIn(name, building)?.storeys ?? [];
    if (storeys.length === 0) continue;
    seen.add(b.kind);
    const floor = storeys.some((s) => s.floor === 1) && (b.kind === 'flats' || b.kind === 'office' || b.kind === 'hotel' || b.kind === 'hospital') ? 1 : 0;
    out.push({ building, floor, what: `${b.kind} ${building}, floor ${floor}, ${Math.round(size)} m²` });
  }
  return out;
}

/** The platform whose trains are the most cars, and one below ground. */
function platforms(name: Landmark): { address: string; what: string }[] {
  const { place, boarding, insides } = stationsOf(name);
  const out: { address: string; what: string }[] = [];
  const all = trainsAt(place, boarding);
  const [first] = boarding.platforms.map((p) => ({ p, cars: all.reduce((n, t) => n + t.cars.filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < 100).length, 0) })).sort((a, b) => b.cars - a.cars);
  const spot = first && onPlatform({ place, boarding, insides }, first.p, 0.5);
  if (first && spot) out.push({ address: `deck=1&x=${spot.x}&z=${spot.z}`, what: `platform ${first.p.id}, ${first.cars} cars within 100 m` });
  const below = place.buildings.findIndex((_, i) => metroOf(place, i) !== null);
  const metro = below < 0 ? null : metroOf(place, below);
  if (metro) out.push({ address: `building=${below}&floor=${metro.floor}&x=${metro.x}&z=${metro.z}`, what: `the platform below building ${below}` });
  return out;
}

const AFTER = 4;
const crowds = new Map<Landmark, ReturnType<typeof crowded>>();
const full0 = (name: Landmark): ReturnType<typeof crowded> => {
  const had = crowds.get(name) ?? crowded(name);
  crowds.set(name, had);
  return had;
};
/** The straight stretch of a road that goes past there, and which way it goes. */
function roadBy(name: Landmark, { street }: { street: { x: number; z: number } }): { x: number; z: number; turn: number; long: number } | null {
  let best: { x: number; z: number; turn: number; long: number; worth: number } | null = null;
  for (const s of placeOf(name).streets) for (let i = 0; i + 3 < s.pts.length; i += 2) {
    if (s.cls !== 'main' && s.cls !== 'street') continue;
    const [ax, az, bx, bz] = s.pts.slice(i, i + 4) as [number, number, number, number];
    const long = Math.hypot(bx - ax, bz - az);
    const off = Math.hypot((ax + bx) / 2 - street.x, (az + bz) / 2 - street.z);
    const worth = Math.min(long, 120) - off * 0.5;
    if (long < 30 || (best && worth <= best.worth)) continue;
    best = { x: ax + ((bx - ax) * 3) / long, z: az + ((bz - az) * 3) / long, turn: Math.atan2(bz - az, bx - ax), long, worth };
  }
  return best;
}
/** Where most of the turned are after some hours: the stretch of street with the most around it, and the floors of the building that holds the most. */
function crowded(name: Landmark): { street: { x: number; z: number }; halls: { building: number; floor: number }[] } {
  const place = placeOf(name);
  cityOf(name);
  const now = runAll(outbreakSteps(place, 1, { day: 1, minute: 540 + AFTER * 60 }, 540));
  const houses = place.buildings.length;
  const all = now.streets.stretches.map((s, i) => ({ x: s.x, z: s.z, n: now.turned[houses + i] as number }));
  const street = all.map((a) => ({ ...a, about: all.reduce((sum, b) => (Math.hypot(a.x - b.x, a.z - b.z) < 45 ? sum + b.n : sum), 0) })).sort((a, b) => b.about - a.about)[0] ?? { x: 0, z: 0 };
  const halls = place.buildings.flatMap((b, building) => (b.kind === 'mall' || b.kind === 'station' ? [...floorsOf(now, building, now.turned[building] as number)].map(([floor, n]) => ({ building, floor, n: n / Math.sqrt(Math.abs(area(b.rings[0] ?? []))) })) : []));
  return { street, halls: halls.sort((a, b) => b.n - a.n).slice(0, 1) };
}

/** Counts what the page gives to textures, whoever asks for them. */
const countTextures = (): void => {
  const sizes = new Map<unknown, number>();
  const each = (format: number): number => (format === 0x881a ? 8 : format === 0x8229 || format === 0x1903 ? 1 : format === 0x822b || format === 0x8227 || format === 0x81a5 ? 2 : 4);
  const { prototype } = WebGL2RenderingContext;
  const bound = (gl: WebGL2RenderingContext, target: number): unknown => gl.getParameter(target === gl.TEXTURE_2D ? gl.TEXTURE_BINDING_2D : target === gl.TEXTURE_2D_ARRAY ? gl.TEXTURE_BINDING_2D_ARRAY : target === gl.TEXTURE_3D ? gl.TEXTURE_BINDING_3D : gl.TEXTURE_BINDING_CUBE_MAP);
  const { texStorage2D, texStorage3D, texImage2D, deleteTexture } = prototype;
  prototype.texStorage2D = function (target, n, format, w, h) {
    sizes.set(bound(this, target), w * h * each(format) * (n > 1 ? 4 / 3 : 1));
    texStorage2D.call(this, target, n, format, w, h);
  };
  prototype.texStorage3D = function (target, n, format, w, h, d) {
    sizes.set(bound(this, target), w * h * d * each(format) * (n > 1 ? 4 / 3 : 1));
    texStorage3D.call(this, target, n, format, w, h, d);
  };
  prototype.texImage2D = function (this: WebGL2RenderingContext, ...args: unknown[]) {
    if (args.length === 9 && args[1] === 0) sizes.set(bound(this, args[0] as number), (args[3] as number) * (args[4] as number) * each(args[2] as number));
    (texImage2D as (...a: unknown[]) => void).apply(this, args);
  } as typeof texImage2D;
  prototype.deleteTexture = function (t) {
    sizes.delete(t);
    deleteTexture.call(this, t);
  };
  Object.assign(window, { __textures: () => [...sizes.values()].reduce((a, b) => a + b, 0) / 1e6 });
};

interface Cost {
  triangles: number;
  calls: number;
  script: number;
  textures: number;
}
/** What a frame costs from so many metres away, once all that is wanted there has been made. */
const costAt = (page: Page, distance: number, pitch: number): Promise<Cost> =>
  page.evaluate(([d, p]) => {
    const debug = window.__debug;
    if (!debug) throw new Error('no debug');
    debug.setOrbit({ ...debug.orbit(), distance: d as number, pitch: p as number });
    debug.play(0.2);
    const { triangles, calls } = debug.stats();
    const script = debug.measure(6);
    return { triangles, calls, script, textures: (window as unknown as { __textures(): number }).__textures() };
  }, [distance, pitch]);

// The picture is a third as wide and high as the iPad's: what is drawn is the same, and painting it in software takes a ninth of the time.
const browser = await chromium.launch();
const over: string[] = [];
console.log('| Where | View | Quality | Triangles | Calls | Script | Textures |\n|---|---|---|---|---|---|---|');
for (const name of wanted) {
  let spot: { x: number; z: number };
  try {
    spot = densest(name);
  } catch {
    console.log(`| ${name} | cannot be made into a place | | | | | |`);
    continue;
  }
  const drives = only === '' || only === 'driving' ? roadBy(name, full0(name)) : null;
  const insides = only !== '' ? [] : largest(name, 6);
  const full = full0(name);
  const stations = only === '' || only === 'stations' ? platforms(name) : [];
  await Promise.all(levels.split(',').map(async (level) => {
    const quality = level as Quality;
    const [triangles, calls] = BUDGET[quality];
    const lines: string[] = [];
    const say = (where: string, view: string, c: Cost): void => {
      const line = `| ${name}, ${where} | ${view} | ${quality} | ${c.triangles.toLocaleString('en')} | ${c.calls} | ${c.script.toFixed(1)} ms | ${c.textures.toFixed(0)} MB |`;
      lines.push(line);
      if (c.triangles > triangles || c.calls > calls) over.push(line);
    };
    const page = await browser.newPage({ viewport: { width: 398, height: 278 } });
    await page.addInitScript(countTextures);
    await page.goto(`${server}/?shot=1&debug=1&ui=0&quality=${quality}&place=${name}&x=${spot.x}&z=${spot.z}`);
    await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
    if (only === '') for (const [view, distance, pitch] of [['14.5 m', 14.5, rad(50)], ['60 m', 60, rad(50)], ['level', 30, rad(14)]] as const) say('the fullest street', view, await costAt(page, distance, pitch));
    for (const { building, floor, what } of insides) {
      if (!(await page.evaluate(([b, f]) => window.__debug?.enter(b as number, f as number), [building, floor]))) continue;
      for (const [view, distance] of [['14.5 m', 14.5], ['60 m', 60]] as const) say(what, view, await costAt(page, distance, rad(50)));
      if (building !== insides[0]?.building) continue;
      // The same with 500 piles put down around them, as many as each shows.
      await page.evaluate((ids) => {
        const debug = window.__debug;
        const at = debug?.person();
        for (let i = 0; at && i < 500; i++) debug?.lay(ids[i % ids.length] as string, 3, { x: at.x + (i % 25) - 12, z: at.z + Math.floor(i / 25) - 10 });
      }, [...THING_IDS]);
      for (const [view, distance] of [['14.5 m', 14.5], ['60 m', 60]] as const) say(`${what}, 500 piles lying`, view, await costAt(page, distance, rad(50)));
    }
    // On a platform between trains, and below ground beside one.
    for (const at of stations) {
      await page.goto(`${server}/?shot=1&debug=1&ui=0&quality=${quality}&place=${name}&${at.address}`);
      await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
      for (const [view, distance, pitch] of [['14.5 m', 14.5, rad(50)], ['60 m', 60, rad(50)], ['level', 30, rad(14)]] as const) say(at.what, view, await costAt(page, distance, pitch));
    }
    if (drives) {
      await page.goto(`${server}/?shot=1&debug=1&ui=0&quality=${quality}&place=${name}&x=${drives.x}&z=${drives.z}&after=${AFTER}`);
      await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
      const went = await page.evaluate(([turn, seconds]) => {
        const debug = window.__debug;
        debug?.boardHere('saloon', turn as number, true);
        return debug?.driveOn(0, 1, seconds as number) ?? null;
      }, [drives.turn, Math.min(6, 2 + drives.long / 20)]);
      const cost = await costAt(page, 18, rad(40));
      say(`a car at up to 70 km/h, from its start: mean ${went?.mean.toFixed(1)} ms, 99 of 100 frames under ${went?.late.toFixed(1)} ms, worst ${went?.worst.toFixed(1)} ms`, '18 m', cost);
      say('the same', '45 m', await costAt(page, 45, rad(40)));
    }
    if (only === 'stations' || only === 'driving') {
      for (const line of lines) console.log(line);
      return void (await page.close());
    }
    // The turned: in the street, and together on a floor.
    const seen = async (where: string, views: readonly (readonly [string, number, number])[]): Promise<void> => {
      for (const [view, distance, pitch] of views) {
        const cost = await costAt(page, distance, pitch);
        const drawn = await page.evaluate(() => window.__debug?.outbreak()?.drawn ?? 0);
        say(`${where}, ${drawn} of the turned`, view, cost);
      }
    };
    // The power is gone by then: `utilitiesOf(1)`.
    const when = only === 'night' ? 'after=130&hour=22&carry=torch:1&torch=1' : `after=${AFTER}`;
    await page.goto(`${server}/?shot=1&debug=1&ui=0&quality=${quality}&place=${name}&x=${full.street.x}&z=${full.street.z}&${when}`);
    await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
    await seen(only === 'night' ? 'a street by torchlight' : 'a street', [['14.5 m', 14.5, rad(50)], ['level', 24, rad(16)], ['60 m', 60, rad(50)]]);
    // Four of them hold the person there, and sixty more lie about.
    await page.goto(`${server}/?shot=1&debug=1&ui=0&quality=${quality}&place=${name}&x=${full.street.x}&z=${full.street.z}&${when}&hold=baseball-bat&dead=60&foes=4&fight=held`);
    await page.locator('body[data-ready="1"]').waitFor({ timeout: 300_000 });
    await seen('a fight in that street with 60 of the dead', [['14.5 m', 14.5, rad(50)], ['60 m', 60, rad(50)]]);
    for (const { building, floor } of full.halls) {
      const there = await page.evaluate(([b, f]) => {
        const debug = window.__debug;
        if (!debug?.enter(b as number, f as number)) return false;
        // To where they stand closest, and a noise that calls the others.
        const own = debug.bodies().filter((o) => o.building === b && o.floor === f);
        const spot = own.map((o) => ({ ...o, n: own.filter((p) => Math.hypot(p.x - o.x, p.z - o.z) < 16).length })).sort((p, q) => q.n - p.n)[0];
        if (!spot || !debug.enter(b as number, f as number, spot)) return false;
        debug.noiseAt('car', spot.x, spot.z);
        debug.play(14);
        return true;
      }, [building, floor]);
      if (there) await seen(`a hall${only === 'night' ? ' by torchlight' : ''} (building ${building}, floor ${floor})`, [['14.5 m', 14.5, rad(50)], ['30 m', 30, rad(50)]]);
    }
    await page.close();
    for (const line of lines) console.log(line);
  }));
}
await browser.close();
console.log(over.length === 0 ? '\nAll inside the budget.' : `\nOver the budget:\n${over.join('\n')}`);
