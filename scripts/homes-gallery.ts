import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/homes.html`, one page with twelve stills of furnished homes for the owner to judge.
 * Start `npm run preview` first, then `node scripts/homes-gallery.ts [address of the preview]`.
 */
const [SHIBUYA, SAPPORO, LEVITTOWN, MARINA] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=levittown', 'place=marina-bay-sands'];

const STILLS: readonly Still[] = [
  ['A family’s living room, fourth floor in Sapporo: a heated table, a piano, a corner to play in.', `${SAPPORO}&building=2&floor=4&x=-251.5&z=-94.59&distance=11&pitch=48&yaw=120`],
  ['A one-room flat in Shibuya. Somebody sleeps on the floor and reads a lot.', `${SHIBUYA}&building=9&floor=2&x=-73.53&z=215.55&distance=11&pitch=48&yaw=200`],
  ['One floor of one block from above: twenty-odd homes, and no two alike.', `${SAPPORO}&building=29&floor=4&x=-155&z=-199&distance=62&pitch=84&yaw=0`],
  ['The corridor outside. Every flat has its number; some have a mat, a parcel, a bicycle.', `${SHIBUYA}&building=9&floor=2&x=-93.83&z=218.25&distance=10&pitch=45&yaw=20`],
  ['The lobby of a block, with letter boxes, a notice board and a bench.', `${SAPPORO}&building=1&floor=0&x=-133.96&z=-134.97&distance=10&pitch=45&yaw=120`],
  ['A family flat at 21:00. Lamps are lit where the windows are lit from outside.', `${SAPPORO}&building=3&floor=4&x=-133.69&z=-203.24&distance=12&pitch=48&yaw=30&hour=21`],
  ['A child’s room with a bunk bed.', `${SAPPORO}&building=3&floor=4&x=-135.14&z=-207.4&distance=9&pitch=48&yaw=30`],
  ['The kitchen of people who share a flat.', `${SAPPORO}&building=3&floor=4&x=-121.8&z=-201.85&distance=8&pitch=48&yaw=30`],
  ['A house in Levittown, ground floor.', `${LEVITTOWN}&building=15&floor=0&x=-28.6&z=235.26&distance=16&pitch=60&yaw=20`],
  ['Upstairs in another house, where an old couple lives.', `${MARINA}&building=9&floor=1&x=67.54&z=722.79&distance=14&pitch=55&yaw=20`],
  ['On a balcony, with the room behind it and the street below.', `${SAPPORO}&building=7&floor=4&x=-41.98&z=-152.46&distance=9&pitch=40&yaw=30`],
  ['A weak spot: the middle of a very deep block has no windows, so it is storage, and there is too much of it.', `${SAPPORO}&building=29&floor=4&x=-158&z=-200&distance=22&pitch=55&yaw=20`],
];

await makePage('homes', {
  title: 'Homes, step 7',
  heading: 'Homes',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. Every home is made from its building and the seed, so it is the same each time one comes back.',
  stills: STILLS,
});
