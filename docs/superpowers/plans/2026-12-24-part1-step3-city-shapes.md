# Part 1, step 3: the city as shapes. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After 开始, the player stands in their own place in 3D: every building as a true-size solid, streets, water, green and bridges on flat ground, a layered pixel person they can steer in straight lines, a touch camera, and walls that are cut down when they hide the person. Plain colours only: the look is step 4.

**Architecture:** A pure layer (`sim/city`) turns the place file into mesh data (positions, indexes, colours, per-building ranges) and answers "can the person stand here". `render/city` uploads that data to three.js in a few merged meshes and runs the cutaway. The person's look is one description in the save; `art/person` draws a sprite sheet from it in layers.

**Tech Stack:** as steps 1 and 2. Triangulation with `earcut` 3.x (pin the version that installs). No other new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md`, sections 3, 7 (shapes, bridges, far view, quality levels and the budget; not surfaces, light or weather), 8 (camera, cutaway, the person, steering; not path-finding), 10, 11, 12 row 3. Whole-game design section 6a for the person's look. Read `CLAUDE.md` and `docs/NEXT.md` first.

**Worth reading:** the throwaway test's `world.ts` and `person.ts` (`git show origin/claude/spike-place:spike/place/src/world.ts`) for what worked: merged geometry, the cutaway idea, a 48 by 72 person. Take ideas, not structure.

**This is one session, on Opus 5.6, implementing every task itself.** Branch from `main`, work on the branch you were given, push only there. No pull request, no other sessions, no Vercel. Leave `docs/portraits/` and `art/` alone.

## Global Constraints

- Everything in `CLAUDE.md` under "Rules that do not bend", "Layers" and "Commands" holds. The city is built only from the place file.
- `sim/city` is pure: no three.js, no browser APIs. Same place in, same arrays out.
- True scale: 1 unit is 1 metre. The person is 1.75 m. Nothing is scaled up to read better.
- Budget at High on the M5 iPad, from the design: under 400,000 triangles and 150 draw calls in view, script under 4 ms a frame. Medium stays inside half of that. Building the city after 开始 takes under 3 s for 6,000 buildings on a desktop Chromium, and shows a Chinese progress line while it runs.
- Touch works for everything; nothing needs hover or a keyboard. PC gets mouse, wheel, WASD and arrows as well.
- Test places are the four recorded landmarks only.
- A change to the save's shape raises `SAVE_VERSION`, adds a migration and keeps a fixture of the old shape.

## Review Focus

1. A place whose data is ugly: buildings with holes, self-touching rings, slivers under 1 m², parts that float (a `base` above 0), a building with 200 points. Each is drawn or skipped, never a crash or a spike across the map. Tests in Task 1.
2. The person is steered at a wall, into a narrow gap, or along a wall at a shallow angle: they slide along it and never end inside a building, in water, or outside the place's edge. Tests in Task 3.
3. A save made in step 2 (version 2, no person, player at 0,0) is opened: it loads, the person gets a default look, and if 0,0 is inside a building they start at the nearest free ground. Tests in Task 2 and Task 3.
4. The app goes to the background and comes back, or the screen turns: the city is still there, at the right size, and the person does not jump (a long frame is capped). Test in Task 5.
5. The camera is pulled all the way out and all the way in, and tilted flat: no building flickers, the far edge fades instead of ending, and the person is never lost behind a wall. Picture tests in Task 6.

---

## File Structure

```
src/sim/city/mesh.ts        MeshData and helpers (append, ranges)
src/sim/city/buildings.ts   building solids from rings, parts and floors
src/sim/city/ground.ts      ground, streets as ribbons, water, green, bridges
src/sim/city/walk.ts        the walkable grid and moving with sliding
src/sim/person/look.ts      the look description (zod), defaults, random look from a seed
src/content/looks.ts        the choices for each layer (ids and colours)
src/art/person/sheet.ts     draws the sprite sheet from a look, in layers
src/render/city/build.ts    MeshData -> three.js meshes, chunked
src/render/city/cutaway.ts  which buildings are cut, and the cut itself
src/render/person.ts        the sprite in the world, facing and animation
src/render/follow.ts        the camera that follows the person
src/ui/stick.ts             hold-and-drag steering, WASD
src/ui/quality.ts           the High / Medium / Low control
src/game/play.ts            the play loop, split out of main.ts
```

`src/render/greyScene.ts` stays, for `?shot=1` with no place and for the title's backdrop.

---

### Task 1: The city as mesh data

**Files:**
- Create: `src/sim/city/mesh.ts`, `buildings.ts`, `ground.ts`
- Test: `tests/unit/sim/city/buildings.test.ts`, `ground.test.ts`, `landmarks.test.ts`

**Interfaces:**
```ts
export interface MeshData { positions: Float32Array; normals: Float32Array; colours: Uint8Array /* rgb */; indexes: Uint32Array }
export interface BuildingRange { building: number; firstIndex: number; indexCount: number; minY: number; maxY: number; box: [minX: number, minZ: number, maxX: number, maxZ: number] }
export function buildBuildings(place: PlaceFile, chunkSize: number): { chunks: { cx: number; cz: number; mesh: MeshData; ranges: BuildingRange[] }[] };
export function buildGround(place: PlaceFile): { ground: MeshData; streets: MeshData; water: MeshData; bridges: MeshData };
```
Decisions:
- **Buildings.** With no `parts`: walls from every ring (holes included) from 0 to `height`, and a flat roof triangulated with earcut. With `parts`: each part is walls from `base` to `height`, a roof, and an underside when `base` > 0; the building's own `rings` are not drawn. A thin dark line of geometry is not added for floors in this step; instead wall vertices carry a colour that alternates slightly per floor using `floors`, so storeys can be counted by eye. Colour by `KIND_TABLE[kind].colour`, darkened on walls, lighter on roofs.
- **Chunks** of 200 m by a building's centroid, so far chunks can be dropped by quality level.
- **Ground**: one disc of the place's radius plus a 300 m skirt, at y = 0. Green and paved areas at y = 0.02, water at y = -0.3 with a 0.3 m bank, streets as ribbons of their `width` at y = 0.04 with round joins, pavements 2 m wide beside `main` and `street` at y = 0.15. `rail` is a ribbon with no pavement. `tunnel` streets are not drawn. Streets and areas are clipped to the radius plus the skirt.
- **Bridges**: a `bridge` street is a deck 5 m above ground, with a ramp at each end falling to 0 over 40 m or the bridge's half-length, whichever is shorter, on piers every 20 m. A `rail` bridge is a deck with no ramps.
- **Skipping**: a ring with fewer than 3 distinct points or an area under 1 m² is skipped. earcut's deviation above 1% of the ring's area skips that roof only (walls stay).

- [ ] **Step 1:** Failing tests on hand-built places: a 10 by 10 by 9 m box has 8 wall triangles and at least 2 roof triangles, every position within the box, every normal of unit length; a square with a square hole has inner walls facing into the hole and no roof triangle whose centre is in the hole; a part with `base` 6 has an underside at y = 6 and nothing below it; a building with `parts` draws no geometry from its own `rings`; ranges cover the index buffer exactly once with no overlap; a 2-point ring and a 0.5 m² ring produce nothing and do not throw; a street of width 8 gives a ribbon whose every vertex is 4 m ± 0.01 from its centre line; a bridge's highest deck vertex is at y = 5 and its ends are at 0; a tunnel produces nothing; the same place gives byte-equal arrays twice.
- [ ] **Step 2:** `landmarks.test.ts`: for each of the four recorded places, build everything; no NaN in any array; every index is in range; total triangles are reported and under 400,000; time under 3 s. Print the numbers.
- [ ] **Step 3:** FAIL, implement, PASS, `npm run check`. Commit: "The city as mesh data".

### Task 2: The person's look

**Files:**
- Create: `src/sim/person/look.ts`, `src/content/looks.ts`, `src/art/person/sheet.ts`
- Modify: `src/sim/save/shape.ts`, `migrate.ts` (version 3)
- Test: `tests/unit/sim/person/look.test.ts`, `tests/unit/art/person/sheet.test.ts`, `tests/unit/sim/save/migrate.test.ts`, fixture `v2.json`

**Interfaces:**
- `look.ts`: one description that both the pixel person and, later, the drawn portrait read (whole-game design 6a). Each field is an index into its list in `looks.ts`, which has room for about 30 choices a feature; this step fills a few of each.
```ts
export const LookSchema = z.object({
  gender: z.enum(['male', 'female']), build: z.number().int().min(0),
  skin: z.number().int().min(0), faceShape: z.number().int().min(0), eyes: z.number().int().min(0), eyeColour: z.number().int().min(0),
  brows: z.number().int().min(0), nose: z.number().int().min(0), mouth: z.number().int().min(0),
  hair: z.number().int().min(0), hairColour: z.number().int().min(0), marks: z.array(z.number().int().min(0)),
  top: z.number().int().min(0), topColour: z.number().int().min(0), bottom: z.number().int().min(0), bottomColour: z.number().int().min(0),
  shoes: z.number().int().min(0), carried: z.array(z.number().int().min(0)) });
