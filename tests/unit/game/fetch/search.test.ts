import { expect, test } from 'vitest';
import { err } from '../../../../src/core/result.ts';
import { searchPlaces } from '../../../../src/game/fetch/search.ts';
import type { Fetcher } from '../../../../src/sim/place/source.ts';

/** Each test is a minute after the last, clear of the one-second rule. */
let clock = 1_000_000;
const later = (): number => (clock += 60_000);

function answers(body: unknown, status = 200): { fetcher: Fetcher; asked: string[] } {
  const asked: string[] = [];
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    asked,
    fetcher: async (url) => {
      asked.push(url);
      return { status, bytes: new TextEncoder().encode(text).buffer as ArrayBuffer };
    },
  };
}
const station = { display_name: '札幌駅, 北海道', lat: '43.0686', lon: '141.3508', boundingbox: ['43.0676', '43.0696', '141.3488', '141.3528'] };

test('results are read', async () => {
  const { fetcher, asked } = answers([station]);
  expect(await searchPlaces('札幌駅', fetcher, later())).toEqual({
    ok: true,
    value: [{ name: '札幌駅, 北海道', lat: 43.0686, lon: 141.3508, tooLarge: false }],
  });
  expect(asked).toEqual([
    `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=zh-CN,zh,en&q=${encodeURIComponent('札幌駅')}`,
  ]);
});

test('signs in the words do not break the address', async () => {
  const { fetcher, asked } = answers([station]);
  await searchPlaces('  a&b=c ', fetcher, later());
  expect(asked[0]?.endsWith('&q=a%26b%3Dc')).toBe(true);
});

test('a country is too large, by width or by height', async () => {
  const wide = { ...station, boundingbox: ['43.00', '43.01', '141.0', '141.3'] };
  const high = { ...station, boundingbox: ['43.0', '43.2', '141.30', '141.31'] };
  const town = { ...station, boundingbox: ['43.0', '43.1', '141.30', '141.40'] };
  const acrossTheDateLine = { ...station, boundingbox: ['-20', '-12', '-180', '180'] };
  const r = await searchPlaces('x', answers([wide, high, town, acrossTheDateLine]).fetcher, later());
  expect(r.ok && r.value.map((f) => f.tooLarge)).toEqual([true, true, false, true]);
});

test('each trouble has its own name', async () => {
  const lost: Fetcher = async () => {
    throw new TypeError('Failed to fetch');
  };
  expect(await searchPlaces('x', answers([]).fetcher, later())).toEqual(err('empty'));
  expect(await searchPlaces('x', answers('', 429).fetcher, later())).toEqual(err('busy'));
  expect(await searchPlaces('x', answers('', 500).fetcher, later())).toEqual(err('failed'));
  expect(await searchPlaces('x', lost, later())).toEqual(err('offline'));
  expect(await searchPlaces('x', answers('<html>').fetcher, later())).toEqual(err('failed'));
  expect(await searchPlaces('x', answers({ error: 'no' }).fetcher, later())).toEqual(err('failed'));
});

test('a result with no usable position is left out', async () => {
  const r = await searchPlaces('x', answers([{ display_name: 'x', lat: 'north' }, null, station]).fetcher, later());
  expect(r.ok && r.value).toHaveLength(1);
});

test('nothing typed asks nothing', async () => {
  const { fetcher, asked } = answers([station]);
  expect(await searchPlaces('', fetcher, later())).toEqual(err('empty'));
  expect(await searchPlaces(' \u3000 ', fetcher, later())).toEqual(err('empty'));
  expect(asked).toEqual([]);
});

test('one request a second at most', async () => {
  const { fetcher, asked } = answers([station]);
  const now = later();
  expect((await searchPlaces('x', fetcher, now)).ok).toBe(true);
  expect(await searchPlaces('x', fetcher, now + 999)).toEqual(err('busy'));
  expect(asked).toHaveLength(1);
  expect((await searchPlaces('x', fetcher, now + 1000)).ok).toBe(true);
});

test('across the 180th meridian a place is as wide as the short way round', async () => {
  const at = { ...station, lat: '-16.5', lon: '180' };
  const islands = { ...at, boundingbox: ['-16.51', '-16.49', '170.0', '-170.0'] };
  const village = { ...at, boundingbox: ['-16.51', '-16.49', '179.98', '-179.98'] };
  const earth = { ...at, boundingbox: ['-16.51', '-16.49', '-180', '180'] };
  const r = await searchPlaces('x', answers([islands, village, earth]).fetcher, later());
  expect(r.ok && r.value.map((f) => f.tooLarge)).toEqual([true, false, true]);
});
