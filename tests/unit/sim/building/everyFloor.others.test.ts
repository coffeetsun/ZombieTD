import { describe, expect, test } from 'vitest';
import { walkEveryFloor } from '../../../helpers/floors.ts';

describe.each(['sapporo-station', 'levittown', 'bowdoin-square'] as const)('%s', (name) => {
  test.each([0, 1, 2])('every floor can be walked, share %i of 3', (share) => {
    const { floors, fell, wrong } = walkEveryFloor(name, share);
    expect(wrong).toEqual([]);
    expect(fell / floors).toBeLessThan(0.02);
  }, 120_000);
});
