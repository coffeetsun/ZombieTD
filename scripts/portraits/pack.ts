import { readdir, readFile } from 'node:fs/promises';
import type { Connect, Plugin } from 'vite';
import { packName } from '../../src/content/faces.ts';

/**
 * The cut parts as the game loads them: all of one kind in one file, so that a few are fetched and kept offline rather
 * than hundreds. A pack is four bytes that say how long its list is, the list as JSON (name, from, to), and the pictures
 * as they are. They are made from `art/portraits/cut/` whenever the game is built or served, and are nowhere else.
 */
export type Index = Readonly<Record<string, readonly [from: number, to: number]>>;

export async function packs(folder = 'art/portraits/cut'): Promise<Map<string, Buffer>> {
  const files = new Map<string, { name: string; bytes: Buffer }[]>();
  for (const sex of ['f', 'm'] as const) {
    for (const file of (await readdir(`${folder}/${sex}`)).filter((f) => f.endsWith('.webp')).sort()) {
      const pack = packName(`${sex}/${file}`);
      const list = files.get(pack) ?? [];
      files.set(pack, list);
      list.push({ name: file.slice(0, -'.webp'.length), bytes: await readFile(`${folder}/${sex}/${file}`) });
    }
  }
  return new Map([...files].map(([pack, list]) => {
    let at = 0;
    const index: Index = Object.fromEntries(list.map(({ name, bytes }) => [name, [at, (at += bytes.length)] as const]));
    const head = Buffer.from(JSON.stringify(index));
    const length = Buffer.alloc(4);
    length.writeUInt32LE(head.length);
    return [pack, Buffer.concat([length, head, ...list.map(({ bytes }) => bytes)])];
  }));
}

export function portraitPacks(): Plugin {
  let made: Promise<Map<string, Buffer>> | undefined;
  const answer: Connect.NextHandleFunction = (request, response, next) => {
    const asked = /^\/portraits\/([a-z-]+)\.pack$/.exec(request.url ?? '')?.[1];
    if (asked === undefined) return next();
    void (made ??= packs()).then((all) => {
      const pack = all.get(asked);
      if (!pack) return next();
      response.setHeader('content-type', 'application/octet-stream');
      response.end(pack);
    }, next);
  };
  return {
    name: 'portrait-packs',
    configureServer: (server) => void server.middlewares.use(answer),
    async generateBundle() {
      for (const [pack, source] of await packs()) this.emitFile({ type: 'asset', fileName: `portraits/${pack}.pack`, source });
    },
  };
}
