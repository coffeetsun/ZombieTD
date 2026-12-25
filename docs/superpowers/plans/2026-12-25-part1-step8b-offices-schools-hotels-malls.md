# Part 1, step 8b: where people worked, learned, slept away and shopped. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 办公楼, 学校, 酒店 and 商场 are real places inside. An office tower has a lobby and floors of different firms; a school has classrooms off corridors, a hall and a canteen; a hotel has a front desk and floors of numbered rooms, each with its bathroom; a mall has concourses lined with shops that are each what the map says, a food court and an anchor store. Going up five floors of one tower, or along one concourse, the owner does not feel they see the same room twice.

**Architecture:** Nothing new in kind. Offices, schools and hotels are programmes for `rules/wings.ts`, as hospitals are (`src/content/wings.ts`); each gets a thin rule file that chooses programmes, like `clinic.ts`. Malls get a rule of their own that lays concourses and cuts units along them with `fitOut`, so every unit is a shop of step 8a. Rooms are furnished by the machinery of steps 7 and 8a: new pieces, roles, patterns and looks.

**Tech Stack:** as before. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md`: section 6 (kinds), section 9 (all, above all "Variety"), section 12 row 8b. Read `CLAUDE.md` (shops are units; hospitals and stations are programmes; to furnish another kind) and `docs/NEXT.md` first.

**The look is approved.** Match it, do not restyle it. This is the day before the end: offices in use, beds made, shops open and stocked. Nobody is there yet.

**This is one session, on Opus 5.6 at high effort, implementing every task itself.** Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no deploys (leave `git.deploymentEnabled` off). Leave `docs/portraits/` and the top-level `art/` alone.

## What the landmarks hold

| | Shibuya | Sapporo | Levittown | Marina Bay Sands | Boston |
|---|---|---|---|---|---|
| office | 3 | 28 | 3 | 13 | 20 |
| mall | 8 | 4 | 1 | 7 | 0 |
| hotel | 0 | 1 | 0 | 6 | 1 |
| school | 0 | 2 | 0 | 1 | 2 |

Schools and hotels are few. Task 1 looks at how large they are and records one more public landmark if no school has a floor over 1,500 m² or no hotel has eight floors.

## Global Constraints

- Everything in `CLAUDE.md` holds. Storeys, outlines and doors do not change (doors rule 2 stays; there is no version 3 in this step). The save's shape does not change unless a task cannot do without it; then a version, a migration and a fixture.
- Floors kept in a save are shown as kept. A kept `bare` floor of one of these four kinds is furnished from its rooms as they are: its rooms take the roles of the new kind by size, light and place.
- A plan and its things depend on the seed, the building's id, the floor's number, the room and the place file, never on what was visited before.
- True scale: a desk 1.4 by 0.7 m, 1.0 m behind it for its chair; a classroom of 45 to 70 m² with desks 0.6 by 0.45 in rows and 0.6 m between; a school corridor 2.4 m; a hotel room 14 to 32 m² with a bathroom of 3 to 5, a hotel corridor 1.6 m; a concourse 5 to 9 m wide, a mall unit's front at least 4 m.
- The rules of furniture from steps 7 and 8a hold: no way and no door blocked, a free square before everything that can be searched, the reach check passing with furniture. Everything that `holds` something says its `goods`.
- No real brand, logo, crest or uniform. No readable words.
- Budgets of step 4 hold with the player inside at High and Medium. An ordinary floor stays near 50 ms, spread over frames, with no step over 16 ms in the cloud.
- **Nothing in a large hall waits for all of it.** A room over 1,000 m² is furnished part by part, the part nearest the person first, so that things stand around them within a second of coming in. (Step 8a left halls of 10,000 m² that take ten seconds.)
- No office, school, hotel or mall floor has a windowless store over 40 m², or two stores one behind the other. Put the same right for hospitals in `wings.ts` on the way (raise `clinic`'s version).

## Decisions

- **The rule `offices`**, for `office`. Ground floor: a lobby behind the main door with a reception desk, seats, a board of tenants with no words, and the way to the lifts; the shop units that the doors and tenants give, cut by `fitOut`; a post room and a guard's room. Upper floors: one to four firms a floor by its area, each behind a glass door off the lift landing. A firm is of a type from the seed and its points, and the types differ in plan and in things: `open` (rows of desks, a few glass rooms), `cells` (a corridor of small offices), `studio` (large tables, plotters, samples), `calls` (tight rows with headsets), `legal` (panelled rooms, shelves of files), `tech` (desks in clusters, sofas, a server room), `practice` (a clinic or dentist where the point says so: use the trade), `empty` (to let: bare, a few boxes; at most one floor in six). Each has what it needs from: meeting rooms, a manager's office at a corner, a pantry with a table, toilets by the core, a print room, an archive, a server room. The windowless middle of a deep floor is meeting rooms, archive, servers, print and pantry, never desks without light further than 9 m from a window. A top floor may be a boardroom floor. Basement: plant, stores, a bicycle room.
- **The rule `school`**, for `school`. By size and the point's category where it says: `nursery` (under 400 m² in all: playrooms, a nap room, small toilets, a kitchen), `tuition` (a floor or two in a block: small classrooms, a desk at the door), `school` (the rest). A school: an entrance hall with a caretaker's window and shoe or coat racks; classrooms along the windows off corridors 2.4 m wide, 6 to 12 m deep; on the ground floor an office, a head's room, a staff room, a sick room, a canteen with its kitchen, and a hall or gym as the largest room, with a store for its equipment; on upper floors by the seed a science room with its prep room, an art room, a music room, a library, a computer room; toilets on every floor; lockers in corridors. A very large one (a college) swaps some classrooms for lecture rooms with rising rows drawn flat, seminar rooms and staff offices.
- **The rule `hotel`**, for `hotel`. By size: `guesthouse` (under 250 m² a floor and five floors: a desk in a small hall, rooms off a short corridor, a breakfast room), `hotel` (the rest). Ground floor: a lobby with a front desk, sofas, a luggage room, an office behind the desk; a restaurant with its kitchen and a bar (units by `fitOut` where tenants say so, the hotel's own otherwise); toilets; staff rooms and a loading side at the bay. Upper floors: a corridor 1.6 m wide down the middle or round the core, rooms on the windows, each with its bathroom by the corridor and its number on the door; one linen room a floor; an ice and vending nook on some. Room types by size and seed: single, double, twin, family, and suites on the top two floors of a tall one. A tall hotel has one floor low down with a gym, a meeting floor or a pool hall (a tiled basin drawn flat, no water rules). Basement: laundry, stores, staff changing, plant.
- **The rule `mall`**, for `mall`. Each floor: concourses 5 to 9 m wide from the main doors to the stairs and lifts and round to the other doors, so that every unit fronts one; units along both sides, 4 to 12 m of front and as deep as the floor gives, each with its back room by `fitOut`; one anchor on some floors, a large unit of 600 m² or more at an end (a department store floor: clothes, homeware, beauty counters; or a supermarket hall on the lowest); one floor with a food court: stalls with a counter and a kitchen strip each, around shared tables; toilets down a side passage on every floor; a service corridor behind the units to the bay where depth allows, with a management office and a guard's room. Benches, planters, bins, a map stand with no words and kiosks stand in the concourse, never in the way. Small malls under 500 m² a floor are a passage with units on both sides. Tenants come from `tenants.ts` as before; where the map has fewer points than units, the seed fills with trades that suit a mall, no trade twice on one concourse side by side.
- **Units everywhere.** Shop doors on an office, a hotel or a school block are units of step 8a, as they are today in `bare`.
- **Variety.** Firms: 8 types, at least 3 patterns each for their main room, at least 5 for meeting rooms, 4 for pantries. Classrooms: at least 6 patterns (rows, pairs, groups, a horseshoe, lab benches, small children's tables); each special room at least 3. Hotel rooms: at least 8 patterns over the types, and a scheme for the whole hotel from the seed (old and plain, business, grand), so rooms of one hotel belong together and two hotels differ. Mall concourses: at least 4 sets of things. Firms on one floor never share a type and a scheme.
- **Pieces.** At least 100 new ones. Among them: office desks single and in benches of four and six, task chairs, pedestals, screens between desks, monitors, phones, headsets, printers and copiers, plotters, shredders, filing cabinets low and high, compact archive shelves, server racks, whiteboards, flip charts, meeting tables for 4, 8 and 14, a boardroom table, sofas, a reception desk, turnstiles, water coolers, coffee machines, a pantry run; pupils' desks and chairs in three sizes, a teacher's desk, blackboards, cubby shelves, lockers, lab benches with sinks, stools, a fume cupboard, easels, a piano, music stands, library shelves and an issue desk, gym mats, wall bars, a vaulting horse, basketball hoops, benches, a canteen counter with trays, long tables with benches, cots and floor mats, low toilets; hotel beds single and double with headboards, bedside tables, a desk with a chair, a luggage rack, a minibar, a safe, a wardrobe with hangers, a wall television, an armchair, a bath, a shower cubicle, a vanity, towel rails, a trolley of linen, a luggage trolley, a key rack, an ice machine; mall benches, planters, kiosks, a map stand (no escalators and no open voids: the storeys are fixed); food court stalls, menu boards with no words, tray stands, a play corner, beauty counters, glass cases, rails and tables of a department store.
- **Goods.** Office pantries and vending hold `food` and `drink`; first-aid boxes on walls `medicine` (one a floor in offices, schools and hotels); the school's sick room `medicine`; caretakers' and plant rooms `tools`; hotel linen `home`; safes and tills `money`; archives `records`; lockers and wardrobes `clothes`.
- **Three things from step 8a put right.** What hangs from a ceiling (lamps, signs, lanterns) is cut away with its wall and never covers the person's head. Large halls are lit by their own lamps in pools, not evenly. Where the only way to a block's stairs leads through a shop, a passage along the side wall is cut whenever the shop keeps 4 m of width (today it needs 62% of the floor); count what is left.
- **Night.** As outside: lit panes have lit rooms. Hotel lobbies and corridors are lit all night; offices mostly dark with a few rooms lit; schools dark.

## Review Focus

1. A save from before this step, standing in a bare office floor, a bare mall hall and a hotel corridor: loads; nothing has moved; the kept floors are as they were and are furnished sensibly; floors not yet visited are cut by the new rules.
2. Awkward floors: an office tower of 300 m² a floor with the core in the middle; a ring-shaped floor round a courtyard; a mall of 10,000 m² with eight doors; a mall wedge of 300 m²; a hotel 9 m deep (rooms on one side only); an L-shaped school; a `tuition` floor in a narrow Shibuya block. Each reads as what it is, with nothing blocked.
3. Hotel rooms: every one has a window, a bed and a bathroom with a door, and its number; numbers run along the corridor and begin with the floor.
4. Mall units: every unit fronts a concourse and can be walked into from it; no unit is reached only through another; the tenants are the same after loading.
5. Large halls: the anchor store, the gym and the food court fill part by part without a long frame; measure the worst.

---

### Task 1: Ground work

**Files:** `src/content/wings.ts`, `src/sim/building/rules/wings.ts`, `rules/index.ts`, `src/content/overtureKinds.ts` (what the map says about schools, hotels and firms), `furnish.ts`, `src/render/inside/`. Tests alongside.

- [ ] **Step 1:** Print for every office, school, hotel and mall of the landmarks its floors, areas, doors, points and basements. If no school has a floor over 1,500 m² or no hotel has eight floors, record one more public landmark (a famous university's main quadrangle with hotels near it is a good first try) with `npm run record`, radius about 300 m, and add it to the shot mode. Never a home, nothing private.
- [ ] **Step 2:** Failing tests first, then fix: what hangs never covers the person; lamps of a hall light it in pools; a room over 1,000 m² is furnished nearest part first with no step over 16 ms and things near the person within a second; no windowless store over 40 m² and none behind another on hospital floors; the passage to the stairs beside a shop.
- [ ] **Step 3:** `npm run check`, tests pass. Commit, push: "Ground work for offices, schools, hotels and malls".

### Task 2: Offices

**Files:** `rules/offices.ts`, `src/content/wings.ts` (programmes), `src/content/firms.ts`, `src/sim/building/firm.ts` (who rents which part of a floor, and of what type), pieces, patterns, models, looks. Tests alongside.

- [ ] **Step 1:** Failing tests on hand-made buildings (300 m² with a middle core, 1,500 m², a ring, an L, two floors over a shop) and all landmarks: a lobby behind the main door with a clear way to the lifts; firms a floor by area, none without a door on the landing; each type has its rooms; no desk further than 9 m from glass; toilets on every floor; types and schemes differ on one floor and from the floor below; the counts of Decisions; the reach check passes and under 2% fall back; times printed.
- [ ] **Step 2:** Implement, PASS. **Look** with the plan sheet at twelve floors of Sapporo and Boston, then the furniture sheet at 4×, then **walk** a tower from lobby to top at noon and at night. An `open`, a `legal` and a `studio` floor must be told apart at a glance. Redo what does not read. Commit, push: "Offices".

### Task 3: Schools

**Files:** `rules/school.ts`, programmes, pieces, patterns, models, looks. Tests alongside.

- [ ] **Step 1:** Failing tests on hand-made buildings (a nursery of 250 m², a tuition floor of 120 m², a school of three floors and 1,200 m² a floor, an L with a hall) and the landmarks: which of the three it is; classrooms have windows and 45 to 70 m² where the floor allows; the hall or gym is the largest room and on the ground; canteen beside its kitchen; special rooms as Decisions; corridors 2.4 m; toilets on every floor; reach check; counts.
- [ ] **Step 2:** Implement, PASS. **Look and walk** each school of the landmarks from the entrance to a classroom, the hall, the canteen and the science room. Commit, push: "Schools".

### Task 4: Hotels

**Files:** `rules/hotel.ts`, programmes, `src/sim/building/rooms.ts` or the like (room numbers, as flats have theirs), pieces, patterns, models, looks. Tests alongside.

- [ ] **Step 1:** Failing tests on hand-made buildings (a guesthouse, a slab 16 m deep and 60 long with twelve floors, a slab 9 m deep, a tower with a middle core, an L) and the landmarks: Review Focus 3; a front desk seen from the main door; restaurant beside its kitchen; a linen room a floor; suites only at the top; one scheme a hotel; reach check; counts; times.
- [ ] **Step 2:** Implement, PASS. **Look and walk** a hotel at Marina Bay Sands from the lobby to a room on a high floor and a suite, at noon and at 22:00, and the guesthouse. Commit, push: "Hotels".

### Task 5: Malls

**Files:** `rules/mall.ts`, `src/content/units.ts` (what suits a mall, the anchor, the food court), pieces, patterns, models. Tests alongside.

- [ ] **Step 1:** Failing tests on hand-made buildings (300 m² wedge, 2,000 m² with two doors, 10,000 m² with eight) and the landmarks: Review Focus 4; concourses join every door, stair and lift; widths as Constraints; a food court on one floor of a mall with three or more; an anchor where a floor is over 3,000 m²; toilets a floor; things in the concourse leave 3 m clear; neighbours differ in trade; reach check with under 2% fallen back; times, and the worst step in the largest hall.
- [ ] **Step 2:** Implement, PASS. **Look** with the plan sheet at every mall floor of Shibuya, Sapporo and Marina Bay Sands, then **walk** one from the street round a concourse into six units, up to the food court. Commit, push: "Malls".

### Task 6: Pictures, numbers and finishing

- [ ] **Step 1:** Kept pictures: an office lobby, an `open` floor, a `legal` floor, a meeting room at night with one room lit, a classroom, a science room, a school hall, a canteen, a hotel lobby, a hotel corridor with numbers, a double room, a suite, a mall concourse, a food court, an anchor store, four firms of one floor from above.
- [ ] **Step 2:** Measure for each landmark as step 8a did, by rule: share fallen back, time for a floor, things in a room, the worst single step; triangles, draw calls and script on an open office floor, a hotel corridor, a school hall, the largest mall floor from 60 m and a concourse, at High and Medium. Inside the budgets; fix here if not. Table into `docs/NEXT.md`.
- [ ] **Step 3:** Make `docs/look/work.html` like `shops.html` (a script `scripts/work-gallery.ts`): one self-contained page, sixteen stills with one-line captions, two of them weak spots.
- [ ] **Step 4:** Update `CLAUDE.md` (where things stand; firms; the three new programmes and the mall rule; what changed in halls and hanging things; the new script) and `docs/NEXT.md` (8b done; 8c is next and needs a plan; what the owner should try; known gaps and what looks weakest). Keep `CLAUDE.md` short.
- [ ] **Step 5:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, the numbers, what looks weakest, anything not verified (Safari and a real iPad cannot be checked from the cloud), departures from this plan, and the final commit. Then stop.
