# Part 1, step 8c: everything else, and what lies below ground. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 工仓, 车站, 公共, 停车楼 and 杂项 are real places inside, and so is every basement. A warehouse has racking and loading docks, a factory its machines, a station a concourse with gates, a church pews, a library shelves, a car park decks with cars, a shed a lawnmower. After this step no floor of any building in a new game is cut by the bare rule except as a fallback.

**Architecture:** Nothing new in kind. Each kind first learns what it really is (its `sort`: a warehouse or a factory, a church or a library), the way a shop learned its trade. Large ones are programmes for `rules/wings.ts`; halls are single rooms furnished in rows and part by part (as supermarkets and step 8b's halls are); small ones are one or two rooms. Basements are programmes chosen by the kind above them.

**Tech Stack:** as before. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md`: section 6, section 9, section 12 row 8c ("杂项 the least"). Read `CLAUDE.md` and `docs/NEXT.md` first.

**The look is approved.** Match it. The day before the end: places in use, nobody there.

**This is one session, on Opus 5.6 at high effort, implementing every task itself.** It starts after step 8b is merged. Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no deploys. Leave `docs/portraits/` and the top-level `art/` alone.

## What the landmarks hold

- 工仓: one building in all five landmarks (32,829 m² at Marina Bay Sands, probably a building site). **Not enough.**
- 车站: seven, from 27 m² (an entrance) to 11,308 m² (Sapporo).
- 公共: thirteen: churches, a library, museums, theatres, a courthouse, a shrine of 22 m², police boxes.
- 停车楼: three, from 77 to 5,579 m².
- 杂项: 103, half of them under 16 m².

Task 1 records one more public landmark for industry.

## Global Constraints

- Everything in `CLAUDE.md` holds. Storeys, outlines and doors do not change (doors rule 2 already gives car parks their way in for cars, in new games). Kept floors are shown as kept and furnished from their rooms.
- A plan and its things depend on the seed, the building's id, the floor's number, the room and the place file, never on what was visited before.
- True scale: pallet racking 1.1 m deep in bays of 2.7 m, aisles 3 m for a forklift; a parking bay 2.5 by 5 m with a 6 m lane; a pew 0.5 m deep with 0.9 m between rows; a library aisle 1.1 m; a ticket gate 0.6 m wide; a platform edge is outside and not this step's.
- Furniture rules of steps 7 to 8b hold. Everything that `holds` something says its `goods`. Two goods are added at the end of the list: `fuel` and `materials` (timber, steel, cement, pipe: what a base is built from later).
- No real brand, logo or company. Places of worship are shown plainly and with respect: the furniture of the faith the map names, no caricature, no readable text.
- Budgets hold inside at High and Medium; a floor stays near 50 ms spread over frames, no step over 16 ms in the cloud; halls fill part by part, nearest first.
- `npm test` stays near four minutes: add to the sweep (`tests/helpers/sweep.ts`), not new loops over landmarks.

## Decisions

- **What a building really is: `sort`.** `sortOf(building, place, seed)` in `src/sim/place/sort.ts` answers for every building of these five kinds, from the map's own word where the place file has it (add it to the place file for new places if it is not kept; old saves have none), else from its points and name, else from size, neighbours and seed. Everything asks `sortOf`, never a field. The sorts:
  - 工仓: `warehouse`, `factory`, `workshop` (a garage for cars where a point says so), `depot` (lorries or buses), `farm` (barn, stable, greenhouse, silo), `tank` (silos and storage tanks: no rooms, a ladder and a hatch).
  - 车站: `rail`, `metro` (an entrance or a small hall), `bus`, `ferry`.
  - 公共: `worship` with its faith (`church`, `mosque`, `temple`, `shrine`, `synagogue`, or plain), `library`, `museum`, `theatre` (also cinemas), `sports` (hall, pool or stands), `civic` (town hall, court, offices with a counter), `hall` (community rooms, pavilions).
  - 杂项: `shed`, `garage`, `kiosk`, `toilets`, `guard`, `shelter` (open, a bench), `plant` (transformers, pumps: locked machines), `boathouse`, `bunker`.
- **工仓.** `warehouse`: one hall with racking in rows to the height of the room, a marshalling strip inside each bay door with pallets, a forklift and a charger; an office with a window onto the hall, a drivers' counter, a mess room, toilets, a cage for valuable stock. What it stores comes from the seed and its points: food, drink, building materials, furniture, parcels, paper, chemicals in drums. `factory`: a hall of machines in lines by a type from the seed (metalwork, printing, food, garments, plastics, electronics, timber), with a store for materials at the bay, finished goods at another, a toolroom, a quality room, changing rooms, a canteen, offices on a floor above or along one side. `workshop`: bays with a lift or a pit, benches, tyre racks, an oil store, a small front office with seats. `depot`: lanes with two or three vehicles, a wash bay, a fuel store, a duty room. `farm`: stalls, a feed store, a tractor, or benches of plants in a greenhouse. Upper floors of a multi-storey one: light industry in units off a goods corridor.
- **车站.** `rail`: a concourse from the main doors with a ticket office, ticket machines, a line of gates across the way to the platforms' side, a departures board with no words, benches, lockers, kiosks and shop units by `fitOut` for the tenants the map gives, toilets, a waiting room, lost property, a staff room, a control room, a cleaners' store; upper floors of a large one are shops and offices by their tenants (the rules of 8a and 8b cut those floors). What is beyond the gates is a paid concourse to the edge of the building; platforms and trains are outside and not made here. `metro`: a small hall with machines and gates around the stair. `bus`: a waiting hall with numbered bays along the glass, a ticket window, a drivers' room. `ferry`: a waiting hall and a ticket office.
- **公共.** `worship`: one tall hall with seating or open floor facing its focus by the faith (pews and an altar table; prayer rugs in rows facing one wall, with a place to wash by the door; a hall with an offering table and cushions; a tiny shrine is one room), a vestry or office, a store, a kitchen and a meeting room in a larger one, toilets. `library`: stacks in rows, reading tables at the windows, an issue desk by the door, a children's corner, a study room, an office, a closed stack below. `museum`: galleries in a ring so that a visit goes round, with cases, plinths, pictures and benches, a ticket desk, a cloakroom, a shop unit, a café unit, a store and a workshop behind. `theatre`: a foyer with a box office and a bar, an auditorium with rows drawn flat facing a stage, wings, dressing rooms, a props store, a projection or control room. `sports`: a hall with courts marked on the floor or a tiled pool basin drawn flat, stands, changing rooms with showers, an equipment store, a desk, a first-aid room. `civic`: a public hall with counters and seats with numbers overhead, offices behind by step 8b's `cells` firm, a council chamber or a courtroom as the largest room where the area allows, an archive, holding cells where the name says court. `hall`: one or two rooms with stacked chairs, folding tables and a kitchen.
- **停车楼.** Every floor is a deck: lanes of 6 m with bays at right angles on both sides, marked on the floor with numbers, columns on a grid of 7.5 m that stand between bays, a ramp bay beside the core (drawn as a sloped slab with its barrier; the person uses the stairs), pay machines and a lift lobby with glass at each core, a booth at the way in with a barrier, a store for the sweeper, lights in rows. Cars stand in a share of bays from the seed (ground 70%, falling upwards), using the street's car models as furniture that `holds` (`tools`, `fuel`). A tiny one (under 150 m²) is a mechanical stack or a single row.
- **杂项.** One or two rooms by sort. `shed`: garden tools, a mower, paint, a bench. `garage`: a car or not, shelves, bicycles, a freezer. `kiosk`: a counter with snacks, drinks and papers. `toilets`: cubicles and basins, two sides. `guard`: a desk, a key cabinet, a heater. `shelter`: benches. `plant`: fenced machines with one way round them. `boathouse`: a boat on trestles, oars, life jackets. `bunker`: bare concrete, shelves, a bench. Under 6 m² a building is one room with at most three things. At least 3 patterns a sort, 6 for sheds and garages, which are the most.
- **Basements.** The floor below takes a programme from the kind above and the area: blocks of flats: cages for each flat with numbers, a laundry, a bicycle room, plant, refuse; houses: a cellar of one to three rooms (boiler, shelves of jars and tools, a freezer, a hobby room or a bar in some); shops and food: stock and cold rooms under their unit; offices and hotels: plant, archive, stores, staff changing, and a parking deck where the floor is over 900 m²; malls: a parking deck, or a food hall with a supermarket where the tenants say so; hospitals and stations of 8a: as they are; schools: stores and a boiler room; public: closed stacks, stores, plant; parking: another deck. Every basement has a plant room with a boiler, tanks, switchgear and in larger ones a generator with `fuel`.
- **Fallback.** A sort that cannot be told is the plainest of its kind (`warehouse`, `rail` by size else `metro`, `hall`, `shed`).
- **Night.** Stations, car parks and their booths are lit all night. Worship, libraries, museums and factories are dark but for a lamp at the door.

## Review Focus

1. A save from before this step, standing in a bare warehouse, a station concourse and a basement: loads; nothing has moved; kept floors are as they were and are furnished sensibly.
2. Very large halls (Sapporo station's 11,308 m², the 32,829 m² building): cut and furnished part by part with no long frame; measure the worst step and the time until things stand around the person.
3. Parking decks on crooked outlines: lanes join into one way round, every bay opens onto a lane, no bay through a column, core or ramp, the way in for cars lines up with a lane where there is one.
4. Places of worship: the hall faces one way and reads at once; nothing mocking; a 22 m² shrine is still a shrine.
5. Tiny buildings: 5 m² with one door is furnished and can be stepped into and out of; a building too small to stand in beside its things has fewer things.
6. After this step: count floors still cut by `bare` on every landmark, by kind. None but fallbacks.

---

### Task 1: Ground work

**Files:** `src/sim/place/sort.ts`, `src/content/sorts.ts`, `src/content/overtureKinds.ts`, `src/sim/place/shape.ts` and `make.ts` (the map's word, if not kept), `src/content/goods.ts`, a new landmark. Tests alongside.

- [ ] **Step 1:** Record one more public landmark with warehouses, a factory or workshops and a multi-storey car park close together (a famous public port, wholesale market or industrial museum district), radius about 300 m, with `npm run record`. Check that at least six 工仓 buildings and one 停车楼 come out; else another place. Never a home. Add it to the shot mode.
- [ ] **Step 2:** Failing tests: every building of the five kinds in all landmarks has a sort; a place file from before (no word kept) gives the same sort each time; the sorts of the named buildings are right (the churches, the library, the museums, the theatres, the courthouse, the shrine, the stations); if the place file's shape changes, a version, a migration and a fixture.
- [ ] **Step 3:** Implement, PASS, `npm run check`. Commit, push: "What the remaining buildings really are".

### Task 2: Industry

**Files:** `rules/works.ts`, programmes, pieces, patterns, models, looks. Tests alongside.

- [ ] **Step 1:** Failing tests on hand-made buildings (a shed-like 200 m² warehouse, 5,000 m² with four bays, a factory with an office floor, a workshop of 150 m², a greenhouse) and the landmarks: racking rows parallel with 3 m aisles and a way round each end; a marshalling strip at every bay; offices see into the hall; the factory's stores stand at its bays; each sort's goods are right (`materials`, `food`, `fuel`, `tools`); reach check; fallen back under 2%; times.
- [ ] **Step 2:** Implement, PASS. **Look** with the sheets, then **walk** a warehouse, a factory and a workshop in the new landmark. A food warehouse and a timber warehouse must differ at a glance. Commit, push: "Warehouses, factories and workshops".

### Task 3: Stations and car parks

**Files:** `rules/terminal.ts`, `rules/decks.ts`, pieces, patterns, models. Tests alongside.

- [ ] **Step 1:** Failing tests on hand-made buildings and the landmarks: a line of gates lies across every way from the main doors to the far side, and can be walked through; ticket office and machines before the gates; units by their tenants; Review Focus 3 for decks; cars stand only in bays and never block a lane; a booth at the way in where doors rule 2 gives one; reach check; times and the worst step at Sapporo.
- [ ] **Step 2:** Implement, PASS. **Look and walk** Sapporo station, a Shibuya station, the metro entrance in Boston, the car park at Marina Bay Sands on two decks, at noon and at night. Commit, push: "Stations and car parks".

### Task 4: Public buildings

**Files:** `rules/publics.ts`, programmes, pieces, patterns, models, looks. Tests alongside.

- [ ] **Step 1:** Failing tests on hand-made buildings (a church of 300 m² with a tower part, a mosque, a temple hall, a 22 m² shrine, a library of two floors, a ring museum, a theatre, a sports hall, a town hall) and the landmarks: each sort has its rooms; the hall of worship faces one way and its seats see the focus; library aisles 1.1 m with tables at glass; a museum's galleries make a round; an auditorium's rows face the stage with aisles to the doors; reach check; times.
- [ ] **Step 2:** Implement, PASS. **Look and walk** every public building of Boston and Marina Bay Sands and the shrine in Shibuya. Commit, push: "Public buildings".

### Task 5: Small buildings and basements

**Files:** `rules/small.ts`, `rules/below.ts` (or programmes handed to each kind's rule), `rules/index.ts`, pieces, patterns. Tests alongside.

- [ ] **Step 1:** Failing tests: Review Focus 5 on every 杂项 building of the landmarks; every basement of every kind has its programme and a plant room; cages under flats have the flats' numbers; a deck under a mall or office joins the stairs; Review Focus 6, printed by kind.
- [ ] **Step 2:** Implement, PASS. **Look** at forty small buildings on a sheet and at twelve basements, then **walk** down into three. Commit, push: "Sheds, kiosks and the rest, and every basement".

### Task 6: Pictures, numbers and finishing

- [ ] **Step 1:** Kept pictures: a warehouse aisle, a factory line, a workshop with a car on a lift, a station concourse with its gates, a metro entrance, a parking deck at night, a church, a mosque or temple hall, a library, a museum gallery, a theatre from the stage, a sports hall, a garden shed, a kiosk, a cellar under a house, cages under a block.
- [ ] **Step 2:** Measure as steps 8a and 8b did; triangles, draw calls and script in the largest warehouse, Sapporo's concourse, a parking deck with its cars and a church, at High and Medium. Inside the budgets; fix here if not. Table into `docs/NEXT.md`.
- [ ] **Step 3:** Make `docs/look/rest.html` (a script `scripts/rest-gallery.ts`): sixteen stills with one-line captions, two of them weak spots.
- [ ] **Step 4:** Update `CLAUDE.md` (where things stand; sorts and `sortOf`; the new rules; basements) and `docs/NEXT.md` (8c done; step 9 is next and needs a plan; what the owner should try; known gaps and what looks weakest). Keep `CLAUDE.md` short.
- [ ] **Step 5:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, the numbers, what looks weakest, anything not verified (Safari and a real iPad cannot be checked from the cloud), departures from this plan, and the final commit. Then stop.
