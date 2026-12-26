import { S } from '../content/strings/zh.ts';
import { fill } from '../core/fill.ts';
import { h } from './dom.ts';

/** A save as a file with a name that says which one it is and how far. */
export const saveFile = (bytes: Uint8Array, { name, day }: { name: string; day: number }): File =>
  // Marks that a name of a file cannot have are left out.
  new File([bytes as Uint8Array<ArrayBuffer>], fill(S.fileName, { name: name.replace(/[\\/:*?"<>|]/g, ''), day }), { type: 'application/octet-stream' });

/** Whether this browser has a sheet that sends files on: to the files of the device, to another device, to an app. */
export function hasSheet(file: File): boolean {
  try {
    return navigator.canShare?.({ files: [file] }) ?? false;
  } catch {
    return false;
  }
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = h('a', '');
  link.href = url;
  link.download = file.name;
  link.hidden = true;
  // Safari may take no notice of a link that is not in the page, and reads the file only after the click returns.
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Gives the player a file, by the sheet where there is one and else as a download. It must be called straight from a
 * tap, with the file ready: Safari opens its sheet only then. False when the player closed the sheet again.
 */
export async function handOver(file: File): Promise<boolean> {
  if (hasSheet(file)) {
    try {
      // Nothing but the file: a title beside it would become a second one.
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
      // A sheet that does not open is as good as none.
    }
  }
  download(file);
  return true;
}
