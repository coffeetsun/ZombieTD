import { describe, expect, test } from 'vitest';
import { furnishLandmark } from '../../../helpers/furniture.ts';

/** One building of so many: shops, places to eat and whatever else has a shop in it. */
describe.each([['shibuya-crossing', 5], ['levittown', 1], ['marina-bay-sands', 2], ['sapporo-station', 3], ['bowdoin-square', 2]] as const)('%s', (name, of) => {
  test('its shops are furnished, and one can walk in them', () => {
    const { wrong, lack, rooms, floors } = furnishLandmark(name, 0, of, 'others');
    expect(floors).toBeGreaterThan(5);
    expect(wrong).toEqual([]);
    expect(lack.length / rooms, lack.join('\n')).toBeLessThan(0.025);
  }, 240_000);
});
