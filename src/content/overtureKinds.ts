import type { Kind } from './kinds.ts';
import type { Sort } from './sorts.ts';
import type { Trade } from './trades.ts';

/** Overture Maps' words, turned into the game's. Only this file and the fetcher know them. */

/** `home` and `trade` are half an answer: size, shops and neighbours settle the rest. */
export type KindHint = Kind | 'home' | 'trade';

const kinds = <K extends string>(table: Partial<Record<K, string>>): Map<string, K> =>
  new Map(Object.entries<string | undefined>(table).flatMap(([kind, words = '']) => words.split(' ').map((word) => [word, kind as K] as const)));

const BUILDING_CLASS = kinds<KindHint>({
  house: 'house detached semidetached_house semi terrace bungalow cabin static_caravan farm houseboat villa trullo stilt_house dwelling_house',
  flats: 'apartments dormitory',
  home: 'residential',
  supermarket: 'supermarket',
  trade: 'commercial retail',
  hospital: 'hospital clinic',
  school: 'school university college kindergarten',
  office: 'office government post_office',
  police_fire: 'fire_station police military barracks',
  industrial: 'industrial warehouse factory manufacture hangar works barn cowshed stable sty farm_auxiliary greenhouse silo storage_tank',
  hotel: 'hotel hostel',
  station: 'train_station transportation',
  public:
    'civic public religious church chapel cathedral mosque temple shrine synagogue monastery presbytery library sports_centre sports_hall stadium grandstand pavilion museum',
  parking: 'parking',
  misc: 'kiosk garage garages shed hut roof carport service toilets guardhouse shelter outbuilding bridge_structure bunker boathouse digester transformer_tower beach_hut allotment_house',
});

const BUILDING_SUBTYPE = kinds<KindHint>({
  home: 'residential',
  trade: 'commercial',
  hospital: 'medical',
  school: 'education',
  industrial: 'industrial agricultural',
  station: 'transportation',
  public: 'civic religious entertainment',
  police_fire: 'military',
  misc: 'outbuilding service',
});

/** What the map says a building is, as far as it says anything. The class is finer, so it is asked first. */
export function buildingHint(subtype: string | undefined, cls: string | undefined): KindHint | null {
  return BUILDING_CLASS.get(cls ?? '') ?? BUILDING_SUBTYPE.get(subtype ?? '') ?? null;
}

/** The words that say more than the kind. A broad one, as `industrial` or `civic`, says nothing here. */
const BUILDING_SORT = kinds<Sort>({
  warehouse: 'warehouse',
  factory: 'factory manufacture works',
  depot: 'hangar',
  farm: 'barn cowshed stable sty farm_auxiliary greenhouse',
  tank: 'silo storage_tank',
  church: 'church chapel cathedral monastery presbytery',
  mosque: 'mosque',
  temple: 'temple',
  shrine: 'shrine',
  synagogue: 'synagogue',
  worship: 'religious',
  library: 'library',
  museum: 'museum',
  sports: 'sports_centre sports_hall stadium grandstand',
  hall: 'pavilion',
  decks: 'parking',
  shed: 'shed hut outbuilding beach_hut allotment_house',
  garage: 'garage garages carport',
  kiosk: 'kiosk',
  toilets: 'toilets',
  guard: 'guardhouse',
  shelter: 'roof shelter',
  plant: 'service transformer_tower digester bridge_structure',
  boathouse: 'boathouse',
  bunker: 'bunker',
});

/** What the map says that such a building really is, where it says so. */
export const buildingSort = (subtype: string | undefined, cls: string | undefined): Sort | null => BUILDING_SORT.get(cls ?? '') ?? BUILDING_SORT.get(subtype ?? '') ?? null;

