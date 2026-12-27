import { liveDays, type Routine, routineOf } from '../src/sim/body/routine.ts';
import { effectsOf, stagesOf } from '../src/sim/body/body.ts';

/** Lives days by a written routine and prints the body at eight each morning, for tuning `src/content/body.ts`: `node scripts/days.ts [days]`. */
const days = Number(process.argv[2] ?? 14);
const LIVES: readonly (readonly [string, Routine])[] = [
  ['Two meals, two litres, a bed', routineOf({})],
  ['One meal a day', routineOf({ meals: 1 })],
  ['One litre a day', routineOf({ water: 1000 })],
  ['Nothing to eat', routineOf({ meals: 0 })],
  ['Nothing to drink', routineOf({ water: 0 })],
  ['Never lies down', routineOf({ sleeps: false })],
  ['A sofa every night', routineOf({ soft: 0.8 })],
];
for (const [name, routine] of LIVES) {
  console.log(`\n### ${name}\n\n| Day | Food (kcal) | Water (ml) | Rest (h) | Health | Pace | |\n|---|---|---|---|---|---|---|`);
  for (const { day, morning, died } of liveDays(routine, days)) {
    const { food, water, rest } = stagesOf(morning);
    console.log(`| ${day} | ${Math.round(morning.food)} ${food} | ${Math.round(morning.water)} ${water} | ${morning.rest.toFixed(1)} ${rest} | ${morning.health.toFixed(2)} | ${effectsOf(morning, 0).pace.toFixed(2)} | ${died === null ? '' : `dies at ${Math.floor(died)}:00`} |`);
  }
}
