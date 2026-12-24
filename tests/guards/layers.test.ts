import { posix } from 'node:path';
import { expect, test } from 'vitest';
import { filesUnder } from './files.ts';

const LAYERS = ['core', 'content', 'sim', 'art', 'render', 'ui', 'game'];

const layerOf = (path: string): number => LAYERS.indexOf(/^src\/([^/]+)\//.exec(path)?.[1] ?? '');

/** What is wrong with one import, or null. Packages are not checked here. */
function checkImport(file: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const pair = `${file} -> ${spec}`;
  const target = posix.normalize(posix.join(posix.dirname(file), spec));
  if (!target.startsWith('src/')) return `${pair}: leaves src`;
  // Style sheets are the one thing besides code that a file may import.
  if (!target.endsWith('.ts') && !target.endsWith('.css')) return `${pair}: must name the .ts file`;
  const from = layerOf(file);
  const to = layerOf(target);
  if (to < 0) return `${pair}: not in a layer`;
  if (to > from) return `${pair}: imports rightward`;
  return null;
}

/** Every module a file names: import, export from, bare import and import(). */
function importsOf(text: string): string[] {
  return [...text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');
}

const sources = filesUnder('src').filter((f) => f.path.endsWith('.ts'));

test('there are sources, and each sits in a layer', () => {
  expect(sources.length).toBeGreaterThan(0);
  expect(sources.filter((f) => layerOf(f.path) < 0).map((f) => f.path)).toEqual([]);
});

test('imports go only leftward', () => {
  const problems = sources.flatMap((f) => importsOf(f.text).map((spec) => checkImport(f.path, spec)));
  expect(problems.filter((p) => p !== null)).toEqual([]);
});

test('the checker catches bad imports', () => {
  expect(checkImport('src/core/a.ts', '../ui/b.ts')).toContain('rightward');
  expect(checkImport('src/ui/a.ts', '../core/b')).toContain('.ts');
  expect(checkImport('src/ui/a.ts', '../../tests/b.ts')).toContain('leaves src');
  expect(checkImport('src/ui/a.ts', '../core/b.ts')).toBeNull();
  expect(checkImport('src/ui/a.ts', './b.ts')).toBeNull();
});

test('the reader finds every form of import', () => {
  const text = `import a from './a.ts';\nimport './b.ts';\nexport { c } from "./c.ts";\nawait import('./d.ts');\nimport {\n  e,\n} from './e.ts';`;
  expect(importsOf(text)).toEqual(['./a.ts', './b.ts', './c.ts', './d.ts', './e.ts']);
});
