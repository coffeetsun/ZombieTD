import { liveDays, type Routine, routineOf } from '../src/sim/body/routine.ts';
import { type Body, effectsOf, feverOf, freshBody, stagesOf } from '../src/sim/body/body.ts';
import { bind, bleeding, clean, medicate, isSoaked, sew, splint, stageOf, type Wound, wounded } from '../src/sim/body/wounds.ts';

/**
 * Lives days by a written routine and prints the body at eight each morning, for tuning `src/content/body.ts` and
 * `wounds.ts`: `node scripts/days.ts [days]`. The last ones begin with a wound, given at eight on the first morning.
 */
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

type Given = Pick<Wound, 'kind' | 'place' | 'deep' | 'luck'>;
/** Luck that is neither good nor bad, and luck that is as bad as can be. */
const [PLAIN, BAD] = [[0.9, 0.9], [0.05, 0.02]] as const;
const wound = (kind: Given['kind'], place: Given['place'], deep: number, luck: Given['luck'] = PLAIN): Given => ({ kind, place, deep, luck });
/** Each morning a new bandage where the old one is soaked. */
const bandages = (body: Body, minute: number): Body => body.wounds.reduce((b, w, i) => (w.bound === null || isSoaked(w, minute) ? bind(b, i, 'bandage', minute) : b), body);
const treated = (body: Body): Body => body.wounds.reduce((b, _, i) => bind(clean(b, i, 1, 485), i, 'bandage', 490), body);
const HURT: readonly (readonly [string, readonly Given[], ((body: Body) => Body) | null])[] = [
  ['A bite on the arm, cleaned and bound at once', [wound('bite', 'arm-left', 0.6)], treated],
  ['A bite on the arm, and nothing done about it', [wound('bite', 'arm-left', 0.6)], null],
  ['The same with bad luck: fever, and it festers', [wound('bite', 'arm-left', 0.6, BAD)], null],
  ['The same with bad luck and the medicine on the first day', [wound('bite', 'arm-left', 0.6, BAD)], (b) => medicate(treated(b), 600)],
  ['A deep wound in the leg, bound', [wound('deep', 'leg-left', 0.6)], treated],
  ['A deep wound in the leg, sewn and bound', [wound('deep', 'leg-left', 0.6)], (b) => sew(treated(b), 0, true, 500)],
  ['A deep wound in the leg, and nothing done about it', [wound('deep', 'leg-left', 0.6)], null],
  ['A foot cut on glass, bound', [wound('cut', 'foot-left', 0.5)], treated],
  ['A foot cut on glass, and nothing done about it', [wound('cut', 'foot-left', 0.5)], null],
  ['A sprained foot after a fall, held still', [wound('sprain', 'foot-right', 0.5), wound('bruise', 'arm-left', 0.4)], (b) => splint(b, 0, 500)],
  ['A sprained foot after a fall, and nothing done about it', [wound('sprain', 'foot-right', 0.5), wound('bruise', 'arm-left', 0.4)], null],
  ['Scratches, a bruise and a cut hand', [wound('scratch', 'arm-right', 0.5), wound('bruise', 'chest', 0.5), wound('cut', 'hand-left', 0.5)], treated],
];
for (const [name, given, treat] of HURT) {
  const hurt = given.reduce((b, w) => wounded(b, w, 480), freshBody());
  console.log(`\n### ${name}\n\n| Day | Health | Pace | Blows | Hands | Bleeds in an hour | Fever | Wounds | |\n|---|---|---|---|---|---|---|---|---|`);
  for (const { day, morning, died } of liveDays({ ...routineOf({}), ...(treat ? { tends: bandages } : {}) }, days, treat ? treat(hurt) : hurt)) {
    const minute = (day - 1) * 1440 + 480;
    const { pace, blows, hands } = effectsOf(morning, minute);
    const wounds = morning.wounds.map((w) => `${w.kind} ${stageOf(w)}${w.festers ? ', festers' : ''} ${Math.round(w.left * 100)}%`).join('; ');
    console.log(`| ${day} | ${morning.health.toFixed(2)} | ${pace.toFixed(2)} | ${blows.toFixed(2)} | ${hands.toFixed(2)} | ${bleeding(morning, minute).toFixed(3)} | ${Math.round(feverOf(morning, minute) * 100)}% | ${wounds} | ${died === null ? '' : `dies at ${Math.floor(died)}:00`} |`);
    if (morning.wounds.length === 0 && morning.ill.length === 0 && day > 1) break;
  }
}
