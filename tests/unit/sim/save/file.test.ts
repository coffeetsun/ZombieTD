import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { err, ok } from '../../../../src/core/result.ts';
import { createSqueezer } from '../../../../src/game/squeeze.ts';
import { remindNow } from '../../../../src/sim/save/backup.ts';
import { fromFile, toFile } from '../../../../src/sim/save/file.ts';
import { parseSave } from '../../../../src/sim/save/migrate.ts';
import { newSave, SAVE_VERSION, type Save } from '../../../../src/sim/save/shape.ts';
import v0 from './fixtures/v0.json' with { type: 'json' };
import v1 from './fixtures/v1.json' with { type: 'json' };
import v2 from './fixtures/v2.json' with { type: 'json' };
import v3 from './fixtures/v3.json' with { type: 'json' };

const squeezer = createSqueezer();
const packed = (name: string): unknown => JSON.parse(gunzipSync(readFileSync(new URL(`./fixtures/${name}.json.gz`, import.meta.url))).toString());
const text = (what: string): Uint8Array => new TextEncoder().encode(what);
const save: Save = { ...newSave('a', '第1个存档', 5), playedSeconds: 1234 };

describe('a save as one file', () => {
  test('comes back as it was, words in every script and all', async () => {
    const file = await toFile(save, squeezer);
    expect(await fromFile(file, squeezer)).toEqual(ok(save));
  });

  test('a real one, with its place and the floors that were visited, is a small part of its size', async () => {
    const old = packed('v4-shibuya') as Save;
    const file = await toFile(old, squeezer);
    expect(file.length).toBeLessThan(JSON.stringify(old).length / 3);
    const back = await fromFile(file, squeezer);
    expect(back).toEqual(parseSave(old));
    expect(back.ok && back.value.place && Object.keys(back.value.floors).length).toBeGreaterThan(0);
  });

  test('one of every older version is brought up to date like any other', async () => {
    for (const [name, old] of [['v0', v0], ['v1', v1], ['v2', v2], ['v3', v3], ...['v4-shibuya', 'v5-digbeth', 'v5-sapporo'].map((n) => [n, packed(n)])] as [string, unknown][]) {
      const back = await fromFile(await toFile(old, squeezer), squeezer);
      expect(back.ok, name).toBe(true);
      expect(back, name).toEqual(parseSave(old));
      expect(back.ok && back.value.version, name).toBe(SAVE_VERSION);
    }
  });

  test('cut short anywhere it is damaged, and never half a save', async () => {
    const file = await toFile(save, squeezer);
    for (const long of [1, 5, 8, 12, 19, 20, 21, file.length >> 1, file.length - 1]) expect(await fromFile(file.slice(0, long), squeezer), String(long)).toEqual(err('damaged'));
  });

  test('with one letter changed anywhere it is refused', async () => {
    const file = await toFile(save, squeezer);
    for (let at = 0; at < file.length; at++) {
      const bad = file.slice();
      bad[at] = (bad[at] as number) ^ 0x24;
      expect((await fromFile(bad, squeezer)).ok, String(at)).toBe(false);
    }
  });

  test('whatever is no save is said to be none', async () => {
    const picture = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    for (const other of [new Uint8Array(), text('hello'), text('null'), text('{"a":1}'), text('{'), text(JSON.stringify({ game: 'other', version: 1, save })), picture]) expect(await fromFile(other, squeezer)).toEqual(err('not-a-save'));
  });

  test('from a newer game it says so', async () => {
    expect(await fromFile(await toFile({ ...save, version: SAVE_VERSION + 1 }, squeezer), squeezer)).toEqual(err('from-newer-version'));
    // The file itself may have another shape by then.
    const file = await toFile(save, squeezer);
    file[8] = 2;
    expect(await fromFile(file, squeezer)).toEqual(err('from-newer-version'));
  });

  test('a file from when saves went out as text still comes in', async () => {
    expect(await fromFile(text(JSON.stringify({ game: 'moshi', version: SAVE_VERSION, save })), squeezer)).toEqual(ok(save));
    expect(await fromFile(text(JSON.stringify({ game: 'moshi', version: SAVE_VERSION, save }).slice(0, -20)), squeezer)).toEqual(err('damaged'));
    expect(await fromFile(text(JSON.stringify({ game: 'moshi', version: 99, save })), squeezer)).toEqual(err('from-newer-version'));
    expect(await fromFile(text(JSON.stringify({ game: 'moshi', version: 1 })), squeezer)).toEqual(err('damaged'));
  });

  test('a browser that cannot compress writes a larger one, which others read', async () => {
    const plain = createSqueezer(null);
    const file = await toFile(save, plain);
    expect(await fromFile(file, squeezer)).toEqual(ok(save));
    // And one that it cannot open is not called damaged by mistake in the middle of it.
    expect(await fromFile(await toFile(save, squeezer), plain)).toEqual(err('damaged'));
  });
});

describe('the reminder to take a save out', () => {
  const TWO = 7200;
  /** How often it shows while somebody plays from one second to another, a second at a time. */
  const shown = (backup: Save['backup'], from: number, to: number): number[] => {
    const out: number[] = [];
    for (let s = from; s < to; s++) if (remindNow(backup, s, s + 1)) out.push(s + 1);
    return out;
  };
  test('comes once after every two hours of play since the last time', () => {
    expect(shown({ at: 0, remind: true }, 0, TWO * 3 - 5)).toEqual([TWO, TWO * 2]);
    expect(shown({ at: 1000, remind: true }, 1000, 1000 + TWO + 60)).toEqual([1000 + TWO]);
  });
  test('and not again because the game was left and opened', () => {
    expect(shown({ at: 0, remind: true }, TWO, TWO * 2 - 1)).toEqual([]);
    expect(remindNow({ at: 0, remind: true }, TWO, TWO)).toBe(false);
  });
  test('it is not missed when a screen lay over the game just then', () => {
    expect(remindNow({ at: 0, remind: true }, TWO - 40, TWO + 90)).toBe(true);
  });
  test('and never when it was turned off', () => {
    expect(shown({ at: 0, remind: false }, 0, TWO * 2 + 5)).toEqual([]);
  });
});
