# 末日 (working title)

A lone-survivor sandbox in the browser: the end of the world comes to a real place the player picks, and they 苟 through it with a 系统 on their side. A 3D city built from real map data, pixel people, every building enterable. The owner plays on an iPad. The repository is named `ZombieTD` from before the idea moved away from tower defence.

## Where things stand

**Part 1 is built** (steps 1 to 10): an installable offline app with versioned saves; a new game that searches for any place, downloads 800 m around a pin once, keeps it as a **place file** in the save, and lets the player make their own person; and that place in 3D with pixel surfaces, street furniture, day and night and weather, a follow camera, walls that are cut down when they hide the person, and three quality levels. The person is steered or sent by a tap, finds their way over pavements, crossings and bridges, and walks through the doors of every building: up its stairs, in its lifts, down to its basement. Homes are furnished: blocks of flats have corridors, numbered flats and lobbies, houses have rooms over their floors, and each home has its own people, colours and things. Supermarkets, shops, places to eat, hospitals, police and fire stations are furnished too: every shop is what the map says it is, with its stock, kitchen or offices behind it, and rooms have doors that swing. So are offices with their firms, schools, hotels with numbered rooms, and malls with concourses, a food court and a department store. So are works, stations, car parks, places of worship, libraries, museums, theatres, town halls, sheds and kiosks, and every basement: no kind of building is bare any more. Step 9 finished it: places with hardly any map, rooms that differ by age, region and who uses them, void decks and other ground floors under blocks of flats, saves as files, Medium inside half its budget. Step 10 made the map truer for new games: piers, footbridges and roofs are no longer buildings, railways have all their tracks on viaducts, parks are parks, cars stand in bays, large buildings have drop-offs, car parks below ground have ramps, and walls have balconies, canopies and terraces. `docs/look/map.html` shows it before and now. **Part 2 has begun**: step 1 filled the place with things (349 kinds, in every cupboard, shelf, fridge and car boot), and the player searches, carries them in bags and lays them down; nothing can be used yet. `docs/look/things.html` shows it. The findings of a review (`docs/review/report.md`) are put right. `docs/look/part1.html` shows part 1 on one page. The owner approved the look of step 4 on 24 Dec 2026: build on it, do not restyle. `docs/NEXT.md` says what comes next. The whole-game design, the part 1 design and the part 2 design (`docs/superpowers/specs/2026-12-26-part2-survival-design.md`) are approved; the steps of part 2 are planned one at a time. The game's code lives on `main`; step branches start from it and are merged back by the main session. The live build is at zombietd.vercel.app (the main session deploys it by hand). A throwaway test from before lives on the branch `claude/spike-place`. Start here:

- `docs/superpowers/specs/2026-12-24-game-design.md`: the whole game. Read it before any work.
- `docs/superpowers/specs/2026-12-24-part1-place-design.md`: part 1, the place. Its section 12 is the order of steps.
- `docs/mockups/camera-views.html`: the three camera views the owner chose from (they chose C).
- Designs go in `docs/superpowers/specs/`, plans in `docs/superpowers/plans/`.

## Commands

Node 22. `npm install` first.

