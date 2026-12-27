import type { FirmType } from './firms.ts';
import type { RoomLook } from './insides.ts';
import type { InsideFloor, InsideWall } from './surfaces.ts';

/** Large houses with a purpose. */
export type HouseKind = 'hospital' | 'station' | 'office' | 'school' | 'hotel' | 'mall' | 'works' | 'terminal' | 'parking' | 'public' | 'small' | 'below';

/** What the rooms of such a house wear: one of each list for a floor, so that one knows where one is. */
interface WingLook {
  walls: readonly InsideWall[];
  floors: readonly InsideFloor[];
}
type Named<T> = T extends `${string}-${infer N}` ? N : never;
const looks = (walls: readonly (InsideWall extends infer W ? Named<W> : never)[], floors: readonly string[]): WingLook => ({ walls: walls.map((n) => `wall-${n}` as InsideWall), floors: floors.map((n) => `floor-${n}` as InsideFloor) });

const HOSPITAL: Readonly<Record<string, WingLook>> = {
  hallway: looks(['paint', 'green', 'blue', 'white'], ['lino', 'white', 'lino', 'terrazzo']),
  reception: looks(['white', 'slats', 'teal'], ['terrazzo', 'polished', 'white']),
  waiting: looks(['blue', 'yellow', 'green', 'white'], ['lino', 'carpet', 'white']),
  emergency: looks(['white', 'green'], ['white', 'lino']),
  dispensary: looks(['white', 'green'], ['white', 'lino']),
  medicines: looks(['white', 'plaster'], ['white', 'lino']),
  xray: looks(['navy', 'dark', 'blue'], ['lino', 'dark-tiles']),
  ward: looks(['green', 'blue', 'white', 'yellow', 'pink'], ['lino', 'white', 'boards-pale']),
  nurses: looks(['white', 'yellow', 'blue'], ['lino', 'white']),
  recovery: looks(['blue', 'white', 'green'], ['white', 'lino']),
  theatre: looks(['tiles-green', 'tiles-blue', 'tiles'], ['white', 'small-tiles']),
  scrub: looks(['tiles-green', 'tiles-blue', 'tiles'], ['small-tiles', 'tile']),
  laboratory: looks(['white', 'tiles'], ['white', 'lino']),
  exercise: looks(['yellow', 'blue', 'green'], ['boards-pale', 'rubber']),
  meeting: looks(['white', 'blue', 'slats'], ['carpet', 'lino']),
};
const STATION: Readonly<Record<string, WingLook>> = {
  passage: looks(['paint', 'plaster', 'blue'], ['lino', 'tile', 'lino-brown']),
  'front-desk': looks(['paint', 'blue', 'white'], ['terrazzo', 'tile', 'lino']),
  office: looks(['plaster', 'green', 'blue', 'white'], ['lino', 'carpet', 'lino-brown']),
  interview: looks(['navy', 'plaster', 'green'], ['concrete', 'lino']),
  cells: looks(['block', 'tiles'], ['concrete', 'polished']),
  armoury: looks(['steel', 'block'], ['concrete', 'rubber']),
  records: looks(['plaster', 'green'], ['lino', 'lino-brown']),
  mess: looks(['yellow', 'green', 'brick'], ['check', 'red-tiles', 'lino']),
  bunks: looks(['blue', 'plaster', 'green'], ['boards', 'lino', 'boards-dark']),
  gear: looks(['block', 'plaster'], ['concrete', 'polished']),
  workshop: looks(['block', 'yellow'], ['concrete', 'polished']),
  engines: looks(['block', 'white', 'brick'], ['polished', 'concrete']),
  'gear-hall': looks(['block', 'white', 'brick'], ['polished', 'concrete']),
  exercise: looks(['red', 'block', 'blue'], ['rubber', 'boards']),
  meeting: looks(['plaster', 'blue', 'slats'], ['carpet', 'lino']),
};
const OFFICE: Readonly<Record<string, WingLook>> = {
  'office-lobby': looks(['white', 'slats', 'dark', 'teal'], ['polished', 'terrazzo', 'dark-tiles', 'white']),
  'landing-work': looks(['white', 'paint', 'plaster', 'blue'], ['carpet', 'terrazzo', 'lino', 'tile']),
  'meeting-room': looks(['white', 'slats', 'blue', 'teal'], ['carpet', 'boards-pale', 'carpet-sand']),
  office: looks(['white', 'plaster', 'green', 'blue'], ['carpet', 'lino', 'carpet-sand']),
  guard: looks(['plaster', 'blue'], ['lino', 'concrete']),
  'post-room': looks(['plaster', 'yellow'], ['lino', 'concrete']),
  archive: looks(['plaster', 'block'], ['lino', 'concrete']),
  pantry: looks(['yellow', 'kitchen', 'green'], ['check', 'lino', 'tile']),
};
const SCHOOL: Readonly<Record<string, WingLook>> = {
  'school-way': looks(['paint', 'yellow', 'green', 'blue'], ['lino', 'terrazzo', 'lino-brown', 'polished']),
  'school-hall': looks(['yellow', 'white', 'green', 'brick'], ['terrazzo', 'polished', 'lino-brown']),
  classroom: looks(['paint', 'yellow', 'green', 'blue', 'white'], ['boards', 'lino-brown', 'boards-pale', 'lino']),
  'class-small': looks(['white', 'blue', 'yellow', 'green'], ['carpet', 'lino', 'boards-pale']),
  playroom: looks(['yellow', 'pink', 'blue', 'green'], ['boards-pale', 'rubber', 'lino']),
  nap: looks(['navy', 'blue', 'pink'], ['boards-pale', 'carpet']),
  'toilet-low': looks(['tiles-blue', 'tiles-green', 'tiles'], ['small-tiles', 'check']),
  science: looks(['white', 'tiles', 'blue'], ['white', 'lino', 'polished']),
  prep: looks(['tiles', 'white'], ['white', 'lino']),
  art: looks(['white', 'plaster', 'brick'], ['boards', 'concrete', 'lino-brown']),
  music: looks(['slats', 'red', 'board'], ['boards-pale', 'carpet-red', 'boards']),
  library: looks(['green', 'board', 'yellow'], ['parquet', 'carpet', 'boards-dark']),
  computers: looks(['white', 'blue', 'teal'], ['rubber', 'carpet', 'lino']),
  lecture: looks(['board', 'slats', 'white'], ['boards-dark', 'carpet', 'parquet']),
  seminar: looks(['white', 'green', 'board'], ['carpet', 'parquet', 'lino']),
  manager: looks(['board', 'green', 'stripes'], ['parquet', 'carpet-red']),
  office: looks(['plaster', 'white', 'yellow'], ['lino', 'carpet']),
  'meeting-room': looks(['white', 'plaster', 'board'], ['carpet', 'lino']),
  caretaker: looks(['block', 'plaster'], ['concrete', 'lino-brown']),
  'sick-room': looks(['white', 'green', 'blue'], ['lino', 'white']),
  'desk-hall': looks(['white', 'yellow', 'slats'], ['lino', 'carpet-sand', 'boards-pale']),
  'sports-hall': looks(['board', 'block', 'yellow'], ['boards', 'boards-pale', 'rubber']),
  assembly: looks(['board', 'red', 'slats'], ['parquet', 'boards-dark', 'boards']),
  canteen: looks(['yellow', 'tiles', 'green', 'kitchen'], ['check', 'red-tiles', 'tile']),
  galley: looks(['tiles', 'steel', 'kitchen'], ['tile', 'red-tiles']),
  pantry: looks(['kitchen', 'tiles'], ['check', 'tile']),
};
/** Behind the doors that guests do not open every hotel looks the same. */
const HOTEL: Readonly<Record<string, WingLook>> = {
  'hotel-bath': looks(['tiles', 'tiles-blue', 'tiles-green'], ['small-tiles', 'hex', 'dark-tiles']),
  galley: looks(['tiles', 'steel', 'kitchen'], ['tile', 'red-tiles']),
  'pool-hall': looks(['tiles-blue', 'tiles', 'slats'], ['small-tiles', 'tile', 'hex']),
  nook: looks(['white', 'tiles'], ['tile', 'dark-tiles']),
  luggage: looks(['plaster', 'board'], ['lino', 'boards']),
  office: looks(['white', 'plaster'], ['carpet', 'lino']),
  'meeting-room': looks(['slats', 'white', 'navy'], ['carpet', 'carpet-red']),
  boardroom: looks(['slats', 'dark', 'navy'], ['parquet', 'carpet-red']),
  pantry: looks(['white', 'kitchen'], ['tile', 'check']),
};
/** One floor and one wall from the first storey to the last: the shops are what differs. */
const MALL: Readonly<Record<string, WingLook>> = {
  concourse: looks(['white', 'plaster', 'slats', 'dark'], ['polished', 'terrazzo', 'white', 'hex']),
  'food-court': looks(['slats', 'yellow', 'green', 'brick'], ['terrazzo', 'check', 'red-tiles', 'dark-tiles']),
  stall: looks(['tiles', 'red', 'kitchen', 'dark', 'yellow', 'tiles-green'], ['red-tiles', 'tile', 'dark-tiles']),
  service: looks(['block', 'plaster'], ['concrete', 'lino']),
  guard: looks(['plaster', 'blue'], ['lino', 'concrete']),
  office: looks(['white', 'plaster', 'green'], ['carpet', 'lino']),
};
/** Block, sheet and concrete; only where people sit is there any paint. */
const WORKS: Readonly<Record<string, WingLook>> = {
  hall: looks(['block', 'steel', 'block', 'brick'], ['concrete', 'polished', 'concrete']),
  service: looks(['block', 'plaster'], ['concrete', 'polished']),
  'garage-hall': looks(['block', 'white', 'brick', 'yellow'], ['polished', 'concrete']),
  barn: looks(['board', 'block', 'brick'], ['concrete']),
  glasshouse: looks(['white', 'plaster'], ['concrete', 'tile']),
  'tank-hall': looks(['steel'], ['concrete']),
  kept: looks(['block', 'steel'], ['concrete']),
  cage: looks(['steel', 'block'], ['concrete']),
  'works-office': looks(['plaster', 'white', 'green'], ['lino', 'carpet', 'lino-brown']),
  drivers: looks(['paint', 'yellow', 'blue'], ['lino', 'tile']),
  toolroom: looks(['block', 'steel'], ['concrete', 'rubber']),
  quality: looks(['white', 'tiles'], ['white', 'lino']),
  'front-office': looks(['yellow', 'white', 'red'], ['tile', 'lino', 'check']),
  'oil-store': looks(['block'], ['concrete']),
  'fuel-store': looks(['block', 'red'], ['concrete']),
  'duty-room': looks(['paint', 'plaster'], ['lino', 'lino-brown']),
  'feed-store': looks(['board', 'block'], ['concrete']),
  mess: looks(['yellow', 'green', 'paint'], ['check', 'lino', 'red-tiles']),
};
/** Tiles that are washed every night, and concrete where it rains in. */
const TERMINAL: Readonly<Record<string, WingLook>> = {
  'station-hall': looks(['tiles', 'white', 'brick', 'tiles-green'], ['tile', 'small-tiles', 'polished']),
  'platform-hall': looks(['tiles', 'tiles-green', 'white'], ['tile', 'small-tiles']),
  'paid-hall': looks(['tiles', 'white', 'tiles-green'], ['tile', 'polished', 'small-tiles']),
  'metro-hall': looks(['tiles', 'tiles-green', 'white'], ['small-tiles', 'tile', 'red-tiles']),
  'bus-hall': looks(['white', 'plaster', 'blue'], ['polished', 'tile', 'lino']),
  'ferry-hall': looks(['board', 'white', 'blue'], ['boards', 'tile', 'polished']),
  'ticket-office': looks(['plaster', 'white', 'blue'], ['lino', 'carpet']),
  'waiting-room': looks(['board', 'green', 'yellow', 'plaster'], ['boards', 'lino-brown', 'tile']),
  'lost-property': looks(['plaster', 'block'], ['lino', 'concrete']),
  'control-room': looks(['blue', 'plaster'], ['carpet', 'lino']),
  service: looks(['tiles', 'white'], ['tile', 'lino']),
};
const PARKING: Readonly<Record<string, WingLook>> = {
  deck: looks(['block', 'white', 'block'], ['concrete', 'polished', 'concrete']),
  'deck-lobby': looks(['yellow', 'blue', 'green', 'red'], ['tile', 'lino', 'polished']),
  'sweeper-store': looks(['block'], ['concrete']),
  service: looks(['block'], ['concrete']),
};
/** Every hall has its own: plaster and boards to pray in, dark walls around a stage, white ones behind pictures. */
const PUBLIC: Readonly<Record<string, WingLook>> = {
  nave: looks(['plaster', 'white', 'block', 'brick'], ['boards-dark', 'tile', 'boards', 'red-tiles']),
  'synagogue-hall': looks(['plaster', 'white', 'board'], ['boards-dark', 'boards', 'carpet-red']),
  'prayer-hall': looks(['white', 'plaster', 'tiles-green'], ['carpet-red', 'carpet', 'carpet-sand']),
  'temple-hall': looks(['board', 'yellow', 'red'], ['boards-dark', 'boards', 'tile']),
  'shrine-room': looks(['board', 'plaster'], ['boards', 'boards-dark']),
  'quiet-hall': looks(['white', 'plaster', 'board'], ['boards', 'carpet', 'tile']),
  vestry: looks(['plaster', 'board'], ['boards', 'boards-dark', 'lino-brown']),
  parish: looks(['yellow', 'green', 'white'], ['lino', 'boards', 'lino-brown']),
  ablution: looks(['tiles', 'tiles-green'], ['small-tiles', 'tile']),
  stacks: looks(['white', 'board', 'plaster', 'green'], ['carpet', 'boards', 'carpet-sand', 'lino-brown']),
  childrens: looks(['yellow', 'pink', 'blue', 'green'], ['carpet-red', 'boards', 'carpet']),
  'study-room': looks(['white', 'plaster', 'blue'], ['carpet', 'lino']),
  'closed-stack': looks(['white', 'block'], ['lino', 'concrete']),
  gallery: looks(['white', 'white', 'red', 'navy', 'green'], ['boards', 'polished', 'boards-dark']),
  cloakroom: looks(['board', 'white'], ['boards', 'tile']),
  collection: looks(['white', 'block'], ['concrete', 'lino']),
  conservation: looks(['white'], ['lino', 'white']),
  foyer: looks(['red', 'board', 'yellow', 'navy'], ['carpet-red', 'terrazzo', 'boards-dark']),
  auditorium: looks(['dark', 'red', 'navy'], ['carpet-red', 'boards-dark', 'carpet']),
  'box-office': looks(['board', 'plaster'], ['lino', 'carpet']),
  'foyer-bar': looks(['red', 'board', 'navy'], ['boards-dark', 'terrazzo', 'carpet-red']),
  dressing: looks(['white', 'pink', 'plaster'], ['lino', 'boards']),
  props: looks(['block', 'plaster'], ['boards-dark', 'concrete']),
  projection: looks(['dark'], ['carpet', 'lino']),
  'sports-hall': looks(['block', 'board', 'white'], ['boards', 'boards']),
  'pool-hall': looks(['tiles', 'tiles-green'], ['small-tiles', 'tile']),
  'kit-store': looks(['block'], ['concrete', 'lino']),
  'public-hall': looks(['white', 'board', 'plaster'], ['terrazzo', 'tile', 'polished']),
  chamber: looks(['board', 'green', 'red'], ['carpet-red', 'boards-dark', 'carpet']),
  courtroom: looks(['board', 'plaster'], ['boards-dark', 'carpet', 'boards']),
  'community-hall': looks(['yellow', 'green', 'white', 'plaster'], ['boards', 'lino-brown', 'lino']),
  service: looks(['white', 'plaster'], ['tile', 'lino', 'terrazzo']),
};
const SMALL: Readonly<Record<string, WingLook>> = {
  shed: looks(['board', 'board', 'steel'], ['boards', 'concrete', 'boards-dark']),
  garage: looks(['block', 'brick', 'white'], ['concrete']),
  kiosk: looks(['yellow', 'white', 'red', 'blue'], ['lino', 'tile', 'check']),
  toilet: looks(['tiles', 'tiles-green'], ['small-tiles', 'tile']),
  hut: looks(['plaster', 'blue', 'green'], ['lino', 'lino-brown']),
  shelter: looks(['block', 'board', 'steel'], ['concrete', 'tile']),
  'plant-hut': looks(['block', 'steel'], ['concrete']),
  boathouse: looks(['board', 'steel'], ['boards', 'concrete']),
  bunker: looks(['block'], ['concrete']),
};
/** Nobody paints what is below ground, but where people sit or wash. */
const BELOW: Readonly<Record<string, WingLook>> = {
  'cellar-hall': looks(['block', 'brick', 'plaster', 'block'], ['concrete', 'red-tiles', 'concrete']),
  larder: looks(['brick', 'block'], ['concrete', 'red-tiles']),
  'hobby-room': looks(['board', 'green', 'yellow', 'navy'], ['carpet', 'boards', 'lino-brown', 'carpet-red']),
  'boiler-room': looks(['block', 'brick'], ['concrete']),
  'cages-hall': looks(['block', 'white', 'brick'], ['concrete', 'polished']),
  'stock-hall': looks(['block', 'steel', 'white'], ['concrete', 'polished']),
  stock: looks(['block', 'steel', 'white'], ['concrete']),
  washing: looks(['tiles', 'white'], ['tile', 'small-tiles']),
  cycles: looks(['block', 'yellow'], ['concrete', 'polished']),
  refuse: looks(['tiles', 'block'], ['concrete']),
  cold: looks(['steel', 'tiles'], ['tile']),
  'closed-stack': looks(['white', 'block'], ['lino', 'concrete']),
  archive: looks(['white', 'block'], ['lino', 'concrete']),
  staffroom: looks(['yellow', 'green', 'white'], ['lino', 'check']),
  collection: looks(['white', 'block'], ['concrete', 'lino']),
  props: looks(['block', 'plaster'], ['concrete']),
  bunker: looks(['block'], ['concrete']),
  deck: looks(['block', 'white', 'block'], ['concrete', 'polished', 'concrete']),
  'deck-lobby': looks(['yellow', 'blue', 'green', 'red'], ['tile', 'lino', 'polished']),
};
const HALL_LIKE = /^(racks|line|depot)-/;
/** The rooms of guests: old and plain, for people on business, or grand. */
const GUESTS: readonly { rooms: WingLook; ways: WingLook; halls: WingLook }[] = [
  { rooms: looks(['flowers', 'stripes', 'paper', 'plaster'], ['boards', 'carpet-sand', 'lino-brown', 'boards-dark']), ways: looks(['stripes', 'plaster', 'paper'], ['carpet-red', 'lino-brown', 'carpet-sand']), halls: looks(['board', 'plaster', 'paper'], ['check', 'boards-dark', 'tile']) },
  { rooms: looks(['white', 'teal', 'slats', 'blue'], ['carpet', 'boards-pale', 'carpet-sand']), ways: looks(['white', 'slats', 'blue'], ['carpet', 'carpet-sand']), halls: looks(['slats', 'white', 'teal'], ['polished', 'terrazzo', 'dark-tiles']) },
  { rooms: looks(['navy', 'rose', 'board', 'green'], ['carpet-red', 'parquet', 'carpet-sand']), ways: looks(['board', 'rose', 'navy'], ['carpet-red', 'carpet-red', 'parquet']), halls: looks(['board', 'dark', 'red'], ['hex', 'polished', 'dark-tiles']) },
];
const SLEEPS: ReadonlySet<string> = new Set(['room-single', 'room-double', 'room-twin', 'room-family', 'suite', 'lounge']);
const GUEST_HALLS: ReadonlySet<string> = new Set(['hotel-lobby', 'restaurant-hall', 'breakfast', 'function', 'bar']);
/** What tells one firm from the next: its walls and its floor, everywhere but where they would get wet. */
const FIRM: Readonly<Record<FirmType, WingLook>> = {
  open: looks(['white', 'blue', 'paint'], ['carpet', 'carpet', 'lino']),
  cells: looks(['plaster', 'green', 'stripes'], ['carpet-sand', 'lino-brown', 'carpet-sand']),
  studio: looks(['brick', 'white', 'block'], ['boards-pale', 'polished', 'concrete']),
  calls: looks(['yellow', 'paint', 'rose'], ['carpet-sand', 'lino', 'rubber']),
  legal: looks(['board', 'dark', 'navy'], ['parquet', 'carpet-red', 'boards-dark']),
  tech: looks(['teal', 'white', 'red'], ['rubber', 'boards-pale', 'carpet']),
  board: looks(['slats', 'navy', 'dark'], ['carpet-red', 'parquet', 'carpet']),
  empty: looks(['plaster', 'block', 'white'], ['concrete', 'lino', 'concrete']),
};
/** These rooms of a firm look like a room of their kind anywhere. */
const PLAINLY: ReadonlySet<string> = new Set(['toilet', 'pantry', 'servers', 'print', 'archive', 'stock']);
const EITHER: Readonly<Record<string, WingLook>> = {
  toilet: looks(['tiles', 'tiles-green', 'tiles-blue'], ['tile', 'small-tiles', 'check']),
  'ward-bath': looks(['tiles', 'tiles-blue', 'tiles-green'], ['small-tiles', 'tile']),
  wash: looks(['tiles-blue', 'tiles', 'tiles-green'], ['small-tiles', 'tile']),
  showers: looks(['tiles', 'tiles-blue'], ['small-tiles', 'dark-tiles']),
  changing: looks(['tiles-blue', 'plaster', 'tiles'], ['tile', 'small-tiles']),
  linen: looks(['plaster', 'white'], ['lino', 'tile']),
  stock: looks(['block', 'plaster'], ['concrete', 'lino']),
  staffroom: looks(['yellow', 'green', 'plaster'], ['lino', 'lino-brown', 'tile']),
  'back-office': looks(['plaster', 'white', 'green'], ['lino', 'carpet']),
  consult: looks(['white', 'blue', 'green', 'pink'], ['lino', 'boards-pale', 'white']),
  treat: looks(['white', 'tiles-green', 'tiles'], ['white', 'tile', 'lino']),
  servers: looks(['white', 'steel', 'block'], ['white', 'rubber']),
  print: looks(['white', 'plaster'], ['lino', 'carpet']),
  // Below ground.
  washhouse: looks(['tiles', 'tiles-blue'], ['concrete', 'tile']),
  mortuary: looks(['tiles', 'tiles-green'], ['tile', 'small-tiles']),
};

