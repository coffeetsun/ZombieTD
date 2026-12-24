import { expect, test } from 'vitest';
import { oneAtATime } from '../../../src/ui/once.ts';

/** Lets everything already settled run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test('a second tap while the first is working does nothing', async () => {
  let runs = 0;
  let finish = (): void => {};
  const once = oneAtATime(() => {});
  const act = once(() => {
    runs++;
    return new Promise<void>((resolve) => (finish = resolve));
  });
  act();
  act();
  expect(runs).toBe(1);
  finish();
  await settle();
  act();
  expect(runs).toBe(2);
});

for (const [how, fail] of [
  ['rejects', () => Promise.reject(new Error('no'))],
  [
    'throws at once',
    () => {
      throw new Error('no');
    },
  ],
] as [string, () => Promise<void>][]) {
  test(`an action that ${how} is told, and the next tap works`, async () => {
    const problems: unknown[] = [];
    let ran = false;
    const once = oneAtATime((error) => problems.push(error));
    once(fail)();
    await settle();
    expect(problems).toHaveLength(1);
    once(async () => void (ran = true))();
    expect(ran).toBe(true);
  });
}
