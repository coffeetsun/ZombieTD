# Part 1: the place

Status: approved by the owner on 24 Dec 2026 ("Yes"), written after the throwaway test (`spike/place/` on the branch `claude/spike-place`). Lines marked **(owner)** are the owner's words or decisions. Lines marked **(my call)** were decided by Claude and are open to change. Lines marked **(test)** are what the throwaway test measured.

Read the whole-game design first: `2026-12-24-game-design.md`. This document is part 1 of its section 13.

## 1. What part 1 is

When part 1 is done, the owner opens the game on their iPad, picks any spot on Earth, and walks its real streets as one true-scale pixel person in a 3D city that looks good. They can go through the door of every building and walk every floor of it. Nothing threatens them yet: no zombies, no hunger, no 系统. Those are parts 2 and 3, and they stand on this.

Part 1 also lays the project's foundations: the repository layout, tests, picture tests, the offline shell and the save.

## 2. What the test taught us

The owner tried the test on their iPad on 24 Dec 2026: "not bad. 1x is what I want. The details is aite, while everything looks scuff af but I understand it's just a barebone build now I believe, runs ok."

- **Public Overpass servers cannot be used (test).** All three failed on the owner's iPad for every place.
- **Overture Maps' tiles work (test).** Read straight from the browser from Amazon S3. Four real places loaded in 2 to 5 seconds on a fast line, 1 to 16 MB each. Releases are deleted after about 60 days.
- **Real places read as themselves (test)**: Marina Bay Sands, 札幌駅, a New York suburb, and Shibuya's crossing. Skylines suffer where heights are guessed: between 17% and 74% of buildings had no real height.
- **It is light (test).** 2,000 buildings are about 85,000 triangles in 10 to 14 draw calls. The owner found it smooth on the M5 iPad.
- **True scale (owner: "go 1x, I don't want narrow alleys").** A 1.75 m person, drawn at 48 by 72 pixels, with the camera starting about 14.5 m away so they fill a sixth of the screen's height.
- **The close camera needs more (test)**: street detail on the ground, a cutaway that keeps the foot of each wall, path-finding, and edges on water.

## 3. Goals, non-goals, anti-goals

**Goals**

- Any spot on Earth, fetched once and then kept on the device for good.
- The owner recognises their own neighbourhood from the street and from above.
- A street that looks good up close, not "scuff".
- Every building has at least one door that opens and an inside that fits what the building is. Every floor can be reached.
- The same place and seed always give the same city and the same insides.
- 60 frames a second at High on the M5 iPad. **(my call)** The game is for the owner alone, so the M5 iPad and their PC are the only devices that must be proven. Medium and Low exist to save heat and battery; as a stand-in for a weaker device, Medium must stay inside half the budget of section 7.
- A base the later parts need no rebuild of: floors near the player and marked floors can exist at once (whole-game design, section 5).

**Non-goals for part 1**

- Zombies, loot, needs, fighting, the 系统, other people. Rooms have furniture but nothing can be taken yet.
- Hills. The ground is flat **(my call)**: real slopes would touch every system, and the map data has none. A hilly city will look flatter than it is.
- Driving. Cars are parked scenery.
- True floor plans, and laying out your own home by hand. The second may come with part 3.
- Sound.

**Anti-goals**

- A door that does not open, or a floor that cannot be reached.
- Insides that are the same few rooms everywhere, or that ignore the building's shape.
- A place that cannot be opened again because the map service changed.
- The owner's place leaving the device, other than as the map request itself.

## 4. Approaches

### Where the map comes from

1. **Overture Maps tiles, fetched once and kept (chosen, my call).** Proven by the test on the owner's iPad. Buildings with heights, floors and kinds, roads, water, parks, and shops come in one format from one sturdy host. The fetched area is turned into the game's own place file and saved, so the game never depends on fetching it again.
2. **Public Overpass servers.** Rejected: failed for every place on the owner's iPad.
3. **Overture's full GeoParquet files.** Exact outlines and uncut roads, but tens of megabytes of range reads and a heavy reader in the browser, untested on an iPad. Kept as a later improvement behind the same place file, not needed now.
4. **Our own server that prepares areas.** Rejected: the game has no server.

