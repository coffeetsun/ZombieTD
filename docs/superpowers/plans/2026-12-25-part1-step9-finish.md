# Part 1, step 9: finishing the place. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Part 1 can be played as a whole and holds up anywhere on Earth: a place with rich map data and one with almost none both give a believable town; ten flats in a block or five shops on a street never feel like the same room; Medium stays inside half the budget; a save can be taken out as a file and put back, on an iPad too; and the weak spots that steps 4 to 8c wrote down are put right where they are seen most.

**Architecture:** Nothing new. This step measures first, then mends what the measurements and its own eyes show. It adds no kind of building and no system of play.

**Tech Stack:** as before. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md`: section 2 (what part 1 is), section 5 (guessing where data is thin), section 7 (budgets), section 9 "Variety", section 10 (export and import), section 12 row 9. Read `CLAUDE.md` and all of `docs/NEXT.md` first: its lists of what looks weakest and what was left for later are this step's raw material.

**The look is approved.** Match it; mend, do not restyle.

**This is one session, on Opus 5.6 at extra-high effort, implementing every task itself.** It starts after step 8c is merged. Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no deploys. Leave `docs/portraits/` and the top-level `art/` alone.

## Global Constraints

- Everything in `CLAUDE.md` holds. **No door, storey or kept floor of an existing save changes.** A place already in a save is never made again: better guessing is for new games only, and `makePlace` gets a version that the place file names, so that tests can hold the old one to recorded results.
- Rules of insides may change for floors nobody has stood on; raise each rule's version.
- A change to the save's shape: version, migration, fixture.
- The step's work is judged by pictures and numbers taken before and after. Keep both.
- `npm test` stays near four minutes; add to the sweep.
- Nothing private: thin-data test places are public landmarks too, recorded with `npm run record`.

## Decisions

- **Thin data is tested on real thin places and on thinned ones.** Record two more public landmarks where the map is poor: a village or small-town centre with outlines but no heights or kinds, and a spot with streets and almost no buildings (a rural crossroads by a public monument, or the like). And a helper `thin(raw, what)` for tests strips heights, kinds, points and names from the rich landmarks, to see each loss alone.
- **What a thin place must still give.** Kinds are guessed from size, shape, neighbours and the streets' classes so that a village has homes, a few shops along its main street, a school or hall among the large outlines and sheds among the tiny ones; heights are low and varied; every guessed shop gets a trade that suits a small place; the essentials list is never empty where there are buildings at all (food, water, medicine: the nearest guesses are named as guesses). Where there are streets and no buildings, the land is drawn as fields, woods or yards from the map's land use, and the new-game screen says plainly that the place has few buildings and offers the nearest better pin.
- **Known wrong guesses are mended for new games**: pavilions in parks coming out as tall flats; open land in a dense town drawn as bare concrete; a building that the map puts inside another.
- **Variety is measured, then raised where it is lowest.** A measure `sameness` for two rooms of one role: what share of their things, places and colours agree. The bar: in any block, any ten flats on one floor and the floors beside it, no two over 0.6; the same for any five shops of one trade in one place, hotel rooms along a corridor (which share a scheme by design: there the pieces' places and the guests' traces must differ), classrooms, office cells and wards. Where the bar fails: more patterns, more pieces, and the three things the design names and no step has done fully: **wear** (old buildings have stained walls, worn floors, mended furniture; new ones are clean; by the building's age guessed from kind, height and district), **clutter** (things left on tables, floors and counters by who lives or works there, from `household.ts`, `shop.ts` and `wing.ts`), and **district** (an old shophouse is fitted unlike a new tower: finishes, lamps and doors by the building's age and the land's region, with a small table by region for homes, such as shoes at the door, a low table or floor seating, a fan or a stove).
- **The day before the end reads in the rooms**: a meal half laid in some homes, a television left on at night, beds made or not, a shop's shutter half down after hours, lights by the hour. No people yet.
- **Medium.** Measure triangles, draw calls, texture memory and script time at Medium and Low, outside and inside, in every landmark at its densest spot and in the largest insides; Medium inside half of section 7's budget everywhere. Fix by distance limits, patch sizes and what Medium leaves out, never by changing High's look.
- **Export and import.** A save goes out as one file (the save, its place and its kept floors; compressed; with the save's version) through the share sheet where the browser has one and as a download elsewhere, and comes back through a file chooser. An imported save is migrated like any other, gets a new id if that id is in use, and a file that is damaged or from a newer version is refused with a plain message and nothing lost. A reminder to export shows after every 2 hours of play since the last one, once, and can be turned off. The code path for iPad Safari is written to what is documented for it, and marked for the owner to try.
- **What was left for later and is seen most, mended now** (the rest stays listed): rain beyond the windows while inside; the sun through windows onto floors by day; lift doors that show where the car is and a short ride in place of a pause; a hall of one room higher than 6 m no longer shows rows of windows as if it had floors; rows of doors 3 m apart on long mall and station fronts become glazed fronts with a door every few bays (drawing only: no door moves); large flat roofs get plant, tanks, hatches and railings; trees get three more shapes; some parked cars have lights at dusk; the person's eye colour and face shape are shown and offered.
- **A walk through everything.** A script walks the person by the real way through each landmark for ten minutes of play (streets, in and out of twenty buildings of all kinds, up and down, a basement), measuring frames and looking for anything that stops them. It is kept as a test of its own project, run with `npm run pictures`.

## Review Focus

1. A save from before this step in each landmark: loads, nothing has moved, kept floors as they were; its place file is untouched byte for byte.
2. Export on one device, import on another browser profile: the same person at the same spot in the same room, with the same kept floors. A file cut short, a file of the wrong kind, a file from version+1.
3. The two thin landmarks from above and from the street, beside a rich one: do they read as places?
4. The sameness numbers before and after, by role, with the worst pair of each shown side by side.
5. Medium's numbers everywhere against half the budget.
6. Wear and district must not make a clean modern flat dirty, nor a region's table a caricature.

---

### Task 1: Measure before changing anything

**Files:** `scripts/sameness.ts`, `scripts/budget.ts`, `tests/walk/` (the long walk), the two thin landmarks, `tests/helpers/thin.ts`.

- [ ] **Step 1:** Record the two thin landmarks and add them to the shot mode. Write `thin`.
- [ ] **Step 2:** Write the sameness measure with tests on hand-made rooms (same room 1, nothing shared 0), and the script that prints it by role and landmark with the worst pairs as pictures.
- [ ] **Step 3:** Write the budget script and the long walk.
- [ ] **Step 4:** Run all three and write the tables "before" into `docs/NEXT.md`, with stills of the thin places as they are now. Commit, push: "Measure sameness, budgets and thin places".

### Task 2: Thin places

**Files:** `src/sim/place/` (guessing, with a version), `src/content/overtureKinds.ts`, `src/ui/newGame.ts`, strings. Tests alongside.

- [ ] **Step 1:** Failing tests: the decisions above on the two thin landmarks and on each rich landmark thinned of heights, of kinds, of points, and of all three; essentials never empty; the old `makePlace` version still gives the recorded place files; the known wrong guesses on recorded cases.
- [ ] **Step 2:** Implement, PASS. **Look** at each thin and thinned place from above and from three streets. Commit, push: "Places with little map data".

### Task 3: Variety: patterns, wear, clutter, district

**Files:** `src/content/patterns/`, `src/content/pieces/`, `src/sim/building/` (`age.ts`, the furnishing files), `src/content/insides.ts`, `src/art/`. Tests alongside.

- [ ] **Step 1:** Failing tests: the sameness bar in the sweep for every role; a building's age is the same each time and old saves' kept floors are furnished without error; wear and clutter never block a way (the walk map with furniture still passes); Review Focus 6 on hand-made cases.
- [ ] **Step 2:** Implement in order of the lowest numbers first. PASS. **Look** at the worst pairs again, and at one old and one new building of each of homes, shops and offices. Commit, push (several commits are fine): "Rooms differ: more patterns, wear, clutter, district".

### Task 4: What is seen most

**Files:** as the decision lists. Tests and kept pictures alongside.

- [ ] **Step 1:** One item at a time from "mended now", each with a test or a kept picture first, then the change, then a look. No door moves: the test of recorded door lists must pass untouched.
- [ ] **Step 2:** Commit and push after each: "Rain beyond the windows", and so on.

### Task 5: Export and import

**Files:** `src/sim/save/file.ts` (pure: a save to bytes and back), `src/game/saves.ts`, `src/ui/` (the saves screen), strings. Tests alongside, and a Playwright test.

- [ ] **Step 1:** Failing tests: Review Focus 2 in full; a save of every old version comes back through a file; the reminder's rule.
- [ ] **Step 2:** Implement, PASS, with the Playwright test doing a real download and a real file chooser in Chromium. Commit, push: "Take a save out as a file and put it back".

### Task 6: Medium, and the whole

- [ ] **Step 1:** Run the budget script; bring Medium inside half the budget and Low below it; High's kept pictures do not change. Run the long walk in every landmark; mend what it finds.
- [ ] **Step 2:** Tables "after" beside "before" in `docs/NEXT.md`.
- [ ] **Step 3:** Make `docs/look/part1.html` (a script `scripts/part1-gallery.ts`): twenty-four stills that show part 1 as a whole, the two thin places among them, four before-and-after pairs, two weak spots.
- [ ] **Step 4:** Update `CLAUDE.md` (part 1 is built; what this step added; keep it short) and `docs/NEXT.md` (part 1 done but for the owner's own look; a single list of what the owner should try on the iPad, most important first; what is still left for later; part 2 needs a design).
- [ ] **Step 5:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, the before and after numbers, what looks weakest, anything not verified (Safari and a real iPad cannot be checked from the cloud; export and import there above all), departures from this plan, and the final commit. Then stop.
