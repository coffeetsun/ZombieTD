# Part 1, step 5: walking, doors and your own person. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The player taps anywhere and their person finds the way there, along pavements, over crossings and across bridges. Every building has its doors decided and drawn where they really are. At new game the player makes their own person.

**Architecture:** Three pure pieces in `sim`: where each building's doors are (`sim/building/doors.ts`), a walk map with a second level for bridge decks, and path-finding over it. `render` and `ui` only show paths and take taps. The person's look gets its full lists and a creation screen that edits the one `Look` description.

**Tech Stack:** as before. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md`, section 8 (walking, where the person can go, the area map, the person), section 9 "What is always true" and "How a building is laid out" item 1 and 5 (doors only), section 7 (bridges), section 12 row 5. Whole-game design section 6a. Read `CLAUDE.md` and `docs/NEXT.md` first.

**The owner approved the look of step 4 on 24 Dec 2026 ("Looks really nice").** Do not restyle anything; new things must match it.

**This is one session, on Opus 5.6, implementing every task itself.** Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no Vercel. Leave `docs/portraits/` and the top-level `art/` alone.

## Global Constraints

- Everything in `CLAUDE.md` holds: layers, pure `sim`, strings in Chinese in `zh.ts`, true scale, the four recorded landmarks only, saves versioned.
- Door size is real: 0.9 m wide and 2.1 m high for a single door, 1.8 m for a double, 3 m wide and 3 m high for a loading bay.
- The same place and seed give the same doors, always. Doors depend on the world seed and the building's id, never on visiting order. Step 6 builds insides from these doors, so their rule must not change afterwards.
- A path is found in under 50 ms on a desktop Chromium for any two points in an 800 m place, and the frame never stalls more than 8 ms for it (spread the search over frames).
- Buildings stay solid in this step: the person walks **to** a door and stops on its threshold. Going in is step 6.
- Budget of step 4 still holds.

## Review Focus

1. A tap somewhere that cannot be reached (in water, on a roof, inside a building, beyond the edge): the person walks to the nearest point they can reach and a small mark shows where, never standing still with no word. Tests in Task 3 and 4.
2. A building with no street near it, in a courtyard, wrapped by other buildings, or on a pier: it still gets a door on a side that can be reached, or if none can be, on its longest free edge with a path cleared to it. Tests in Task 1 on every landmark.
3. Tapping, dragging the camera, and steering with the thumb at the same moment, with two or three fingers: a camera drag is never taken for a tap, and a tap never turns the camera. Tests in Task 4.
4. A long path across the whole place and a new tap halfway: the old path is dropped at once and the person does not snap back. Test in Task 4.
5. A look made from every combination of the lists' first, last and middle choices: the sprite always draws, with feet on the ground and no stray pixels outside the body's outline by more than the hair and pack allow. Tests in Task 5.

---

### Task 1: Where the doors are

**Files:** Create `src/sim/building/doors.ts`, `src/sim/building/edges.ts`. Tests `tests/unit/sim/building/doors.test.ts`.

**Interfaces:**
```ts
export interface Door { building: number; x: number; z: number; /* middle of the threshold, on the outline */ nx: number; nz: number; /* unit vector pointing out */
  width: 0.9 | 1.8 | 3; kind: 'main' | 'shop' | 'back' | 'bay'; shop: number | null /* index into place.points */ }