export type Look = z.infer<typeof LookSchema>;
export function defaultLook(): Look;                       // an adult man in a jacket: the owner plays a man
export function randomLook(rng: Rng, avoid?: Look): Look;   // never equal to `avoid` in face and hair (nobody copies the player)
export function sameFaceAndHair(a: Look, b: Look): boolean;
```
  An index past the end of its list is drawn as index 0, so a save from a newer content table still loads.
- `looks.ts`: for this step at least 2 builds per gender, 6 skins, 6 hair shapes per gender, 8 hair colours, 4 tops, 3 bottoms, 2 shoes, 8 clothes colours, 1 backpack in `carried`. Face features (eyes, nose and so on) exist in the description but the 48 by 72 sprite shows only skin, hair and a hint of face; they are for portraits.
- `sheet.ts`: `drawSheet(look: Look): { width: number; height: number; pixels: Uint8ClampedArray; cell: { w: 48; h: 72 }; rows: ['down','up','side']; idle: 2; walk: 6 }`. Pure pixels, no canvas, so it runs in tests. Layers in order: body and skin, face, bottom, shoes, top, hair, carried. Lit from the upper left, one-pixel dark outline, as in the throwaway test.
- Save version 3: `person: LookSchema` (no longer null). Migration 2 to 3 sets `defaultLook()`.

- [ ] **Step 1:** Failing tests: `defaultLook()` parses; `randomLook` with the same rng twice is equal and with a different seed differs; over 2,000 `randomLook(rng, player)` none has `sameFaceAndHair` with the player; an out-of-range index draws without throwing; `drawSheet` returns 8 columns by 3 rows of 48 by 72; every cell has between 300 and 2,600 opaque pixels; the two idle frames differ, each walk frame differs from the next; two looks that differ only in `hairColour` differ in pixels, and only in pixels that were hair; of 20 random looks, all 20 sheets are different; a version 2 fixture loads as version 3 with the default look.
- [ ] **Step 2:** FAIL, implement, PASS. Write the sheet of `defaultLook()` and of 8 random looks to PNGs in the scratchpad and **look at them** at 4× size: they must read as people, facing the right way, feet on the bottom row. Fix what is wrong.
- [ ] **Step 3:** `npm run check`. Commit: "The person's look, in layers; save version 3".

### Task 3: Where the person can stand

**Files:**
- Create: `src/sim/city/walk.ts`
- Test: `tests/unit/sim/city/walk.test.ts`

**Interfaces:**
```ts
export interface WalkMap { cell: 0.5; originX: number; originZ: number; width: number; height: number; blocked: Uint8Array /* 0 free, 1 building, 2 water, 3 edge, 4 rail */ }
export function buildWalkMap(place: PlaceFile): WalkMap;
export function isFree(map: WalkMap, x: number, z: number, radius: number): boolean;
export function move(map: WalkMap, from: { x: number; z: number }, dx: number, dz: number, radius: number): { x: number; z: number };   // slides along what blocks
export function nearestFree(map: WalkMap, x: number, z: number, radius: number): { x: number; z: number };
```
The person's radius is 0.3 m. Buildings block by their ground outline (holes are courtyards and are free; parts with `base` ≥ 2.5 m do not block). Water blocks except where a `bridge` street or a `paved` pier crosses it. Raised `rail` does not block; ground `rail` blocks except where a street crosses it. Outside the radius blocks. Bridges are walked at ground level in this step (the deck is drawn but the person passes beneath); crossing on the deck is step 5. Doors are step 5 and 6: buildings are solid here.

- [ ] **Step 1:** Failing tests: inside a building is blocked and its courtyard is free; a 2.25 m alley between two buildings can be walked end to end; a 0.5 m gap cannot; moving diagonally into a wall ends touching it and displaced along it by the along-wall part of the move ± 0.05; 5,000 seeded random moves of up to 3 m from free points on each landmark never end at a point where `isFree` is false; `move` with a 50 m step never tunnels through a 5 m building; `nearestFree` from the middle of a 40 m building returns a free point within 25 m; a point 1,000 m outside returns a point inside the radius.
- [ ] **Step 2:** FAIL, implement, PASS, `npm run check`. Commit: "Walkable ground and sliding".

### Task 4: Drawing the city

**Files:**
- Create: `src/render/city/build.ts`, `src/render/quality.ts` (extend), `src/ui/quality.ts`
- Modify: `src/render/stage.ts`, `src/content/strings/zh.ts`
- Test: `tests/unit/render/city/build.test.ts`, `tests/unit/render/quality.test.ts`

**Interfaces:**
- `buildCity(scene: THREE.Scene, place: PlaceFile, quality: Quality, onProgress: (done: number, total: number) => void): Promise<City>` with `City { setQuality(q), update(camera, focus: { x: number; z: number }), dispose(), ranges(chunk): BuildingRange[], stats() }`. One mesh per chunk for buildings, one each for ground, streets, water, bridges. Work is spread over frames (yielding at least every 12 ms) so the progress line moves.
- Quality table (in `quality.ts`, tested): High: all chunks within 900 m, shadows on (one sun, 2048 map), pixel ratio up to 2, fog starts 500 m. Medium: 600 m, no shadows, ratio 1.5, fog 350 m. Low: 400 m, no shadows, ratio 1, fog 250 m. The first-start choice is High on a device with 8 or more logical cores, else Medium; the player's choice is remembered (in the save store's database, a `settings` record, not in a save).
- Light: one sun and a sky light, fixed at mid-morning. Fog to the sky's colour so the place's edge fades. No textures.
- `ui/quality.ts`: a small 画质 button in the corner that cycles 高 / 中 / 低.

- [ ] **Step 1:** Failing tests for the quality table and the first-start choice; `buildCity` on a 30-building place in a scene with a stub renderer creates the expected number of meshes, and `dispose()` leaves the scene with none and no geometry undisposed (count `dispose` calls).
- [ ] **Step 2:** FAIL, implement, PASS, `npm run check`. Commit: "Draw the city in chunks; quality levels".

### Task 5: The person in the world, the camera and steering

**Files:**
- Create: `src/render/person.ts`, `src/render/follow.ts`, `src/ui/stick.ts`, `src/game/play.ts`
- Modify: `src/game/main.ts`, `src/render/orbit.ts`, `src/game/shotMode.ts`, `src/game/debug.ts`
- Test: `tests/unit/render/follow.test.ts`, `tests/unit/ui/stick.test.ts`, `tests/unit/game/play.test.ts`

**Interfaces:**
- `person.ts`: a camera-facing upright quad 1.75 m tall (width by the cell's ratio), nearest-neighbour texture from `drawSheet`, feet at y = 0, a soft round shadow. Row chosen from the walking direction relative to the camera (toward, away, side with a flip), idle or walk frame by speed, 8 frames a second.
- `follow.ts`: pure `followStep(cam: Orbit, person: { x: number; z: number }, dt: number): Orbit` (the target eases to the person, 90% of the way in 0.25 s). The default view is the one step 1 set: the person about a sixth of the screen's height, about 14.5 m away. Distance limits 4 m to 1,200 m; pitch 12° to 85°.
- `stick.ts`: pure `steer(input: { drag: { dx: number; dy: number } | null; keys: Set<string> }, cameraYaw: number): { dx: number; dz: number; run: boolean }` and its wiring. **Touch scheme (my call):** a touch that starts in the lower-left third of the screen is the stick (a faint ring shows where the thumb is); drags anywhere else turn the camera, pinch zooms, two fingers tilt. Walk 1.4 m/s, run 3.6 m/s when the stick is pushed past 70% or Shift is held.
- `play.ts`: `startPlay(deps)`: builds the city from `save.place` with the progress line 正在搭建城市…, puts the person at `save.player` (through `nearestFree`), runs the loop (`dt` capped at 0.1 s), writes `player` back to the save on leaving and when the page is hidden. Buttons: 返回标题, 地图, 画质. With no place in the save (old saves), the grey scene as before.
- Shot mode gains `&place=<landmark name>&x=&z=` so pictures can be taken of a recorded place; debug gains `person()` and `walkTo(x, z)` (a straight-line steer, for tests).

- [ ] **Step 1:** Failing tests: `followStep` converges and never overshoots; `steer` with the stick up and camera yaw 0 moves north, and with yaw 90° moves along the camera's forward; diagonal keys are not faster than straight; the 70% run threshold; a `dt` of 5 s is treated as 0.1 s; after `startPlay` with a version 2 save whose 0,0 is inside a building the person's position `isFree`.
- [ ] **Step 2:** FAIL, implement, PASS. Then **look**: run it on each landmark in Chromium with touch at 1194 by 834; screenshot the start view, a street-level view, and the whole place from far out. The person must be visibly a person at the default view and stand on the ground, not float or sink.
- [ ] **Step 3:** `npm run check && npm test`. Commit: "The person, the follow camera and steering".

### Task 6: The cutaway, the numbers and finishing

**Files:**
- Create: `src/render/city/cutaway.ts`
- Modify: `src/game/play.ts`, `CLAUDE.md`, `docs/NEXT.md`
- Test: `tests/unit/render/city/cutaway.test.ts`, `tests/pictures/city.spec.ts`

**Interfaces:**
- Pure `toCut(ranges: BuildingRange[], camera: { x: number; y: number; z: number }, person: { x: number; z: number }): number[]`: the buildings whose box crosses the segment from the camera to a point 1 m above the person's feet, plus any building whose box is within 2 m of the camera. Never a building that is wholly behind the person.
- The cut itself: cut buildings are drawn only below y = 1 m (the lowest metre of wall stays, so an alley still reads as an alley), with a flat cap at 1 m in a darker tone of their colour, and they ease in and out over 0.15 s. Use shader clipping per chunk with a per-building attribute, not rebuilt geometry.

- [ ] **Step 1:** Failing tests for `toCut`: a building between camera and person is cut; one beside the line is not; one behind the person is not; the camera inside a building's box cuts it; with 6,000 ranges it runs under 1 ms (use a grid).
- [ ] **Step 2:** FAIL, implement, PASS. Kept pictures, each on a recorded landmark at a fixed view: Marina Bay Sands from far out; Shibuya at street level with a building between camera and person (the cut must show); 札幌駅 from above; Levittown at the default view; one with the camera at its closest and flattest. Look at every one before keeping it.
- [ ] **Step 3:** Measure with `?debug=1` on Shibuya at High, at the default view and far out: triangles, draw calls, script milliseconds a frame in this container's Chromium. Put the numbers in `docs/NEXT.md`. If triangles or draw calls are over the budget, fix it here (drop far chunks sooner, merge more).
- [ ] **Step 4:** Update `CLAUDE.md` ("Where things stand", the new shot and debug addresses, the rule that `sim/city` is pure mesh data) and `docs/NEXT.md` (step 3 done; step 4, the look, is next, and it is the owner's checkpoint; known gaps).
- [ ] **Step 5:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, the measured numbers, anything not verified (Safari and a real iPad cannot be checked from the cloud), departures from this plan, and the final commit. Then stop.
