# Review of 73dddb9, 25 Dec 2026

What I ran it on: Linux 6.18.65 x86_64 (4 vCPUs, Node v22.23.5), headless Google Chrome 158.0.8127.36 (SwiftShader WebGL2, iPad 1194×834 touch viewport); **no Safari / no macOS / no physical iPad**. `npm run check`: passed (types, content, 3 guard suites / 9 tests). `npm test`: `quick` suite had 7 timeout failures under 4-core CPU contention (including `marina-bay-sands: its houses are houses, cut in many ways` at 147.5 s), and the combined run hit the 10-minute command limit during `everyFloor` tests.

## The five that matter most

1. **Finding 1 (Safari, high):** An interrupted touch permanently disables tap-to-walk/enter in `src/ui/tap.ts` and turns 1-finger camera drags into pinch-zoom in `src/render/orbit.ts`.
2. **Finding 7 (slow, high):** House floor planning stalls single frames up to 112 ms (and takes up to 14 s) because `freeCut.ts` yields every 16 iterations and `house.ts` `halls()` defeats the `Tally` cache.
3. **Finding 2 (save, high):** Two tabs open on the same save silently overwrite newer progress in IndexedDB (`src/game/play.ts`, `src/game/saves.ts`).
4. **Finding 10 (bug, high):** Unclamped latitude in `toLatLon` / `tilesCovering` (`src/core/geo.ts`) hangs/OOM-crashes the tab at `lat = ±90` and returns 0 tiles past it.
5. **Finding 8 (slow, middle):** Opening a city stalls single frames up to 169 ms on Shibuya and 1,305 ms on `full-size` (`src/sim/city/props.ts`, `src/sim/building/doors.ts`, `src/sim/city/walk.ts`).

## Findings

### 1. An interrupted touch permanently disables tap-to-walk/enter and turns 1-finger camera drags into pinch-zoom
- **Kind:** Safari
- **How bad:** high
- **Where:** `src/ui/tap.ts`, functions `attachTaps` and `createTaps`; `src/render/orbit.ts`, function `attachOrbit`
- **How to see it:** In Chromium (1194×834, `hasTouch: true`) on a live Levittown save:
  1. Tap `#stage` (`pointerdown` + `pointerup`, id 10) -> `window.__debug.path()` is non-null (tap works).
  2. Dispatch `pointerdown` (id 20) on `#stage`, then `window.dispatchEvent(new Event('blur'))` and `document.dispatchEvent(new Event('visibilitychange'))` with no `pointerup`/`pointercancel` (as happens on iPadOS when a system swipe, Control Center, notification, or app switch steals the touch).
  3. Tap `#stage` cleanly (id 22): `window.__debug.path()` stays `null` — every future tap is ignored for the rest of the session.
  4. Drag one finger (id 23, `dx=+100, dy=-100`): `yaw` changes by `0`, while `pitch` changes by `-0.30 rad` and `distance` jumps by `+6.01 m` (2-finger pinch/tilt branch).
- **Why:** Unlike `attachStick` (`src/ui/stick.ts`, which listens to `lostpointercapture`, `window.blur`, and `document.visibilitychange`), neither `attachTaps` nor `attachOrbit` clears active pointers on those events. In `createTaps`, the stale id stays in `held` forever so `held.size === 1` is never true again (`one` stays `null`). In `attachOrbit`, the stale id stays in `down` forever so every single-finger drag hits `down.size === 2`. (`docs/NEXT.md` notes a possible stuck finger in `orbit.ts`, without the cause; `tap.ts` has the same omission with worse fallout.)
- **Fix:** Add `clear()` to `Taps` (`held.clear(); one = null; last = null;`) and in both `attachTaps` and `attachOrbit` listen for `lostpointercapture` (removing `e.pointerId`), `window` `blur`, and `document` `visibilitychange` (clearing all tracked pointers). Also add `blur`/`visibilitychange` clearing to `attachPanZoom` in `src/ui/flatMap.ts`.
- **Sure:** seen happening
- **What became of it:** fixed in af0683c. The camera, taps, the flat map and the stick follow fingers with one helper (`src/render/fingers.ts`). Tested in Chromium only, not in Safari.