/** The same for who is in a building: the map marks a church twice. */
const PLACE_SORT = kinds<Sort>({
  workshop: 'automotive_service vehicle_service',
  library: 'library',
  museum: 'museum',
  theatre: 'theatre_venue movie_theater',
  sports: 'stadium_arena',
  hall: 'community_center',
  church: 'christian_place_of_worship',
  temple: 'buddhist_place_of_worship hindu_place_of_worship',
  mosque: 'muslim_place_of_worship',
  synagogue: 'jewish_place_of_worship',
  worship: 'place_of_worship',
  civic: 'government_office government_department courthouse',
});
export const placeSort = (category: string | undefined): Sort | null => PLACE_SORT.get(category ?? '') ?? null;

export interface PlaceFacts {
  kind: Kind;
  cls: 'shop' | 'service';
  gives: 'food' | 'medicine' | 'tools' | null;
  /** What it may really be. Where the map's word is a broad one the seed picks among these. */
  trades: readonly Trade[];
}

/** `words` is a list of trades, each with the map's words for it: `cafe: coffee_shop cafe; bar pub: lounge`. */
const group = (kind: Kind, cls: PlaceFacts['cls'], gives: PlaceFacts['gives'], words: string): [string, PlaceFacts][] =>
  words.split(';').flatMap((part) => {
    const [trades = '', names = ''] = part.split(':');
    const facts: PlaceFacts = { kind, cls, gives, trades: trades.trim().split(' ') as Trade[] };
    return names.trim().split(' ').map((name): [string, PlaceFacts] => [name, facts]);
  });

const PLACES = new Map<string, PlaceFacts>([
  ...group('supermarket', 'shop', 'food', 'grocery: grocery_store organic_grocery_store superstore'),
  ...group('shop', 'shop', 'food', 'convenience: convenience_store; grocery convenience bakery: food_and_beverage_store food_and_drink; grocery: farmers_market market'),
  ...group('shop', 'shop', 'medicine', 'pharmacy: pharmacy_and_drug_store'),
  ...group('shop', 'shop', 'tools', 'hardware: hardware_store home_improvement_store building_supply_store'),
  ...group(
    'food',
    'shop',
    'food',
    'restaurant restaurant restaurant noodles noodles bar: restaurant; restaurant noodles cafe: casual_eatery food_service; fast_food: fast_food_restaurant food_court; cafe cafe cafe bakery: cafe; cafe: coffee_shop smoothie_juice_bar non_alcoholic_beverage_venue; bar: bar lounge brewery alcoholic_beverage_venue nightlife_venue',
  ),
  ...group(
    'shop',
    'shop',
    null,
    'clothes gifts homeware second_hand: shopping; clothes: fashion_and_apparel_store; electronics: electronics_store; homeware hardware: hardware_home_and_garden_store; gifts: flowers_and_gifts_store; beauty: personal_care_and_beauty_store; sports: sporting_goods_store; hobby: arts_crafts_and_hobby_store toys_and_games_store musical_instrument_and_pro_audio_store; books: books_music_and_video_store; second_hand: second_hand_store; gifts homeware hobby: specialty_store; pet: animal_and_pet_store; homeware: discount_store warehouse_club_store; books homeware: office_supply_store; hardware: vehicle_parts_store',
  ),
  ...group('mall', 'shop', null, 'clothes homeware beauty: shopping_mall department_store'),
  ...group('shop', 'service', null, 'salon: personal_or_beauty_service; laundry: laundry_service; post: printing_service shipping_or_delivery_service; bank: bank_or_credit_union; gym: gym fitness_studio'),
  ...group('industrial', 'service', 'tools', 'hardware: automotive_service vehicle_service'),
  ...group(
    'hospital',
    'service',
    'medicine',
    'hospital: hospital specialty_hospital emergency_department; clinic: primary_care_or_general_clinic walk_in_clinic pediatric_clinic outpatient_care_facility emergency_or_urgent_care_facility',
  ),
  ...group('school', 'service', null, 'office: elementary_school middle_school high_school college_university preschool'),
  ...group('office', 'service', null, 'office: corporate_or_business_office professional_service attorney_or_law_firm government_office government_department courthouse embassy'),
  ...group('police_fire', 'service', null, 'police: police_station; fire: fire_station'),
  ...group('hotel', 'service', null, 'office: hotel resort inn bed_and_breakfast'),
  ...group('station', 'service', null, 'office: train_station'),
  ...group(
    'public',
    'service',
    null,
    'office: library museum theatre_venue movie_theater stadium_arena community_center christian_place_of_worship buddhist_place_of_worship muslim_place_of_worship hindu_place_of_worship jewish_place_of_worship place_of_worship',
  ),
]);

