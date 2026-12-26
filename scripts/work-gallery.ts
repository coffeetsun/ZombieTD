import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/work.html`, one page with sixteen stills of offices, schools, hotels and malls for the owner to
 * judge. Start `npm run preview` first, then `node scripts/work-gallery.ts [address of the preview]`.
 */
const [SHIBUYA, SAPPORO, HARVARD, SINGAPORE] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=harvard-yard', 'place=marina-bay-sands'];

const STILLS: readonly Still[] = [
  ['The lobby of an office block in Sapporo: a desk, somewhere to wait, and gates before the lifts.', `${SAPPORO}&building=3805b1e5-afa1-4d84-a1a9-c3385a51903e&floor=0&x=134&z=-169&distance=16&pitch=48&yaw=30`],
  ['One firm works in an open hall, with screens between the desks.', `${SAPPORO}&building=5162386b-2896-42f3-95e2-32737f8ea35c&floor=1&x=-97.7&z=266.7&distance=19&pitch=50&yaw=30`],
  ['Lawyers, on another floor: dark walls, red carpet, books and files.', `${SAPPORO}&building=149ee9e0-b754-4c3b-87b9-9f7d8dd96dbf&floor=3&x=-146&z=-134.5&distance=15&pitch=50&yaw=30`],
  ['Four firms and more on one floor, from above. Every one has its own colours and its own way to work.', `${SAPPORO}&building=5162386b-2896-42f3-95e2-32737f8ea35c&floor=3&x=-104.7&z=257.2&distance=52&pitch=80&yaw=0`],
  ['A classroom.', `${HARVARD}&building=92513c36-94ba-48a0-a32c-500b5315f922&floor=1&x=246&z=-28&distance=14&pitch=50&yaw=30`],
  ['A science room, with benches, sinks and microscopes.', `${HARVARD}&building=d4ee8c41-5229-48bf-bd43-3b20afc460f2&floor=2&x=115.8&z=-10&distance=14&pitch=50&yaw=30`],
  ['The hall of a school, and its canteen on the other side of the wall.', `${HARVARD}&building=d4ee8c41-5229-48bf-bd43-3b20afc460f2&floor=0&x=111&z=21&distance=18&pitch=46&yaw=30`],
  ['The lobby of a hotel.', `${SAPPORO}&building=c17941e2-7ed8-4648-ad96-aa92a9ea8283&floor=0&x=242.9&z=-91.8&distance=17&pitch=50&yaw=30`],
  ['A hotel corridor. Every room has its number beside the door.', `${SINGAPORE}&building=7d232bb7-aed7-4f8c-b4a8-f26a0fc0366c&floor=3&x=-50.9&z=111.8&distance=13&pitch=50&yaw=30`],
  ['A double room with its bathroom.', `${SINGAPORE}&building=7d232bb7-aed7-4f8c-b4a8-f26a0fc0366c&floor=3&x=-25.7&z=75.1&distance=11&pitch=50&yaw=30`],
  ['A suite at the top of another hotel.', `${SINGAPORE}&building=c0a6ec89-c631-477b-a861-190d100ae8b7&floor=6&x=-768&z=16&distance=13&pitch=50&yaw=30`],
  ['The concourse of a mall. The shops along it stand open.', `${SAPPORO}&building=862c6075-de84-4186-9d44-c0274100a3fa&floor=0&x=-135&z=122&distance=22&pitch=45&yaw=210`],
  ['The food court near the top of a mall, with a row of stalls.', `${SHIBUYA}&building=90d817ee-b8cf-478d-9205-0bb9f431115b&floor=6&x=-98.6&z=-190.7&distance=18&pitch=45&yaw=300`],
  ['A department store, which fills one end of a floor.', `${SHIBUYA}&building=28365600-1fac-437a-bc6e-873114dfbb2e&floor=4&x=-2&z=216&distance=18&pitch=46&yaw=210`],
  ['A weak spot: the map has a mall drawn over this hotel, so a dark patch of the mall’s floor lies in the lobby.', `${SINGAPORE}&building=32bc3ee0-3a08-4d83-b6e6-30581bc54cf6&floor=0&x=5.8&z=-79&distance=18&pitch=46&yaw=30`],
  ['A weak spot: in a mall that is a bent ring, straight concourses do not go all the way round, and one shop fills a whole side.', `${SINGAPORE}&building=0d5501ed-70e8-4833-9978-00eb8de2fb1e&floor=3&distance=75&pitch=80&yaw=0`],
];
await makePage('work', {
  title: 'Offices, schools, hotels and malls, step 8b',
  heading: 'Offices, schools, hotels and malls',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. Every room is made from its building and the seed, so it is the same each time one comes back.',
  stills: STILLS,
});
