import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, describe, expect, test } from 'vitest';
import { cutOut } from '../../../scripts/things/cut.ts';
import { packThings } from '../../../scripts/things/pack.ts';

const SIZE = 1024;
type Paint = (x: number, y: number) => readonly [r: number, g: number, b: number, share: number] | null;
/** A picture as the image agent draws them: on magenta that is a little off, with soft edges. */
function drawnOn(paint: Paint, [r, g, b] = [250, 4, 247]): Uint8Array {
  const out = new Uint8Array(SIZE * SIZE * 3);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const p = paint(i % SIZE, Math.floor(i / SIZE));
    const share = p?.[3] ?? 0;
    const noise = (i * 7919) % 5 - 2;
    out[i * 3] = Math.max(0, Math.min(255, Math.round((p?.[0] ?? 0) * share + (r as number) * (1 - share) + noise)));
    out[i * 3 + 1] = Math.max(0, Math.min(255, Math.round((p?.[1] ?? 0) * share + (g as number) * (1 - share) + noise)));
    out[i * 3 + 2] = Math.max(0, Math.min(255, Math.round((p?.[2] ?? 0) * share + (b as number) * (1 - share) + noise)));
  }
  return out;
}
/** A mug: a ring with a hole through it, dark at its edge, pink in one half. */
const mug: Paint = (x, y) => {
  const far = Math.hypot(x - 512, (y - 512) * 1.6);
  const share = Math.min(1, Math.max(0, (330 - far) / 3), Math.max(0, (far - 120) / 3));
  if (share <= 0) return null;
  if (far > 318 || far < 132) return [30, 26, 34, share];
  return x < 512 ? [214, 96, 140, share] : [90, 130, 80, share];
};

describe('cutting a thing from its magenta', () => {
  const cut = cutOut(drawnOn(mug), SIZE);
  if ('wrong' in cut) throw new Error(cut.wrong);
  const at = (x: number, y: number): number[] => [...cut.rgba.subarray((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4)];

  test('what is around it and what shows through it goes, and the thing stays whole in its own colours', () => {
    expect(at(5, 5)[3]).toBe(0);
    expect(at(512, 512)[3]).toBe(0);
    expect(at(290, 512)).toEqual([expect.closeTo(214, -1), expect.closeTo(96, -1), expect.closeTo(140, -1), 255]);
    expect(at(740, 512)).toEqual([expect.closeTo(90, -1), expect.closeTo(130, -1), expect.closeTo(80, -1), 255]);
    const [left, top, right, bottom] = cut.box;
    expect(Math.abs(left - 182) < 4 && Math.abs(right - 842) < 4 && Math.abs(top - 306) < 4 && Math.abs(bottom - 718) < 4, `${cut.box}`).toBe(true);
  });

  test('no magenta is left along its edge', () => {
    for (let i = 0; i < SIZE * SIZE; i++) {
      const [r, g, b, a] = [cut.rgba[i * 4], cut.rgba[i * 4 + 1], cut.rgba[i * 4 + 2], cut.rgba[i * 4 + 3]] as [number, number, number, number];
      if (a > 20 && Math.min(r, b) - g > 70) throw new Error(`${i % SIZE}, ${Math.floor(i / SIZE)}: ${r} ${g} ${b} ${a}`);
    }
  });

  test('magenta that shines through glass is taken out, and what is pink by itself stays', () => {
    const pane: Paint = (x, y) => (Math.abs(x - 512) > 300 || Math.abs(y - 512) > 300 ? null : x < 400 ? [224, 178, 226, 1] : x < 600 ? [200, 140, 138, 1] : x < 700 ? [214, 96, 140, 1] : [40, 50, 90, 1]);
    const glass = cutOut(drawnOn(pane), SIZE);
    if ('wrong' in glass) throw new Error(glass.wrong);
    const of = (x: number): [number, number, number] => [...glass.rgba.subarray((512 * SIZE + x) * 4, (512 * SIZE + x) * 4 + 3)] as [number, number, number];
    const [r, g, b] = of(300);
    expect(Math.min(r, b) - g).toBeLessThan(12);
    expect(g).toBeGreaterThan(170);
    for (const [x, own] of [[500, [200, 140, 138]], [650, [214, 96, 140]], [750, [40, 50, 90]]] as const) of(x).forEach((v, k) => expect(Math.abs(v - (own[k] as number)), `${x}`).toBeLessThan(4));
  });

  test('a picture that breaks the brief is told apart', () => {
    expect(cutOut(drawnOn(() => null), SIZE)).toEqual({ wrong: 'nothing on it' });
    expect(cutOut(drawnOn((x) => (x > 400 && x < 600 ? [50, 60, 70, 1] : null)), SIZE)).toEqual({ wrong: 'goes over the edge' });
    expect(cutOut(drawnOn(mug, [240, 240, 240]), SIZE)).toEqual({ wrong: 'no flat magenta behind it' });
  });
});

describe('packing', () => {
  const folder = mkdtempSync(join(tmpdir(), 'things-'));
  afterAll(() => rmSync(folder, { recursive: true }));

  test('what is there goes onto sheets, what is not there or wrong is named, and the list says where each is', async () => {
    const save = (id: string, raw: Uint8Array): Promise<unknown> => sharp(raw, { raw: { width: SIZE, height: SIZE, channels: 3 } }).png({ compressionLevel: 1 }).toFile(join(folder, `${id}.png`));
    await Promise.all([save('tin-fish', drawnOn(mug)), save('tin-beans', drawnOn(mug)), save('salt', drawnOn(() => null)), save('no-such-thing', drawnOn(mug))]);
    const to = join(folder, 'drawn');
    const packed = await packThings(folder, to, join(folder, 'drawn.ts'));
    expect(packed.drawn).toEqual({ 'tin-beans': [0, 0, 0], 'tin-fish': [0, 192, 0] });
    expect(packed.wrong).toEqual(['no-such-thing: no thing has this id', 'salt: nothing on it']);
    expect(packed.missing).toHaveLength(346);
    expect(readdirSync(to).sort()).toEqual(['marks.webp', 'sheet-0.webp']);
    expect(readFileSync(join(folder, 'drawn.ts'), 'utf8')).toContain("'tin-fish': [0, 192, 0]");
    const { data, info } = await sharp(join(to, 'sheet-0.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([1536, 1536]);
    const alpha = (x: number, y: number): number => data[(y * info.width + x) * 4 + 3] as number;
    // In the middle of its cell, as large as goes into it, and nothing where there is no picture.
    expect([alpha(96, 96), alpha(20, 96), alpha(192 + 172, 96), alpha(2, 96), alpha(400, 96)].map((a) => a > 128)).toEqual([false, true, true, false, false]);
  });
});
