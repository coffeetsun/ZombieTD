# Part 1, step 2: the place file. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The player searches for anywhere on Earth, moves a pin, downloads 800 m around it once, and sees that place as a flat map with every building given a kind, a height and a number of floors. The place is kept in the save and never fetched again.

**Architecture:** Fetching (`game/fetch`) turns Overture tiles into a neutral list of raw features. A pure maker (`sim/place`) turns raw features and a seed into the **place file**, the game's own description of a place. Everything else, now and in later steps, reads only the place file. Screens draw it on a 2D canvas; the 3D city is step 3.

**Tech Stack:** as step 1, plus `pmtiles` 4.x, `@mapbox/vector-tile` 2.x and `pbf` 4.x (pin the exact versions that install; the throwaway test used these three).

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md`, sections 4, 5, 6, 8 (area map and tags only), 10, 11 and 12 row 2. Read `CLAUDE.md` and `docs/NEXT.md` first.

**Worth reading before you start:** the throwaway test's working reader, `git show origin/claude/spike-place:spike/place/src/overture.ts` and `.../place.ts`, and its findings, `git show origin/claude/spike-place:spike/place/README.md`. Take the facts (bucket, layer and property names, how cut buildings are joined, the 0.75 confidence cut). Do not copy its structure: it mixed fetching, rules and drawing.

**This is one session, on Opus 5.6, implementing every task itself.** Branch from `main`, work on the branch you were given, push only there. No pull request, no other sessions, no Vercel. Leave `docs/portraits/` and `art/` alone.

## Global Constraints

- Everything in `CLAUDE.md` under "Rules that do not bend", "Layers" and "Commands" holds.
- `sim/place` is pure: no network, no browser APIs, no `Math.random`, no clock. Same raw features and seed in, same place file out, byte for byte.
- **The player's place never leaves the device** except as the map and search requests themselves. No logging of coordinates or queries, no analytics, nothing written to the repository. Test places are public landmarks only: Marina Bay Sands (Singapore), Shibuya Crossing (Tokyo), 札幌駅 (Sapporo), and Levittown, New York.
- Network is used only in the new-game screens. With a place in the save, the game opens and plays with no internet. The service worker must not cache map or search responses.
- Search: one Nominatim request per submit, never while typing, at most one a second.
- Units: metres on a flat plane around the pin, x east, z south.
- Every player-facing word is 简体 Chinese in `src/content/strings/zh.ts`.
- A change to the save's shape raises `SAVE_VERSION`, adds a migration and keeps a fixture of the old shape.

## Review Focus

1. The line drops or a tile fails halfway through a download: what arrived is kept, the player sees a Chinese message with 重试, and a retry fetches only what is missing. Tests in Task 4.
2. The search finds nothing, finds a whole region (an island, a country), or the service refuses (HTTP 429 or 5xx): a clear Chinese message for each, and the player can search again. Tests in Task 5.
3. The pin is in the sea, a desert or a village: fewer than 30 buildings gives the "too little here" message with a suggestion, not an empty or broken map. Test in Task 3 and Task 6.
4. The map release the game knows has been deleted (they last about 60 days): the newest release is read from the bucket listing; if the listing fails, the known names are tried; if all fail, a Chinese message. Test in Task 4.
5. The device refuses to store a large place (quota): the player is told the place could not be kept, and no half-written save is listed. Test in Task 6.

---

## File Structure

```
src/core/geo.ts                 lon/lat to metres, tile maths
src/core/poly.ts                area, centroid, point in polygon, clip, simplify
src/content/kinds.ts            the 16 kinds and their tables (storey height, default height, colours)
src/content/overtureKinds.ts    Overture categories -> kinds
src/sim/place/raw.ts            RawFeatures: what a fetcher must produce
src/sim/place/shape.ts          PlaceFile (zod) and its types
src/sim/place/make.ts           makePlace(raw, seed, centre) -> PlaceFile
src/sim/place/heights.ts        floors and guessed heights
src/sim/place/kindOf.ts         a building's kind
src/sim/place/essentials.ts     food, medicine, tools
src/sim/place/summary.ts        counts for the confirm screen
src/game/fetch/overture.ts      releases, ranged reads, tiles -> RawFeatures
src/game/fetch/search.ts        Nominatim
src/ui/flatMap.ts               draws a PlaceFile (or raw roads and water) on a 2D canvas; pan, pinch
src/ui/newGame.ts               search, pin, download, confirm
src/ui/areaMap.ts               the in-game map with tags
scripts/record-place.ts         records a landmark's raw features into tests/places/
tests/places/*.raw.json.gz      raw features of the four landmarks, 300 m around each
```

---

### Task 1: The place file's shape, and the save learns to hold it

**Files:**
- Create: `src/content/kinds.ts`, `src/sim/place/shape.ts`
- Modify: `src/sim/save/shape.ts`, `src/sim/save/migrate.ts`
- Test: `tests/unit/sim/place/shape.test.ts`, `tests/unit/sim/save/migrate.test.ts`, fixture `tests/unit/sim/save/fixtures/v1.json`

**Interfaces:**
- Produces, `kinds.ts`:
```ts
export const KINDS = ['flats','house','supermarket','shop','food','mall','hospital','school','office','police_fire','industrial','hotel','station','public','parking','misc'] as const;
export type Kind = typeof KINDS[number];
export const KIND_TABLE: Record<Kind, { storey: number; defaultHeight: number; tallRoom: boolean; colour: string }>;
```
  Storey heights from the design: 3 m for `flats`, `house`, `hotel`; 3.8 m for `office`, `hospital`, `school`; 4.5 m for `supermarket`, `shop`, `food`, `mall`; choose the rest. `tallRoom` is true for `supermarket`, `industrial`, `station`, `public`. Chinese names of kinds go in `zh.ts` as `kind_<id>` (住宅楼, 独栋住宅, 超市, 小店, 餐饮, 商场, 医院, 学校, 办公楼, 警消, 工仓, 酒店, 车站, 公共, 停车楼, 杂项).
- Produces, `place/shape.ts` (`PlaceSchema`, `type PlaceFile`). Coordinates are flat arrays `[x0, z0, x1, z1, ...]` rounded to 0.01 m:
```ts
{ formatVersion: 1,
  centre: { lat: number; lon: number }, radius: number,          // 800
  source: { name: 'overture'; release: string },
  buildings: { id: string; rings: number[][];                    // first ring is the outline, the rest are holes
               parts: { rings: number[][]; base: number; height: number }[];
               height: number; heightFrom: 'real' | 'floors' | 'guessed';
               floors: number[];                                  // height of each floor above ground, bottom first; length >= 1
               basements: number;                                 // 0 in this step; step 6 decides
               kind: Kind; kindFrom: 'data' | 'shops' | 'guessed' | 'essential';
               name: string | null; shops: number[] }[],          // indexes into points
  streets: { pts: number[]; cls: 'main' | 'street' | 'lane' | 'footpath' | 'steps' | 'rail';
             width: number; level: 'ground' | 'bridge' | 'tunnel' }[],
  ground: { rings: number[][]; cls: 'water' | 'green' | 'paved' | 'rail' }[],
  points: { x: number; z: number; cls: 'tree' | 'shop' | 'service'; kind: Kind | null; name: string | null; building: number | null }[] }
```
- Produces, save: `SAVE_VERSION = 2`; `place: PlaceSchema.nullable()`. Migration 1 to 2 changes nothing but the version.

- [ ] **Step 1:** Write failing tests: a hand-written two-building place parses; a building with `floors: []` is refused; an unknown kind is refused; `KIND_TABLE` has every kind and each has a non-empty `kind_<id>` string; a version 1 fixture (copy of a real step 1 save) loads as version 2 with `place === null`; a version 2 save holding the two-building place round-trips through `parseSave`.
- [ ] **Step 2:** Run them (FAIL), implement, run (PASS), `npm run check`.
- [ ] **Step 3:** Commit: "Place file shape and save version 2".

### Task 2: Geometry

**Files:**
- Create: `src/core/geo.ts`, `src/core/poly.ts`
- Test: `tests/unit/core/geo.test.ts`, `tests/unit/core/poly.test.ts`

**Interfaces:**
- `geo.ts`: `toMetres(centre: LatLon, p: LatLon): { x: number; z: number }` (local equirectangular; north is negative z), `toLatLon(centre, x, z): LatLon`, `tilesCovering(centre: LatLon, radius: number, zoom: number): { z: number; x: number; y: number }[]`, `tileToLatLon(z, x, y, px, py, extent): LatLon`.
- `poly.ts` on flat rings: `area(ring): number` (signed), `centroid(ring)`, `contains(rings: number[][], x, z): boolean` (holes respected), `clipToCircle(ring, r): number[][]`, `lineInCircle(pts, r): number[][]`, `simplify(pts, tolerance): number[]`, `distanceToRing(ring, x, z): number`.

- [ ] **Step 1:** Failing tests with exact numbers: at the equator 0.001° of longitude is 111.32 m ± 0.05; at 60° N it is 55.66 m ± 0.05; `toLatLon(toMetres(p))` returns p within 1e-9 at 800 m out; `tilesCovering` at zoom 14 for a point on a tile corner returns 4 tiles and for a tile's centre with radius 100 returns 1; a 10 by 10 square has area 100 and contains (5,5) but not a point in its 2 by 2 hole; a line crossing the circle twice comes back as one piece wholly inside; degenerate rings (fewer than 3 points, zero area, repeated points) return area 0 and never throw.
- [ ] **Step 2:** FAIL, implement, PASS, `npm run check`. Commit: "Map geometry".

### Task 3: Raw features in, place file out

**Files:**
- Create: `src/sim/place/raw.ts`, `make.ts`, `heights.ts`, `kindOf.ts`, `essentials.ts`, `summary.ts`, `src/content/overtureKinds.ts`
- Test: `tests/unit/sim/place/*.test.ts`

**Interfaces:**
- `raw.ts`, in lon/lat so that any source can produce it:
```ts
export interface RawFeatures {
  release: string;
  buildings: { id: string; rings: [number, number][][]; height?: number; floors?: number; minHeight?: number;
               subtype?: string; cls?: string; name?: string; partOf?: string; cutByTile: boolean }[];
  roads: { pts: [number, number][]; cls: string; subtype?: string; width?: number; level: 'ground' | 'bridge' | 'tunnel' | 'unknown' }[];
  areas: { rings: [number, number][][]; cls: string }[];          // water, land use, piers
  points: { lon: number; lat: number; cls: 'tree' | 'place'; category?: string; name?: string; confidence?: number }[];
}
```
- `make.ts`: `makePlace(raw: RawFeatures, seed: number, centre: LatLon, radius: number): Result<PlaceFile, 'too-few-buildings'>`. Fewer than 30 buildings inside the radius is the error.
- `summary.ts`: `summarise(p: PlaceFile): { buildings: number; byKind: Record<Kind, number>; heightFrom: Record<'real' | 'floors' | 'guessed', number>; tallest: number; essentials: { food: number; medicine: number; tools: number } }`.

Rules, all from the design's section 6. Where the design gives a number, use it:
- **Join.** Pieces with the same id are one building (union of rings is not needed: keep the piece with the larger area if they overlap by more than 90%, else keep both rings as parts of one building). `partOf` pieces become `parts` of their parent. A building is in the place when its centroid is inside the radius; it is kept whole even where it crosses the edge.
- **Floors and height.** A real floor count always wins. A real height with no floors gives floors = round(height ÷ the kind's storey), at least 1. Kinds with `tallRoom` and no floor count are one floor of their full height. A ground floor that holds shops is 4.5 m when the building is `flats`, `office` or `hotel`. `floors` sums to `height` exactly.
- **Guessed heights.** The median of the known heights of buildings of the same kind whose centroids are within 150 m (at least 3 of them), scaled by footprint: multiply by `clamp(sqrt(area / medianAreaOfThose), 0.6, 1.8)`, then by a factor from `createRng(seed).fork('height', id)` in [0.85, 1.15]. With fewer than 3 neighbours, the kind's `defaultHeight` and the same seed factor. Heights are rounded to whole floors.
- **Kind.** In order: the data's subtype and class through `overtureKinds.ts`; the shops inside it (a building whose only shops are food is `food`; one supermarket-category point makes it `supermarket`; many shops over 2,000 m² is `mall`); then a guess from footprint and height (under 20 m² `misc`; under 250 m² and at most 3 floors `house`; taller `flats`; over 3,000 m² and at most 2 floors `industrial`), nudged toward the commonest kind among neighbours within 150 m.
- **Shops.** Points under 0.75 confidence are dropped. A point inside a building's rings belongs to it (`building` index and the building's `shops`).
- **Streets.** Map Overture's classes to the six. Width from the data, else by class (main 14, street 8, lane 5, footpath 2, steps 2, rail 4). `unknown` level is `ground`. Streets are clipped to the radius.
- **Essentials.** Food is any `supermarket`, `shop` with a food category, or `food`; medicine any `hospital` or pharmacy category; tools any hardware category or `industrial`. For each that has none, pick from the seed a real building of fitting size nearest the centre (food: 100 to 2,000 m² non-home; medicine: 60 to 600 m²; tools: over 300 m²), set its kind (`supermarket`, `shop`, `industrial`) and `kindFrom: 'essential'`. Never add a building.

- [ ] **Step 1:** Failing tests, each on small hand-built `RawFeatures` around a made-up centre: 29 buildings is the error and 30 is a place; two pieces with one id become one building; a part lands in its parent's `parts`; a 12 m `flats` with no floors has 4 floors of 3 m; a 12 m `industrial` has 1 floor of 12 m; a real floor count of 5 on a 30 m building gives 5 floors summing to 30; a building with no height among three 30 m neighbours of its kind is guessed between 0.6 × 0.85 × 30 and 1.8 × 1.15 × 30, in whole floors, with `heightFrom: 'guessed'`; the same input and seed give a deep-equal place twice, and a different seed changes at least one guessed height; a 0.6-confidence shop is dropped; a shop point inside a building is listed in its `shops`; a place with no food source gets exactly one `essential` food building and no extra buildings; `summarise` counts add up to the number of buildings; a building with a self-crossing or 2-point ring is skipped without throwing; every output coordinate has at most 2 decimals.
- [ ] **Step 2:** FAIL, implement, PASS, `npm run check` (the purity guard must pass). Commit: "Make a place file from raw features".

### Task 4: Reading Overture

**Files:**
- Create: `src/game/fetch/overture.ts`, `scripts/record-place.ts`, `tests/places/*.raw.json.gz` (four landmarks, 300 m each)
- Modify: `package.json` (the three libraries; script `record`), `vite.config.ts` (the service worker never handles `*.amazonaws.com` or `nominatim.openstreetmap.org`)
- Test: `tests/unit/game/fetch/overture.test.ts`, `tests/unit/sim/place/landmarks.test.ts`

**Interfaces:**
- `overture.ts`:
```ts
export type FetchProblem = 'offline' | 'no-release' | 'failed';
export interface FetchProgress { theme: 'buildings' | 'transportation' | 'base' | 'places'; done: number; total: number; bytes: number }
export interface Fetcher { (url: string, range?: { from: number; to: number }): Promise<{ status: number; bytes: ArrayBuffer }> }
export function fetchPlace(centre: LatLon, radius: number, opts: { fetcher: Fetcher; onProgress(p: FetchProgress): void; resume?: Partial<RawFeatures> }): Promise<Result<RawFeatures, { problem: FetchProblem; partial: Partial<RawFeatures> }>>;
export function browserFetcher(): Fetcher;
```
  Bucket `https://overturemaps-extras-us-west-2.s3.amazonaws.com`, files `tiles/<release>/<theme>.pmtiles`, releases listed by `?list-type=2&prefix=tiles/&delimiter=/` (newest first), known names `2026-12-16.0`, `2026-11-18.0` as the fallback. Themes are read in the order buildings, transportation, base, places, each at its file's highest zoom. A theme already present in `resume` is not fetched again. Underground buildings and features with a negative level are left out, as the throwaway test did.
- `scripts/record-place.ts <name> <lat> <lon> [radius=300]`: runs `fetchPlace` in Node with a Node fetcher and writes `tests/places/<name>.raw.json.gz`.

- [ ] **Step 1:** Failing tests with a fake `Fetcher` that serves tiles from memory: the newest release in a listing is chosen; a 404 on the listing falls back to the known names; every release failing is `no-release`; a fetcher that throws a network error is `offline` and `partial` holds the themes that finished; calling again with that `partial` as `resume` requests no URL of a finished theme; progress reaches `done === total` for each theme; the same tile served twice (neighbouring requests) yields each building id once.
- [ ] **Step 2:** FAIL, implement, PASS.
- [ ] **Step 3:** Record the four landmarks with the script (this container can reach `*.amazonaws.com`). Keep each file under 400 KB; lower the radius for Shibuya if needed and note it. Write `landmarks.test.ts`: for each, `makePlace` succeeds; every building has at least one floor and `floors` sums to `height`; no two buildings share an id; Marina Bay Sands' tallest building is over 150 m; Levittown is at least 80% `house`; 札幌駅 has a `station`; each has all three essentials.
- [ ] **Step 4:** `npm run check && npm test`. Commit: "Read Overture tiles; four landmark test places".

### Task 5: Search

**Files:**
- Create: `src/game/fetch/search.ts`
- Test: `tests/unit/game/fetch/search.test.ts`

**Interfaces:**
- `searchPlaces(query: string, fetcher: Fetcher, now: number): Promise<Result<Found[], 'empty' | 'offline' | 'busy' | 'failed'>>` with `Found = { name: string; lat: number; lon: number; tooLarge: boolean }`. Endpoint `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=zh-CN,zh,en&q=`. `tooLarge` when the result's bounding box is wider or taller than 20 km. A second call within 1,000 ms of the last returns `busy` without a request. A blank or whitespace query returns `empty` without a request.

- [ ] **Step 1:** Failing tests with a fake fetcher: results are mapped; a country-sized box is `tooLarge`; `[]` is `empty`; HTTP 429 is `busy`; HTTP 500 is `failed`; a thrown network error is `offline`; malformed JSON is `failed`; the query is URL-encoded (test with `札幌駅` and with `a&b`); the one-second rule.
- [ ] **Step 2:** FAIL, implement, PASS. Commit: "Place search".

### Task 6: The new-game screens

**Files:**
- Create: `src/ui/flatMap.ts`, `src/ui/newGame.ts`
- Modify: `src/ui/title.ts`, `src/game/main.ts`, `src/content/strings/zh.ts`, `src/ui/style.css`
- Test: `tests/unit/ui/newGame.test.ts` (the pure state machine), `tests/pictures/newgame.spec.ts`

**Interfaces:**
- `flatMap.ts`: `drawPlace(ctx, place: PlaceFile, view: { cx: number; cz: number; metresPerPixel: number }, opts: { colourBy: 'kind' | 'height'; tags: boolean })` and `attachPanZoom(canvas, get, set)`. North is up. Water, green, streets by class and width, buildings filled by `KIND_TABLE[kind].colour`, the 800 m circle, a pin at the centre.
- `newGame.ts`: a pure reducer `step(state: NewGameState, event: NewGameEvent): NewGameState` over the states `search`, `results`, `pin`, `downloading`, `confirm`, `problem`, and `showNewGame(root, deps: { fetcher: Fetcher; store: SaveStore; now(): number; seed(): number }, on: { start(save: Save): void; cancel(): void })`.

The flow, in Chinese from `zh.ts`:
1. **Search.** A box and a 搜索 button. Results list; a `tooLarge` result is shown greyed with 范围太大，请搜索车站、街道或地标. Each problem from Task 5 has its own line.
2. **Pin.** After picking a result: download only `transportation` and `base` around it (they are small) and draw roads, water and green as a flat map 2 km across. The player drags the map under a fixed centre pin; the 800 m circle is drawn. 就这里 confirms. Dragging more than 600 m from the fetched centre fetches again around the new centre.
3. **Download.** A progress line per theme, in the order of Task 4, with megabytes so far. On a problem: what arrived is kept in memory, a message, and 重试 resumes.
4. **Confirm.** `makePlace` runs; on `too-few-buildings` the message 这里的建筑太少，请试试附近的车站、街道或地标 and back to search. Otherwise the place is drawn flat, coloured by kind with a switch to colour by height, and beside it the summary: buildings, the count of each kind by its Chinese name, how many heights are real, from floors, and guessed, the tallest, and the three essentials. Buttons 开始 and 重新选择.
5. **Start.** A save is made with the place and written. If the write fails, the message 这个地方无法保存到本机 and the player stays on confirm; no save is listed. On success, `on.start(save)`.

新游戏 on the title now opens this flow. The grey scene still follows 开始 (the 3D city is step 3), with the area-map button of Task 7.

- [ ] **Step 1:** Failing reducer tests: each state's legal events move as above; a fetch problem in `downloading` moves to `problem` keeping `partial`, and `retry` returns to `downloading` with `resume` set; `too-few-buildings` returns to `search` with the message; a failed write keeps `confirm`; an event that makes no sense in a state leaves the state unchanged.
- [ ] **Step 2:** FAIL, implement the reducer, PASS. Build the screens.
- [ ] **Step 3:** Picture tests with Playwright routing every `amazonaws.com` and `nominatim` request to recorded answers (never the real network): the search screen; results with a too-large entry; the confirm screen for Marina Bay Sands, by kind and by height; the download problem screen when the route is aborted on the third tile, then 重试 completing. A test that after 开始, reloading with the context offline still lists the save and loads it. A test with `indexedDB` writes failing shows the cannot-keep message and the save list stays empty.
- [ ] **Step 4:** Look at every screen at 1194 by 834 and 834 by 1194 with your own eyes (deviceScaleFactor 2 for looking). Buttons at least 44 points, nothing under the safe areas, the map readable. Then try the real thing once by hand in the cloud browser: search 札幌駅, pin, download, confirm. Fix what is wrong.
- [ ] **Step 5:** `npm run check && npm test && npm run pictures`. Commit: "New game: search, pin, download and confirm a place".

### Task 7: The area map, and finishing

**Files:**
- Create: `src/ui/areaMap.ts`
- Modify: `src/game/main.ts`, `src/content/strings/zh.ts`, `CLAUDE.md`, `docs/NEXT.md`
- Test: `tests/unit/ui/areaMap.test.ts`, `tests/pictures/areamap.spec.ts`

**Interfaces:**
- `areaMap.ts`: pure `tagsFor(place: PlaceFile, around: { x: number; z: number }, limit: number): { x: number; z: number; label: string; kind: Kind }[]` (the nearest `limit` buildings of kinds `supermarket`, `shop`, `food`, `hospital`, `police_fire`, by their name or else the kind's Chinese name, never two of the same label within 40 m), and `showAreaMap(root, place, player, on: { close(): void })`: a full-screen flat map with pan and pinch, the player's position, the tags, and 关闭.

A 地图 button in the game's corner opens it. Tapping the map to walk there belongs to step 5 and is not built now.

- [ ] **Step 1:** Failing tests for `tagsFor`: nearest first; the limit holds; two same-named shops 10 m apart give one tag; a place with none of those kinds gives `[]`.
- [ ] **Step 2:** FAIL, implement, PASS. Build the screen; a kept picture of it on Shibuya.
- [ ] **Step 3:** Update `CLAUDE.md` ("Where things stand", the `record` command, the place-file rule: everything reads the place file, never tiles) and `docs/NEXT.md` (step 2 done; step 3, the city as shapes, is next and needs a plan from the main session; known gaps).
- [ ] **Step 4:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, the real numbers from your one hand-run (buildings, megabytes, seconds), anything not verified (Safari and a real iPad cannot be checked from the cloud), departures from this plan, and the final commit. Then stop.