Overture calls these tiles inspection files, not a product. That is acceptable for a one-player private game, and the place file (section 6) is what protects us: if the tiles change or vanish, only fetching new places breaks, and the fetch step can be swapped without touching the rest.

### How insides are made

1. **Cut the real outline into rooms by rule, per kind of building (chosen, my call).** A generator takes the building's outline, kind, floor and seed and produces corridors, rooms, doors and furniture. It handles any shape because it works from the shape.
2. **Hand-made room sets stamped into buildings.** Looks best where a building is a neat rectangle, fails on the odd shapes real cities are full of, and repeats visibly.
3. **Only a lobby per building.** Rejected by the owner's rule that no building is fake.

Hand-made pieces still have a place inside approach 1: a kitchen, a shop aisle or a ward is a furnished pattern the generator places into a room it has cut.

## 5. New game: picking the place

- A start screen with a search box (place name, station, address) and a small flat map to move a pin on. **(my call)** The small map is drawn by the game from the same Overture tiles, not from a map service, so no extra host is needed.
- Search uses Nominatim, one request per submit, never as-you-type **(test: worked on the owner's iPad)**.
- A result that is a whole region (an island, a country) is marked as too large. If fewer than 30 buildings are in range the game says so in Chinese and suggests a station, street or landmark.
- **Size (my call)**: 800 m around the pin, about 1.6 km across. The whole-game design asked for 1 to 2 km. **(test)** Shibuya at 1,000 m was 6,055 buildings and still light, so the limit is download size, not drawing.
- The player sees the area from above, confirms, and the download runs with a progress line. Shops are fetched last, because they are the largest part.
- After that the place is on the device. Opening the game again needs no network.

## 6. The place file

The game's own description of a place, made once from the fetched tiles and kept in the save. Everything else reads this and never the tiles.

- **Units**: metres on a flat plane around the pin, x east, z south.
- **Buildings**: a stable id, outline rings (with holes), parts stacked on it (a tower on a podium), height, number of floors, where the height came from (real, from floors, guessed), kind, name if any, and the shops inside it.
- **Streets**: centre lines with a class (main road, street, lane, footpath, steps), width, and whether a piece is a bridge or a tunnel.
- **Ground**: water, green, paved squares, rail.
- **Points**: trees, shops and services that sit in no building.
- **The seed** of the world, chosen at new game.

Rules for making it **(my call unless marked)**:

- **Floors.** A real floor count from the data always wins. Otherwise floors = height ÷ the storey height of the kind: 3 m for homes and hotels, 3.8 m for offices, hospitals and schools, 4.5 m for a ground floor of shops. Each floor is stored with its own height, so a building's floors need not be equal.
- **Tall single rooms.** Warehouses, factories, supermarkets, halls, churches, temples, sports halls and station concourses are one storey of their full height unless the data gives a floor count, with a mezzanine or office strip where the rule for that kind says so. A room may span two floors (a mall atrium, a lobby). The frame of step 6 handles floors of unequal height and rooms that span floors.
- **Below ground.** Floor numbers may be negative. The data rarely says what is under a building, so the game decides from the seed: large flat blocks, malls and offices may have one basement level of parking and plant; a station the data marks as underground has its concourse and platforms below its street entrances, with the tunnels closed. The ground outside is never cut open: below-ground floors are seen only from inside.
- **Guessed heights learn from neighbours.** A building with no height takes the middle value of the known heights of the same kind within 150 m, nudged by its footprint (a large footprint in a tall district is tall), and from the seed so that a street is not all one height. Where nothing nearby is known, a table by kind.
- **Buildings cut by a tile edge are joined** by id **(test)**. Roads cut by a tile edge lose their bridge and tunnel marks; where more than a quarter of a road is unknown it is treated as on the ground.
- **Kinds.** Overture's categories map to the game's kinds below. Entries under 75% confidence are dropped **(test)**. A building with no kind gets one from its size, its shops and its neighbours.
- **Essentials.** The area must have a source of food, of medicine and of tools. If one is missing, a suitable real building is given that kind, from the seed (whole-game design, section 5). The game never invents a building.

### The kinds of building

| Kind | Examples | Inside |
|---|---|---|
| 住宅楼 | flat blocks, HDB-style slabs, apartment towers | lobby, lift and stair cores, corridors, flats |
| 独栋住宅 | houses, terraces | rooms over one to three floors |
| 超市 | supermarkets, hypermarkets | aisles, tills, back store |
| 小店 | convenience stores, small shops, pharmacies | one shop floor and a back room |
| 餐饮 | restaurants, cafés, food courts | dining room, kitchen, store |
| 商场 | malls, department stores | atrium, shop units on galleries |
| 医院 | hospitals, clinics | reception, wards or consulting rooms, pharmacy |
| 学校 | schools, universities | classrooms on corridors, hall, canteen |
| 办公楼 | offices, banks, government | lobby, cores, open floors and rooms |
| 警消 | police, fire stations | front desk, offices, cells or engine bay, armoury |
| 工仓 | factories, warehouses, depots | halls, racking, loading bay, office |
| 酒店 | hotels, hostels | lobby, corridors of rooms |
| 车站 | railway and metro stations | concourse, platforms |
| 公共 | temples, churches, halls, libraries, sports | one or two large rooms and side rooms |
| 停车楼 | car parks | ramps and bays |
| 杂项 | sheds, kiosks, toilets, anything tiny | one room |

## 7. The city outside

**The look (my call, from the owner's other game and their word "scuff").** Pixel-art surfaces on real 3D shapes, so the world matches the pixel person: walls, roofs, roads and signs carry crisp pixel textures made by code, at one pixel density measured at the player's default distance. Light and weather do the rest. It must not look like plain flat-colour boxes, nor like smooth 3D with pixel people pasted on.

- **Walls** by kind: window rows that match the number of floors, ground floors that differ from upper ones (shopfronts, lobbies, shutters), balconies and corridors on flat blocks, signs on shops with the building's real name where there is one.
- **Doors are where the inside's doors are.** The inside decides the door; the wall draws it (section 9).
- **Roofs**: flat with water tanks, plant and parapets on blocks; pitched on houses **(test: flat roofs look wrong on houses)**.
- **Streets**: carriageway, kerb, pavement, lane marks, crossings where the data has them, lamp posts, signs, bus stops, railings, bins, parked cars, bicycles. Placed by rule from the seed along real streets.
- **Green and water**: trees from data and filled in from the seed in parks; water with an edge the player cannot walk past.
- **Bridges and raised rail (my call)**: a bridge is a raised deck with ramps at its real ends, and the player can cross it. Raised rail is drawn raised and cannot be walked. Tunnels are closed mouths in part 1.
- **Far view**: beyond the area's edge the city fades into haze. Part 7 opens it.
- **Light**: a day and night cycle on the game's clock (one game day is 40 real minutes) and a few weathers (clear, overcast, rain, fog). In part 1 these only change how it looks. Lit windows at night come from the seed.
- **Quality levels**: High, Medium, Low change shadows, draw distance, street-detail density and pixel ratio. The game picks one at first start and the player can change it.

**Budget (my call, from the test's numbers)**: at High on the M5, under 400,000 triangles and 150 draw calls in view, script under 4 ms a frame.

## 8. Camera, cutaway and walking

- **Camera**: follows the person from above and behind. One finger turns, pinch zooms from close to a view of the whole area, two fingers up and down tilt, far enough to see tower tops **(test)**. Mouse and wheel on PC.
- **Cutaway outside**: whatever stands between the camera and the person is cut down, not faded to nothing: the lowest metre of wall stays so an alley still reads as an alley **(test)**. A building right beside the camera is cut the same way.
- **Tags**: off by default. A button shows the nearest few important ones (food, medicine, police). The area map (below) carries the rest **(test: 170 tags at Shibuya)**.
- **Walking**: tap a spot and the person finds a way there along streets, pavements, open ground, through doors and up stairs. Hold or drag to steer directly. WASD and arrows on PC. Far taps run.
- **Where the person can go**: anywhere on the ground except water, raised rail, and through walls. Fences and railings block; gaps under 0.6 m are closed.
- **The area map**: a flat map of the place the player can open, with their position and the tags. Tapping a spot on it walks there.

### The person

- **The player makes their own (owner: "Create my own").** A short screen at new game: gender, build, skin, hair and its colour, face, top, bottom, shoes. It can be changed later from a mirror or wardrobe.
- **Everyone looks different (owner: "I want survivor to look different too. So it is not a plain same look for everyone").** People are drawn in layers by code: body, skin, face, hair, clothes, and later what they carry and wear (backpack, weapon, armour, wounds, dirt). The same layers and a seed give every survivor of part 5 their own look, and **(my call)** every zombie too, since each was a person.
- True scale, about 48 by 72 pixels, facings and a walk cycle as in the test. Step 3 builds the layers and a few choices for each; step 5 fills in the full set and the creation screen.
- **One description, two drawings (owner, 24 Dec 2026).** The owner wants drawn anime-style portraits as well as pixel people (whole-game design, section 6a). So a person's look is stored once, as a list of choices (gender, build, skin, face shape, eyes, brows, nose, mouth, hair, marks, each piece of clothing and gear), and both the pixel person and the portrait are drawn from it. Part 1 builds that description with room for about 30 choices a feature, and draws the pixel person from it. The portrait itself waits for its own design.
- Enough choices that a crowd does not show repeats: the bar is that twenty people side by side all read as different people.

## 9. Insides

### What is always true

- Every building has at least one door on a side the player can reach from a street or open ground. Larger buildings have more: one per shop on the ground floor, a back door, a loading bay.
- Every floor can be reached by stairs. Buildings of five floors or more also have lifts, which in part 1 simply work.
- The inside fits the outline exactly, including odd angles, courtyards and holes. Windows inside are where windows are outside.
- The same building always gives the same inside. It is made from the world seed, the building's id and the floor number, and never from the order in which things were visited.
- Sizes are real: doors 0.9 m wide and 2.1 m high, corridors at least 1.2 m, a floor is 3 m.

### How a building is laid out (my call)

1. **Doors and cores first, for the whole building.** Street doors are placed on the outline's street-facing edges. Stair and lift cores are placed once and run through every floor, so the stairs on floor 9 are above the stairs on floor 8. Number of cores grows with the floor's area.
2. **Each floor is cut by its kind's rule.** A flat block gets a corridor from core to core and flats off it. A supermarket gets one hall and a back strip. A school gets classrooms off a corridor. An office gets a ring around the core. The rule works on the shape it is given: long thin outlines get a single-sided corridor, deep ones a double, tiny ones a single room.
3. **Rooms are furnished from patterns.** Each room type (bedroom, kitchen, ward, classroom, shop aisle) has furniture patterns that fit a range of sizes. Patterns and furniture are content data.
4. **Floors differ.** The ground floor follows the shops the data lists in the building; upper floors follow the building's kind. In a mixed building (shops under flats) both rules apply. Floors of the same kind share a plan but not their furnishing.
5. **Odd cases have rules, not failures**: an outline under 6 m² is one room with a door; a building with no reachable side gets a door onto the nearest open ground; a part stacked on a podium takes its cores from the podium; a building over water or rail is entered from its land side.

### Seeing inside

- On stepping through a door the roof and every floor above the player's are hidden, and walls toward the camera are cut to a metre, so the player looks down into the rooms. The street stays visible through doors and windows.
- Moving between floors by stairs is walked, not a cut.
- The floor the player is on, the floors just above and below, and any floor marked to stay (used from part 3 for the player's base) exist as rooms at once. Others are dropped and made again when needed. Making a floor must take under 50 ms on the M5 so that climbing stairs never hitches.

### Variety (my call)

Insides are the largest piece of content in part 1. The bar: walking through ten flats in one block, or five shops on one street, the owner does not feel they are seeing the same room. That comes from several plans per kind, many furniture patterns per room type, wear and clutter from the seed, and differences by district (an old shophouse is not a new tower).

## 10. The save

- Kept on the device in IndexedDB: the place file, the seed, the player's position, the clock, and changes. Part 1 has almost no changes to keep yet; the shape is made now so later parts add to it.
- **Versioned (whole-game rule)**, with a migration for every change of shape.
- Export to a file and import from one, because Safari can clear a site's storage.
- **(my call)** One place per save in part 1; several saves can exist. Part 7 adds more places to one save.
- **A save's city does not change under the player (my call).** The place file is made once and never rebuilt for an existing save, even when the maker improves. The plan of every floor the player has stepped onto is stored in the save (it is small), so a later change to the insides rules never moves rooms they have seen. Floors never visited are made by the rules current when first visited. The fetched tiles themselves are not kept.
- **Where the person starts (my call)**: on the street at the pin. Choosing which building and flat is home belongs to part 3's countdown; the save leaves room for it.

## 11. How the code is kept

- **Tools**: TypeScript, Vite, three.js, an installable offline web app; Vitest for rules, Playwright for kept pictures. Pinned versions.
- **Layers**, importing only leftward **(my call, as in 江湖)**: `core` (maths, seed, geometry), `content` (tables and strings), `sim` (the place file, kinds, the insides generator, path-finding: no screen, no browser APIs, no `Math.random()`), `art` (pixel textures and sprites made by code), `render` (three.js), `ui`, `game`.
- **The insides generator and the place-file maker are rules, not drawing.** They run in tests with no screen. A check walks every building of several fixed test places and fails if any has no reachable door, an unreachable floor, a room with no door, or overlapping rooms.
- **Test places** are public landmarks only (Marina Bay Sands, Shibuya Crossing, 札幌駅, a low-rise suburb), kept in the repository as small place files. Never a private address.
- **Kept pictures** of fixed scenes at fixed hours, compared on every change, because the owner judges by looking.
- **Deploys**: the repository gets a `main` branch with the game at its root; Vercel builds from `main`. The throwaway `spike/place` is not merged and its branch is deleted once step 2 below works.

## 12. Steps

One session a step, on Opus 5.6, each started only with the owner's yes. Each ends with a link the owner can open on the iPad and a short note of what to look at.

| # | Step | The owner can |
|---|---|---|
| 1 | Foundations: project, layers, tests, picture tests, offline shell, save with versions, deploy from `main` | open an empty installed app |
| 2 | The place file: fetch, join, kinds, guessed heights, essentials; the new-game screens and area map | pick a place and see it flat, with kinds and heights listed |
| 3 | The city as shapes: buildings with parts, streets, water, bridges, camera, cutaway, quality levels, and the person walking in straight lines as in the test | look around their neighbourhood |
| 4 | The look outside: pixel surfaces, roofs, street detail, light, day and night, weather | judge a street up close. **The owner approves the look here before more is built on it** |
| 5 | Walking: path-finding, doors as openings, water edges, bridges, the person's full set of drawings | walk anywhere outside |
| 6 | Insides, the frame: doors, cores, stairs and lifts, floors of unequal height, floors below ground, floors made on demand and stored once visited, seeing inside, the reach check | enter any building and climb it; rooms are bare |
| 7 | Insides for homes: flat blocks and houses, their rooms and furniture | walk through homes |
| 8a | Insides the survivor needs first: 超市, 小店, 餐饮, 医院, 警消 | walk through shops, clinics, a police post |
| 8b | Insides of 办公楼, 学校, 酒店, 商场 | walk through offices, schools, hotels, malls |
| 8c | Insides of 工仓, 车站, 公共, 停车楼, 杂项, and basements | walk through everything else |
| 9 | Finish: variety pass, thin-data places, Medium inside its budget, export and import | play part 1 as a whole |

The look comes at step 4, as early as the city's shapes allow: the owner's main complaint about the test was the look, nobody has yet seen a picture of the look this design describes, and the insides reuse the surfaces that step makes. If the owner does not like it, only that step is redone.

Within 8a to 8c the order of kinds is the order of depth: the kinds a survivor depends on get the most plans and furniture, 杂项 the least.

## 13. Risks

- **Insides on odd outlines.** Real outlines are messier than any rule expects. The reach check on real test places is the guard, and step 6 is where it must pass.
- **The look.** "Pixel surfaces on 3D shapes" can go wrong (shimmering, blur, mismatch with the person). Step 5 is a checkpoint with the owner for that reason.
- **Overture changes its tiles.** Only fetching new places would break. The place file and the swap-able fetch step contain it.
- **Download size on home Wi-Fi.** 16 MB for a dense centre **(test, fast line)**. Shops last, a progress line, and a retry that keeps what already arrived.
- **Hilly cities look flat.** Accepted for part 1.

## 14. Left to the builder

- The exact rules for cutting each kind of floor, within section 9.
- Furniture lists and patterns, within the bar in "Variety".
- The pixel density, palettes and texture makers, subject to the owner's approval at step 5.
- Path-finding method, and how the walkable ground is represented.
- How picture tests are made stable.
