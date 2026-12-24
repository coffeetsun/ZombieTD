# Part 1, step 6: the frame for insides. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The player walks through any door of any building, into a real inside that fits the outline, climbs its stairs or takes its lift to every floor, goes down to its basements, and walks out again. Rooms are bare: floor, walls, inner doors, windows, stairs, lift. Steps 7 and 8 fill them by kind; this step is the machinery they all stand on.

**Architecture:** An inside is pure data made in `sim/building/` from the place file, the world seed, the building's id and the floor's number: first the **frame** of the whole building (doors, cores, storeys), then each **floor plan** on demand through a rule chosen by kind. This step ships one rule, `bare`, used for every kind; later steps add rules without touching the frame. `sim/building/` also gives each floor its walk map and its mesh data. `render` uploads and cuts; `game` keeps the nearby floors alive and stores visited plans in the save.

**Tech Stack:** as before. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md`, section 9 (all), section 8 (seeing, cutaway), section 10 (visited floors are stored), section 12 row 6, section 13. Read `CLAUDE.md` and `docs/NEXT.md` first, with its "Known and left for later" list: several items there are this step's to settle (parts cut by a tile's edge need one outline; a tall single room needs a limit; wrong floor counts).

**The look of steps 4 and 5 is approved.** New surfaces (inner walls, floors, stairs) are tiles in the same palette and density, drawn by the same code.

**This is one session, on Opus 5.6, implementing every task itself.** Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no Vercel. Leave `docs/portraits/` and the top-level `art/` alone.

## Global Constraints

- Everything in `CLAUDE.md` holds. **The doors rule of `src/sim/building/doors.ts` does not change.** If an inside cannot be made to fit a door, the inside gives way, never the door.
- The same building, seed and floor give the same plan, whatever was visited before, in any order.
- Real sizes: a storey as `floors` says (3 m when guessed); inner and outer doors 0.9 by 2.1 m; corridors at least 1.2 m; outer walls 0.3 m thick, inner 0.15 m; a stair flight 1.2 m wide, rising no steeper than 1 in 1.6, with a landing; a lift car 1.6 by 1.6 m.
- The inside fits the outline exactly: odd angles, courtyards and holes. No room pokes out; no strip of floor is lost.
- **The reach check always passes:** on every floor every room can be walked to from a core, every core reaches every floor, and from every outer door the whole building can be reached. Where a rule's cut fails the check, the floor falls back to one open room around its cores, and that is counted and printed, never silent.
- Making one floor (plan, walk map, mesh) takes under 50 ms; entering a building never stalls a frame more than 8 ms (spread the work with `core/steps.ts`).
- Budgets of step 4 hold with the player inside.
- The save's shape changes: raise `SAVE_VERSION`, add a migration, keep a fixture of version 3.

## Decisions

- **Storeys.** Floor numbers run from `-basements` to `floors.length - 1`; 0 is the ground floor. A single-storey building taller than 6 m with no floor count (a hall, a station, a factory) is one room up to 9 m high; anything above that is closed roof space. A building under a tower's `parts` takes its cores from the part that reaches the ground (the podium).
- **One outline.** A building kept as `parts` that meet at a tile's edge is joined into one outline per storey before anything else; a storey's outline is the union of the parts that span it. Storeys can so differ in shape (a tower on a podium), and a plan is made for the shape it is given.
- **Cores.** A core is a stair, and from five floors up a lift beside it, at the same spot on every floor it serves. One core for a floor up to 600 m², then one more for each further 900 m², up to 6, spread so that no spot is more than 40 m of walking from one. A building of one storey with no basement has none. A house of two or three storeys has one inner stair and no shaft walls. Cores stand inside every storey they serve, away from outer doors, and never across a courtyard.
- **Stairs are walked.** A flight is a ramp on the inside walk map, joining two floors as bridges join two levels outside. The player on a flight sees both floors.
- **Lifts simply work.** Tapping a lift door walks into the car; a small panel lists the floors (B2, B1, 1, 2 ...; the ground floor is 1 to the player); choosing one closes the doors, a short ride, and opens on that floor. No power, no waiting.
- **The `bare` rule**, used for every kind in this step: the ground floor is cut into one unit for each shop door, each at least 12 m² and reaching back from its door, and the rest is the building's own space, entered by the main door; upper floors are one corridor joining the cores with rooms off it where the floor is over 150 m², else one room. Units and rooms have inner doors so the reach check passes; a shop unit also gets a back door into the building's own space when one is beside it. Every room carries a `use` name (`unit`, `hall`, `corridor`, `room`, `core`) that later rules replace.
- **Windows.** An inner face of an outer wall shows a window exactly where the outside does, from the same `spotOn` rule; through it and through open doors the street is seen.
- **Outer doors open.** Walking onto a threshold opens the door (a short swing); it closes behind. Nothing is locked in part 1.
- **Seeing inside.** With the player inside: that building's roof, trim and every storey above the player's are hidden; its outer and inner walls between the camera and the player are cut to 1 m, the others stand full height; other buildings behave as outside. On a stair the storey being climbed to appears as the player passes half way. Below ground the street above is hidden and the surroundings are dark earth.
- **What exists.** The player's floor and the ones just above and below exist as meshes and walk maps; others are dropped and made again when needed. The frame of a building exists while the player is within 30 m of one of its doors.
- **The save.** The person's place gains `building` (id or none) and `floor`. Every floor plan the player has stepped onto is stored in the save in a compact form and read back in place of being made, so a later change of rule never moves a room they have seen. Stored plans carry the rule's name and version.

## Review Focus

1. Outlines that break rules of thumb: a triangle of 8 m², an L, a ring with a courtyard, a 2 m wide sliver 60 m long, 3,000 m² of mall, a tower on a podium, a building whose only door was opened by the "nobody could reach it" rule. Each must give a plan that passes the reach check. Tests in Tasks 1 and 2 on hand-made shapes and on every building of every landmark.
2. The order of visiting: plan floor 9 first or last, with or without floor 8 made, from a fresh start or a loaded save: byte-equal. Test in Task 2.
3. Leaving by a different door than the one entered, saving on a stair, in a lift, and in a basement, then loading: the person stands where they were. Tests in Task 5.
4. The camera inside a narrow room with a flat tilt: the person is always visible, and no wall slices through the view. Picture tests in Task 4.
5. Climbing a 40-floor tower by stairs without a hitch or a leak: floors made and dropped, memory steady. Test in Task 5 counting live meshes.

---

### Task 1: The frame of a building

**Files:** Create `src/sim/building/storeys.ts`, `outline.ts`, `cores.ts`, `frame.ts`. Tests `tests/unit/sim/building/`.

**Interfaces:**
```ts
export interface Storey { floor: number; base: number; height: number; rings: Ring[] /* outline with holes, joined from parts */; area: number }
export interface Core { id: number; x: number; z: number; turn: number; lift: boolean; from: number; to: number /* floors served */; open: boolean /* a house's inner stair */ }
export interface Frame { building: number; storeys: Storey[]; cores: Core[]; doors: Door[] /* from doors.ts, unchanged */; rule: string }
export function frameOf(place: PlaceFile, building: number, seed: number, doors: Door[]): Frame;
```

- [ ] **Step 1:** Failing tests on hand-made buildings: storey bases add up to the height and follow `floors` when unequal; two basements give floors -2 and -1; a 14 m hall with no floors is one storey 9 m high; parts meeting at a line join into one ring with no sliver; a tower on a podium has a smaller outline from the tower's first floor and its cores lie inside both; one core at 500 m², two at 1,000, never more than 6; lifts from five floors; no core within 1.5 m of an outer door or outside any storey it serves; a one-storey shop has no core; `frameOf` is equal for equal input and unchanged when other buildings are dropped from the place. On every building of every landmark: a frame is made, every storey has area over 0, every core is inside. Print counts by kind.
- [ ] **Step 2:** FAIL, implement, PASS, `npm run check`. Commit, push: "The frame of a building: storeys, one outline, cores".

### Task 2: A floor's plan and the reach check

**Files:** Create `src/sim/building/plan.ts` (shapes), `cut.ts` (splitting a polygon by lines, shared by every rule), `rules/bare.ts`, `rules/index.ts`, `reach.ts`, `floorWalk.ts`. Tests alongside.

**Interfaces:**
```ts
export interface Room { id: number; use: string; ring: Ring; holes: Ring[]; area: number }
export interface InnerDoor { a: number; b: number /* room ids; -1 is outside */; x: number; z: number; nx: number; nz: number; width: number; outer: number | null /* index of the Door */ }
export interface Wall { ax: number; az: number; bx: number; bz: number; outer: boolean; rooms: [number, number] }
export interface FloorPlan { building: number; floor: number; rule: string; version: number; rooms: Room[]; walls: Wall[]; doors: InnerDoor[]; stairs: { core: number; up: boolean; down: boolean }[]; fellBack: boolean }
export type FloorRule = (frame: Frame, storey: Storey, rng: Rng) => FloorPlan;
export function planFloor(place: PlaceFile, frame: Frame, floor: number, seed: number): FloorPlan;   // rng from seed, building id and floor only
export function reaches(plan: FloorPlan, frame: Frame): { ok: boolean; cutOff: number[] };
export function floorWalk(plan: FloorPlan, frame: Frame): WalkMap;   // same grid and rules as outside; stairs as ramps
```

- [ ] **Step 1:** Failing tests: rooms of a plan tile the storey's outline (areas add up within 0.5%, no two overlap by more than 0.01 m²); no room under 4 m² unless the storey is; every corridor is at least 1.2 m wide along its whole length; every inner door is on a wall between its two rooms and 0.3 m from its ends; each outer door of the ground floor opens into a room; each shop door has its own unit of at least 12 m² where the floor allows; `reaches` is true for the box, the L, the ring with a courtyard, the sliver, the triangle and the 3,000 m² hall, and false for a hand-made plan with a sealed room; a rule that returns a sealed room makes `planFloor` fall back with `fellBack` true; the order test of Review Focus 2; the walk map joins a floor to the next by its stairs and the grid path from any outer door to the top floor's far room exists. On every floor of every building of every landmark: `reaches` passes; print how many fell back (aim under 2%, and look at each one that did) and the worst time for one floor.
- [ ] **Step 2:** FAIL, implement, PASS, `npm run check`. Commit, push: "Floor plans by rule, and the reach check".

### Task 3: The inside as mesh

**Files:** Create `src/sim/building/insideMesh.ts`, `stairsMesh.ts`; add tiles in `src/art/surfaces/inside.ts` and `src/content/surfaces.ts` (inner wall ×4, floor ×5: concrete, boards, tile, carpet, lino; ceiling is not drawn; stair treads; lift doors and car; door leaves; the inner face of a window). Tests alongside.

- Walls have thickness and are split at doors (an opening 0.9 by 2.1 m with the wall above it) and at windows on outer walls (by `spotOn`, glass you can see through). Each wall piece knows which side of it each room is on, for the cut.
- Floors are the rooms' polygons with the room's floor tile, in world metres. Stairs are real steps. Basements have no windows.
- Mesh data only, same form as the city's, with `more.w` saying how each corner is cut.

- [ ] **Step 1:** Failing tests: every door has an opening and no wall crosses it; wall tops are at the storey's height; a window inside is within 0.02 m of the outside's window on that bay and storey, for 200 walls of the landmarks; steps rise evenly from one floor to the next within 0.01 m; no NaN; the new tiles pass the tile tests; one floor of the largest landmark building meshes inside the 50 ms with its plan and walk map (print).
- [ ] **Step 2:** FAIL, implement, PASS. Commit, push: "Insides as mesh: walls, floors, windows, stairs".

### Task 4: Going in, and seeing inside

**Files:** Create `src/render/inside/build.ts`, `cut.ts`, `doors.ts`; `src/game/inside.ts` (which floors live). Modify `src/render/city/cutaway.ts`, `build.ts` (a building's own shell: roof, trim and storeys can be hidden from a height up; its ground-floor wall gets real openings at its doors while its frame lives), `src/game/walker.ts`, `play.ts`, `src/sim/city/path.ts` (a way may pass a door and continue on the floor's walk map), `src/ui/tap.ts`, `src/render/follow.ts` (the camera comes closer inside and never passes through the floor above), `src/game/debug.ts`, `shotMode.ts`.

- A tap on a building while outside still walks to its door; a second tap, or a tap past the door, walks in. Inside, a tap walks to that spot on the player's floor; a tap on a stair climbs it; a tap on the street walks out by the nearest door.
- The thumb walks through doors and up stairs just as taps do.
- Shot mode gains `&building=<id>&floor=<n>`; debug gains `enter(id, floor)`, `floor()`, `inside()`.

- [ ] **Step 1:** Failing tests for what is pure: which floors live as the player climbs (three at most, plus none after leaving); what the cut hides for a player on floor 3 of 10; a way from the street to a room on floor 2 passes the door, the hall, a stair, and arrives.
- [ ] **Step 2:** Implement. **Look and try it** at each landmark: a house, a shop in a block of flats, a tower, a mall-sized hall, a tiny kiosk. Walk in, up, to a window, down, out by the back door. Fix what reads wrong: the person hidden, a wall slicing the view, the street showing where it should not.
- [ ] **Step 3:** Kept pictures: inside a house on each floor; a shop unit with the street through its front; a corridor on floor 6 of a tower; half way up a stair; a hall 9 m high; a courtyard building; the same room at night (rooms are dim, not black; windows show the lit street). `npm run check && npm test`. Commit, push: "Walk into any building and see inside".

### Task 5: Lifts, basements, the save

**Files:** Create `src/ui/liftPanel.ts`, `src/sim/building/stored.ts` (compact form of a plan and back). Modify `src/sim/save/shape.ts`, `migrate.ts`, `src/game/inside.ts`, `saves.ts`, `src/content/strings/zh.ts`. Fixture of a version 3 save.

- [ ] **Step 1:** Failing tests: the lift panel lists every floor the core serves, ground as 1, basements as B1, B2; a version 3 save migrates with the person outside and no stored floors; a stored plan read back equals the plan made, and is used instead of the rule when the rule's version differs; saving on a stair, in a lift car, in a basement and in a shop unit, then loading, puts the person at the same spot and floor; 40 floors climbed by stairs leave at most three floors' meshes alive; stored plans for 200 visited floors keep the save's growth under 300 KB.
- [ ] **Step 2:** FAIL, implement, PASS. Try a lift to the top of the tallest landmark tower and down to a basement. Kept pictures: the lift panel; a basement. Commit, push: "Lifts, basements, and visited floors kept in the save".

### Task 6: Numbers and finishing

- [ ] **Step 1:** Measure, in each landmark and in the made-up place: frames made for every building (time, cores, storeys); floors planned (worst and mean time, share fallen back); with the player inside a large floor at High and Medium: triangles, draw calls, script time. All inside the budgets; fix here if not. Put the table in `docs/NEXT.md`.
- [ ] **Step 2:** Update `CLAUDE.md` (where things stand; how an inside is made: frame, rule, plan, reach check; how a later step adds a rule for a kind; what must not change once saves hold stored plans) and `docs/NEXT.md` (step 6 done; step 7, homes, is next and needs a plan; what the owner should try; known gaps and what looks weakest).
- [ ] **Step 3:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, the numbers, how many floors fall back and why, anything not verified (Safari and a real iPad cannot be checked from the cloud), departures from this plan, and the final commit. Then stop.
