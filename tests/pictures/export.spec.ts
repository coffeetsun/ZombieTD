import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { expect, type Page, test } from '@playwright/test';
import { S } from '../../src/content/strings/zh.ts';
import { fakeMap, newGame, tap } from './map.ts';

// On a machine whose language is not set, Chromium names no file in Chinese.
test.use({ launchOptions: { env: { ...process.env, LC_ALL: 'C.UTF-8' } as Record<string, string> } });

const small = { width: 834, height: 640 };
interface Stored {
  id: string;
  savedAt: number;
  save: { name: string; playedSeconds: number; player: object; person: object; floors: object; stairs: object; backup: { at: number; remind: boolean } };
}

/** The saves as they lie in the database. */
const kept = (page: Page): Promise<Stored[]> =>
  page.evaluate(
    () =>
      new Promise<never>((resolve) => {
        const request = indexedDB.open('moshi');
        request.onsuccess = () => {
          const all = request.result.transaction('saves').objectStore('saves').getAll();
          all.onsuccess = () => {
            request.result.close();
            resolve(all.result as never);
          };
        };
      }),
  );
/** Sets how long the only save was played, and when it was last taken out. */
const played = (page: Page, seconds: number, at: number): Promise<void> =>
  page.evaluate(
    ([now, then]) =>
      new Promise<void>((resolve) => {
        const request = indexedDB.open('moshi');
        request.onsuccess = () => {
          const tx = request.result.transaction('saves', 'readwrite');
          const store = tx.objectStore('saves');
          const all = store.getAll();
          all.onsuccess = () => {
            const [record] = all.result as { save: object }[];
            store.put({ ...record, save: { ...record?.save, playedSeconds: now, backup: { at: then, remind: true } } });
          };
          tx.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
    [seconds, at] as const,
  );
const playing = (page: Page) => expect.poll(() => page.evaluate(() => window.__debug?.person() !== null), { timeout: 60_000 }).toBe(true);
/** A new game, with somebody who has gone up into a building. */
async function upstairs(page: Page): Promise<void> {
  await page.setViewportSize(small);
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await playing(page);
  expect(await page.evaluate(() => [...Array(60).keys()].some((b) => window.__debug?.enter(b, 0) && window.__debug.enter(b, 1)))).toBe(true);
  await expect.poll(async () => Object.keys((await kept(page))[0]?.save.floors ?? {}).length).toBeGreaterThan(1);
  await tap(page, S.backToTitle);
}

test('a save goes out as a file and comes back in another browser: the same person in the same room, with the floors they saw', async ({ page, browser }) => {
  await upstairs(page);
  await tap(page, S.saves);
  await tap(page, S.export);
  await expect(page.getByText(S.exportNote)).toBeVisible();
  const downloading = page.waitForEvent('download');
  await tap(page, S.download);
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^末日-.+-第1天\.moshi$/);
  await expect(page.getByText(S.exported)).toBeVisible();
  const [before] = await kept(page);
  await expect.poll(async () => (await kept(page))[0]?.save.backup.at).toBe(before?.save.playedSeconds);
  const bytes = await readFile(await download.path());

  const context = await browser.newContext({ viewport: small, hasTouch: true });
  const other = await context.newPage();
  await fakeMap(other);
  await other.goto('/?debug=1');
  // Whatever is not whole is refused, and leaves nothing behind.
  const bring = async (buffer: Buffer): Promise<void> => {
    const chosen = other.waitForEvent('filechooser');
    await tap(other, S.importSave);
    await (await chosen).setFiles({ name: download.suggestedFilename(), mimeType: 'application/octet-stream', buffer });
  };
  await bring(bytes.subarray(0, bytes.length - 500));
  await expect(other.getByText(S.damaged)).toBeVisible();
  await bring(Buffer.from('a letter'));
  await expect(other.getByText(S.notASave)).toBeVisible();
  const newer = Buffer.from(bytes);
  newer[8] = 9;
  await bring(newer);
  await expect(other.getByText(S.fromNewerVersion)).toBeVisible();
  expect(await kept(other)).toEqual([]);
  await bring(bytes);
  await expect(other.getByText(S.imported)).toBeVisible();
  const [after] = await kept(other);
  expect(after?.id).toBe(before?.id);
  for (const what of ['name', 'player', 'person', 'floors', 'stairs', 'playedSeconds'] as const) expect(after?.save[what], what).toEqual(before?.save[what]);
  // It plays on where it was.
  await tap(other, S.continue);
  await playing(other);
  expect(await other.evaluate(() => window.__debug?.floor())).toBe(1);
  await tap(other, S.backToTitle);
  // A second time it stands beside the first.
  await bring(bytes);
  await expect(other.getByText(S.imported)).toBeVisible();
  const both = await kept(other);
  expect(both).toHaveLength(2);
  expect(new Set(both.map((r) => r.id)).size).toBe(2);
  await context.close();
});

test('where there is a sheet to share with, the file goes there, and closing it is no export', async ({ page }) => {
  await page.addInitScript(() => {
    const seen: { files: string[]; answer: 'close' | 'take' } = { files: [], answer: 'close' };
    Object.assign(window, { seen });
    navigator.canShare = (data) => (data?.files?.length ?? 0) > 0;
    navigator.share = async (data) => {
      if (!navigator.userActivation.isActive) throw new DOMException('no tap', 'NotAllowedError');
      if (seen.answer === 'close') throw new DOMException('closed', 'AbortError');
      for (const file of data?.files ?? []) seen.files.push(`${file.name} ${file.size > 1000}`);
    };
  });
  await page.setViewportSize(small);
  await fakeMap(page);
  await page.goto('/?debug=1');
  await newGame(page);
  await playing(page);
  await tap(page, S.backToTitle);
  await tap(page, S.saves);
  await tap(page, S.export);
  await tap(page, S.shareFile);
  await expect(page.getByRole('button', { name: S.shareFile })).toBeVisible();
  expect((await kept(page))[0]?.save.backup.at).toBe(0);
  await page.evaluate(() => void ((window as unknown as { seen: { answer: string } }).seen.answer = 'take'));
  await tap(page, S.shareFile);
  await expect(page.getByText(S.exported)).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { seen: { files: string[] } }).seen.files)).toEqual([expect.stringMatching(/\.moshi true$/)]);
  await expect.poll(async () => (await kept(page))[0]?.save.backup.at).toBeGreaterThan(0);
});

