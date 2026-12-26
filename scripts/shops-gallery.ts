import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/shops.html`, one page with sixteen stills of shops, places to eat, a hospital and stations for the
 * owner to judge. Start `npm run preview` first, then `node scripts/shops-gallery.ts [address of the preview]`.
 */
const [SHIBUYA, LEVITTOWN, BOSTON] = ['place=shibuya-crossing', 'place=levittown', 'place=bowdoin-square'];

const STILLS: readonly Still[] = [
  ['A convenience shop on the first floor in Shibuya: open fridges along the wall, low shelves in rows.', `${SHIBUYA}&building=82b6dfc2-e44e-42ba-83c2-cc1302c9986e&floor=1&x=-238.3&z=-61.2&distance=12&pitch=52&yaw=30`],
  ['A pharmacy, with shelf after shelf of small white boxes. This is where medicine will be found.', `${SHIBUYA}&building=6e6ecba1-6019-4310-beea-21226ded85a0&floor=0&x=-229.7&z=160.9&distance=12&pitch=52&yaw=30`],
  ['A hardware shop between bare blocks.', `${SHIBUYA}&building=5113e76b-2a2c-4009-9403-7a93b0868506&floor=1&x=-220.3&z=-156.1&distance=12&pitch=52&yaw=30`],
  ['Clothes: rails, folded piles, dummies and a cubicle to try things on.', `${SHIBUYA}&building=66799df8-b9c1-458f-b7e2-4c109ba15769&floor=0&x=-210.3&z=-80.5&distance=12&pitch=52&yaw=210`],
  ['A noodle place. One eats at the counter, and the kitchen is behind it.', `${SHIBUYA}&building=7da3db31-ec78-4b41-a353-9b37ac7717a5&floor=1&x=-41.3&z=-249.9&distance=13&pitch=52&yaw=30`],
  ['A restaurant with its kitchen at the back.', `${SHIBUYA}&building=5951d75f-fae4-444f-96f9-4005cbb2bfee&floor=1&x=-191.2&z=92.8&distance=17&pitch=58&yaw=30`],
  ['A bar two floors up at 22:00.', `${SHIBUYA}&building=d6e4101a-634c-40c6-8ee6-583776c1454a&floor=2&x=-241.7&z=-15.6&distance=10&pitch=46&yaw=30&hour=22`],
  ['Shops and places to eat of one corner from above. No two are the same room.', `${SHIBUYA}&building=dae4c9b0-ea85-4341-a937-96e7fca33a33&floor=0&distance=42&pitch=78&yaw=20`],
  ['A supermarket in Levittown, with a number over every aisle.', `${LEVITTOWN}&building=1595b2b3-6d2d-4a0b-84f7-2ee178cc0a74&floor=0&distance=26&pitch=52&yaw=30`],
  ['A hospital’s ward floor in Boston. Beds along the windows, stores and the nurses in the middle.', `${BOSTON}&building=0941991c-1a78-4e49-ad5b-616bba1e1896&floor=3&x=-281&z=-146&distance=52&pitch=80&yaw=0`],
  ['The children’s ward upstairs, and one for grown people next door.', `${BOSTON}&building=0941991c-1a78-4e49-ad5b-616bba1e1896&floor=4&x=-286.07&z=-159.88&distance=14&pitch=52&yaw=30`],
  ['The operating theatre, two floors below.', `${BOSTON}&building=0941991c-1a78-4e49-ad5b-616bba1e1896&floor=1&x=-281.87&z=-146.28&distance=13&pitch=50&yaw=30`],
  ['The cells of a police station. The bars stand open for now.', `${BOSTON}&building=1f34378b-6250-434e-85c2-064a8e4fc731&floor=0&x=270.78&z=-5.58&distance=19&pitch=60&yaw=200`],
  ['The hall of a fire station, with coats, boots and hoses along the wall.', `${BOSTON}&building=707eadf9-aeea-494c-9c01-7e0282a6d6b3&floor=0&x=-160.6&z=91.11&distance=20&pitch=50&yaw=30`],
  ['A weak spot: far from the street, a very large hospital has big stores and meeting rooms one behind the other.', `${BOSTON}&building=cfad3ad8-b4c3-478f-baf7-d9ec54e8036b&floor=0&x=-32.47&z=-118.82&distance=24&pitch=60&yaw=30`],
  ['A weak spot: the hall of a mall is still bare. Malls come in step 8b.', `${SHIBUYA}&building=81d6aff0-29e6-4a32-94a2-f3052982a365&floor=0&distance=30&pitch=50&yaw=80`],
];
await makePage('shops', {
  title: 'Shops, food, hospitals and stations, step 8a',
  heading: 'Shops, food, hospitals and stations',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. Every room is made from its building and the seed, so it is the same each time one comes back.',
  stills: STILLS,
});
