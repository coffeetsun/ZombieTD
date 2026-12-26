import { makePage, type Pair, type Still } from './stills.ts';

/**
 * Makes `docs/look/map.html`: what step 10 put right, with a view of the build before it beside each. Start `npm run
 * preview` first, then `node scripts/map-gallery.ts [address of the preview] [address of a preview of the build before
 * step 10]`. That one has no recording of Jurong East of its own: put `tests/places/full/jurong-east.raw.json.gz` into
 * its `tests/places/`, without what the older game did not read. Without the second address there are no pairs.
 */
const [SHIBUYA, LEVITTOWN, SINGAPORE, HARVARD, DIGBETH, ESTATE, JURONG] = ['place=shibuya-crossing', 'place=levittown', 'place=marina-bay-sands', 'place=harvard-yard', 'place=digbeth', 'place=toa-payoh', 'place=jurong-east'];

/** One for each thing the owner wrote. The numbers are of nine landmarks together. */
const PAIRS: readonly Pair[] = [
  { caption: '“Some building right now in game but in reality it’s just a pillar to hold the train track.” Jurong East, Singapore. The long red houses lay where the railway runs; now it is there, on its columns. 87 “buildings” in nine places were none, and 45 of them had been made into homes. Now there are none of those left.', address: `${JURONG}&x=-222&z=-306&yaw=100&pitch=26&distance=80` },
  { caption: '“It’s just a road crossing bridge but in game it’s a residential building.” Shibuya: a deck for people on foot, which was a shop three floors high.', address: `${SHIBUYA}&x=30&z=140&yaw=-20&pitch=38&distance=90` },
  { caption: '“Train track, maybe cause 2 track became 1, the other simply went missing.” Jurong East station from above: 10 stretches of track before, 14 now, and 6.0 km in place of 4.0.', address: `${JURONG}&x=30&z=30&yaw=-20&pitch=50&distance=260` },
  { caption: '“The park looks so barebone.” The park of Toa Payoh: paths that join its gates, a flower bed, a shelter, benches, lamps, exercise bars. 1,715 things in parks before, 4,652 now, and 85 paths.', address: `${ESTATE}&x=160&z=30&yaw=60&pitch=36&distance=75` },
  { caption: '“Car shouldn’t be randomly parked.” Levittown: a car park with marked bays, and drives beside the houses. 2,272 of 2,522 cars stood outside any bay; now none does.', address: `${LEVITTOWN}&x=5&z=127&yaw=203&pitch=38&distance=85` },
  { caption: '“A mall will have a drop off point, for taxis or cars.” And “balcony on a mall”. Marina Bay: a bay off the road, posts, a rail to queue at, a sign for taxis, and a terrace over the door. 70 drop-offs in nine places, where there were none.', address: `${SINGAPORE}&x=-88&z=-1&yaw=79&pitch=26&distance=44` },
  { caption: '“Underground carpark hence underground entrance, usually malls or hotels.” A hotel at Marina Bay: the gate with its barrier and booth, and the lane to it. 23 car parks below ground have a way down; none had one.', address: `${SINGAPORE}&x=2&z=-90&yaw=-120&pitch=36&distance=52` },
  { caption: '“Like balcony on a … house.” Flats in Jurong East, with washing, plants and boxes on their balconies. 3,593 balconies before, in one kind; 11,860 now, in five.', address: `${JURONG}&x=-335&z=-104&yaw=25&pitch=14&distance=28` },
  { caption: '“Car needs to be drivable.” That is for later. The roads are ready: they know their lanes and which way cars go in each, and nothing stands in the way of a car. The yellow house in the road was a bus shelter.', address: `${JURONG}&x=289&z=131&yaw=57&pitch=50&distance=90` },
  { caption: 'You did not write of this one, but you may have seen it: towers that stood as low houses. The map gives the floors of many blocks in Singapore only on their parts. This block in Jurong East has 38 floors, and had 2. There were 20 such towers in nine places.', address: `${JURONG}&x=60&z=-160&yaw=60&pitch=12&distance=165` },
];

const STILLS: readonly Still[] = [
  ['Down the ramp into the car park of a mall in Jurong East, on foot.', `${JURONG}&building=a24f1411-35fd-443c-82d1-97e9fcb0c159&floor=-1&x=251.9&z=148.9&yaw=80&pitch=38&distance=24`],
  ['Under the railway, where the long houses were.', `${JURONG}&x=-222&z=-306&yaw=20&pitch=12&distance=34`],
  ['Gardens by the Bay. The steel trees were towers of flats.', `${SINGAPORE}&x=342&z=130&yaw=20&pitch=20&distance=90`],
  ['The park of Toa Payoh at half past eight in the evening.', `${ESTATE}&x=165&z=25&yaw=50&pitch=30&distance=44&hour=20.5`],
  ['A station in Birmingham with its platforms. Nobody can climb onto one yet.', `${DIGBETH}&x=-215&z=-60&yaw=40&pitch=30&distance=90`],
  ['Levittown: a roof for a car beside a house, with its drive.', `${LEVITTOWN}&x=184&z=168&yaw=20&pitch=30&distance=28`],
  ['A weak spot: the map calls Harvard Yard a square, so it is paved. The real one is a lawn with old trees. Its roofs are right now: the map says which have slopes.', `${HARVARD}&x=-60&z=20&yaw=60&pitch=38&distance=130`],
  ['A weak spot: Miyashita Park in Shibuya is a garden on the roof of a mall. The mall is there now, and its roof is bare.', `${SHIBUYA}&x=60&z=-160&yaw=-120&pitch=45&distance=150`],
];

await makePage('map', {
  title: 'Part 1, step 10: a truer map',
  heading: 'Step 10: a truer map',
  intro: 'What you found wrong around you, looked for at public places, before and now. Then eight more views; the last two are weak spots.',
  stills: STILLS,
  pairs: PAIRS,
  most: 330_000,
});
