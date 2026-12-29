import type { Page } from '@playwright/test';
import type { Save } from '../../src/sim/save/shape.ts';

/** The saves as they lie in the database, each without its place, which lies apart from it. */
export type Kept = { id: string; save: Omit<Save, 'place'> };
export const keptIn = (page: Page): Promise<Kept[]> => all(page, 'saves') as Promise<Kept[]>;

function all(page: Page, store: string): Promise<unknown[]> {
  return page.evaluate(
    (name) =>
      new Promise<unknown[]>((resolve, reject) => {
        const request = indexedDB.open('moshi');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const asked = request.result.transaction(name).objectStore(name).getAll();
          asked.onsuccess = () => {
            request.result.close();
            resolve(asked.result);
          };
        };
      }),
    store,
  );
}

/** Kilobytes of JSON, by part, the largest first: of the running save, of its place and of the morning beside it. */
export async function weightOf(page: Page): Promise<{ save: number; place: number; morning: number; parts: [string, number][] }> {
  const kb = (what: unknown): number => Math.round((JSON.stringify(what)?.length ?? 0) / 102.4) / 10;
  const [[own], places, mornings] = await Promise.all([keptIn(page), all(page, 'places'), all(page, 'mornings')]);
  const parts = Object.entries(own?.save ?? {}).map(([name, part]): [string, number] => [name, kb(part)]).sort((a, b) => b[1] - a[1]);
  return { save: kb(own?.save), place: kb(places), morning: kb(mornings), parts };
}

/** What is written on the console and thrown in a page. What the driver of a machine without a graphics card says is none of the game's. */
export function listen(page: Page): string[] {
  const wrong: string[] = [];
  page.on('pageerror', (e) => wrong.push(`thrown: ${e.stack ?? e.message}`));
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver Message')) wrong.push(`${m.type()}: ${m.text()}`);
  });
  return wrong;
}

export interface Memory {
  /** Megabytes of the script's heap after what is of no use any more was thrown away. */
  heap: number;
  geometries: number;
  textures: number;
}
/** What the page holds on to, once it has cleaned up. */
export async function memoryOf(page: Page): Promise<Memory> {
  const cdp = await page.context().newCDPSession(page);
  // What was let go of last is kept alive by the frame that is still being drawn.
  await page.evaluate(() => void window.__debug?.play(0.1));
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  await cdp.detach();
  const { geometries = 0, textures = 0 } = (await page.evaluate(() => window.__debug?.stats())) ?? {};
  return { heap: Math.round(usedSize / 1e5) / 10, geometries, textures };
}