const LOOKS: Readonly<Record<HouseKind, Readonly<Record<string, WingLook>>>> = { hospital: HOSPITAL, station: STATION, office: OFFICE, school: SCHOOL, hotel: HOTEL, mall: MALL, works: WORKS, terminal: TERMINAL, parking: PARKING, public: PUBLIC, small: SMALL, below: BELOW };
const from = <T>(list: readonly T[], i: number): T => list[i % list.length] as T;
/** `turn` is the same for all rooms of a kind on a floor. Null for what has no look of its own. */
export function wingLook(role: string, house: HouseKind, turn: number): RoomLook | null {
  const own = LOOKS[house][role] ?? (house === 'works' ? WORKS[HALL_LIKE.test(role) ? 'hall' : role.startsWith('kept-') ? 'kept' : role] : undefined) ?? EITHER[role];
  return own ? { wall: from(own.walls, turn), floor: from(own.floors, turn) } : null;
}
/** Of a firm's rooms, small ones have a wall of their own now and then. */
export function firmLook(type: FirmType, role: string, { wall, floor }: { wall: number; floor: number }, room: number): RoomLook | null {
  if (PLAINLY.has(role)) return wingLook(role, 'office', wall);
  const { walls, floors } = FIRM[type];
  return { wall: from(walls, role === 'cell' || role === 'manager' || role === 'meeting-room' ? wall + (room % 3 === 0 ? 1 : 0) : wall), floor: from(floors, floor) };
}
/** All rooms of a hotel wear the same, so that one never knows on which floor one is. */
export function hotelLook(role: string, { wall, floor, wealth }: { wall: number; floor: number; wealth: 0 | 1 | 2 }): RoomLook | null {
  const own = GUESTS[wealth] as (typeof GUESTS)[number];
  const look = SLEEPS.has(role) ? own.rooms : role === 'hotel-way' ? own.ways : GUEST_HALLS.has(role) ? own.halls : null;
  return look ? { wall: from(look.walls, wall), floor: from(look.floors, floor) } : wingLook(role, 'hotel', wall);
}