### 2. Two tabs on the same save silently overwrite newer progress
- **Kind:** save
- **How bad:** high
- **Where:** `src/game/play.ts`, function `startPlay` (`keep`); `src/game/saves.ts`, function `openSaves` (`write`)
- **How to see it:** In Chrome with two tabs on the same origin:
  1. Both Tab A and Tab B load save `shared-save` (player at `(0, 0)`, `floors: 0`).
  2. Tab B enters building 0 floor 0 (`x: 61.4, z: -277.54`, `floors: 1`) and clicks `返回标题` -> IndexedDB holds Tab B's position and visited floor.
  3. Tab A clicks `返回标题` (or is backgrounded) -> IndexedDB is overwritten with `{ x: 0, z: 0, building: null, floors: 0 }`, silently erasing Tab B's progress.
- **Why:** `keep()` blindly calls `store.write({ ...save, ...world?.insides.visited(), ... })` with no tab lock (`navigator.locks` / `BroadcastChannel`) and no optimistic concurrency check on the record's `savedAt` timestamp.
- **Fix:** Hold a per-save lock with `navigator.locks.request('save:' + save.id, { ifAvailable: true }, ...)` (falling back to a `BroadcastChannel` lease) or check `savedAt` inside the `readwrite` transaction before `store.put`, refusing or warning instead of clobbering a newer write.
- **Sure:** seen happening
- **What became of it:** fixed in a2e630e. A save belongs to one tab at a time (`src/game/holds.ts`); another can take it over, and nothing newer is ever written over.

### 3. Slow or blocked IndexedDB startup hides all saves with no Retry button, and concurrent reconnects leak open DB handles
- **Kind:** save
- **How bad:** middle
- **Where:** `src/game/saves.ts`, functions `openDatabase` and `openSaves`; `src/ui/title.ts`, function `showTitle` (`render`)
- **How to see it:** Run `openSaves(fakeFactory)` where the first `open()` fails or takes > 4 s (`OPEN_WAIT_MS`), then call `store.list()` and two concurrent `writeSetting` calls:
  - `store.usable` is `false` and `store.list()` returns `{ ok: true, value: [] }`. Because `listed.ok` is `true`, `showTitle` renders no Retry button (`listed.ok ? null : button(S.retry, ...)`), hiding all saves until a full page reload.
  - When `db === null` (initial failure, Safari dropping a backgrounded connection, or `onversionchange`), two concurrent `run()` calls both execute `connect()`: `openCount` is `2`, `closedCount` is `0` — the first `IDBDatabase` handle is overwritten and never closed, which can block future `onupgradeneeded` migrations.
- **Why:** `openDatabase` has no `onblocked` handler; `list()` returns `ok([])` instead of attempting `connect()` or returning an error when `!usable`; and `connect()` does not share an in-flight `connecting` promise.
- **Fix:** Deduplicate `connect()` via a shared `let opening: Promise<IDBDatabase> | null = null` promise (closing any superseded handle), handle `request.onblocked`, and either let `list()` attempt `connect()` once or return `err('storage-failed')` when `!usable` so the title shows Retry.
- **Sure:** seen happening
- **What became of it:** fixed in a2e630e. Storage that is slow or fails is said so and can be tried again; there is one connection at a time.

### 4. No periodic autosave or `pagehide` flush during play
- **Kind:** save
- **How bad:** middle
- **Where:** `src/game/play.ts`, function `startPlay`
- **How to see it:** Inspect `startPlay`: `keep()` is called only in `visibilitychange` (when `hidden`), `back` button click, and `openMaker`'s `done` callback. There is no interval autosave and no `pagehide` listener.
- **Why:** On iPadOS Safari / standalone PWA, a WebGL memory-pressure kill, tab crash, or quick swipe-close does not guarantee a `visibilitychange` async IndexedDB transaction completes, losing all visited floors, player position, game clock, and played time from the entire session.
- **Fix:** Call `keep()` on a periodic timer (e.g. every 60 s while playing, or after visiting a new floor when dirty) and on `pagehide`, coalescing overlapping writes so at most one `keep()` runs at a time.
- **Sure:** sure from the code
- **What became of it:** fixed in a2e630e. Kept every 60 s of play, when a new floor is stepped onto, and on `pagehide` (`src/game/keeper.ts`). A write takes about 1 ms of a frame.

