/**
 * Makes button actions that run one at a time, so a double tap does not do a thing twice.
 * An action that fails is told to `onError`, and never leaves the others locked.
 */
export function oneAtATime(onError: (error: unknown) => void): (act: () => Promise<void>) => () => void {
  let busy = false;
  const run = async (act: () => Promise<void>): Promise<void> => {
    busy = true;
    try {
      await act();
    } catch (error) {
      onError(error);
    } finally {
      busy = false;
    }
  };
  return (act) => () => {
    if (!busy) void run(act);
  };
}
