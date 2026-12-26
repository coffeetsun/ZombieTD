# Part 1, step 10: a truer map. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new game's place is closer to the real one. What is not a building is no longer a building; railways have all their tracks and stand on their viaducts; parks are parks; cars stand where cars are parked; malls, hotels, hospitals and stations have a drop-off and, where they have a car park below, a ramp down to it; walls have the balconies and canopies their kind has.

**Where this comes from: the owner, 26 Dec 2026, after walking their own neighbourhood.** Their words:

> "if the map data could be more than just buildings ... Like balcony on a mall or house, like some building right now in game but in reality it's just a pillar to hold the train track, it's just a road crossing bridge but in game it's a residential building, that's weird innit. And the park looks so barebone. I know maybe not yet but car needs to be drivable. Some building have underground carpark hence underground entrance, usually malls or hotels. Train track, some data isn't pulled correctly maybe cause 2 track became 1, the other simply went missing. Car shouldn't be randomly parked. Usually mall will have, in fact a lot of place will have a drop off point, for taxis or car simply."

They also asked whether pictures of the real place (aerial or street photos) could be used. **Decided (main session): no photos.** Free aerial pictures show ten metres in a dot, too coarse for a balcony; sharp ones may not be downloaded and kept; and no rule reads a photo reliably on an iPad. What photos could tell at that sharpness (green, paved, water, trees) the map's land-cover layer already holds, and this step uses it. Everything else comes from more of the map's own layers and from better rules.

**Architecture:** As before: `src/game/fetch/` reads more into `RawFeatures`, `makePlace` gets a new version that makes a richer `PlaceFile`, and everything else reads the place file. **A place in a save is never made again**, so all of this is for new games; old saves play on as they are. No inside rule changes except where named.