| Command | What it does |
|---|---|
| `npm run dev` | the game while working on it |
| `npm run build`, `npm run preview` | the built game in `dist/`, and serving it |
| `npm run check` | types, string tables, and the guards (layers, pure rules, no Chinese outside the tables) |
| `npm test` | every Vitest test, guards included: about 4 minutes. `npx vitest run --project quick`, `sim` or `floors` runs a part |
| `npm run pictures` | builds, then compares the kept pictures, runs the offline, storage and export tests in Chromium, and walks through every landmark (project `walk`) |
| `npm run pictures:update` | makes the kept pictures again. Look at each one before committing it |
| `npm run record -- <name> <lat> <lon> [radius]` | records a public landmark's raw map features into `tests/places/`. Never a home |
| `node scripts/surface-sheet.ts [folder] [scale]` | every surface tile on contact sheets, into `out/` |
| `node scripts/gallery.ts` | makes `docs/look/gallery.html` again, with `npm run preview` running |
| `node scripts/people-sheet.ts [folder] [scale]` | forty people by chance, every hair, garment and mark, and the walk and run, into `out/` |
| `node scripts/windows.ts` | writes `src/content/windows.ts` again after a wall's picture changed: where each has its windows |
| `node scripts/shops-gallery.ts` | the same for `docs/look/shops.html` |
| `node scripts/plan-sheet.ts <landmark> <kind> [floor] [file] [buildings] [home]` | twelve floors from above with their furniture, or with `home` the homes of one floor |
| `node scripts/furniture-sheet.ts [folder] [scale] [part of a name]` | every piece of furniture beside the person, into `out/`; the part may be a subject: `home`, `block`, `shelves`, `shop`, `food`, `work`, `ward`, `station`, `office`, `school`, `hotel`, `mall`, `works`, `terminal`, `public`, `small` |
| `node scripts/map-gallery.ts [preview] [preview of an older build]` | the same for `docs/look/map.html`: what step 10 put right, before and now |
| `node scripts/map-sheet.ts <landmark> [window] [file]` | a landmark from above as the game reads it: uses of land, structures, bays, drop-offs |
| `node scripts/layers.ts [landmark or lat,lon,radius] [layers] [values]` | every layer and property of the map's tiles around a landmark |
| `node scripts/work-gallery.ts` | the same for `docs/look/work.html` (offices, schools, hotels, malls) |
| `node scripts/rest-gallery.ts` | the same for `docs/look/rest.html` (works, stations, car parks, public and small buildings, basements) |
| `node scripts/homes-gallery.ts` | makes `docs/look/homes.html` again, with `npm run preview` running |
| `node scripts/part1-gallery.ts [preview] [preview of an older build]` | the same for `docs/look/part1.html`; with the second address also the views before and now |
| `node scripts/budget.ts [landmarks] [levels] [preview]` | what the picture costs where a place is fullest and in the largest insides, against the budget |
| `node scripts/sameness.ts [landmarks]` | how alike the rooms of each kind are, two and two: none over 0.6 |
| `node scripts/portraits-cut.ts [pictures] [parts] [size] [names]` | cuts the drawn portrait pictures (on the branch `portraits/full`; the script's head says how to fetch them) into `art/portraits/cut/`, about a minute and a half. The names are a pattern, to cut only some |
| `node scripts/portraits-gallery.ts` | makes `docs/look/portraits.html` from the cut parts: random faces, every part, and the parts to drop |
| `node scripts/things-sheet.ts [folder] [subject] [coded]` | every thing on contact sheets beside a hand, into `out/` |
| `node scripts/things-pack.ts [folder]` | cuts the drawn pictures of things (on the branch `art/things`; the script's head says how to fetch them) from their magenta and packs them into `src/art/things/drawn/`; names what is missing or wrong |
| `node scripts/loot-sheet.ts <landmark> <kind> [how many] [brief]` | what homes, shops, offices or cars hold, with weight and days of food |
| `node scripts/containers.ts <landmark> [one building of so many]` | how many containers a place has, by what is in them |
| `node scripts/things-gallery.ts` | the same as the other galleries, for `docs/look/things.html` |
| `npm run icons` | draws the app icons into `public/icons/` |

Addresses for looking: `?shot=1&yaw=&pitch=&distance=&quality=high|medium|low&ui=0|1` draws one still frame (angles in degrees, distance in metres) and sets `data-ready="1"` on the body. With `&place=<landmark>&x=&z=` it is drawn in a recorded landmark with the person standing there, in metres from its middle (`marina-bay-sands`, `shibuya-crossing`, `sapporo-station`, `levittown`, `bowdoin-square` with its hospitals, police and fire station, `harvard-yard` with its schools, `digbeth` with its works, garages and a car park, `jurong-east` with its railway on viaducts, and `full-size`, 6,000 buildings for measuring); `&hour=<0-24>&weather=clear|overcast|rain|fog` set the light (noon and clear when left out); `&building=<place in the list, or id>&floor=<n>` puts them inside, in the middle of the largest room unless `x` and `z` are given; the dev and preview servers answer for those, and the build does not hold them. `&open=<piece, car or bag>` shows the panel with the nearest such piece searched, `&carry=<id>:<n>,…` and `&lay=<id>:<n>,…` give them things and lay some down, `&choose=<n>` marks one in the panel. `?debug=1` adds `window.__debug` with `stats()`, `orbit()`, `setOrbit()`, `person()`, `walkTo(x, z, level)` (the real way there), `path()` (what is left of it), `enter(building, floor)`, `walkInto(building, floor, x, z)`, `ride(floor)`, `tap(right, up)`, `floor()`, `inside()`, `things()`, `reach()`, `holders()`, `look(x, z)`, `take(goods)`, `unload()`, `give(id, n)`, `lay(id, n)` for things, `play(seconds)` (that much play at once) and `measure(frames)`, the script time of a frame.

## Layers

`src/` has seven layers that import only leftward: `core` (maths, seed), `content` (tables and strings), `sim` (rules and the save's shape), `art`, `render` (three.js), `ui`, `game` (the entry, storage). Imports name the `.ts` file. `core` and `sim` use no browser APIs, clock or `Math.random`. Tests in `tests/guards/` hold all of this.

**Everything reads the place file, never the map's tiles.** The way in is one direction: `src/game/fetch/` reads tiles into `RawFeatures` (`src/sim/place/raw.ts`), `makePlace` (`src/sim/place/make.ts`, pure, seeded) turns those into a `PlaceFile` (`src/sim/place/shape.ts`), and the save keeps it. A place already in a save is never made again. There are three ways of making one, and its `formatVersion` says which (3 for new games): the second guesses more where the map has little (`guess.ts`, and `essentials.ts` for what a town must have; roads through open country `src/sim/city/country.ts`) and distrusts a number of floors that contradicts the height; the third reads more of the map and tells what is no building. **All that the city does since step 10 is asked for by `formatVersion >= 3`**, or by fields that only such places have. `tests/unit/sim/save/oldCities.test.ts` holds places, doors, things, walk maps and meshes of the older ways to recorded prints. Now that games hold the third way, a change means a fourth. `tests/places/` has the recordings that ways 1 and 2 were made for, `tests/places/full/` those with all layers. What the map's words mean to the game is in `src/content/overtureKinds.ts`. Picture tests never reach the network: `tests/pictures/map.ts` answers from the recorded landmarks.

**What is not a building** (`src/sim/place/standing.ts`): outlines that the map calls a roof, a bridge or a tank, and small low ones that only a machine saw and that lie on a railway, a bridge or a road, become `structures` (canopy, deck, tank, tower, mast, plinth) drawn by `src/sim/city/structures.ts`. Whoever goes under one sees it open around them. All others stay buildings that can be entered. **A place is never made again, so in doubt it is a building**: what has floors, a kind, a name or a shop stays, and so does what is large or high; what stands under a roof is not lost with it. `takenOut` lists what was taken; look at every outline that a changed rule takes or gives back. How high a building is may be known only by its parts (`knownByParts`).

**Railways** (`src/sim/city/rails.ts`, `railMesh.ts`): the map's tracks, settled into raised and lying runs; raised ones stand on a viaduct with piers and are walked under. **Parks** are laid when the place is made (`src/sim/place/parks.ts` on the raster of `lawn.ts`: paths, beds, ponds, courts, playgrounds, shelters), and `src/sim/city/parkThings.ts` puts on them what stands there.

**Where cars may stand is one plan**, `carSteps` in `src/sim/city/cars.ts`: bays in car parks and at kerbs, drives, lanes, drop-offs (`dropOffs.ts`), lanes to ramps. `carMarks.ts` paints it, `props.ts` parks cars in it, as many as `src/content/parking.ts` says for the kind of place at 8:00, when a game begins. **Which way cars go** is `lanes.ts`: lanes of every road, left or right by region (`drivesLeft`). Nothing may stand in a road so that less than 2.7 m are free: a test holds this for the day when somebody drives.

**A ramp** (`src/sim/building/ramp.ts`) is a room of floor -1 whose floor slopes up to a gate in the outer wall (door of kind `ramp`). The ground floor has a notch over it, stairs keep clear of its lower end, and whoever walks in at the gate is on floor -1 at once. Since step 10 only buildings with a ramp have a parking deck below.

**What stands out from walls** in places since step 10 is `src/sim/city/outworks.ts` (balconies by the home, roofs over doors, porches, cooler units, pipes, hanging signs) and `terrace.ts` (on roofs of hotels), all of it in the `trim` mesh. What is over people's heads has `CUT.over`: it opens around the person. Balconies tell the flats behind them where their balcony rooms are (`facadeOf`).

**The city is pure mesh data first.** `src/sim/city/` turns a place file into plain arrays (`buildings.ts`, `ground.ts`, `bridges.ts`) and into the map of where a person can stand (`walk.ts`): no three.js, same place in, same arrays out. Long work there is a generator of steps (`src/core/steps.ts`), so that `render` can spread it over frames: aim for a few milliseconds a step (the longest there is takes about 7), and work inside other work says that one's progress (`partOf`). `tests/unit/sim/city/opening.test.ts` measures them. What is worked out once for a place (what stands around a spot, junctions, crossings, decks) is remembered by the place itself, so never change a place file. `src/render/city/` only uploads, lights and cuts. The flat ground layers are painted in order without depth, and the water is a hole in the land made with the stencil.

**Surfaces are tiles.** A tile is 96 by 96 texels, 3 by 3 m (32 a metre, the one density), drawn by code from one palette of 64 colours (`src/content/palette.ts`). `src/content/surfaces.ts` lists them all; a tile's place in that list is its layer in the one stack of tiles. `src/art/surfaces/` draws walls and ground, `src/art/props/` the pictures and models of street things. A tile's `glow` says what shines at night: up to 128 while its window is lit, above that all night. On wall tiles, rows 8 to 23 hold nothing but wall, because a storey higher than 3 m takes them more than once: nothing is ever stretched.

**A wall is one piece of mesh.** Which bay, storey and tile a spot of it shows is worked out in the shader (`src/render/city/material.ts`) by the same rule as `spotOn` in `src/sim/city/facades.ts`, which is the tested one. Change both or neither. Roads choose their lines the same way. What stands out from walls and roofs (parapets, balconies, awnings, eaves) is a second mesh, `trim`, drawn only near the person. `more.w` of a corner says what a cut does to it (`CUT` in `mesh.ts`).

**Doors are decided once, by rule** (`src/sim/building/doors.ts`): from the place, the world seed and the building's id, never from the order of anything, and before street things are placed. The walls only draw them. A wall's bays stand around its doors (`baysAround`), so all doors of one wall are a whole number of 3 m bays apart. **Insides are made from these doors, so no door of a save may ever move.** The rule has versions (`DOORS_RULE`), and the save says which one its city has (`doorsRule`): 1 for every save from before step 8a, 4 for new ones. Version 2 adds after the doors of version 1 and moves none: a bay for fire engines and for car parks, and a door for each separate piece of a building. Version 3 (step 9) gives malls, stations and large shops a few entrances with sliding doors 3 m wide in place of a door for every shop, and opens the ground floor of some blocks of flats. Version 4 (step 10) adds the gate of a ramp after all others. It is in new games only; tests hold 1 to 3 to recorded lists. A change that saves have seen means version 5. Whoever asks for doors passes the save's version. A building nobody could reach gets a way opened to its door on the walk map.

**What the ground floor of a block of flats is** (`src/sim/building/ground.ts`, by its shape and by region, `regionOf` in `src/content/regions.ts`): flats, a lobby, shops, a void deck, or parking between columns. The last two are open: no outer wall, a gap (`kind: 'open'`) in every bay, and the ground under them is open on the city's walk map, but whoever stands there is on that floor of the building. Only with doors rule 3.

**Walking has two levels** (`src/sim/city/levels.ts`): the ground, and over it the decks of bridges. A `Spot` says which. The two are one where a deck is lower than 0.3 m, at the foot of its ramps. A person on a deck is saved with `floor: 1` and no building. `chart.ts` is the walk map in blocks of 4 m, for asking what hangs together; `path.ts` finds the way: over the chart, then straight lines and small searches around what is in the way. Whoever changes the walk map must raise its `version`. `src/game/walker.ts` follows a way; steering or a new target drops it.

**What a shop really is** is its trade (`src/content/trades.ts`): `tradeOf` (`src/sim/place/trade.ts`) answers it for every point, also in old saves where the point has none, so ask it and never the field. `tenants.ts` says once for a whole building who is behind which door and on which floor; `stationOf` says police or fire.

**An inside is made in four parts**, all pure, in `src/sim/building/`. The **frame** (`frame.ts`) is what all floors share: storeys joined from the building's parts (`storeys.ts`, `outline.ts`), and stairs with their lifts (`cores.ts`), placed from the top down so that every floor has a way to the street. A **rule** (`rules/`) cuts one floor: it only draws lines and says what the spots between them are for, and `cutFloor` (`cut.ts`) makes rooms, walls and doors of that, always filling the floor. The **reach check** (`floorWalk.ts`) walks it; a floor that fails is mended with more doors, and if that does not help it becomes one open room (`fellBack`). An end of a room behind a neck too narrow to pass counts too (`halves`): in the kinds of step 8b it gets a door of its own. Then **mesh** (`insideMesh.ts`, `stairsMesh.ts`). A plan depends on the seed, the building's id and the floor's number, never on what was visited before. Long work is in steps here too.

**In loops that run for every square of a plan make no lists**, not even to set two things at once: that alone made `measure` in `plot.ts` three times slower.

**Homes are cut by search.** `rules/flats.ts` lays corridors and cuts flats off them; `rules/house.ts` cuts houses. A home is a list of boxes with names (`Rect` in `plot.ts`), measured on a raster and judged (`rules/judge.ts`) by the sizes, light and doors in `src/content/homes.ts`. Flats try known ways (`flatCuts.ts`) first; awkward ones and houses are searched for (`freeCut.ts`). Which rooms make one home is worked out from the plan's doors (`home.ts`), so it is not kept in the save.

**Rooms differ by who and where.** `age.ts` says how old and worn a building is (from the seed), `src/content/district.ts` what homes of a region have, `src/content/traces.ts` what people left lying about; all of it is worked out from the plan like the furniture, never kept. What wear draws on walls and floors are four tiles of the inside stack. No two rooms of a kind on floors beside each other may be over 0.6 alike (`alike` in the sweep).

**Shops are units** (`rules/units.ts`, `fitOut`): the room for customers is named by its trade, and `src/content/units.ts` says what lies behind it by size. `rules/shops.ts` lays units on a ground floor, along landings and corridors above, and as one hall for a supermarket. A unit in any other building is cut by the same `fitOut`.

**Hospitals and stations are programmes** (`src/content/wings.ts`): what a floor must have, what comes again on a larger one, and what the rest is. `rules/wings.ts` lays halls behind the main door and the bay, wide corridors, cuts the blocks into rooms side by side, and only then gives each room the use that suits its size, light and place best. A stair that no corridor goes past gets a way of its own (`rules/link.ts`, for malls as well). `clinic.ts`, `station.ts`, `school.ts`, `hotel.ts` and the ground floor of `offices.ts` only choose programmes. A hall that the street does not open into (gym, canteen, pool) is cut out of a corner first (`rules/large.ts`), and the corridors are led to it. A small room cut off a larger one, as a hotel's bathrooms are, is in `CARVED`. Above ground no store is large or lies behind another, and what needs daylight has it (`fewStores`).

**Offices are let to firms** (`src/content/firms.ts`): eight types, by turns, so that none is like the one beside it or below it. `rules/offices.ts` lays the landing, corridors and toilets and gives each firm a block, `rules/suites.ts` cuts it. The first room of a firm is named by its type; `firm.ts` tells from a plan which rooms are whose, and in which colours. What a hotel or a school is comes from its size and the seed (`hotels.ts`, `schools.ts`), and `rooms.ts` numbers a hotel's rooms.

**A mall is concourses with shops along them** (`rules/mall.ts`, `src/content/mall.ts`): wide straight ways first, then a way to every stair and door, then toilets, one large shop, the food court, and the blocks between cut into shops that each have a front. Shops there stand open (doors up to 4.8 m, `widths`), have no toilet of their own and no store over 40 m². Points on the map are shared out over its floors (`tenants.ts`), the seed fills the rest. Floors over the ninth are offices.

**What a building of a broad kind really is** is its sort (`src/content/sorts.ts`): a warehouse or a farm, a church or a library, a kiosk or a shed. `sortOf` (`src/sim/place/sort.ts`) answers it for every building, also in old saves, so ask it (or `Frame.sort`) and never the field.

**Most of these are one hall with rooms along its sides** (`hallFloor` in `rules/sides.ts`): works, stations, places of worship, libraries, museums, theatres, sheds, basements. It finds places for the rooms at the outline, clear of doors and stairs, can part the hall in two (`split`, for gates and for an auditorium), cut it into rooms that make a round (`ring`, museums) or put a lobby before every stair (`landing`, car parks). `terminal.ts`, `publics.ts`, `small.ts`, `works.ts` and `below.ts` only choose. Every floor below ground is `below.ts`, whatever the kind.

**Ranks go through a whole hall at once** (`src/content/ranks.ts`, `ranks.ts`): racks, pews, stacks, seats, cages. They are laid before the parts of a hall are furnished (`laid.ts`), and with a `head` all look at the wall across from the door and at what stands there (`focus`). Gates are laid there too, and `bays.ts` lays the lanes, bays, cars and columns of a parking deck (columns in gaps of their own since version 2 of its rule; a kept deck of version 1 stays as it was).

**Basements** come from the storeys' rule for flats, offices and malls, as ever, and for other kinds from the place file: `makePlace` gives some of them one, so only new places have those.

**Whoever is in a building sees no bridge in it**: rails and footbridges of the map cut through some halls, so `bridgeMaterial` leaves them out within the outline.

**Doors between rooms have leaves** (`src/content/innerDoors.ts` says which look, `leaves.ts` where each swings clear of everything). They are drawn and swing as the person comes near; they never block a way or a tap. Rooms not in that list stand open.

**Furniture is made from the plan, never kept.** `furnish.ts` takes the plan as given, so a floor from an old save is furnished too, and the same each time. `household.ts` says who lives in each home, how tidy, and in which colours; homes side by side are one place apart in every list, so no two are alike. `shop.ts` and `wing.ts` say the same for shops and for hospitals and stations: which trade, which rooms, one set of colours. The pieces are in `src/content/pieces/`, one file for each subject (`furniture.ts` puts them together): size, what it `is`, whether it `holds` things (for searching later), where somebody must `stand`, and finishes. The patterns by a room's role are in `src/content/patterns/`, the same way. `fit.ts` finds the places: against walls of any angle, clear of doors and glass, with every way through and every piece in reach checked on the room's walk map. `House.mapOf` is the map with furniture; `floorWalk` alone is the bare one.

**To furnish another kind**: add pieces to a file in `src/content/pieces/`, their models in `src/art/furniture/models/` and faces in `pictures/` (packed into the `thing-` tiles by themselves; add a tile when it says there is no space, and leave none empty); add a role with its patterns, `NEEDS` and `EXTRAS`, and what it wears (`tradeLooks.ts`, `wingLooks.ts`); say in `shop.ts` or `wing.ts` which rooms have that role. A set may ask for the `head` of a room, or the wall `across` from its door (`At` in `patterns/kit.ts`). Look with the two sheet scripts first.

**A room over 1,000 m² is furnished in parts** (`halls.ts`), the nearest first, with a lane between them, and so are the rooms of a floor that size.

**Furniture is drawn in patches** (`src/render/inside/furniture.ts`): all that stands on 14 by 14 m of floor is one mesh, made a little each frame and left out when far; there is a limit to how many are drawn. High pieces are cut like walls, and what hangs goes with its wall; what hangs free from a ceiling goes when it would cover the person. Large halls have lamps of their own that shine in pools (`lampMaterial`). A room's lamps are lit when its panes are lit outside (`lampsOf` and `paneLuck` in `windows.ts` follow the shader's rule: change both or neither).

**To give a kind its own insides**, write a rule beside `rules/bare.ts`, add it to `RULES` and name it for its kinds in `ruleFor` (`rules/index.ts`). Raise a rule's version when it changes. What rooms wear is in `src/content/insides.ts`; tiles for insides are a stack of their own (`INSIDES` in `src/content/surfaces.ts`), because the city's has 252 of its 256 places taken. Walls and floors of homes come from the lists at the end of `src/content/insides.ts`.

**What must not change now that saves hold insides**: a floor that was stepped onto is kept in the save (`stored.ts`) with the stairs of its building, and read back in place of the rule. Rules and the placing of stairs may change for buildings nobody has been in. The storeys (`storeys.ts`, `outline.ts`) are not kept, so their rules are fixed, and doors go by the save's version. `tests/unit/sim/save/oldInsides.test.ts` holds a save from before step 8a to this.

**Walking inside**: every floor has a walk map of its own with squares of 0.2 m, every stair another, and `house.ts` says where one goes over into the next: the ground before a door, and the landing before a stair, belong to both. `route.ts` finds a way over all of them; `findPath` still does each stretch. A `Spot` in a building has `inside`. `src/game/insides.ts` keeps the floor that is looked at and the ones above and below it, and the ground floors of buildings whose doors are near.

**Seeing inside** (`src/render/inside/`): the city leaves out the building from the player's floor up, and the floor's own mesh stands there with its outside faces. Walls between the camera and the person, and those of their room on the camera's side, are cut to 1 m, one by one. Rooms have a light of their own and no sun. The leaves of doors to the street are drawn apart while the building is near.

**The sun on floors** is worked out once a floor from its panes and what stands around (`sunspots.ts`) and moves in the shader. Lifts have a car that is somewhere (`src/game/lift.ts`), which their signs show and the ride moves.

**Street things** are placed by `src/sim/city/props.ts` from the seed, and are on the walk map from the start. `render` draws the nearest of each kind, one instanced mesh a model, within the limits in `src/render/city/props.ts`. What stands on roofs is among them. A tree's variant is its shape in `TREE_SHAPES`, and as many again for a small one; `hasLights` says which parked cars shine.

**The hour and the weather are rules** (`src/sim/world/`): the sky is a table in `src/content/sky.ts`, blended. `src/game/worldTime.ts` moves the save's clock by time played, and holds what the 外观 panel shows instead without touching the save.

**How a person looks is one description**, `Look` in `src/sim/person/look.ts`: places in the lists of `src/content/looks.ts`. Add choices at the end of a list and never take one out. `src/art/person/sheet.ts` draws the pixel person from it: two cells standing, six walking and six running, in five rows: from the front, the back, the side, and half way to the front and to the back. `src/ui/makePerson.ts` is the screen that edits it, at new game and behind 外貌 in play.

**Things are data** (`src/content/things/`, one file a subject, put together by `src/content/things.ts`): weight in grams, bulk in litres, how many lie in one pile, what it is good for (`tags`), where in the world it is found (`where`). **An id is for ever**, because saves have it. To add one: a line there, its name and line in `src/content/strings/things.ts`, its shape in `src/content/thingPictures.ts`, a place in `src/content/loot/pools.ts` (see the next rule), a line in `docs/art/things-brief.md`, and `tests/unit/content/shipped-things.txt`; tests ask for each of these. `v` of a stack says which style and colour a garment has, or how many people are on a photo.

**What is in a container is a rule, never kept** (`src/sim/things/contents.ts`): from the seed, the floor and the piece, by its `goods`, the room's role, who lives there (`whose.ts`) and what the shop sells. `src/content/loot/` has the tables: `pools.ts` what lies together, `fills.ts` how much of it each piece has. The save keeps only what is different (`changes.ts`), so **these tables are fixed now that saves have them** (`thingsRule` 1): `tests/unit/sim/things/rule1.test.ts` holds them to recorded prints, and another content means a rule 2 for new games. A container is known by its piece and its spot in centimetres, so furniture that moves is another container.

**Carrying is rules too** (`carry.ts`): hands, pockets, and bags on the back, over the shoulder and in the hand, each with its litres; what weighs how much on whom is in `src/content/carry.ts`. `moves.ts` is the only way in which things change hands, so that none is lost or made: a test makes 3,000 moves by chance and counts. What somebody wears is still `Look`; `carry.worn` only says which thing each garment is, and `lookWith` writes the bags into the look. In play 外貌 changes face, hair and body only, and clothes are changed in the bag.

**Searching** (`src/game/things.ts`): what a tap means is found by `point.ts` (the first piece along the line of sight that somebody can search, unless a wall, a stair or a large thing that is drawn stands before it), where one stands for it by `reach.ts`; then going, searching with the ring, open. `src/ui/thingsPanel.ts` is both the panel and the bag screen. What lies about is one mesh of small pictures (`src/render/lying.ts`), kept by floor in the save, outside under `street`, on bridges under `deck`.

**Pictures of things** are drawn by code in 48 by 48 (`src/art/things/`), and the drawn one from the image agent takes its place when `src/art/things/drawn.ts` names it: all 349 do since 26 Dec 2026. Only the packer writes that file and the sheets beside it, and it needs all raw pictures at once. A new thing has its plain picture until one is drawn.

**Play is kept while it goes on** (`src/game/keeper.ts`): every 60 s of it, when a floor is stepped onto for the first time, and when the page is hidden or goes. One write at a time. In storage a save's place lies apart from it (`PLACES` in `src/game/saves.ts`), because it is large and never changes; nobody outside that file sees this. A tab has a save to itself (`src/game/holds.ts`, the browser's locks) and hands it over when another asks; a write never goes over one that this tab has not seen.

**A save goes out as one file** (`src/sim/save/file.ts`: a mark, versions, length, check sum, then the save as JSON made small by `src/game/squeeze.ts`), by the share sheet or as a download (`src/ui/handOver.ts`), and comes back through a file chooser. It keeps its id, or gets a new one when that is in use. `src/sim/save/backup.ts` says when to remind.

**Fingers are followed by one helper**, `followFingers` in `src/render/fingers.ts`: whoever listens to touches uses it, so that one the system takes away is forgotten.

**Screens stop what they started.** `liveCanvas`, `attachPanZoom` and `attachTaps` give back how to stop, and whoever closes a screen calls it.

A change to the save's shape means: raise `SAVE_VERSION` in `src/sim/save/shape.ts`, add a migration in `migrate.ts`, and keep a fixture of the old shape.

**Tests share the landmarks.** `placeOf`, and `cityOf`, `doorsOn` and `frameIn` in `tests/helpers/city.ts`, make each once for a worker, so nobody may change what they give. What is asked of every floor of a landmark goes into `tests/helpers/sweep.ts`, which plans each floor once for all checks; the files `everyFloor.*.test.ts` only name a part of a landmark.

**Drawn portraits are a trial, and not in the game** (`scripts/portraits/`, `docs/look/portraits.html`). `cut.ts` moves and tints each picture onto its master, makes a blank head of the master, and keeps of a part only what differs from the master without that part: thin paint for shading, solid for lines. `x.webp` is colour, `x.paint.webp` says how much of each spot is skin, hair, or iris (in eyes) or hat (in hair). `face.ts` is pure: choosing by seed, the order of layers, repainting. What no rule can tell (hats, hair behind the body, one beige coat) stands in small tables in `cut.ts`; `poor.ts` lists the bad parts, and `docs/portraits/again-brief.md` is the brief for drawing them again. The parts lie in `art/`, which the build does not hold.

## Rules that do not bend

- **Original work only.** Project Zomboid and the 末日 web novels say what kind of game this is. Copy nothing of theirs: names, characters, story, maps, art, music, interface layouts, exact rules.
- **The player controls one person, always.** Defences, gadgets and recruits are placed, bought or given orders.
- **Every building can be entered.** No painted doors.
- **True scale.** The person is 1.75 m beside real buildings; doors, furniture and cars are real size.
- **Everyone looks different.** The player makes their own person; survivors and zombies each get their own look. Nobody else gets the player's look. Women get about three times as many portrait looks as men; the split of people stays even. Drawn anime-style portraits are wanted and not designed yet (whole-game design, section 6a).
- **Rules apart from drawing.** What decides what happens runs with no screen and no browser APIs, from a seed, with no `Math.random()`.
- **Content is data, words are in string tables.** The game is in 简体 Chinese; code and docs are in English.
- **iPad first** (the owner's has an M5 chip). Touch works for everything.
- **The player's chosen place stays on their device.** Never in this repository, which is public.
- **Dark topics are part of the world and are not avoided**, within the lines in section 10 of the design: the player cannot rape; sexual violence is told, never shown, and only involves adults.
- **Pacing is slow** (section 9 of the design). Do not bring powers or monsters forward.
- **Saves are versioned**, with a migration for every change of shape.

## Working with the owner

- Plain, short wording. They write English with Chinese for the world's own terms.
- They are the "lazy decision maker": work out the logic yourself, show it briefly, and ask only for decisions. Offer choices with your pick.
- They judge by looking. Show pictures or a link, not descriptions.
- Ask about what they want, decide how to build it yourself and say what you decided.
- The game is for the owner alone. There is no public release.
- **Pictures that are better drawn than coded go to Muse (the owner, 26 Dec 2026).** The owner runs Muse, an agent with an image model and no limit on pictures, with access to this repository. When a task is better done as a created image, say so and prepare a prompt for it, with a brief in the repository where that helps (`docs/portraits/full-brief.md` is one).

## Sessions and models

- **The main session is the command centre.** It designs, plans, keeps these documents current, and starts other sessions. It does not build steps.
- **Every other session runs on Opus 5.6 (the owner asked, 24 Dec 2026).**
- **Effort (the owner, 25 Dec 2026):** for a demanding or important step the main session may set the session's effort to high or extra-high itself. Max needs the owner's yes.
- **Keep Vercel deploys few (the owner, 25 Dec 2026).** The free plan allows 100 a day over all their projects, and they will not pay for more. Pushing deploys nothing (`git.deploymentEnabled` is off in `vercel.json`; leave it off). The main session deploys `main` by hand once when a step is merged and checked, never for docs or plans. Step sessions never deploy.
- **Never start a session without the owner's yes.** Say what it is for and ask, each time.
- One session per step of a plan. At the end, say what is finished and what the next session is for.
- Keep this file and the docs current, so a fresh session needs no retelling.
