/** How fast time goes. One second of play is 0.6 minutes of the game, so a day is forty minutes. */
export const RATES = [1, 6, 20, 60] as const;
/** Real seconds of play in one stretch of hurried time: nothing that moves with time is told of more at once. */
export const STRETCH = 0.1;
/** Milliseconds of a frame that hurried time may take, awake and asleep. On a slow device less time goes by in place of more work. */
export const HURRY = { awake: 5, asleep: 9 } as const;
