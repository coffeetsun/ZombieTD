import { expect, test } from 'vitest';
import { WALL_TILES, wideIn, windowsOf } from '../../../../src/art/surfaces/windows.ts';
import { WINDOWS } from '../../../../src/content/windows.ts';

test('the windows inside are where the pictures of walls have them', () => {
  // When a picture changed: node scripts/windows.ts
  for (const id of WALL_TILES) expect(WINDOWS[id] ?? [], id).toEqual(windowsOf(id, wideIn(id)));
});
