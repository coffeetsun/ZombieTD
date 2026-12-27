import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/days.html`: a day in pictures, the street and a room before and after the power fails, a fridge on
 * the first day and the tenth, and the panel of the body in each stage. Start `npm run preview` first, then
 * `node scripts/days-gallery.ts [address of the preview]`. The numbers below come from `scripts/days.ts` and `scripts/loot-sheet.ts`.
 */
const HOUSE = 'place=levittown&building=13c3ebfc-9deb-4399-9195-47b38b7fa1ad';
const [BED, KITCHEN] = [`${HOUSE}&floor=1&distance=9&pitch=48`, `${HOUSE}&floor=0&x=97&z=-159&distance=9&pitch=48`];
const STREET = 'place=shibuya-crossing&x=203&z=88&hour=22&distance=30&pitch=34&yaw=20';
const FLAT = 'place=toa-payoh&building=0&floor=2&distance=14&yaw=20&pitch=52';
const FRIDGE = 'ui=1&place=sapporo-station&building=f626ddb6-b0e0-498b-95cf-291ebc583a05&floor=4&x=-132.5&z=-198.4&distance=8&pitch=50&yaw=30&open=fridge';
/** Hours after nine on the first morning. */
const [MORNING, NIGHT, DARK, TENTH] = [23, 13, 130, 9 * 24 + 3];

const STILLS: readonly Still[] = [
  ['A day, 1 of 6. The second morning, after a night in a bed. At the upper right the day and the hour, the button that stops everything, and four speeds. While somebody is well nothing else is said.', `ui=1&${BED}&after=${MORNING}&hour=8&hud=play`],
  ['2 of 6. A drink at the sink. The water still runs clear.', `ui=1&${KITCHEN}&after=${MORNING}&hour=8.3&hud=play&use=water`],
  ['3 of 6. Something hot: what they carry that can be cooked, and bad water that can be boiled.', `ui=1&${KITCHEN}&after=${MORNING + 1}&hour=9&hud=play&use=cook&carry=raw-meat-pack,rice-bag,water-bottle-large`],
  ['4 of 6. The afternoon on a sofa, sped up. A sofa will do for a night as well, though not as good as a bed.', `ui=1&${KITCHEN}&after=${MORNING + 7}&hour=15&hud=play&pose=sit&needs=low`],
  ['5 of 6. Evening. The lamp was switched on beside the door. It is seen from the street, and the choices at the bed say so.', `ui=1&${BED}&after=${NIGHT}&hour=22&lamp=1&hud=play&pose=lie&needs=low`],
  ['6 of 6. Asleep. A night goes by in nine seconds, unless something comes.', `ui=1&${BED}&after=${NIGHT + 3}&hour=1&hud=asleep&pose=lie`],
  ['A street in Shibuya on the first evening. The power is still on, though nobody pays for it.', `${STREET}&after=${NIGHT}`],
  ['The same street on the sixth day, when the power is gone.', `${STREET}&after=${DARK}`],
  ['With a torch. It is seen from thirty metres.', `${STREET}&after=${DARK}&distance=17&carry=torch:1&torch=1`],
  ['A floor of flats on the sixth evening.', `${FLAT}&after=${DARK}&hour=21`],
  ['The same with a torch. It runs for a day, and takes new batteries by itself while there are any.', `${FLAT}&after=${DARK}&hour=21&carry=torch:1&torch=1`],
  ['A lantern shines all around.', `${BED}&after=${DARK}&hour=22&carry=lantern:1&torch=1`],
  ['A fridge on the first day.', `${FRIDGE}&after=2&choose=1`],
  ['The same fridge on the tenth day. What spoils has spoiled, and says so.', `${FRIDGE}&after=${TENTH}&choose=1`],
  ['The body when all is well.', `ui=1&${BED}&after=${MORNING}&hour=8&hud=body&needs=fine`],
  ['Half a day later: peckish, a little thirsty, sleepy. Nothing is slower yet.', `ui=1&${BED}&after=${MORNING}&hour=20&hud=body&needs=low`],
  ['After a day without.', `ui=1&${BED}&after=${MORNING}&hour=11&hud=body&needs=bad`],
  ['On the third day. They walk slower and hang their head.', `ui=1&${BED}&after=${MORNING}&hour=11&hud=body&needs=worst`],
  ['Near the end.', `ui=1&${BED}&after=${MORNING}&hour=11&hud=body&needs=dying`],
  ['And past it. The game goes back to when they last woke behind a closed door.', `ui=1&${BED}&after=${DARK}&hour=16&hud=dead&needs=dying`],
];

const table = (head: string, rows: readonly string[]): string => `<table><tr>${head.split('|').map((c) => `<th>${c}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.split('|').map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
await makePage('days', {
  title: 'The days, part 2 step 2',
  heading: 'The body, time and sleep, power and water',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. The power here fails on day 5 and the water on day 10; each game has its own days for it.',
  stills: STILLS,
  after: `<h2>How fast</h2><p>Two meals and two litres a day keep somebody well for as long as one likes. These are what comes of doing without.</p>${table('Without|The next morning|After two days|After three|After a week|In the end', [
    'Food|peckish|weak: a sixth slower|the same|in danger: a third slower, a third of their health gone|dies on day 12',
    'Water|parched, a little slower|in danger: a third slower|dies on the afternoon of day 4||',
    'Sleep|very tired, a little slower|falls asleep where they stand, before the second night is over|||',
  ])}<h2>What a place holds</h2><p>Food and drink for one person that is still good, with the power gone in the middle of day 6. What wants a pot is raw meat, rice, pasta and flour.</p>${table('|Day 1: as it is, with a pot, drink|Day 7|Day 14', [
    'A flat in Shibuya|2.3, 2.5, 1.2 days|1.7, 2.2, 0.8|1.6, 2.2, 0.8',
    'A house in Levittown|3.8, 0.7, 0.9 days|3.5, 0.5, 0.7|3.3, 0.5, 0.6',
    'A convenience shop in Shibuya|111, 39, 30 days|100, 32, 25|99, 28, 24',
    'A supermarket in Levittown|928, 479, 536 days|783, 330, 473|682, 288, 358',
  ])}`,
});