### 5. Opening and closing the area map (or New Game map) leaks an undisconnected `ResizeObserver` each time
- **Kind:** leak
- **How bad:** low
- **Where:** `src/ui/flatMap.ts`, function `liveCanvas`; `src/ui/areaMap.ts`, function `showAreaMap`; `src/ui/newGame.ts`, function `showNewGame`
- **How to see it:** In Chrome on Levittown (and Shibuya), wrap `window.ResizeObserver` to count active observers (constructed minus `disconnect()`):
  - Before opening `地图`: `resizeObservers: 0`
  - After opening and closing `地图` 5 times: `resizeObservers: 5` (10 times on Shibuya: `resizeObservers: 10`), still `5` / `10` after returning to the title screen.
- **Why:** `liveCanvas` calls `new ResizeObserver(ask).observe(canvas)` and never returns a teardown function to call `observer.disconnect()` or `cancelAnimationFrame` on pending frames. In `showAreaMap`, `shut()` removes `screen` from the DOM without disconnecting the observer or calling the cleanup function returned by `attachTaps` (line 62).
- **Fix:** Have `liveCanvas` return `{ draw, stop }` (calling `observer.disconnect()` and `cancelAnimationFrame`), and call both `stop()` and the `attachTaps` unsubscribe function inside `shut()` in `showAreaMap` (and on exit/cancel in `showNewGame`).
- **Sure:** seen happening
- **What became of it:** fixed in 35b8a81.

### 6. Closing the appearance screen (`外貌`) does not cancel its thumbnail-painting `requestAnimationFrame` queue
- **Kind:** leak
- **How bad:** low
- **Where:** `src/ui/makePerson.ts`, function `makePerson` (`work` and `stop`)
- **How to see it:** Inspect `makePerson`: `show()` queues ~50 thumbnail painters into `waiting` and schedules `requestAnimationFrame(work)` (lines 127–134), but `stop()` (lines 209–212) only cancels `loop` (`walk`), leaving `work` running until `waiting` drains onto detached `<canvas>` elements.
- **Why:** The `work` RAF handle is not stored or cancelled in `stop()`, and `waiting` is not cleared.
- **Fix:** Store `workLoop: number | null`, clear `waiting = []`, set `working = false`, and call `cancelAnimationFrame(workLoop)` inside `stop()`.
- **Sure:** sure from the code
- **What became of it:** fixed in 35b8a81.

### 7. House floor planning stalls single frames up to 112 ms and takes up to 14 s because `search` yields every 16 steps and `halls()` defeats the `Tally` cache
- **Kind:** slow
- **How bad:** high
- **Where:** `src/sim/building/rules/freeCut.ts`, functions `search` and `layOut`; `src/sim/building/rules/house.ts`, functions `cutPart` and `cutHouse`
- **How to see it:** Run `house.floorSteps(1)` on Marina Bay Sands building 243 (143 m², seed 1) and time each `.next()` call:
  - Total: **13,975 ms** across 805 steps; **605 steps exceeded 16 ms**; worst single synchronous step: **111.7 ms** (28× over `insides.ts`'s 4 ms frame budget).
  - Also caused `marina-bay-sands: its houses are houses, cut in many ways` to run 147.5 s and fail/timeout in `npm test`.
- **Why:**
  1. `search()` (`freeCut.ts`, line 255) only yields every 16 simulated-annealing iterations (`if (i % 16 === 0) yield`), so 16 full `layOut + plot.measure + mended` evaluations run synchronously in one frame.
  2. `cutPart`'s `halls()` closure (`house.ts`, lines 152–170) recomputes `plot.halls(...start)` on every call (~25% of all 420 steps = ~100 calls per `consider`) even though `plot` and `start` never change, and returns a brand-new `Rect[]` array every time — causing `layOut`'s `WeakMap<readonly Rect[], Tally>` cache (`freeCut.ts`, line 135) to miss and rebuild the 2D prefix-sum `Tally` raster from scratch on every hall mutation.
- **Fix:** (1) Hoist `const tree = plot.halls(...start)` out of `halls()` in `cutPart` (compute once per `consider`, or cache on `Plot`), and key `Tally` by the hall boxes' coordinates (or reuse the same `Rect[]` when unchanged). (2) Yield every 1–2 iterations in `freeCut.ts` `search()` (let `insides.ts`'s 4 ms `BUDGET` loop control how many steps run per frame).
- **Sure:** seen happening
- **What became of it:** fixed in 105d28b. The same plans in a third of the time, with short steps; no floor of a landmark takes over a second.

