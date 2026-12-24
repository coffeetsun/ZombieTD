import { expect, test } from 'vitest';
import { hourText } from '../../../src/ui/lookPanel.ts';

test('hours are told as on a clock', () => {
  expect([0, 6.25, 12.5, 23.75, 24].map(hourText)).toEqual(['00:00', '06:15', '12:30', '23:45', '00:00']);
});