**Tech Stack:** as before. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md` sections 4 and 5. Read `CLAUDE.md` and `docs/NEXT.md` first.

**The look is approved.** Match it.

**This is one session, on Opus 5.6 at extra-high effort, implementing every task itself.** It starts after step 9 is merged. Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no deploys. Leave `docs/portraits/` and the top-level `art/` alone.

## Global Constraints

- Everything in `CLAUDE.md` holds. The owner's own place is private: never ask for it, never record it. Find the same faults in public landmarks (all the recorded ones are candidates; Marina Bay Sands and Shibuya have viaducts, footbridges and railways) and record more public ones where a fault needs it.
- `makePlace` keeps its older versions, held by tests to recorded place files. A change to the place file's shape: a version and a migration that leaves old places as they are, with defaults that mean "as before".
- Doors of new games follow the newest doors rule; if this step must add to it (a way in for cars below ground, a drop-off), that is a new version of the rule, and older versions stay as recorded.
- The recorded landmarks in `tests/places/` are raw features. Recording them again with more layers is allowed and needed; keep the old recordings too, so that the old `makePlace` is still tested on what it was made for.
- Fetching stays one download at new game, and must still work when an extra source does not answer: the place is then made from what came.
- Budgets hold. Opening a place stays inside the limits of `opening.test.ts`.

## Decisions

- **More of the map is read.** Task 1 finds out what the tiles the game already downloads hold beyond what is read today, layer by layer and property by property: buildings' own flags (underground, roof-only, bridge structure, the kind of roof, levels below ground), the infrastructure layer (bridges, piers and supports, parking, their entrances, taxi stands, bus stops, fences, walls), land use and land cover (parks, playgrounds, pitches, grass, woods, car parks on the ground), railways as their separate tracks with level and kind, roads with lanes, one-way and service kinds (driveways, parking aisles, drop-offs). It prints a table for each landmark of what there is. A second source (OpenStreetMap's own details through its query service) is added **only if** the table shows the tiles lack what matters, and then as an extra that may fail without harm.
- **What is not a building.** A feature that the map calls a bridge structure, a roof, a pier, a support, a canopy, a tank or a mast is not given rooms. So is one that by shape cannot be a building: a strip that lies along and under or over a bridge of a road or railway, a footbridge over a street, an outline under a few square metres in the line of a viaduct. They become what they are: a deck that can be walked or not, columns, a canopy with open sides, a tank. "Every building can be entered" stays true of buildings. A test names real cases in the landmarks, and counts how many "buildings" each landmark loses, with pictures.
- **A building with no data is guessed more carefully.** Not "flats near towers": first by what it touches and lies on (railway land, a park, a road bridge, a car park), then by size and shape, then neighbours.
- **Railways.** Every track the map has is drawn, side by side where they run side by side, with the right number through stations; elevated ones stand on a viaduct with columns at real spacing and can be walked under; ones in a cutting or tunnel are not drawn on the ground. Platforms where the map has them. Find out why tracks went missing (joined as one line when close, dropped by class or by level) and test it on Shibuya and Sapporo.
- **Parks.** From the map where it has them and by rule where it does not: paths that join the gates, lawns, groups of trees of several kinds and sizes, shrubs and flower beds, benches along paths, lamps, a playground, a fitness corner, a shelter, a pond with an edge, a pitch or court with its lines, bins, a toilet block where there is one. Nothing readable. A park of 500 m² and one of 50,000 m² both read as parks from the street and from above.
- **Cars.** Parked only where cars park: marked bays in car parks on the ground (rows with lanes, by the same rule as step 8c's decks), bays along streets only where the street's kind and width allow and never at junctions, crossings, bus stops, drop-offs or before doors for cars, driveways of houses. How full by the hour and the kind of place. A few stand as if left in a hurry: that is the day before the end, not yet the end.
- **Drop-offs.** Malls, hotels, hospitals, stations, large offices and schools get one at their main entrance where the street gives room: a lay-by or a loop off the street, a kerb, a canopy over the door, bollards, a taxi sign with no words, a queue rail at stations and malls. Taxi stands and bus stops where the map has them.
- **Car parks below ground.** A building whose basement is a parking deck (step 8c) gets a ramp down from the street on the side a car could reach: a cut in the pavement, a barrier and booth, a sloped lane into the basement that the person can walk. The deck's lanes meet it.
- **Driving is not built here**, but the ground is made ready for it: roads know their lanes and directions, kerbs and ramps are part of the map of where a car could go, and nothing this step places blocks a lane. When cars become drivable is a question for part 2's design.
- **What stands out from walls.** By kind, age and region: balconies on flats (rows, recessed or hung, with what people keep on them), a terrace and canopy at a mall's entrances, awnings on shops, air-conditioner units and pipes, signs' boards, roof terraces on hotels, porches and carports on houses. More of the `trim` mesh, within its budget. Where the map says a building has a part that is only a roof, it is drawn as one.

## Review Focus

1. For each of the owner's sentences above, one before-and-after pair from a public landmark, and a count of how often the fault occurred before and after.
2. Old saves: place file untouched, city identical. Old `makePlace` versions give their recorded results.
3. Nothing that was a real building has lost its rooms: compare the list of removed "buildings" by eye, all of them, on two landmarks.
4. A place where the extra layers are empty is no worse than before.
5. Parked cars and park furniture never close a way: every door is still reached on the walk map.
6. Triangles and draw calls outside at High and Medium at the densest spots, against the budget.

---

### Task 1: What the map holds

- [ ] **Step 1:** Read every layer and property of the tiles for the six landmarks; write `scripts/layers.ts` that prints the table. Record what is found in `docs/NEXT.md`.
- [ ] **Step 2:** For each of the owner's sentences find at least one public case, with its coordinates and a picture of the game as it is now. Record more landmarks if needed.
- [ ] **Step 3:** Decide, from the table, whether a second source is needed, and write the decision and why into this plan. Extend `RawFeatures` and the fetch; record the landmarks again beside the old recordings. Commit, push: "Read more of the map".

**Decided (step session, 26 Dec 2026): no second source.** The tiles that the game downloads anyway hold what matters: what small roads are for, one-way marks, the level of every stretch of road and rail, platforms, car parks and which kind, ways into car parks, pitches with their sport, playgrounds, benches, bus stops, fences, the areas of bridges, and who drew each outline. OpenStreetMap's query service would add lanes, taxi stands and the tags of buildings, but it refuses the owner's iPad (tried on 24 Dec) and this environment, and could not be tested. The table is in `docs/NEXT.md`. New landmark for this step: `jurong-east`, a public station on viaducts with malls and hospitals around it. The recordings with more layers are in `tests/places/full/`; the old ones stay beside that folder for the older ways of making a place.

**Versions.** A third way of making a place (`formatVersion` 3), a fourth rule for doors, save version 8. Step 9 is merged and live, so games may have begun with way 2 and rule 3; those keep them. `tests/unit/sim/save/oldCities.test.ts` holds both to what they gave before this step.

### Task 2: What is not a building, and better guesses

- [ ] **Step 1:** Failing tests on the named cases and on counts; Review Focus 3.
- [ ] **Step 2:** `makePlace`, a new version. PASS. Look at every changed feature on two landmarks. Commit, push: "Piers, footbridges and roofs are no longer buildings".

### Task 3: Railways

- [ ] **Step 1:** Failing tests: the number of tracks across named sections at Shibuya and Sapporo matches the map; none is lost or joined; a viaduct has columns and can be walked under; a tunnel draws nothing above.
- [ ] **Step 2:** Implement, PASS, look by day and night. Commit, push: "Every track, on its viaduct".

### Task 4: Parks

- [ ] **Step 1:** Failing tests: paths join every gate; things stand off paths; a small and a large park each have what their size asks for; the walk map is whole.
- [ ] **Step 2:** Implement with new props and their models, PASS, look from the street and above. Commit, push: "Parks".

### Task 5: Cars, drop-offs and ramps

- [ ] **Step 1:** Failing tests: no car outside a bay, driveway or allowed kerb; none at a junction, crossing, stop or door for cars; a drop-off at every building of the named kinds where the street has room, and nowhere it blocks a way; a ramp for every basement deck, met by a lane; doors rules of old versions untouched.
- [ ] **Step 2:** Implement, PASS, look at three malls, a hotel, a hospital and a station. Commit, push: "Cars park where cars park; drop-offs and ramps".

### Task 6: What stands out from walls

- [ ] **Step 1:** Kept pictures of one street of each landmark before; then balconies, canopies, terraces, units and porches by the decision; the trim budget measured.
- [ ] **Step 2:** Look, and compare with before. Commit, push: "Balconies, canopies and what hangs on walls".

### Task 7: Pictures, numbers and finishing

- [ ] **Step 1:** Review Focus 1 to 6 in full, as tests where they can be and as pictures where not.
- [ ] **Step 2:** Make `docs/look/map.html` (a script `scripts/map-gallery.ts`): for each of the owner's sentences a before-and-after pair, then eight more stills, two of them weak spots.
- [ ] **Step 3:** Update `CLAUDE.md` and `docs/NEXT.md` (what is read from the map now; what is not a building; what the owner should look at in a **new game** at their own place; known gaps).
- [ ] **Step 4:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, counts before and after, what looks weakest, anything not verified (Safari and a real iPad; the owner's own place, which nobody but the owner may look at), departures from this plan, and the final commit. Then stop.