test('after two hours of play the game says once that the save is in no file, and can make one there', async ({ page }) => {
  // It opens the game three times, each of which takes most of half a minute on a slow machine.
  test.setTimeout(150_000);
  await upstairs(page);
  await played(page, 7198, 0);
  await tap(page, S.continue);
  await playing(page);
  const note = page.locator('.backup');
  await expect(note).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveScreenshot('backup-note.png', { clip: (await note.boundingBox()) ?? undefined });
  // The game goes on behind it.
  await expect(page.getByRole('button', { name: S.backToTitle })).toBeEnabled();
  await tap(page, S.exportSave);
  const downloading = page.waitForEvent('download');
  await tap(page, S.download);
  await downloading;
  await expect(note).toBeHidden();
  await expect.poll(async () => (await kept(page))[0]?.save.backup.at ?? 0).toBeGreaterThan(7198);
  await tap(page, S.backToTitle);

  // Two hours on, it can be told to be quiet for good.
  await played(page, 14_410, 7215);
  await tap(page, S.continue);
  await playing(page);
  await expect(note).toBeVisible({ timeout: 30_000 });
  await tap(page, S.backupNever);
  await expect(note).toBeHidden();
  await expect.poll(async () => (await kept(page))[0]?.save.backup.remind).toBe(false);
});

test('the file of the reminder is of the game as it is, also when the device keeps nothing any more', async ({ page }) => {
  await upstairs(page);
  await played(page, 7198, 0);
  await tap(page, S.continue);
  await playing(page);
  // No room is left on the device: whatever is stored stays as it was.
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await expect(page.locator('.backup')).toBeVisible({ timeout: 20_000 });
  await tap(page, S.exportSave);
  const downloading = page.waitForEvent('download');
  await tap(page, S.download);
  const file = await readFile(await (await downloading).path());
  const { save } = { save: JSON.parse(gunzipSync(file.subarray(20)).toString()) as Stored['save'] };
  expect(save.playedSeconds).toBeGreaterThan(7200);
  expect((await kept(page))[0]?.save.playedSeconds).toBeLessThan(7200);
});