### 8. Opening a city stalls single frames up to 169 ms on Shibuya and 1,305 ms on `full-size` (6,000 buildings)
- **Kind:** slow
- **How bad:** middle
- **Where:** `src/sim/city/props.ts`, functions `propSteps`, `Maker` constructor, `Maker.cars`; `src/sim/building/doors.ts`, function `doorSteps`; `src/sim/city/walk.ts`, functions `walkSteps` and `prices`
- **How to see it:** Time each `.next()` call of `propSteps(place, 1)`:
  - Shibuya (458 buildings): total `1,895 ms`, **32 steps > 16 ms**, max single step **168.8 ms**.
  - `full-size` (6,000 buildings): **54 steps > 16 ms**, top single steps: **1,304.7 ms** (inside `doorSteps`), **850.9 ms** (`new Maker` / `lookAround`), **563.7 ms** (`Maker.cars`), and **467.6 ms** (`walkSteps` `prices`/`layDecks`).
- **Why:** Several heavy phases run synchronously without yielding: `new Maker` calls `lookAround(place)` whole; each `Maker` method (`cars`, `lamps`, `roofs`, etc.) runs to completion before one `yield`, and `Maker.cars` linearly scans all `busy` junctions and `crossings` (`busy.some(...)`, `crossings.some(...)`) for every candidate car slot; `walkSteps` runs `prices()` and `layDecks()` whole without yielding; `doorSteps` yields only every 25 buildings even when `openWay` runs.
- **Fix:** Yield inside `Maker` loops (or every ~50 roads/buildings), index `busy` junctions and `crossings` in a small grid in `Maker.cars`, and yield every few buildings inside `doorSteps` and inside `prices()` / `layDecks()`.
- **Sure:** seen happening
- **What became of it:** fixed in 832d4d4. The same cities; the longest step was about 20 ms then and is 7 ms since the merge of `main`, on the made-up place too.

### 9. Per-frame `toCut()` and per-tap `pick()` linearly scan all buildings with no spatial grid
- **Kind:** slow
- **How bad:** low
- **Where:** `src/render/city/cutaway.ts`, function `toCut`; `src/sim/city/pick.ts`, function `pick`
- **How to see it:** Benchmark on `full-size` (6,000 buildings):
  - `toCut(ranges, cam, person, ...)` averages **0.452 ms/frame** (over 11% of the 4 ms script budget on every frame, even when standing still).
  - `pick(full, map, ray, ...)` averages **2.27 ms/tap** (calling `solidsOf(b)` and `mayHit()` on all 6,000 buildings).
- **Why:** Neither `Cutaway` nor `pick` indexes building bounding boxes into a spatial grid (unlike `doorFinder` in `src/sim/city/path.ts`, which already uses a 32 m grid).
- **Fix:** Put `BuildingRange`s into a 64 m spatial grid once in `Cutaway` (and reuse it or a similar grid in `pick`), checking only cells overlapped by the camera-to-person box / ray.
- **Sure:** seen happening
- **What became of it:** fixed in 832d4d4 (`src/core/grid.ts`).

### 10. Unclamped latitude in `toLatLon` and `tilesCovering` hangs/OOM-crashes the tab at `lat = ±90` and returns 0 tiles past it
- **Kind:** bug
- **How bad:** high
- **Where:** `src/core/geo.ts`, functions `toLatLon` and `tilesCovering`
- **How to see it:** Run in Node:
  - `toLatLon({ lat: 85, lon: 0 }, 0, -700_000)` returns `{ lat: 91.288, lon: 0 }` (unclamped past the pole).
  - `tilesCovering({ lat: 89.99, lon: 0 }, 800, 14)` returns **3,748 tiles**.
  - `tilesCovering({ lat: 90, lon: 0 }, 800, 14)`: `Math.cos(rad(90))` is `6.12e-17`, making `dLon = 1.17e14°`; the loop attempts `> 10^16` iterations and **hangs / OOM-crashes** until killed.
  - `tilesCovering({ lat: 91.3, lon: 0 }, 800, 14)`: `Math.cos` is negative, `dLon < 0`, returns `0` tiles.
