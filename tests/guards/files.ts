import { readdirSync, readFileSync } from 'node:fs';

export interface SourceFile {
  /** Path from the repository root, with forward slashes. */
  path: string;
  text: string;
}

/** Every file under a folder of the repository, read as text. A missing folder has no files. */
export function filesUnder(folder: string): SourceFile[] {
  let names: string[];
  try {
    names = readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => `${e.parentPath}/${e.name}`.replaceAll('\\', '/'));
  } catch {
    return [];
  }
  return names.sort().map((path) => ({ path, text: readFileSync(path, 'utf8') }));
}