export function doorsOf(place: PlaceFile, building: number, seed: number, walk: WalkMap): Door[];
export function allDoors(place: PlaceFile, seed: number, walk: WalkMap): Door[];   // every building, at least one each
```
Rules (design section 9):
- An edge of the outline is **reachable** when the ground 0.6 m outside its middle is free in the walk map and belongs to the largest walkable region. It is **street-facing** when a street's centre line passes within 25 m in front of it with nothing between.
- `main` door: on the longest street-facing reachable edge, at its middle, moved along the edge to the nearest spot at least 1 m from a corner. 1.8 m wide for `mall`, `supermarket`, `hospital`, `school`, `office`, `hotel`, `station`, `public`; 0.9 m otherwise. With no street-facing edge, the longest reachable edge. With no reachable edge at all, the longest edge facing the largest free area: mark it and clear a 1.2 m path of walk-map cells to the nearest reachable ground (the map's own data, not the place file, is changed).
- `shop` doors: one for each shop point inside the building, on the street-facing edge nearest that point, at least 2.5 m from any other door on that edge; if there is no room, the shop shares the nearest door.
- `back` door: buildings over 150 m² get one on a reachable edge that is not the main door's, chosen from the seed.
- `bay`: `industrial`, `supermarket` and `mall` over 600 m² get one loading bay on a reachable edge that is not street-facing if there is one.
- An outline under 6 m² has one 0.9 m door and nothing else. Doors never overlap, never sit within 0.3 m of a corner, and never open onto water or another building's wall within 1 m.
- A building with `parts` uses its ground outline (the parts with `base` under 2.5 m).

- [ ] **Step 1:** Failing tests on hand-built places: a box on a street has its main door in the middle of the street side, pointing at the street; a box with two shops has two shop doors at least 2.5 m apart; a 4 m² kiosk has one door; a building walled in on three sides has its door on the fourth; one walled in on all four gets a door and the walk map then joins its threshold to the largest region; `doorsOf` is equal for the same seed and stable when other buildings are removed from the list's end; no door within 0.3 m of a corner. On every landmark: every building has at least one door, every door's threshold point 0.6 m outside is free and in the largest region, no two doors of a building overlap. Print doors per building kind.
- [ ] **Step 2:** FAIL, implement, PASS, `npm run check`. Commit, push: "Every building's doors, by rule".

### Task 2: Walls show the doors

**Files:** Modify `src/sim/city/buildings.ts`, `src/sim/city/facades.ts`, `src/art/surfaces/walls.ts`, `src/content/surfaces.ts`, `src/sim/city/props.ts`. Tests alongside.

- Remove the rule that paints a door in one bay of eight. Each `Door` now puts a door tile on the wall where it is: the bay that holds it is centred on the door (shift the bays of that edge so the door sits in the middle of a bay), and uses a door tile for the building's style: single door, double glass door, shop door with its window, back door (plain steel), loading shutter. Add the tiles that are missing, in the approved style.
- A door gets a 0.15 m step or a flush threshold from the seed, and a lit lamp over it at night for `main` and `shop` doors.
- Props are never placed within 1.5 m in front of a door; drop any that are.

- [ ] **Step 1:** Failing tests: every door of every landmark has a wall bay centred within 0.05 m of it carrying a door tile; no other bay carries a door tile; no prop within 1.5 m in front of any door; new tiles meet the tile tests of step 4 (palette, tiling, size).
- [ ] **Step 2:** FAIL, implement, PASS. Look at a Shibuya street and a Levittown house front; doors must read as doors at the default view. Update the kept pictures that changed, looking at each. Commit, push: "Walls draw the real doors".

### Task 3: Finding the way

**Files:** Create `src/sim/city/levels.ts`, `src/sim/city/path.ts`. Modify `src/sim/city/walk.ts`, `bridges.ts`. Tests `tests/unit/sim/city/path.test.ts`, `levels.test.ts`.

**Interfaces:**
```ts
export interface Spot { x: number; z: number; level: 0 | 1 }              // 1 is on a bridge deck
export function heightAt(map: WalkMap, s: Spot): number;                    // metres above ground: 0, or the deck's height
export function* findPath(map: WalkMap, from: Spot, to: Spot, opts?: { radius?: number }): Steps<{ points: Spot[]; reached: boolean; length: number }>;
export function nearestReachable(map: WalkMap, from: Spot, x: number, z: number): Spot;
```
Decisions:
- **Two levels.** Level 1 is the cells under a walkable bridge deck (a `bridge` street that is not `rail`), with the deck's height from `deckLines`. The levels join where a ramp meets the ground (deck height under 0.3 m). Water under a deck no longer needs to be free at level 0. The straight-line steering of step 3 uses the same map: a person on a ramp goes up it; a person beside a bridge passes under it.
- **Cost.** Pavement, paved squares, footpaths and green cost 1 a metre; a crossing 1.2; carriageway of `lane` 1.5, of `street` 2.5, of `main` 6; rail land 4. So people use pavements and crossings, and cut across a quiet lane.
- **Search.** A* on the 0.5 m grid with 8 neighbours and no corner-cutting, as a generator that yields every 2,000 expansions; then pull the path straight where the line between two points is free and costs no more than 10% over the grid path; then keep it 0.3 m off walls.
- An unreachable target becomes `nearestReachable` and `reached` is false.

- [ ] **Step 1:** Failing tests: a path around a building is no more than 5% longer than the true shortest; along a `main` with a crossing 40 m away, the path uses the crossing; across a 5 m `lane` it goes straight over; a target in water ends at the bank with `reached` false; a path over a bridge has points on level 1 with `heightAt` up to the deck's height and returns to level 0, and a path between two points on the same bank does not go onto the deck; 1,000 seeded random pairs on each landmark all return a path whose every segment is free, in under 50 ms each (print the worst); a target inside a building ends at that building's main door when doors are given.
- [ ] **Step 2:** FAIL, implement, PASS, `npm run check`. Commit, push: "Path-finding on two levels".

### Task 4: Tap to walk

**Files:** Create `src/ui/tap.ts`, `src/render/pathMark.ts`, `src/game/walker.ts`. Modify `src/game/play.ts`, `src/ui/stick.ts`, `src/ui/areaMap.ts`, `src/render/person.ts`, `src/game/debug.ts`. Tests `tests/unit/ui/tap.test.ts`, `tests/unit/game/walker.test.ts`.

- **A tap** is one finger down and up within 250 ms having moved under 10 pixels, outside the thumb-stick's corner and not on a button. A second finger down within that time cancels it. On a PC, a left click that did not drag.
- The tapped point is found by casting the tap into the world: on the ground, that spot; on a building, its nearest door to the person (the main door if the tap is far); on water or beyond the edge, the nearest reachable spot.
- `walker.ts` (pure): `walkerStep(state, map, dt)` follows the path at walk speed, running when more than 40 m remains or after a double tap; eases the turn at corners; ends on the threshold facing the door when the target was a door. Steering with the thumb or keys drops the path at once. A new tap replaces the path from where the person is now.
- A small pixel mark pulses at the target, and a faint dotted line shows the next 30 m of the path. When the target was moved because it could not be reached, the mark is a different colour and a one-line notice says 去不了那里，走到最近的地方.
- The person's feet follow `heightAt`, so they rise on a bridge. The camera follows smoothly. The cutaway treats a deck above the person as something to cut.
- The area map: a tap on it closes the map and walks there.
- Debug: `walkTo(x, z)` now uses the real path, and `path()` returns it, for picture tests.

- [ ] **Step 1:** Failing tests: the tap rule (249 ms and 9 px is a tap; 260 ms is not; 12 px is not; a second finger cancels; a touch starting in the stick's corner is never a tap); `walkerStep` reaches the end of a known path in length ÷ speed ± 5%; runs over 40 m; a steer input clears the path; a new target mid-walk starts from the current position with no jump over 0.2 m; arriving at a door, the person faces along `-n`.
- [ ] **Step 2:** FAIL, implement, PASS. **Look and try it** in Chromium with touch on Shibuya and Marina Bay Sands: tap across the square, tap a building, tap the water, walk over a bridge. Kept pictures: the person on a bridge deck; the path mark and dotted line; the person on a doorstep.
- [ ] **Step 3:** `npm run check && npm test`. Commit, push: "Tap to walk".

### Task 5: Your own person

**Files:** Modify `src/content/looks.ts`, `src/art/person/sheet.ts`, `src/sim/person/look.ts`. Create `src/ui/makePerson.ts`. Modify `src/ui/newGame.ts`, `src/ui/newGameSteps.ts`, `src/game/play.ts`, `src/content/strings/zh.ts`. Tests alongside.

- **Fill the lists** (adding at the end, never removing): per gender 3 builds, 14 hair shapes; 8 skins; 10 hair colours; 6 eye colours; 10 tops (t-shirt, shirt, hoodie, jacket, coat, vest, uniform shirt, work overall top, sweater, blouse), 6 bottoms (jeans, trousers, shorts, skirt, work trousers, leggings), 4 shoes; 12 colours for each piece of clothing; 3 things carried (none, backpack, shoulder bag); 6 marks (glasses, cap, mask, scar, beard for men, earrings). Women's hair gets the wider range of the two (owner: women get more looks). The face features that only portraits will show (eyes, nose, mouth, brows, face shape) get 10 numbered choices each as **names only**, kept in the look and editable later; the creation screen does not show them yet, and says nothing of them.
- **A run cycle** of 6 frames is added to the sheet, and used when running.
- **The creation screen** comes after the place is confirmed and before 开始: on the left the person large, turning through its three facings and walking on the spot; on the right, rows of choices as swatches and small pictures, not lists of words: 性别, 体型, 肤色, 发型, 发色, 上衣 and its colour, 下装 and its colour, 鞋, 随身, 特征. A 随机 button, and 完成. Everything reachable by touch with 44-point targets; portrait and landscape.
- In play, a 外貌 button opens the same screen to change the look (a mirror or wardrobe replaces this in part 3).
- `randomLook` uses the whole lists. A save of version 3 with the default look still loads unchanged (no version change: the shape is the same).

- [ ] **Step 1:** Failing tests: every list has at least the counts above; for each gender, sheets for the first, middle and last of every list (one list varied at a time) draw, with 300 to 2,600 opaque pixels a cell and feet on the bottom two rows of each cell; any two hair shapes of a gender differ in at least 40 pixels of the front idle cell; 200 random looks give 200 different sheets; the run frames differ from the walk frames; the creation screen's pure state (`pick`, `randomise`, `done`) leaves a `Look` that parses; an old version 3 fixture still loads with the same look.
- [ ] **Step 2:** FAIL, implement, PASS. Write a contact sheet of 40 random people (20 men, 20 women) at 4× and **look**: twenty side by side must read as twenty different people (design's bar), and women and men must be told apart at the default view. Fix what does not. Kept pictures of the creation screen in both orientations.
- [ ] **Step 3:** `npm run check && npm test`. Commit, push: "Make your own person".

### Task 6: Finishing

- [ ] **Step 1:** Update `CLAUDE.md` (where things stand; the doors rule and that it must not change after step 6 builds on it; two-level walking) and `docs/NEXT.md` (step 5 done; step 6, the frame for insides, is next and needs a plan; known gaps; the worst path time measured).
- [ ] **Step 2:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, the worst path-finding time, anything not verified (Safari and a real iPad cannot be checked from the cloud), departures from this plan, and the final commit. Then stop.