- **Why:** `toLatLon` never clamps `lat` to `[-TOP, TOP]` (nor wraps `lon` modulo 360 when panning more than one turn near a pole), and `tilesCovering` divides `dLat / Math.cos(rad(centre.lat))` without clamping `centre.lat` to `[-TOP, TOP]` or capping `dLon` at `180` (so the `x` loop can also wrap around and emit duplicate tiles).
- **Fix:** Clamp `lat` to `[-TOP, TOP]` in both `toLatLon` and `tilesCovering`, wrap `lon` with `((lon + 180) % 360 + 360) % 360 - 180`, and cap `dLon = Math.min(180, dLat / Math.cos(rad(Math.min(TOP, Math.abs(lat) + dLat))))` (deduplicating `x` when `column(lon + dLon) - column(lon - dLon) >= n`).
- **Sure:** seen happening
- **What became of it:** fixed in 35b8a81.

### 11. `rememberRanges` permanently caches truncated or corrupt HTTP 206 responses (breaking Retry) and grows without bound
- **Kind:** bug
- **How bad:** middle
- **Where:** `src/game/fetch/overture.ts`, functions `rememberRanges` and `rangedSource`
- **How to see it:** Wrap a fetcher with `rememberRanges` where the first `206` response for `{ from: 0, to: 126 }` is truncated to 4 bytes and the second returns healthy bytes:
  - First call returns 4 bytes (`PMTiles` / `VectorTile` fails to parse).
  - Second call (when the user taps Retry) returns the same 4 cached bytes (`network calls: 1`), failing forever until the user backs out to the title screen to create a new `MapSource`.
  - In addition, `kept` (`Map<string, ArrayBuffer>`) has no size cap, so panning around on the pin screen accumulates every downloaded `ArrayBuffer` for the duration of New Game.
- **Why:** `rememberRanges` caches any `status === 206` response unconditionally without checking byte length or allowing invalidation on parse failure, and never evicts old entries.
- **Fix:** Validate `bytes.byteLength > 0` (and drop/evict a range from `kept` if `PMTiles` or `new VectorTile(...)` throws on that tile), and cap `kept` (e.g. LRU eviction at ~32 MB).
- **Sure:** seen happening
- **What became of it:** fixed in 35b8a81. A range at the end of a file is kept only when the server says how long the file is.

### 12. `isRegion` in place search miscomputes width for bounding boxes crossing the 180th meridian
- **Kind:** bug
- **How bad:** low
- **Where:** `src/game/fetch/search.ts`, function `isRegion`
- **How to see it:** Call `searchPlaces('test', fakeSearch, 10000)` with a Nominatim result spanning `west: "170.0", east: "-170.0"` (~2,100 km wide across the 180th meridian, `south: "-16.51", north: "-16.49"`): returns `tooLarge: false`.
- **Why:** Line 18 computes `(east - west) * metre.x`; when `east < west` across the antimeridian, `east - west` is `-340°` (negative), which is `< LARGEST`.
- **Fix:** Normalize longitude span before multiplying: `const span = east >= west ? east - west : east - west + 360;`.
- **Sure:** seen happening
- **What became of it:** fixed in 35b8a81.

## Suspicions

- `src/ui/title.ts`, function `download`: calls `link.click()` on a detached `<a>` element not appended to `document.body`; iPadOS Safari (especially standalone PWA mode) can ignore clicks on detached download links. Could not test in Safari here.
- `src/render/stage.ts`, function `createStage`: `orientationchange` calls `resize()` immediately, whereas iOS/iPadOS Safari sometimes updates `canvas.clientWidth`/`clientHeight` a frame later (mitigated if `resize` fires afterward). Could not test on an iPad.

**What became of them:** the link is in the page now when it is clicked, and its address goes a minute later (a2e630e); not tried in Safari. `orientationchange` was left as it is: `resize` comes after it.

## Looked at and found sound

