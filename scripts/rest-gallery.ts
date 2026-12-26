import { makePage, type Still } from './stills.ts';

/**
 * Makes `docs/look/rest.html`, one page with sixteen stills of works, stations, car parks, public and small buildings
 * and basements for the owner to judge. Start `npm run preview` first, then `node scripts/rest-gallery.ts [address of
 * the preview]`.
 */
const [DIGBETH, SHIBUYA, SAPPORO, SINGAPORE, BOSTON, HARVARD] = ['place=digbeth', 'place=shibuya-crossing', 'place=sapporo-station', 'place=marina-bay-sands', 'place=bowdoin-square', 'place=harvard-yard'];

const STILLS: readonly Still[] = [
  ['A warehouse for paper and furniture, with a forklift’s width between its racks and pallets behind the bays.', `${DIGBETH}&building=9c9f9b97-6e75-493e-96c9-47ac76d3bf52&floor=0&distance=20&pitch=42&yaw=60`],
  ['A factory where clothes are sewn, bench after bench, with its office at the side.', `${DIGBETH}&building=5fa55574-d38d-4589-8b87-898eaaba4309&floor=0&x=-42&z=-61&distance=17&pitch=48&yaw=30`],
  ['A garage. Some cars are on lifts, high enough to stand under.', `${DIGBETH}&building=6996625f-dc94-49ff-ade4-521073087cd9&floor=0&x=39.5&z=-288.5&distance=16&pitch=40&yaw=30`],
  ['A railway station: the hall, a line of gates, and what lies behind them.', `${SHIBUYA}&building=81d6aff0-29e6-4a32-94a2-f3052982a365&floor=0&x=161&z=243&distance=20&pitch=40&yaw=110`],
  ['The hall of a very large station. The boards show lights and no word.', `${SAPPORO}&building=a62ef5fa-5120-4ce1-897d-9dd2b38e1a8c&floor=0&x=2&z=-5&distance=24&pitch=34&yaw=15`],
  ['A parking deck at eleven at night. Every bay has a number, and every deck is parked differently.', `${SINGAPORE}&building=77a197a7-becc-48db-bd3b-2553ac7ec927&floor=1&x=193&z=-773&distance=18&pitch=36&yaw=60&hour=23`],
  ['A church.', `${BOSTON}&building=fc55f9b3-b561-486f-823c-5dd8fd23d683&floor=0&distance=20&pitch=45&yaw=30`],
  ['A temple hall in Shibuya.', `${SHIBUYA}&building=61580917-74ae-4b83-9246-cef727d5593a&floor=0&distance=14&pitch=45&yaw=30`],
  ['A library, with stacks, tables at the windows and a corner for children.', `${BOSTON}&building=1228961b-4156-4948-83b6-6555022b7a52&floor=0&distance=18&pitch=45&yaw=30`],
  ['A museum. Its rooms make a round.', `${HARVARD}&building=83a25236-1db9-49ce-8417-b1b86e0ac551&floor=0&x=224&z=60&distance=18&pitch=48&yaw=30`],
  ['A courtroom in a courthouse with three of them.', `${BOSTON}&building=eee2e889-09a3-4b08-be14-04f8a7920367&floor=0&x=212&z=-172&distance=18&pitch=48&yaw=250`],
  ['A garden shed. It is five steps long.', `${DIGBETH}&building=3c337463-0472-4a02-8458-56b85325ced3&floor=0&distance=8&pitch=50&yaw=30`],
  ['The cellar under a house: wine, a freezer, and a room with a railway.', `${DIGBETH}&building=e8ea62af-fe6e-4f0b-9939-10f7fa91836f&floor=-1&distance=13&pitch=50&yaw=30`],
  ['Under a block of flats each flat has a cage with its number.', `${SHIBUYA}&building=754b19eb-7125-4452-91b2-42f0bfb9ee68&floor=-1&distance=11&pitch=40&yaw=30`],
  ['A weak spot: this theatre has an awkward outline, so its stage is small and stands at one end of a wide hall.', `${SINGAPORE}&building=9de00120-c2df-46aa-b79c-aec13871627e&floor=0&x=-411&z=-638&distance=22&pitch=42&yaw=300`],
  ['A weak spot: the map puts another building inside this car park, so its wall and its floor lie across the bays.', `${SINGAPORE}&building=77a197a7-becc-48db-bd3b-2553ac7ec927&floor=0&x=193&z=-773&distance=20&pitch=45&yaw=30`],
];
await makePage('rest', {
  title: 'Everything else, step 8c',
  heading: 'Works, stations, car parks, public buildings and basements',
  intro: 'Stills from the game itself at High, from the recorded public landmarks. Every room is made from its building and the seed, so it is the same each time one comes back.',
  stills: STILLS,
});
