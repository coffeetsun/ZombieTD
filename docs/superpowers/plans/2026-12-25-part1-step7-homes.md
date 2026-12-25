# Part 1, step 7: insides for homes. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Flat blocks and houses are homes: flats off a corridor, each with its own rooms (living room, kitchen, bedrooms, bathroom, hall, balcony), and houses with rooms over their floors, all furnished at true scale. Walking through ten flats in one block, the owner does not feel they are seeing the same room. This step also builds the **furniture machinery** that steps 8a to 8c reuse for every other kind.

**Architecture:** Two new floor rules beside `rules/bare.ts` (`flats`, `house`), written the way step 6 laid down: a rule draws lines and names what lies between them, `cutFloor` makes the rooms. A room's furniture is a second pure stage, `sim/building/furnish.ts`: patterns from `content` are fitted to the room's shape from the seed. Furniture is mesh data like street things, drawn instanced, and it blocks walking.

**Tech Stack:** as before. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md`, section 9 (all, above all "Variety"), section 12 row 7, section 14's list of what the builder decides. Whole-game design, sections on the base and on slow pacing, to know what homes are for later: the player will choose one as a base, search rooms, barricade doors and windows. Read `CLAUDE.md` (its paragraphs on insides) and `docs/NEXT.md` first.

**The look is approved.** Furniture is pixel-surfaced like street things, in the same palette and density. The world is the day before the end: homes are lived in, tidy or messy, not wrecked.

**This is one session, on Opus 5.6, implementing every task itself.** Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no Vercel. Leave `docs/portraits/` and the top-level `art/` alone.

## Global Constraints

- Everything in `CLAUDE.md` holds. Doors, storeys and outlines do not change. Stored floors of version `bare` in existing saves still load and are shown as stored; furniture for a stored plan is made from the stored rooms.
- A plan and its furniture depend on the seed, the building's id, the floor's number and the room, never on what was visited before.
- True scale: a single bed 0.9 by 2.0 m, a double 1.5 by 2.0, a sofa 0.9 deep, a table 0.75 high, a worktop 0.6 deep and 0.9 high, a wardrobe 0.6 deep and 2.0 high, a toilet, a bath 0.7 by 1.7, a fridge 0.6 by 0.65 by 1.8.
- **Nothing blocks a way.** In every room a person can walk from each door to each other door, and can stand at every piece of furniture that will later be searched or used (a 0.6 m square free at its front). No furniture across a door's swing or closer than 0.9 m before a door; none in front of a window's lower half unless it is lower than the sill (0.9 m), beds and sofas excepted.
- The reach check of step 6 runs with furniture on the walk map and still passes on every floor.
- One floor (plan, furniture, walk map, mesh) for an ordinary block floor stays under 50 ms; budgets of step 4 hold with the player inside a furnished flat at High and Medium.
- Every piece of furniture has an id in `content` with what it is (`bed`, `storage`, `seat`, `table`, `cooker`, `fridge`, `sink`, `toilet`, `bath`, `screen`, `light`, `decor`) and whether it can hold things, so later parts can search it. Nothing can be taken or opened yet.

## Decisions

- **Which rule.** `flats` for kind `flats` on floors above the ground and on a ground floor's own space where it has no shops; `house` for kind `house`. A ground floor with shop units keeps `bare` for the units (step 8a furnishes them) and gets a lobby with letter boxes behind the main door.
- **A block floor.** A corridor joins the cores, single-sided on floors under 9 m deep, double above, a ring around a courtyard; a floor under 90 m² is one flat with no corridor. Flats are cut off the corridor so that **every flat has an outer wall with a window**, between 28 and 140 m², their widths varied from the seed in whole bays where the wall allows. The same floor plan repeats up the block with small changes (as real blocks do): the cut of flats is made from the seed and the building only, and from the floor's number only where the outline differs.
- **Inside a flat**, by its size and from the seed, one of at least eight ways of cutting, among them: studio (one room with a kitchen corner, a bathroom); one bedroom; two bedrooms off a small hall; three bedrooms; living room through to a balcony; kitchen closed or open to the living room. The bathroom and the hall stand at the corridor's side with no window; living room and bedrooms get the windows. Each flat has one door to the corridor, with a number on it from floor and place (`0304`).
- **A house.** Ground floor: hall, living room, kitchen, sometimes a dining room, a small toilet, the stair; back door into the kitchen or a utility room. Upper floors: bedrooms and a bathroom off a landing. A one-storey house has everything on one floor. A basement is one room with shelves and a boiler. At least six ways of cutting, chosen by size, shape and seed. A house under 30 m² is one room with a bed, a cooker and a toilet corner.
- **Who lives there, by rule.** Each home gets from the seed a household (one person, a couple, a family with children, an old couple, sharers) and a state of tidiness and wealth in three steps each. These choose the furniture patterns, colours and clutter, so that neighbours differ for a reason. Nobody is at home yet: people are part 2.
- **Furniture patterns.** A pattern is a small list of pieces with rules of where they go: against a wall, in a corner, under a window, facing another piece, in the middle, beside a door. `furnish` tries patterns for the room's use in an order shuffled from the seed, fits the first whose pieces all find a place, then adds small things (rugs, lamps, plants, shoes by the door, laundry, dishes, toys, books, boxes) by tidiness. At least: living room 10 patterns, bedroom 10, child's room 4, kitchen 8, bathroom 6, hall 4, balcony 4, dining 3, utility 3, corridor and lobby 3.
- **Pieces.** At least 70 kinds of furniture and small things, each with 2 to 4 colours or finishes from the palette: beds, bunk bed, cot, futon; wardrobes, drawers, shelves, bedside tables; sofas, armchairs, coffee tables, television on a stand, bookcases; dining table and chairs, stools; kitchen runs (worktop, sink, hob, oven, wall cupboards drawn low enough to see), fridge, microwave, washing machine, rice cooker, kettle; bath, shower, toilet, basin, mirror; desk, chair, computer; shoe rack, coat hooks, letter boxes; rugs, curtains at windows, plants, lamps, pictures on walls, clothes horse, bicycle, boxes, bins, toys.
- **Floors and walls by room.** Each flat gets its own floor finish and wall colour from the seed (boards, tile, lino, carpet; four wall colours), bathrooms and kitchens tiled.
- **District.** A block built as an old shophouse (its wall style says so) gets the older patterns and finishes; a tower the newer. One switch from the building's wall style, no more.
- **Balconies** exist where the outside shows one (the wall's trim): a strip 1.2 m deep inside the outline behind that bay, open above its rail, with a door from the living room.
- **Light.** Rooms keep step 6's own light. Lamps glow at night in homes whose windows are lit outside (the same rule as the outside's lit windows, so a lit window has a lit room behind it).

## Review Focus

1. Variety, measured and seen: in each landmark's largest block, 20 flats side by side differ in plan or furniture; no two neighbours are the same pattern in the same colours. A test counts distinct (plan, pattern set) pairs; a contact sheet shows them.
2. Awkward flats: a wedge, a flat around a core, 28 m² with two windows, 140 m² with one, a flat whose only outer wall is 2 m long, a room with five walls. Each furnishes without blocking a door or leaving an empty room. Tests in Tasks 1 to 3.
3. Furniture against odd-angled walls stands along the wall, not across a corner; nothing pokes through a wall or a window; nothing floats.
4. A house's stair from step 6 lands in a hall or landing on both floors, never in a bathroom or behind a bed.
5. A save with stored `bare` floors of a block: loads, shows those floors as stored with furniture fitted to them, and new floors come from the new rule.

---

### Task 1: The rule for a block of flats

**Files:** Create `src/sim/building/rules/flats.ts`, `src/sim/building/rules/flatCuts.ts` (the ways of cutting one flat), `src/sim/building/home.ts` (household, tidiness, wealth, by rule). Modify `rules/index.ts`, `src/content/insides.ts`. Tests `tests/unit/sim/building/rules/flats.test.ts`.

- [ ] **Step 1:** Failing tests on hand-made storeys (a slab 12 by 40 m, a deep block 22 by 30, an L, a ring with a courtyard, a 70 m² floor, a wedge): every flat has a window on an outer wall and one door to a corridor or core; flats are 28 to 140 m² (smaller only where the floor is); every flat has a bathroom, a place to cook and a place to sleep; no bedroom is reached only through another bedroom or a bathroom; rooms are at least 1.8 m across except halls; the reach check passes; the plan of floor 3 equals that of floor 7 in rooms and walls when the outlines are equal, and a different seed gives a different one; flat numbers are unique in a building. On every `flats` building of the landmarks: all floors pass the reach check, the share fallen back is printed and under 2%, sizes and kinds of flat are printed.
- [ ] **Step 2:** FAIL, implement, PASS. Draw 12 floor plans to a contact sheet with a small script (`scripts/plan-sheet.ts`, flat colours by room use) and **look**: they must read as floors of flats. Fix what does not. `npm run check`. Commit, push: "Flat blocks: corridors, flats and their rooms".

### Task 2: The rule for a house

**Files:** Create `src/sim/building/rules/house.ts`. Tests alongside.

- [ ] **Step 1:** Failing tests on hand-made houses (8 by 10 m two storeys, a bungalow, an L, a 25 m² hut, a terrace 4.5 m wide and 12 deep, three storeys with a basement): the front door opens into a hall or the living room, the back door into the kitchen or utility room; the stair starts and ends in a hall or landing; one bathroom at least; a kitchen on the ground floor; bedrooms upstairs where there is an upstairs; the reach check passes. On every `house` of the landmarks (Levittown above all): the same, with the ways of cutting counted, at least 5 seen.
- [ ] **Step 2:** FAIL, implement, PASS, look at the plan sheet for 12 houses, fix. Commit, push: "Houses: rooms over their floors".

### Task 3: Furniture as rules

**Files:** Create `src/content/furniture.ts` (pieces: id, size, what it is, holds things, finishes), `src/content/patterns.ts` (patterns by room use), `src/sim/building/furnish.ts`, `src/sim/building/fit.ts` (finding a place along walls and in corners of any polygon). Modify `floorWalk.ts` (furniture blocks), `stored.ts` only if a stored plan needs the home's id. Tests alongside.

**Interfaces:**
```ts
export interface Placed { piece: string; x: number; z: number; y: number; turn: number; finish: number; room: number }
export function* furnish(plan: FloorPlan, frame: Frame, seed: number): Steps<Placed[]>;   // from the plan as given, so stored plans furnish the same every time
```

- [ ] **Step 1:** Failing tests: pieces and patterns meet the counts in Decisions; every piece's footprint lies inside its room and touches no other piece (rugs and things on tables excepted, by a flag); pieces "against a wall" are within 0.05 m of one and parallel to it, also on a wall at 37 degrees; the door and window rules of Global Constraints hold; every searchable piece has its free square; each door of a room reaches each other; a bedroom has a bed, a kitchen a cooker, sink and fridge, a bathroom a toilet and basin; a room too small for every pattern still gets its one needed piece; `furnish` is equal for equal input and differs between two flats of the same plan; on every home floor of the landmarks all of it holds and the reach check passes with furniture; the variety count of Review Focus 1; the time for one floor is printed.
- [ ] **Step 2:** FAIL, implement, PASS, `npm run check`. Commit, push: "Furniture fitted to rooms by pattern".

### Task 4: Furniture drawn

**Files:** Create `src/art/furniture/*.ts` (models as mesh data with pixel faces, like `src/art/props/`), `src/render/inside/furniture.ts`. Modify `src/render/inside/build.ts`, `src/game/insides.ts`, `src/content/surfaces.ts` (new inside tiles: floor and wall finishes). A script `scripts/furniture-sheet.ts` drawing every piece on a contact sheet beside the person.

- One instanced mesh a model on the floors that live; pieces taller than 1 m between the camera and the person are cut like walls, so a wardrobe never hides them. Pictures on walls and curtains go with their wall when it is cut.
- [ ] **Step 1:** Implement. **Look at the furniture sheet at 4×**: each piece must read as what it is beside the 1.75 m person, at the default view of a room. Redo the ones that do not.
- [ ] **Step 2:** **Walk through homes** at Levittown, Shibuya and 札幌駅: three houses, ten flats in one block, a studio, a family flat, a messy one, at noon and at night. Fix what reads wrong or the same.
- [ ] **Step 3:** Kept pictures: a living room, a kitchen, a bedroom, a bathroom, a child's room, a studio, a house's ground floor and upstairs, a corridor with numbered doors, a lobby with letter boxes, a flat at night with lamps, a balcony with the street below, and one sheet of 12 flats from above. `npm run check && npm test`. Commit, push: "Homes are furnished".

### Task 5: Numbers and finishing

- [ ] **Step 1:** Measure on each landmark: floors by rule, share fallen back, worst and mean time for a home floor with furniture; pieces placed per flat; inside a furnished flat and a corridor of the largest block at High and Medium: triangles, draw calls, script. Inside the budgets; fix here if not. Table into `docs/NEXT.md`.
- [ ] **Step 2:** Make `docs/look/homes.html` like the gallery of step 4: one self-contained page, twelve stills of homes with one-line captions, one of them a weak spot. This is what the owner judges.
- [ ] **Step 3:** Update `CLAUDE.md` (where things stand; how a room is furnished; how step 8 adds patterns and pieces for another kind; the new scripts) and `docs/NEXT.md` (step 7 done; step 8a is next and needs a plan; what the owner should try; known gaps and what looks weakest).
- [ ] **Step 4:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, the numbers, the variety count, what looks weakest, anything not verified (Safari and a real iPad cannot be checked from the cloud), departures from this plan, and the final commit. Then stop.