- **Area 1 — WebGL context loss (`src/render/stage.ts`):** Tested with `WEBGL_lose_context` (`loseContext()` -> `restoreContext()`) in Chrome on Levittown; Three.js `WebGLRenderer` calls `preventDefault()` on `webglcontextlost`, restores the context cleanly (`errors: []`), and resumes rendering (63 draw calls, 137,136 triangles).
- **Area 1 — Thumb stick (`src/ui/stick.ts`):** `attachStick` properly clears `thumb`, `drag`, and `keys` on `pointerup`, `pointercancel`, `lostpointercapture`, `window.blur`, and `document.visibilitychange`, and cleanly aborts listeners on `remove()`.
- **Area 2 — Save schema, migrations, export/import, SW (`src/sim/save/`, `src/sim/building/stored.ts`, `vite.config.ts`):** `parseSave` rejects non-objects, bad versions, and future versions cleanly; migrations v0→v4 are pure and validated by `SaveSchema`; `readExport` distinguishes truncated files (`damaged`) from unrelated files (`not-a-save`); `unpackFloor` bounds-checks counts and falls back cleanly on corruption; `advance` clamps `clock.minute` below 1440; `VitePWA` uses `registerType: 'prompt'` so a new service worker waits until restart.
- **Area 3 — WebGL2 GPU resources & restart cycle (`src/render/city/build.ts`, `src/render/inside/build.ts`, `src/render/inside/furniture.ts`, `src/render/person.ts`, `src/render/pathMark.ts`, `src/render/weather.ts`, `src/game/play.ts`):** Measured WebGL2 `create*/delete*` counts across entering 6–10 buildings, climbing a 6-storey tower, and leaving to title + re-entering 3 times on Levittown: buffers (`26` on title, `362` in game), textures (`8` on title including the 2 cached `tileStack` singletons, `14` in game), programs (`3` / `19`), VAOs (`8` / `54`), DOM nodes (`37` / `42`), and JS heap (`52.9` → `53.2 MB` on title) stayed completely flat across all 3 restarts. `startPlay` properly removes its `visibilitychange` listener, `stick`, `taps`, and `world`.
- **Area 4 — Per-frame interior cutting & idle door polling (`src/render/inside/cut.ts`, `src/game/insides.ts`):** Measured on Shibuya: `wallsToCut` in a 6-storey flat block (58 walls + 36 high furniture items) took `0.05 ms/frame`; `insides.update()` idle near doors outside took `0.028 ms/frame`; `toCut` on Shibuya's 458 buildings took `0.027 ms/frame`.
- **Area 5 — Purity, determinism & wall collision (`src/core/`, `src/sim/`):** Grepped all of `src/core/` and `src/sim/` for `Math.random`, `Date`, `performance`, `localStorage`, `crypto`, `self` — zero occurrences. Verified visit-order independence on Shibuya flats building 3: floor 2 plan and furniture are byte-identical whether floor 0 was visited first or not. `stride` (`src/sim/city/walk.ts`) enforces `STRIDE = 0.1 m` and `isFree()` on every substep; `poly.ts` (`centroid`, `area`, `simplify`) handles empty/short rings without throwing.
- **Area 6 — Place download retries, 180th meridian tiles & empty places (`src/game/fetch/overture.ts`, `src/sim/place/make.ts`):** `browserFetcher` uses `AbortSignal.timeout(45_000)` and `cache: 'no-store'`; `rangedSource` retries 3 times with backoff and falls back across releases on 403/404; `tilesCovering` wraps tile `x` cleanly across the 180th meridian (verified `lon = 179.999` → `x = 16383, 0`); `toMetres` wraps `±360°`; `Tile.metre` scales by `cos(lat)` for far-north rivers/trees; partial theme resumption preserves already-fetched themes without duplicating `trees`.
- **Area 7 — Dead or doubled code (`src/`):** Scanned all of `src/` against `src/`, `tests/`, and `scripts/`: the codebase is clean with only 9 small unused exported helpers (`BLADES`, `BLADE_AT` in `src/art/props/pictures.ts`; `blend` in `src/core/colour.ts`; `crossesShape` in `src/core/planar.ts`; `offLanes` in `src/sim/building/floorWalk.ts`; `storeyOf` in `src/sim/building/frame.ts`; `FLAT_WAYS` in `src/sim/building/rules/flatCuts.ts`; `placeProps` in `src/sim/city/props.ts`; `wallBrush` in `src/sim/city/trim.ts`) — none worth a standalone finding. Pointer-gesture cleanup is duplicated inconsistently across `orbit.ts`, `tap.ts`, `flatMap.ts`, and `stick.ts` (already covered in Finding 1).
