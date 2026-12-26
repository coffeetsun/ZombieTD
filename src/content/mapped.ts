/** What places made since step 10 say of streets, ground and things, in the game's own words. */

/** What a small road or a path is for. `link` joins two larger roads, `bare` is a railway whose tracks are gone, `path` was laid by the game in a park. */
export const STREET_USES = ['aisle', 'driveway', 'link', 'alley', 'sidewalk', 'crossing', 'bare', 'path'] as const;
export type StreetUse = (typeof STREET_USES)[number];

/** What a piece of ground is, more closely than green, paved or water. The last three are only laid by the game, in parks. */
export const AREA_USES = ['park', 'garden', 'graves', 'playground', 'pitch', 'tennis', 'basketball', 'football', 'baseball', 'sand', 'parking', 'platform', 'plaza', 'pool', 'fountain', 'site', 'fitness', 'bed', 'pond'] as const;
export type AreaUse = (typeof AREA_USES)[number];

/** What stands there and is no building: nobody can live in it. */
export const STRUCTURES = ['deck', 'canopy', 'tank', 'mast', 'tower', 'plinth'] as const;
export type StructureKind = (typeof STRUCTURES)[number];

/** Small things that the map knows the spot of. `carsBelow` and `carsUp` are ways into car parks. */
export const SPOTS = ['busStop', 'bench', 'bin', 'lamp', 'hydrant', 'vending', 'bollard', 'fountain', 'statue', 'tap', 'toilets', 'table', 'shelter', 'bikes', 'barrier', 'signals', 'board', 'carsBelow', 'carsUp'] as const;
export type SpotKind = (typeof SPOTS)[number];

export const FENCES = ['fence', 'wall', 'hedge'] as const;
export type FenceKind = (typeof FENCES)[number];

/** The roof that the map says a building has. */
export const ROOFS = ['flat', 'pitched'] as const;
export type RoofKind = (typeof ROOFS)[number];
