import { makePage, type Pair, type Still } from './stills.ts';

/**
 * Makes `docs/look/part1.html`: part 1 as a whole for the owner to judge, with four views as they were before step 9
 * beside what they are now. Start `npm run preview` first, then `node scripts/part1-gallery.ts [address of the preview]
 * [address of a preview of the build before step 9]`. Without the second there are no pairs.
 */
const [SHIBUYA, SAPPORO, LEVITTOWN, SINGAPORE, BOSTON, HARVARD, DIGBETH, ESTATE] = ['place=shibuya-crossing', 'place=sapporo-station', 'place=levittown', 'place=marina-bay-sands', 'place=bowdoin-square', 'place=harvard-yard', 'place=digbeth', 'place=toa-payoh'];

const PAIRS: readonly Pair[] = [
  { caption: 'Before and now: the person from the side. There are views half way between the four as well.', address: `${LEVITTOWN}&x=80&z=-140&distance=6&pitch=16&yaw=290` },
  { caption: 'Before and now: the street level of public housing in Toa Payoh. The blocks stand on void decks.', address: `${ESTATE}&x=-262&z=31&distance=26&pitch=24&yaw=13` },
  { caption: 'Before and now: a large roof in Sapporo.', address: `${SAPPORO}&x=0&z=60&yaw=30&pitch=50&distance=150` },
  { caption: 'Before and now: a church of one room in Boston. It showed rows of windows as if it had floors.', address: `${BOSTON}&x=-14&z=20&yaw=30&pitch=16&distance=46&hour=20` },
];

const STILLS: readonly Still[] = [
  ['Shibuya, a crossing at noon.', `${SHIBUYA}&distance=30&pitch=24&yaw=40`],
  ['The same place from 120 m.', `${SHIBUYA}&distance=120&pitch=40`],
  ['Half past two at night. Some shutters are down, and the machines are still lit.', `${SHIBUYA}&x=-135.5&z=-80&distance=24&pitch=20&yaw=160&hour=2.5`],
  ['Levittown at dusk.', `${LEVITTOWN}&x=94&z=-140&distance=34&pitch=30&hour=18.5`],
  ['Marina Bay from far above.', `${SINGAPORE}&distance=1200&pitch=40`],
  ['Rain there. Palms and wide trees grow only where it is warm.', `${SINGAPORE}&x=-120&z=-60&distance=26&pitch=26&yaw=20&weather=rain`],
  ['Somebody left the lights on.', `${SHIBUYA}&x=-21&z=126&yaw=20&pitch=25&distance=16&hour=21`],
  ['A void deck in the morning: tables for chess, benches, letter boxes and the lifts.', `${ESTATE}&building=d377e8f1-323d-4897-b74c-6a5a240c68eb&floor=0&distance=24&pitch=34&yaw=40&hour=9`],
  ['A place with hardly any map: Lalibela, where one of 122 buildings has a height. Streets, woods and houses are guessed from what there is.', 'place=lalibela&distance=70&pitch=30&yaw=30'],
  ['And one with less: seven buildings by a crossroads in Kansas. The game warns, and starts.', 'place=kansas-crossroads&x=170&z=310&distance=60&pitch=26&yaw=60'],
  ['A house in the rain. None falls in the rooms.', `${LEVITTOWN}&building=13c3ebfc-9deb-4399-9195-47b38b7fa1ad&floor=0&x=98&z=-162&distance=20&pitch=30&yaw=200&weather=rain`],
  ['A one-room flat in Shibuya, lived in for years.', `${SHIBUYA}&building=c354a767-386c-4dbd-bd0f-7e0bc159139f&floor=2&x=-73.53&z=215.55&distance=11&pitch=48&yaw=200&hour=8.5`],
  ['One floor of a block in Sapporo from above. No two homes are alike.', `${SAPPORO}&building=b9c82e77-d7e7-48c5-9a37-b82db96e9cbb&floor=4&x=-155&z=-199&distance=62&pitch=84&yaw=0`],
  ['A ward for children in Boston.', `${BOSTON}&building=0941991c-1a78-4e49-ad5b-616bba1e1896&floor=4&x=-286.07&z=-159.88&distance=14&pitch=52&yaw=30`],
  ['Two classrooms of a primary school. Each has its own age, its own walls and its own mess.', `${HARVARD}&building=da0762bc-6ad4-42fb-adcb-d8627dcae296&floor=1&distance=14&pitch=48&yaw=30&hour=10`],
  ['A mall, with sliding doors three metres wide at its entrances.', `${SINGAPORE}&building=e5e7a40a-5b47-4ef8-bb77-1fb34062c711&floor=0&distance=34&pitch=40&yaw=30`],
  ['A mall in Shibuya: books on this side, more shops across the way.', `${SHIBUYA}&building=6e6ecba1-6019-4310-beea-21226ded85a0&floor=0&distance=26&pitch=40&yaw=30`],
  ['A restaurant at eight in the evening.', `${SHIBUYA}&building=5951d75f-fae4-444f-96f9-4005cbb2bfee&floor=1&x=-191.2&z=92.8&distance=17&pitch=58&yaw=30&hour=20`],
  ['The hall of a very large station.', `${SAPPORO}&building=a62ef5fa-5120-4ce1-897d-9dd2b38e1a8c&floor=0&x=2&z=-5&distance=24&pitch=34&yaw=15`],
  ['A factory where clothes are sewn.', `${DIGBETH}&building=5fa55574-d38d-4589-8b87-898eaaba4309&floor=0&x=-42&z=-61&distance=17&pitch=48&yaw=30`],
  ['A parking deck at night. Each column stands in a gap of its own.', `${SINGAPORE}&building=77a197a7-becc-48db-bd3b-2553ac7ec927&floor=1&x=193&z=-773&distance=20&pitch=36&yaw=60&hour=23`],
  ['The cellar under a house.', `${DIGBETH}&building=e8ea62af-fe6e-4f0b-9939-10f7fa91836f&floor=-1&distance=13&pitch=50&yaw=30`],
  ['A weak spot: the map calls this dome of glass a public building 38 m high, so it is a hall of stone.', `${SINGAPORE}&x=414&z=-60&yaw=0&pitch=14&distance=60`],
  ['A weak spot: a car park on the ground is strips of road with cars on them. Step 10 is about that.', `${SINGAPORE}&x=-49&z=459&yaw=30&pitch=26&distance=46`],
];

await makePage('part1', {
  title: 'Part 1, the place',
  heading: 'Part 1, the place',
  intro: 'Stills from the game itself at High, from the recorded public landmarks: four views before step 9 and now, then twenty-four of the whole.',
  stills: STILLS,
  pairs: PAIRS,
  most: 330_000,
});
