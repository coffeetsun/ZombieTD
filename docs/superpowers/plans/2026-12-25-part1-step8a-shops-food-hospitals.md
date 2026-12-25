# Part 1, step 8a: the insides a survivor needs first. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 超市, 小店, 餐饮, 医院 and 警消 are real places inside: aisles of goods, tills and back stores, kitchens behind dining rooms, wards and consulting rooms, a front desk with cells behind it. Every shop unit on the ground floor of any building is the shop that the map says it is. Walking into five shops on one street, the owner does not feel they are seeing the same room. Three things from earlier steps are put right on the way: inner doors, dead storage in deep blocks, and pieces of buildings that have no door.

**Architecture:** What a shop sells becomes data (`trade`), taken from the map for new places and guessed by rule for old ones. Three new floor rules (`shops`, `clinic`, `station`) stand beside `flats` and `house`. Rooms are furnished by the machinery of step 7: new pieces, new roles, new patterns. A save says which version of the doors rule its city was made with, so that rule can grow without moving a door in an old save.

**Tech Stack:** as before. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md`: section 6 (kinds and essentials), section 9 (all, above all "Variety"), section 12 row 8a. Whole-game design: what food, medicine and tools are for later. Read `CLAUDE.md` (its paragraphs on insides and furniture) and `docs/NEXT.md` first.

**The look is approved.** Match it, do not restyle it. This is the day before the end: shops are open and stocked, hospitals clean and in use, nobody has looted anything. Nobody is there yet; people are part 2.

**This is one session, on Opus 5.6 at high effort, implementing every task itself.** Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no Vercel (pushing deploys nothing; leave `git.deploymentEnabled` off). Leave `docs/portraits/` and the top-level `art/` alone.

## What the map really gives (counted in the landmarks)

- Shibuya: 195 `shop`, 94 `food`, 8 `mall` and 3 `hospital` buildings, and about 3,000 shop points. One building holds up to 188. Most are not on the ground floor: these are narrow blocks with a bar, a salon or a shop on every floor.
- Points on a mall, an office tower, a hotel and a block of flats matter as much as shop buildings do: most ground-floor units are in those.
- The landmarks have one `supermarket` building, three small hospitals and **no police or fire building at all**. Task 1 records one more landmark for that.

## Global Constraints

- Everything in `CLAUDE.md` holds. Storeys and outlines do not change. No door of an existing save moves.
- Floors kept in a save are shown as kept, and furnished from their rooms: a `bare` floor with `unit` rooms gets its shops too.
- A plan and its things depend on the seed, the building's id, the floor's number, the room and the place file, never on what was visited before.
- True scale: a shop shelf 0.45 m deep and 1.4 to 2.0 high, an aisle at least 1.2 m between shelves (0.9 in small shops), a till counter 0.9 high, a dining table 0.7 by 0.7 for two, a hospital bed 0.95 by 2.1, a cell at least 2.0 by 2.4 m.
- Step 7's rules for furniture hold: no way blocked, no door blocked, a free square before everything that can be searched, the reach check passing with furniture.
- **Anything with goods in it says what they are** (`goods` on the piece: `food`, `drink`, `medicine`, `tools`, `clothes`, `books`, `electronics`, `home`, `money`, `weapons`, `records`, `none`), so that part 3 can fill it. Nothing can be taken or opened yet.
- No real brand, logo, uniform mark or emblem. Goods are plain packets, tins and bottles in the palette's colours, with no readable words. A medical cross is green, never red.
- Budgets of step 4 hold with the player inside, at High and Medium. Sapporo's largest block from 60 m is 9 draw calls over at Medium after step 7: bring it inside.
- An ordinary floor (plan, things, walk map, mesh) stays near 50 ms, everything spread over frames, no single step over 16 ms in the cloud.

## Decisions

- **Trades.** A point gains `trade`: what it really is. At least: `convenience`, `grocery`, `pharmacy`, `hardware`, `clothes`, `electronics`, `books`, `beauty`, `sports`, `gifts`, `homeware`, `hobby`, `second_hand`, `pet`, `salon`, `laundry`, `bank`, `gym`, `post`; `restaurant`, `noodles`, `cafe`, `bar`, `fast_food`, `bakery`; `clinic`, `hospital`, `police`, `fire`; and `office` for whatever else rents a floor. For a new place `makePlace` sets it from the map's category (`src/content/overtureKinds.ts`). Where the category is broad (`restaurant`), the seed picks among what fits. For a place already in a save it is null, and `tradeOf(point, seed, building)` answers from kind, need and seed. Everything asks `tradeOf`, never the field.
- **Who is on which floor.** `tenants.ts` shares out a building's points once for the whole building: each shop door has its own point (the doors rule already says which); the rest go up the floors from the first, one to four to a floor by its area, food and shops lower, bars, salons, clinics and offices higher. Points that find no floor are left out and counted. A floor nobody rents is an office, a store or a flat by the seed. A building of kind `shop` or `food` with no point at all still is one: a trade from the seed and its street.
- **The rule `shops`**, for kinds `shop`, `food` and `supermarket`. Ground floor: one unit for each shop door, filling the whole depth, each with a back room (store, staff toilet, office) behind it from 40 m², a kitchen in place of the store where food is served, and the building's own way from the main door to the stairs. Upper floors: a landing with one to four units off it. A supermarket: one hall with tills by the main door and a back store along the loading bay's side, cold rooms and a staff room behind. A unit in a building of another kind (`flats`, `mall`, `office`, `hotel`, `station`) gets the same back room split where there is space; their own rules come in 8b and 8c.
- **The rule `clinic`**, for `hospital`. Up to 300 m² a floor: waiting room with a desk, two to five consulting rooms, treatment room, small dispensary, toilets. Larger: ground floor with an entrance hall and reception, emergency room, waiting area, pharmacy with a store behind it, X-ray, consulting rooms; upper floors with wards of two to six beds along the windows, a nurses' station by the lifts, a store for medicine and linen, bathrooms; one upper floor with operating theatres, recovery and a laboratory, where there are three floors or more. Corridors at least 2.0 m wide. A hospital's basement: stores, laundry and a mortuary.
- **The rule `station`**, for `police_fire`. Which of the two it is comes from its trade, else its name, else the seed. Police: front desk with a waiting bench, offices, an interview room, two to six cells, an armoury (barred, small), a locker room, records, a staff kitchen. Fire: an engine hall with a fire engine in it behind its bay door, gear racks, a workshop, and upstairs or behind a bunk room, a kitchen with a long table, showers. A tiny police box: one room with a desk, a back room and a toilet.
- **The doors rule, version 2.** The save says which version its city has: 1 for every save made until now, 2 for new ones. Version 1 answers exactly as today. Version 2 adds, after the doors of version 1 and without moving those: a bay for fire stations and an entrance for cars in car parks (`parking`, used in 8c), and one door for each separate piece of a building that has none and can be reached (a wing of a mall at Marina Bay Sands, three small houses in one outline). Everything that asks for doors is given the version. Tests hold version 1 to a recorded list for all landmarks.
- **Inner doors have leaves.** Homes, back rooms, consulting rooms, offices, toilets and cells get a door in their frame: closed or ajar by the seed, bathrooms mostly closed. It swings open as the person comes within a metre and stays as it was left otherwise. It never blocks a way or a tap. Archways stay open between living rooms, kitchens and halls where the plan has them wide. Shops have glass doors at the street as now, and strip curtains or swing doors to the back.
- **Deep blocks of flats** (rule `flats`, version 2): the windowless middle was cut into rows of storage. Now flats go deeper first (bathroom, kitchen, wardrobe and study inside, up to 12 m from the window), and what is left becomes rooms shared by the block that differ: laundry, bicycles, caged lockers, plant and water tanks, a residents' room, refuse. Storage is under 10% of the floors on average in each landmark, and no storage room is over 40 m². Floors kept in a save stay as they are.
- **Variety.** For each trade with many shops in the landmarks (`restaurant`, `noodles`, `cafe`, `bar`, `clothes`, `convenience`, `salon`) at least 6 patterns; for every other trade at least 3; wards, consulting rooms and offices at least 4 each. Each shop has its own scheme from the seed (wall, floor, wood, one strong colour), old or new by its building. Shops beside each other never share a pattern and a scheme.
- **Pieces.** At least 90 new ones. Among them: gondola shelves with each kind of goods, wall shelves, chillers, freezers, open fridges, fruit stands, baskets and trolleys, tills, counters; clothes rails, dummies, fitting cubicles; display cases, book tables, tool walls, paint racks; dining tables, booths, bar counters with stools, noodle counters, ranges with hoods, steel worktops, walk-in fridge doors, dishwashers, beer taps, bakery cases; barber's chairs, washing machines in rows, treadmills, a bank counter; hospital beds with rails, drip stands, curtains on tracks, trolleys, examination couches, X-ray, operating table and lamp, medicine cupboards, wheelchairs, waiting-room chairs in rows; cell bunks, bars, gun racks, lockers, desks, filing cabinets; a fire engine, hose reels, gear hooks.
- **Night.** A lit shopfront outside has a lit shop behind it, by the outside's own rule. Convenience shops, hospitals and stations are lit all night.

## Review Focus

1. A save from before this step, standing in a flat, in a bare shop unit and in Shibuya's street: loads; no door has moved; the kept floors are as they were; shops are furnished. Test with a kept fixture.
2. Awkward units: 12 m² with one door, a wedge, 60 m long and 4 m wide, a unit with a stair through it, a unit whose back room has no way out but the shop. Each is a shop that reads as one, with nothing blocked.
3. Upper-floor tenants: a narrow Shibuya block with 14 points and 7 floors has them all somewhere sensible, the same after loading, and no point is on two floors.
4. Supermarket aisles in a crooked hall: rows stay straight and parallel, never through a wall, with a way round every row end.
5. The leaves of doors: none swings through furniture, a person, or another leaf; cutting a wall takes its door with it; hundreds on one hospital floor stay inside the budget.

---

### Task 1: Ground work

**Files:** `src/sim/place/shape.ts`, `make.ts`, `src/content/overtureKinds.ts`, `src/content/trades.ts`, `src/sim/place/trade.ts`, `src/sim/building/doors.ts`, `src/sim/save/shape.ts`, `migrate.ts`, a new landmark in `tests/places/`. Tests alongside.

- [ ] **Step 1:** Record one more public landmark with a large hospital, a police station and a fire station close together, with `npm run record`, radius about 300 m. The Tsukiji area of Tokyo is a good first try; check that all three kinds come out as buildings, else take another famous public place. Never a home, and nothing private. Add it to the shot mode's places.
- [ ] **Step 2:** Two small bugs from step 7: curtains and a bathroom heater poke through ceilings under about 2.25 m; a cut wall may stay down after leaving a floor and coming back. A failing test first for each.
- [ ] **Step 3:** Failing tests: every category in the landmarks that is a shop, food, clinic, police or fire point gets a trade; `tradeOf` is stable for a point with none; doors version 1 equals a recorded list on every landmark; version 2 begins with the same doors in the same order and adds only what Decisions says; every separate reachable piece has a door in version 2; the old save fixture migrates with doors version 1 and points without a trade, and loads.
- [ ] **Step 4:** Implement, PASS, `npm run check`. Commit, push: "Trades, a versioned doors rule, and a landmark with a hospital".

### Task 2: Inner doors, and deep blocks

**Files:** `src/sim/building/leaves.ts`, `src/render/inside/doors.ts`, `rules/flats.ts`, `flatCuts.ts`, `src/content/homes.ts`, patterns for the shared rooms. Tests alongside.

- [ ] **Step 1:** Failing tests: every inner door of a room that wants one has a leaf with a hinge side and a resting angle from the seed; no leaf at rest or in its swing meets furniture; the walk map is unchanged by leaves; on the deep blocks of every landmark storage is under 10% of the floor area on average and no store is over 40 m²; every flat still has its window, bathroom, cooker and bed; the reach check passes.
- [ ] **Step 2:** Implement, PASS. **Look** at the deepest block in Shibuya and in Sapporo with `plan-sheet.ts`, and at a flat with its doors shut, ajar and opening. Fix what reads wrong. Commit, push: "Doors between rooms; deep blocks without rows of storage".

### Task 3: Who rents which floor, and the rule for shops

**Files:** `src/sim/building/tenants.ts`, `rules/shops.ts`, `rules/index.ts`, `rules/bare.ts` (units get their back rooms). Tests alongside.

- [ ] **Step 1:** Failing tests on hand-made buildings and all landmarks: each shop door's unit has its own point; no point twice; the share left out is printed; units are 12 m² or more where the floor allows; a unit of 40 m² or more has a back room; where food is served there is a kitchen; the supermarket's back store touches its bay and its tills stand between the shelves and the main door; the main door still leads to the stairs without passing through a shop where the outline allows (count the rest); the reach check passes and under 2% fall back.
- [ ] **Step 2:** Implement, PASS. Draw twelve ground floors and twelve upper floors on the plan sheet and **look**. Commit, push: "Shops, restaurants and supermarkets are cut into rooms".

### Task 4: Shops, food and supermarkets furnished

**Files:** `src/content/furniture.ts`, `patterns.ts` (split by subject if it grows past about 600 lines), `src/art/furniture/`, `furnish.ts`, `fit.ts` (rows of shelves in the middle of a room). Tests alongside.

- [ ] **Step 1:** Failing tests: the counts of pieces and patterns in Decisions; rows are parallel, with aisles and a way round each end; a shop has a till or counter that faces its door or its floor, a kitchen its range, sink and fridge; each trade's goods are what its shelves hold (a pharmacy has `medicine`, a hardware shop `tools`, a convenience shop `food` and `drink`); step 7's tests hold in every furnished unit of the landmarks; neighbours differ as Decisions says; the time for a floor is printed.
- [ ] **Step 2:** Implement, PASS. **Look** at the furniture sheet at 4× beside the person, then **walk** one Shibuya street into ten shops, up a narrow block floor by floor, a supermarket at Levittown, a mall's ground-floor units, at noon and at night. A pharmacy, a noodle place and a clothes shop must be known at a glance, with no sign to help. Redo what does not read.
- [ ] **Step 3:** Commit, push: "Shops, food places and supermarkets are furnished".

### Task 5: Hospitals, police and fire stations

**Files:** `rules/clinic.ts`, `rules/station.ts`, their pieces, patterns and models. Tests alongside.

- [ ] **Step 1:** Failing tests on hand-made buildings (a 90 m² clinic on one floor, a 1,200 m² hospital of six floors with a basement, an L, a police box of 20 m², a fire station with and without an upper floor) and on the landmarks: the rooms that Decisions asks for are there; wards have windows; a bed can be reached on one long side and wheeled out (corridors 2.0 m, ward doors 1.2 m); the pharmacy and the medicine stores hold `medicine`, the armoury `weapons`; the engine hall holds the engine behind its bay door in doors version 2, and is a gear hall with no engine in version 1; cells are locked in by bars but open in part 1; the reach check passes.
- [ ] **Step 2:** Implement, PASS. **Look and walk**: the new landmark's hospital from its entrance to a ward and the theatre, the clinics of Shibuya, the police station with its cells, the fire station. Fix what reads wrong. Commit, push: "Hospitals, police and fire stations".

### Task 6: Pictures, numbers and finishing

- [ ] **Step 1:** Kept pictures: a convenience shop, a pharmacy, a hardware shop, a clothes shop, a noodle counter, a restaurant with its kitchen, a bar on an upper floor at night, a supermarket, a hospital's reception, a ward, an operating theatre, a police desk with cells, an engine hall, a flat with its inner doors, a deep block from above, five shops of one street from above.
- [ ] **Step 2:** Measure for each landmark as step 7 did, by rule: share fallen back, time for a floor, things in a unit, points without a floor; triangles, draw calls and script inside a supermarket, a ward corridor, a mall floor with its units and a Shibuya street with open doors, at High and Medium. Inside the budgets; fix here if not. Table into `docs/NEXT.md`.
- [ ] **Step 3:** Make `docs/look/shops.html` like `homes.html`: one self-contained page, sixteen stills with one-line captions, two of them weak spots. This is what the owner judges.
- [ ] **Step 4:** Update `CLAUDE.md` (where things stand; trades and `tradeOf`; tenants; the doors rule's versions, in place of "must never change"; leaves; the new rules and scripts) and `docs/NEXT.md` (step 8a done; 8b is next and needs a plan; what the owner should try; known gaps and what looks weakest). Keep `CLAUDE.md` short: cut what is no longer needed.
- [ ] **Step 5:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, the numbers, what looks weakest, anything not verified (Safari and a real iPad cannot be checked from the cloud), departures from this plan, and the final commit. Then stop.
