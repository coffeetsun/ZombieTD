/** The files that `scripts/things-pack.ts` made. There are none until the owner's image agent has drawn some. */
const FILES: Readonly<Record<string, string>> = import.meta.glob('./drawn/*.webp', { eager: true, query: '?url', import: 'default' });
/** The address of a sheet: `sheet-0`, or `marks` for the small ones. */
export const fileOf = (name: string): string | undefined => FILES[`./drawn/${name}.webp`];

/** Loads every sheet. Only a still picture has to wait for this: in play each comes when it is there. */
export const loadSheets = (): Promise<unknown> => Promise.all(Object.values(FILES).map((url) => pictureAt(url).catch(() => null)));

export async function pictureAt(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
