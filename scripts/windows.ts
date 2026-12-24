import { writeFileSync } from 'node:fs';
import { WALL_TILES, wideIn, windowsOf } from '../src/art/surfaces/windows.ts';

/** Writes `src/content/windows.ts` again, after a wall's picture changed: where each has its windows. */
const lines = WALL_TILES.flatMap((id) => {
  const list = windowsOf(id, wideIn(id));
  return list.length > 0 ? [`  '${id}': [${list.map((p) => `[${p.join(', ')}]`).join(', ')}],`] : [];
});
writeFileSync(
  'src/content/windows.ts',
  `import type { SurfaceId } from './surfaces.ts';

/**
 * Where the pictures of walls have windows, in texels: from the left, from the top, how wide and how high. Insides
 * have theirs at the same spots. Made from the pictures by \`node scripts/windows.ts\`, and a test compares the two.
 */
export const WINDOWS: Partial<Record<SurfaceId, readonly (readonly [x: number, y: number, w: number, h: number])[]>> = {
${lines.join('\n')}
};
`,
);
