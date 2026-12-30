import { expect, type Page, type Route } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import type { Landmark } from '../helpers/landmarks.ts';
import { landmark } from '../helpers/landmarks.ts';
import { BUCKET, filesFrom, listing } from '../helpers/tiles.ts';

/** Recorded answers in place of the map and the search service. No test here ever reaches the real ones. */

const NAMES: Record<Landmark, string> = {
  'marina-bay-sands': '滨海湾金沙, 新加坡',
  'shibuya-crossing': '涩谷十字路口, 东京, 日本',
  'sapporo-station': '札幌站, 北海道, 日本',
  levittown: 'Levittown, New York',
  'bowdoin-square': 'Bowdoin Square, Boston',
  'harvard-yard': 'Harvard Yard',
  digbeth: 'Digbeth, Birmingham',
  lalibela: 'Lalibela, Ethiopia',
  'kansas-crossroads': 'Lebanon, Kansas',
  'toa-payoh': '大巴窑中心, 新加坡',
  'jurong-east': '裕廊东, 新加坡',
};

const CORS = { 'access-control-allow-origin': '*' };

export interface FakeMap {
  /** Paths asked for in the bucket, such as `buildings`. */
  asked: string[];
  /** Set to make the bucket fail: gets the theme and how often it was asked for. True breaks the line. */
  breaks: (theme: string, count: number) => boolean;
}

export async function fakeMap(page: Page, name: Landmark = 'levittown'): Promise<FakeMap> {
  const { centre, radius, raw } = landmark(name);
  const files = filesFrom(raw, centre, radius);
  // Guessed heights come from the world's seed. A fixed one makes the pictures the same every time.
  await page.addInitScript(() => {
    const real = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (array) => (array instanceof Uint32Array ? (array.fill(1), array) : real(array));
  });
  const map: FakeMap = { asked: [], breaks: () => false };
  const answer = (route: Route, status: number, body: Uint8Array | string): Promise<void> =>
    route.fulfill({ status, headers: CORS, body: typeof body === 'string' ? body : Buffer.from(body) });

  await page.route(/amazonaws\.com/, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': '*' } });
    const url = route.request().url();
    if (url.includes('list-type')) return answer(route, 200, listing(raw.release));
    const theme = /(\w+)\.pmtiles/.exec(url)?.[1] ?? '';
    map.asked.push(theme);
    if (map.breaks(theme, map.asked.filter((t) => t === theme).length)) return route.abort('internetdisconnected');
    const file = files[url.slice(BUCKET.length + 1)];
    const range = /bytes=(\d+)-(\d+)/.exec(route.request().headers().range ?? '');
    if (!file || !range) return answer(route, 404, '');
    return answer(route, 206, file.slice(Number(range[1]), Number(range[2]) + 1));
  });
  await page.route(/nominatim/, (route) => {
    const at = (size: number): string[] => [centre.lat - size, centre.lat + size, centre.lon - size, centre.lon + size].map(String);
    const found = [
      { display_name: NAMES[name], lat: String(centre.lat), lon: String(centre.lon), boundingbox: at(0.002) },
      { display_name: '新加坡', lat: '1.35', lon: '103.8', boundingbox: at(0.3) },
    ];
    return answer(route, 200, JSON.stringify(/q=nothing/.test(route.request().url()) ? [] : found));
  });
  return map;
}

export const tap = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).tap();

/** From the title to the results of a search. */
export async function searchFor(page: Page, query = 'Marina'): Promise<void> {
  await tap(page, S.newGame);
  await page.getByRole('searchbox').fill(query);
  await tap(page, S.search);
}

/** On to the pin, with its small map there. */
export async function toPin(page: Page): Promise<void> {
  await searchFor(page);
  await page.locator('.results button').first().tap();
  await expect(page.getByText(S.pinNote.slice(0, 8))).toBeVisible();
}

export async function toConfirm(page: Page): Promise<void> {
  await toPin(page);
  await tap(page, S.here);
  await expect(page.getByRole('heading', { name: S.confirmTitle })).toBeVisible();
}

/** All the way into a new game. */
export async function newGame(page: Page): Promise<void> {
  await toConfirm(page);
  await tap(page, S.next);
  const stay = page.getByRole('button', { name: S.stayHere, exact: true });
  // A crowded place says so first.
  await expect(stay.or(page.getByRole('heading', { name: S.personTitle }))).toBeVisible();
  if (await stay.isVisible()) await stay.tap();
  await tap(page, S.done);
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeVisible();
}