/** What a shop or service is to the game, or null when the game has no use for it. */
export const placeFacts = (category: string | undefined): PlaceFacts | null => PLACES.get(category ?? '') ?? null;

export type StreetClass = 'main' | 'street' | 'lane' | 'footpath' | 'steps' | 'rail';

const STREETS = kinds<StreetClass>({
  main: 'motorway trunk primary secondary',
  street: 'tertiary residential unclassified',
  lane: 'living_street service pedestrian track unknown',
  footpath: 'footway path cycleway bridleway',
  steps: 'steps',
});

export const streetClass = (cls: string, subtype: string | undefined): StreetClass =>
  subtype === 'rail' ? 'rail' : (STREETS.get(cls) ?? 'lane');

export type GroundClass = 'water' | 'green' | 'paved' | 'rail';

const GROUND = kinds<GroundClass>({
  water: 'water',
  green:
    'park garden grass pitch playground golf_course fairway cemetery grave_yard recreation_ground meadow village_green allotments farmland orchard dog_park nature_reserve wood forest grassland scrub heath',
  paved: 'pedestrian plaza pier parking platform',
  rail: 'railway',
});

/** Null for land the game does not show. */
export const groundClass = (cls: string): GroundClass | null => GROUND.get(cls) ?? null;

/** Land that new places tell apart from other green. */
const COUNTRYSIDE = kinds<'field' | 'wood'>({ field: 'farmland orchard allotments', wood: 'wood forest' });
export const landClass = (cls: string): GroundClass | 'field' | 'wood' | null => COUNTRYSIDE.get(cls) ?? groundClass(cls);

/** Land whose use says something about the buildings on it, though it is not drawn. */
const LAND_USE = new Set('residential commercial retail industrial school kindergarten university college hospital clinic religious construction brownfield greenfield garages military theme_park marina railway beach track'.split(' '));
/** Areas of the map's infrastructure that the game reads. */
const STRUCTURES = new Set('bridge viaduct trestle aqueduct movable covered cantilever parking platform pier bus_station helipad'.split(' '));
/** Whether an area of the map is worth carrying home. What land is covered with, as seen from space, comes as `cover-forest` and the like. */
export const isWanted = (cls: string): boolean => groundClass(cls) !== null || landClass(cls) !== null || LAND_USE.has(cls) || STRUCTURES.has(cls);
/** What of the land's cover is told apart from bare ground and town. */
export const COVERS: ReadonlySet<string> = new Set(['forest', 'grass', 'shrub', 'crop', 'wetland', 'mangrove']);

/** Small things that stand where the map says, and the tag of its source that says which kind. */
export const MAP_THINGS: Readonly<Record<string, string | null>> = {
  bus_stop: 'shelter', bench: null, waste_basket: null, recycling: null, street_lamp: null, fire_hydrant: null, vending_machine: 'vending', bollard: null, post_box: null, toilets: null, drinking_water: null, fountain: null, artwork: 'artwork_type',
  picnic_table: null, shelter: null, bicycle_parking: 'capacity', parking_entrance: 'parking', lift_gate: null, traffic_signals: null, information: 'information', flagpole: null,
};
/** The tag that says more of an area. */
export const AREA_KINDS: Readonly<Record<string, string>> = { parking: 'parking', pitch: 'sport', platform: 'train', track: 'sport' };
/** What bars a way along a line. */
export const BARRIERS: ReadonlySet<string> = new Set(['fence', 'wall', 'hedge', 'retaining_wall', 'guard_rail']);

/** Who draws outlines from pictures taken from the air: a shadow or a bridge may be among them. */
const MACHINES = /google|microsoft|zenodo/i;
export const isByMachine = (source: string | undefined): boolean => MACHINES.test(source ?? '');
