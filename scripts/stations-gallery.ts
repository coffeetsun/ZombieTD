import { makePage, type Pair, type Still } from './stills.ts';

/**
 * Makes `docs/look/stations.html`: every landmark's stations before and now, the train, escalators, and what the check
 * of stairs found. Start `npm run preview` first, then `node scripts/stations-gallery.ts [address of the preview]
 * [address of a preview of the build before]`. Without the second address there are no pairs.
 */
const [JURONG, SAPPORO, SHIBUYA, DIGBETH, BOSTON, MARINA, HARVARD, ESTATE] = ['place=jurong-east', 'place=sapporo-station', 'place=shibuya-crossing', 'place=digbeth', 'place=bowdoin-square', 'place=marina-bay-sands', 'place=harvard-yard', 'place=toa-payoh'];

const PAIRS: readonly Pair[] = [
  { caption: 'Jurong East, Singapore. The tracks ran into the station and were not seen again. Now they go through it, with three platforms under their roofs, 11.5 m over the street, and trains at three of the six edges.', address: `${JURONG}&x=60&z=100&yaw=60&pitch=30&distance=110` },
  { caption: 'Sapporo station. The hall of shops stood where the trains run. Now eight tracks and seven platforms lie over the hall, and the shops of the floor that went are in passages below it.', address: `${SAPPORO}&x=-20&z=60&yaw=10&pitch=35&distance=130` },
  { caption: 'Shibuya, the upper line: two tracks 10.4 m up, with a platform between them.', address: `${SHIBUYA}&x=160&z=90&yaw=20&pitch=32&distance=90` },
  { caption: 'Digbeth, Birmingham: the platforms were painted slabs that nobody could climb. Now stairs lead up to them, trains stand there, and there are benches and roofs.', address: `${DIGBETH}&x=-235&z=-80&yaw=40&pitch=30&distance=80` },
  { caption: 'Bowdoin, Boston. The way down of 27 m² was all there was. Now stairs lead from it to a hall with gates, and from there down to the platform.', address: `${BOSTON}&building=150&floor=-1&pitch=45&distance=22`, was: `${BOSTON}&building=150&floor=0&pitch=45&distance=14` },
  { caption: 'Toa Payoh, Singapore: the stairs down to the trains were a shutter that said closed.', address: `${ESTATE}&building=2&floor=-2&x=-142&z=-3&distance=20&pitch=42&yaw=20`, was: `${ESTATE}&building=2&floor=0&pitch=45&distance=20` },
  { caption: 'Marina Bay: the same, with escalators beside the stairs.', address: `${MARINA}&building=20&floor=-2&x=-214&z=236&distance=22&pitch=42`, was: `${MARINA}&building=20&floor=0&pitch=45&distance=20` },
  { caption: 'Harvard: the same.', address: `${HARVARD}&building=101&floor=-2&x=-150&z=112&distance=22&pitch=42`, was: `${HARVARD}&building=101&floor=0&pitch=45&distance=20` },
];

const STILLS: readonly Still[] = [
  ['On the platform between two trains. The roof opens over whoever stands there.', `${JURONG}&deck=1&x=100&z=140&distance=26&pitch=34&yaw=50`],
  ['Inside a car. The side toward you is cut, as walls are in a house.', `${JURONG}&deck=1&x=115.9&z=155.6&distance=12&pitch=40&yaw=90`],
  ['The driver’s cab. Nobody drives yet, but each train knows its line, how far its rails go and which others join.', `${JURONG}&deck=1&x=129.9&z=180.9&distance=9&pitch=45&yaw=200`],
  ['Ten at night in Sapporo, five hours after it began. People ran, so the doors stand open; the lamps burn as long as there is power.', `${SAPPORO}&deck=1&x=-9.7&z=27.6&distance=12&pitch=42&hour=22&after=5`],
  ['Digbeth: a train that climbs with its track.', `${DIGBETH}&deck=1&x=-255&z=-105&distance=24&pitch=32`],
  ['Escalators in a mall in Jurong East, up and down, beside the concourse. They carry you while there is power.', `${JURONG}&building=36&floor=1&x=206.4&z=139.8&distance=16&pitch=42`],
  ['The same more than two weeks later: they are stairs.', `${JURONG}&building=36&floor=1&x=206.4&z=139.8&distance=16&pitch=42&after=400`],
  ['A mall in Shibuya. This pair goes from the basement to the ninth floor.', `${SHIBUYA}&building=406&floor=2&x=275.9&z=56.7&distance=18&pitch=40&yaw=180`],
  ['A weak spot: in hotels and office towers the pair from the lobby stands behind plain walls.', `${BOSTON}&building=112&floor=0&x=309.6&z=45.2&distance=20&pitch=45`],
];

const table = (head: readonly string[], rows: readonly (readonly (string | number)[])[]): string => `<table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;

/** From `node scripts/station-numbers.ts` and `node scripts/stairs.ts plans`. */
const NUMBERS = `<h2>What there is</h2><p>Before, one could stand on no platform anywhere. Now one can walk from the street onto every one that is drawn, and a test does.</p>
${table(['Landmark', 'Platforms in the open', 'Ways onto them', 'Trains', 'Cars', 'Below ground'], [
  ['jurong-east', 3, 12, 3, 17, ''],
  ['sapporo-station', 7, 24, 7, 42, ''],
  ['shibuya-crossing', 4, 7, 3, 9, 'one, with a train'],
  ['digbeth', 4, 7, 3, 15, ''],
  ['bowdoin-square', '', '', '', '', 'one, with a train'],
  ['marina-bay-sands', '', '', '', '', 'one, with a train'],
  ['harvard-yard', '', '', '', '', 'one, with a train'],
  ['toa-payoh', '', '', '', '', 'one, with a train'],
])}
<h2>Stairs and lifts</h2><p>All 1,972 buildings of eleven landmarks, before and now. The seven without a lift have floors of 10 to 43 m², and one of 91 m²: a lift would take a home from each floor. They are left.</p>
%STAIRS%`;

await makePage('stations', {
  title: 'Side step: stations, trains, escalators',
  heading: 'Stations that can be boarded, and escalators',
  intro: 'Each station before and now, then nine more views and the numbers. Only new games have the platforms and the trains; escalators are in every mall, hotel and office tower that nobody has been in yet.',
  stills: STILLS,
  pairs: PAIRS,
  most: 330_000,
  after: NUMBERS.replace('%STAIRS%', table(['', 'Before', 'Now'], [
    ['Floors that no stair goes to', 0, 0],
    ['Pieces of a floor that nobody gets to', 2, 2],
    ['Lifts in buildings of fewer than four floors', 0, 0],
    ['No lift in buildings of more than six floors', 7, 7],
    ['Floors that could only be made as one open room', 1, 1],
  ])),
});
