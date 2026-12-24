/** What a building is. Its Chinese name is `kind_<id>` in the string table. */
export const KINDS = [
  'flats',
  'house',
  'supermarket',
  'shop',
  'food',
  'mall',
  'hospital',
  'school',
  'office',
  'police_fire',
  'industrial',
  'hotel',
  'station',
  'public',
  'parking',
  'misc',
] as const;

export type Kind = (typeof KINDS)[number];

export interface KindFacts {
  /** Height of an ordinary floor, in metres. */
  storey: number;
  /** Used when neither the map nor the neighbours say how tall it is. */
  defaultHeight: number;
  /** One room of the building's full height, unless the map gives a floor count. */
  tallRoom: boolean;
  /** Its colour on the flat map. */
  colour: string;
}

export const KIND_TABLE: Record<Kind, KindFacts> = {
  flats: { storey: 3, defaultHeight: 15, tallRoom: false, colour: '#b98d6b' },
  house: { storey: 3, defaultHeight: 6, tallRoom: false, colour: '#8f7a66' },
  supermarket: { storey: 4.5, defaultHeight: 6, tallRoom: true, colour: '#7fc65b' },
  shop: { storey: 4.5, defaultHeight: 4.5, tallRoom: false, colour: '#e3c04f' },
  food: { storey: 4.5, defaultHeight: 4.5, tallRoom: false, colour: '#ee8f3f' },
  mall: { storey: 4.5, defaultHeight: 18, tallRoom: false, colour: '#d66fae' },
  hospital: { storey: 3.8, defaultHeight: 15.2, tallRoom: false, colour: '#f0655f' },
  school: { storey: 3.8, defaultHeight: 11.4, tallRoom: false, colour: '#4db8a4' },
  office: { storey: 3.8, defaultHeight: 19, tallRoom: false, colour: '#6e97cf' },
  police_fire: { storey: 3.8, defaultHeight: 7.6, tallRoom: false, colour: '#3f63e0' },
  industrial: { storey: 4.5, defaultHeight: 8, tallRoom: true, colour: '#9a9d62' },
  hotel: { storey: 3, defaultHeight: 24, tallRoom: false, colour: '#a583e0' },
  station: { storey: 4.5, defaultHeight: 9, tallRoom: true, colour: '#58c7e8' },
  public: { storey: 4.5, defaultHeight: 9, tallRoom: true, colour: '#d9d3c3' },
  parking: { storey: 3, defaultHeight: 9, tallRoom: false, colour: '#7d858f' },
  misc: { storey: 3, defaultHeight: 3, tallRoom: false, colour: '#5f646c' },
};
