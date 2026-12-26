import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/work.html`, one page with sixteen stills of offices, schools, hotels and malls for the owner to
 * judge. Start `npm run preview` first, then `node scripts/work-gallery.ts [address of the preview]`.
 */
const [SHIBUYA, SAPPORO, HARVARD, SINGAPORE] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=harvard-yard', 'place=marina-bay-sands'];

const STILLS: readonly Still[] = [
  ['The lobby of an office block in Sapporo: a desk, somewhere to wait, and gates before the lifts.', `${SAPPORO}&building=82&floor=0&x=134&z=-169&distance=16&pitch=48&yaw=30`],
  ['One firm works in an open hall, with screens between the desks.', `${SAPPORO}&building=55&floor=1&x=-97.7&z=266.7&distance=19&pitch=50&yaw=30`],
  ['Lawyers, on another floor: dark walls, red carpet, books and files.', `${SAPPORO}&building=30&floor=3&x=-146&z=-134.5&distance=15&pitch=50&yaw=30`],
  ['Four firms and more on one floor, from above. Every one has its own colours and its own way to work.', `${SAPPORO}&building=55&floor=3&x=-104.7&z=257.2&distance=52&pitch=80&yaw=0`],
  ['A classroom.', `${HARVARD}&building=11&floor=1&x=246&z=-28&distance=14&pitch=50&yaw=30`],
  ['A science room, with benches, sinks and microscopes.', `${HARVARD}&building=14&floor=2&x=115.8&z=-10&distance=14&pitch=50&yaw=30`],
  ['The hall of a school, and its canteen on the other side of the wall.', `${HARVARD}&building=14&floor=0&x=111&z=21&distance=18&pitch=46&yaw=30`],
  ['The lobby of a hotel.', `${SAPPORO}&building=97&floor=0&x=242.9&z=-91.8&distance=17&pitch=50&yaw=30`],
  ['A hotel corridor. Every room has its number beside the door.', `${SINGAPORE}&building=108&floor=3&x=-50.9&z=111.8&distance=13&pitch=50&yaw=30`],
  ['A double room with its bathroom.', `${SINGAPORE}&building=108&floor=3&x=-25.7&z=75.1&distance=11&pitch=50&yaw=30`],
  ['A suite at the top of another hotel.', `${SINGAPORE}&building=128&floor=6&x=-768&z=16&distance=13&pitch=50&yaw=30`],
  ['The concourse of a mall. The shops along it stand open.', `${SAPPORO}&building=64&floor=0&x=-135&z=122&distance=22&pitch=45&yaw=210`],
  ['The food court near the top of a mall, with a row of stalls.', `${SHIBUYA}&building=66&floor=4&x=-84&z=118&distance=16&pitch=45&yaw=210`],
  ['A department store, which fills one end of a floor.', `${SHIBUYA}&building=66&floor=1&x=-120&z=126.9&distance=20&pitch=48&yaw=210`],
  ['A weak spot: the map has a mall drawn over this hotel, so a dark patch of the mall’s floor lies in the lobby.', `${SINGAPORE}&building=1&floor=0&x=5.8&z=-79&distance=18&pitch=46&yaw=30`],
  ['A weak spot: in a mall that is a bent ring, straight concourses do not go all the way round, and one shop fills a whole side.', `${SINGAPORE}&building=39&floor=3&distance=75&pitch=80&yaw=0`],
];
await makePage('work', {
  title: 'Offices, schools, hotels and malls, step 8b',
  heading: 'Offices, schools, hotels and malls',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. Every room is made from its building and the seed, so it is the same each time one comes back.',
  stills: STILLS,
});
