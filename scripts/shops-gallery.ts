import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/shops.html`, one page with sixteen stills of shops, places to eat, a hospital and stations for the
 * owner to judge. Start `npm run preview` first, then `node scripts/shops-gallery.ts [address of the preview]`.
 */
const [SHIBUYA, LEVITTOWN, BOSTON] = ['place=shibuya-crossing', 'place=levittown', 'place=bowdoin-square'];

const STILLS: readonly Still[] = [
  ['A convenience shop on the first floor in Shibuya: open fridges along the wall, low shelves in rows.', `${SHIBUYA}&building=6&floor=1&x=-238.3&z=-61.2&distance=12&pitch=52&yaw=30`],
  ['A pharmacy, with shelf after shelf of small white boxes. This is where medicine will be found.', `${SHIBUYA}&building=127&floor=0&x=-229.7&z=160.9&distance=12&pitch=52&yaw=30`],
  ['A hardware shop between bare blocks.', `${SHIBUYA}&building=106&floor=1&x=-220.3&z=-156.1&distance=12&pitch=52&yaw=30`],
  ['Clothes: rails, folded piles, dummies and a cubicle to try things on.', `${SHIBUYA}&building=15&floor=0&x=-210.3&z=-80.5&distance=12&pitch=52&yaw=210`],
  ['A noodle place. One eats at the counter, and the kitchen is behind it.', `${SHIBUYA}&building=0&floor=1&x=-41.3&z=-249.9&distance=13&pitch=52&yaw=30`],
  ['A restaurant with its kitchen at the back.', `${SHIBUYA}&building=11&floor=1&x=-191.2&z=92.8&distance=17&pitch=58&yaw=30`],
  ['A bar two floors up at 22:00.', `${SHIBUYA}&building=12&floor=2&x=-241.7&z=-15.6&distance=10&pitch=46&yaw=30&hour=22`],
  ['Shops and places to eat of one corner from above. No two are the same room.', `${SHIBUYA}&building=64&floor=0&distance=42&pitch=78&yaw=20`],
  ['A supermarket in Levittown, with a number over every aisle.', `${LEVITTOWN}&building=7&floor=0&distance=26&pitch=52&yaw=30`],
  ['A hospital’s ward floor in Boston. Beds along the windows, stores and the nurses in the middle.', `${BOSTON}&building=296&floor=3&x=-281&z=-146&distance=52&pitch=80&yaw=0`],
  ['One of the wards upstairs, for six, and the children’s next door.', `${BOSTON}&building=296&floor=4&x=-286.07&z=-159.88&distance=14&pitch=52&yaw=30`],
  ['The operating theatre, two floors below.', `${BOSTON}&building=296&floor=1&x=-281.87&z=-146.28&distance=13&pitch=50&yaw=30`],
  ['The cells of a police station. The bars stand open for now.', `${BOSTON}&building=226&floor=0&x=270.78&z=-5.58&distance=19&pitch=60&yaw=200`],
  ['The hall of a fire station, with coats, boots and hoses along the wall.', `${BOSTON}&building=73&floor=0&x=-160.6&z=91.11&distance=20&pitch=50&yaw=30`],
  ['A weak spot: far from the street, a very large hospital has big stores and meeting rooms one behind the other.', `${BOSTON}&building=172&floor=0&x=-32.47&z=-118.82&distance=24&pitch=60&yaw=30`],
  ['A weak spot: the hall of a mall is still bare. Malls come in step 8c.', `${SHIBUYA}&building=289&floor=0&distance=30&pitch=50&yaw=80`],
];
await makePage('shops', {
  title: 'Shops, food, hospitals and stations, step 8a',
  heading: 'Shops, food, hospitals and stations',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. Every room is made from its building and the seed, so it is the same each time one comes back.',
  stills: STILLS,
});
