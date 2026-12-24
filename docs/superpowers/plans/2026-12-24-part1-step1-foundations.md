# Part 1, step 1: foundations. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An empty, installable, offline web app with the project's layers, tests, picture tests and a versioned save, so that every later step has a place to put its work.

**Architecture:** A static Vite site in TypeScript at the repository root. Code is in seven layers that import only leftward: `core`, `content`, `sim`, `art`, `render`, `ui`, `game`. Rules (`core`, `sim`) run with no screen; `render` is three.js; saves live in IndexedDB behind one module with versions and migrations.

**Tech Stack:** Node 22, TypeScript 7.1.2, Vite 8.4.5, three 0.188.0, zod 4.6.7, vite-plugin-pwa 2.0.0, Vitest 5.1.2, fake-indexeddb 6.2.9, @playwright/test 1.63.0 (the pre-installed Chromium), pngjs 7.0.0. These exact versions are the ones the owner's other game builds with.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md` (sections 10, 11, 12 row 1) and `docs/superpowers/specs/2026-12-24-game-design.md` (sections 3 and 12). Read `CLAUDE.md` first.

**This is one session, on Opus 5.6, implementing every task itself.** Work on the branch you were given. Do not open a pull request, do not start other sessions, do not touch Vercel: the main session points Vercel at the result. Leave `spike/` alone (it is on another branch).

## Global Constraints

- Layers import only leftward: `core`, `content`, `sim`, `art`, `render`, `ui`, `game`. Imports name the `.ts` file.
- `src/core/` and `src/sim/` use no `Math.random`, no `Date`, no `performance`, no `window`, `document`, `navigator`, `fetch`, `indexedDB`, and import nothing from `three`.
- Every word the player sees is 简体 Chinese and lives in `src/content/strings/zh.ts`. No Chinese characters anywhere else under `src/`. Code, comments, commit messages and docs are in English.
- iPad first: touch works for everything; layouts respect `env(safe-area-inset-*)`; nothing needs hover or a keyboard.
- Plays with no internet once opened: after the first load nothing in this step calls the network.
- Saves are versioned, with a migration for every change of shape.
- Nothing private in the repository. No real address in any file, test or commit message.
- Original work only: no names, art or layouts from other games.
- Pinned dependency versions exactly as in Tech Stack. No other runtime dependencies.

## Review Focus

1. Storage is missing or throws (Safari private mode, storage cleared): the app still opens, shows the title screen and a plain Chinese notice that progress cannot be kept. Test in Task 3 and Task 5.
2. An imported file is not a save, is cut short, or comes from a newer version of the game: it is refused with a Chinese message that says which, and nothing already saved is changed. Tests in Task 3.
3. A write is interrupted (the tab is closed mid-save): the previous copy of that save still loads. Test in Task 3.
4. The device cannot draw (no WebGL2): a Chinese message instead of a blank page. Test in Task 4.
5. The screen is turned or resized, or the app comes back from the background: the picture fills the new size at the right pixel ratio and is not stretched. Test in Task 4.

---

## File Structure

```
package.json, tsconfig.json, vite.config.ts, vercel.json, playwright.config.ts, .gitignore, index.html
src/core/rng.ts            seeded random numbers and hashing
src/core/result.ts         Ok/Err result type
src/content/strings/zh.ts  every player-facing word
src/sim/save/shape.ts      the save's shape (zod), current version, newSave()
src/sim/save/migrate.ts    migrations between versions, parseSave()
src/game/saves.ts          IndexedDB store: list, load, write, delete, export, import
src/render/stage.ts        renderer, resize, quality, the frame loop
src/render/greyScene.ts    the test scene: ground grid and a 1.75 m marker
src/render/orbit.ts        touch and mouse camera
src/ui/dom.ts              tiny DOM helpers
src/ui/title.ts            title screen and save list
src/ui/notice.ts           one-line notices and the fatal message
src/game/main.ts           entry: wires ui, saves and render
src/game/shotMode.ts       fixed still pictures for tests
src/game/debug.ts          window.__debug for tests, only with ?debug=1
scripts/icons.ts           draws the app icons into public/icons/
scripts/check-content.ts   the strings rule
tests/unit/**              Vitest
tests/guards/**            the Global Constraints as tests
tests/pictures/**          Playwright picture and offline tests, kept pictures in tests/pictures/kept/
docs/NEXT.md               what is done, what is next
```

---

### Task 1: The project and its guards

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `index.html`, `src/game/main.ts`, `src/core/result.ts`, `tests/guards/layers.test.ts`, `tests/guards/rules.test.ts`, `scripts/check-content.ts`, `src/content/strings/zh.ts`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `preview`, `test`, `check` (`check:types && check:content && check:guards`), `check:types` (`tsc`), `check:content` (`node scripts/check-content.ts`), `check:guards` (`vitest run tests/guards`).
- Produces: `src/core/result.ts`: `type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }`, `ok(value)`, `err(error)`.
- Produces: `src/content/strings/zh.ts`: `export const S = { ... } as const` (keys in English, values in Chinese). Start with `title: '末日'`.

- [ ] **Step 1:** Write `package.json` (`"type": "module"`, `"private": true`, `"engines": {"node": "22.x"}`), the pinned versions from Tech Stack, and the scripts above plus `pictures` and `pictures:update` (Task 6 fills them). `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `allowImportingTsExtensions`, `noEmit`, `module`/`moduleResolution` for a bundler, `lib` with `DOM` and `ES2023`. `.gitignore`: `node_modules`, `dist`, `out`, `test-results`, `playwright-report`.
- [ ] **Step 2:** Write the failing guards.

`tests/guards/layers.test.ts`: for every `.ts` file under `src/<layer>/`, every relative import must resolve inside `src/`, must end in `.ts`, and must point to the same layer or one earlier in `['core','content','sim','art','render','ui','game']`. Assert the list of offending `file -> import` pairs equals `[]`. Also assert that a deliberately bad pair is caught by the checker function (`checkImport('src/core/a.ts', '../ui/b.ts')` returns a problem).

`tests/guards/rules.test.ts`:
```ts
test('core and sim are pure', () => {
  // every .ts under src/core and src/sim
  expect(offenders(/\b(Math\.random|Date\b|performance\.|window\b|document\b|navigator\b|fetch\(|indexedDB\b)/)).toEqual([]);
  expect(offenders(/from ['"]three/)).toEqual([]);
});
test('no Chinese outside the string tables', () => {
  // every file under src except src/content/strings/
  expect(filesMatching(/[\u3400-\u9fff]/)).toEqual([]);
});
```
- [ ] **Step 3:** Run `npx vitest run tests/guards`. Expected: FAIL (no `src` yet) or pass vacuously; then add `src/core/result.ts`, `src/content/strings/zh.ts`, a `src/game/main.ts` that sets `document.title = S.title`, and `index.html` (`lang="zh-CN"`, viewport with `viewport-fit=cover`, a `<canvas id="stage">` and a `<div id="ui">`, both filling the screen, body background `#14161a`).
- [ ] **Step 4:** `scripts/check-content.ts`: fail if any value in `S` is empty or if two keys hold the same text longer than two characters (a sign of a copy). Exit code 1 with the offending keys.
- [ ] **Step 5:** Run `npm run check` and `npm run build`. Expected: both pass; `dist/index.html` exists.
- [ ] **Step 6:** Commit: "Project skeleton, layers and guards".

### Task 2: Seeded numbers

**Files:**
- Create: `src/core/rng.ts`
- Test: `tests/unit/core/rng.test.ts`

**Interfaces:**
- Produces: `hash32(...parts: (number | string)[]): number` (unsigned 32-bit, order matters); `createRng(seed: number): Rng` with `next(): number` in [0, 1), `int(min: number, max: number): number` inclusive, `pick<T>(items: readonly T[]): T`, `fork(...parts: (number | string)[]): Rng` (a new independent stream from this seed and the parts, not from how many numbers were drawn).

- [ ] **Step 1:** Write the failing tests:
```ts
test('same seed, same numbers', () => { expect(take(createRng(7), 5)).toEqual(take(createRng(7), 5)); });
test('different seeds differ', () => { expect(take(createRng(7), 5)).not.toEqual(take(createRng(8), 5)); });
test('fork does not depend on draws', () => {
  const a = createRng(7), b = createRng(7); a.next(); a.next();
  expect(take(a.fork('building', 12, 3), 3)).toEqual(take(b.fork('building', 12, 3), 3));
});
test('fork parts matter and order matters', () => {
  expect(hash32('a', 1)).not.toBe(hash32(1, 'a'));
  expect(take(createRng(7).fork(1, 2), 3)).not.toEqual(take(createRng(7).fork(2, 1), 3));
});
test('int is inclusive and in range', () => { /* 10,000 draws of int(2,4): only 2,3,4, each seen */ });
test('roughly even', () => { /* 100,000 next(): mean within 0.01 of 0.5 */ });
test('pick on an empty list throws', () => { expect(() => createRng(1).pick([])).toThrow(); });
```
- [ ] **Step 2:** Run `npx vitest run tests/unit/core/rng.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement with a 32-bit generator (mulberry32 or sfc32) and an integer mix for `hash32` (strings hashed by char code). `fork` seeds from `hash32(seed, ...parts)`.
- [ ] **Step 4:** Run the test. Expected: PASS. Run `npm run check`.
- [ ] **Step 5:** Commit: "Seeded random numbers".

### Task 3: The save

**Files:**
- Create: `src/sim/save/shape.ts`, `src/sim/save/migrate.ts`, `src/game/saves.ts`
- Test: `tests/unit/sim/save/migrate.test.ts`, `tests/unit/game/saves.test.ts`, fixtures in `tests/unit/sim/save/fixtures/`

**Interfaces:**
- Produces, `shape.ts`: `SAVE_VERSION = 1`; `type Save` (zod schema `SaveSchema`):
```ts
{ version: 1, id: string, name: string, seed: number,
  place: null,                       // step 2 gives this a shape, with a migration
  person: null,                      // the look; step 3
  player: { x: number, z: number, floor: number, building: string | null },
  clock: { day: number, minute: number },   // minute of the game day, 0..1439
  floors: Record<string, unknown>,   // plans of floors already visited, keyed "building:floor"; step 6
  changes: Record<string, unknown>,  // what the player changed in the world; later parts
  playedSeconds: number }
```
  `newSave(id: string, name: string, seed: number): Save` (player at 0,0 on floor 0 outside, day 1 minute 480).
- Produces, `migrate.ts`: `type SaveProblem = 'not-a-save' | 'damaged' | 'from-newer-version'`; `parseSave(raw: unknown): Result<Save, SaveProblem>`. Migrations are a list `[{ from: number, run(old: unknown): unknown }]` applied in order until `SAVE_VERSION`. Version 0 is the only old shape for now: the same as version 1 but with no `floors` and no `playedSeconds` (it exists so the migration path is real and tested from day one).
- Produces, `saves.ts`: `openSaves(factory?: IDBFactory): Promise<SaveStore>`, where
```ts
interface SaveStore {
  readonly usable: boolean;                       // false when storage is missing or throws
  list(): Promise<{ id: string; name: string; day: number; playedSeconds: number; savedAt: number }[]>;
  load(id: string): Promise<Result<Save, SaveProblem | 'missing'>>;
  write(save: Save, now: number): Promise<Result<void, 'storage-failed'>>;
  remove(id: string): Promise<void>;
  exportText(id: string): Promise<Result<string, 'missing'>>;   // JSON with a small header {game:'moshi', version}
  importText(text: string, newId: string, now: number): Promise<Result<Save, SaveProblem | 'storage-failed'>>;
}
```
  Database name `moshi`, one object store `saves` keyed by `id`, each record `{ id, savedAt, save }`. `now` is passed in so tests are fixed; `game` supplies `Date.now()`.

- [ ] **Step 1:** Write the failing migration tests:
```ts
test('a new save parses as itself', () => { const s = newSave('a', 'x', 5); expect(parseSave(structuredClone(s))).toEqual(ok(s)); });
test('version 0 is brought up to date', () => {
  const r = parseSave(v0Fixture); expect(r.ok).toBe(true);
  if (r.ok) { expect(r.value.version).toBe(1); expect(r.value.floors).toEqual({}); expect(r.value.playedSeconds).toBe(0); expect(r.value.seed).toBe(v0Fixture.seed); }
});
test('a newer version is refused', () => { expect(parseSave({ ...newSave('a','x',5), version: 99 })).toEqual(err('from-newer-version')); });
test('not a save', () => { for (const raw of [null, 3, 'x', [], {}, { version: 'one' }]) expect(parseSave(raw)).toEqual(err('not-a-save')); });
test('damaged', () => { const s: any = newSave('a','x',5); delete s.player; expect(parseSave(s)).toEqual(err('damaged')); });
test('clock out of range is damaged', () => { const s = newSave('a','x',5); s.clock.minute = 1440; expect(parseSave(s)).toEqual(err('damaged')); });
```
- [ ] **Step 2:** Run them. Expected: FAIL, module not found. Implement `shape.ts` and `migrate.ts`. Run. Expected: PASS.
- [ ] **Step 3:** Write the failing store tests, each with a fresh `new IDBFactory()` from `fake-indexeddb`:
```ts
test('write, list, load', ...);            // list shows name, day, savedAt === now passed in
test('export then import gives an equal save under the new id', ...);
test('import refuses text that is not JSON, JSON that is not a save, a cut-short export, and a newer version; the list is unchanged after each', ...);
test('load of an unknown id is missing', ...);
test('remove then list is empty', ...);
test('a failed write leaves the old copy', async () => {
  // write v1 of a save; then make the next transaction abort (stub the store's put to throw); write returns err('storage-failed'); load still returns the first copy
});
test('storage that throws on open gives usable === false, list() === [], write() === err("storage-failed")', async () => {
  const store = await openSaves({ open() { throw new Error('denied'); } } as unknown as IDBFactory); ...
});
```
- [ ] **Step 4:** Run them. Expected: FAIL. Implement `saves.ts`: one transaction per write so a failure cannot leave half a record; every load goes through `parseSave` and, when a migration ran, writes the migrated save back. Run. Expected: PASS.
- [ ] **Step 5:** Run `npm run check`. Commit: "Versioned saves with export and import".

### Task 4: The stage and the grey scene

**Files:**
- Create: `src/render/stage.ts`, `src/render/greyScene.ts`, `src/render/orbit.ts`, `src/game/shotMode.ts`, `src/game/debug.ts`
- Modify: `src/game/main.ts`, `src/content/strings/zh.ts`
- Test: `tests/unit/render/orbit.test.ts`, `tests/unit/game/shotMode.test.ts`

**Interfaces:**
- Produces, `stage.ts`: `type Quality = 'high' | 'medium' | 'low'`; `createStage(canvas: HTMLCanvasElement, quality: Quality): Result<Stage, 'no-webgl2'>` with `Stage { scene, camera, setQuality(q), resize(), frame(dt: number), start(), stop(), stats(): { fps: number; calls: number; triangles: number } }`. Pixel ratio: high `min(devicePixelRatio, 2)`, medium `1.5` capped by the device's, low `1`. `resize()` runs on `resize`, `orientationchange` and `visibilitychange`.
- Produces, `orbit.ts`: a pure part and a wiring part. Pure: `type Orbit = { yaw: number; pitch: number; distance: number; target: { x: number; z: number } }`; `orbitStep(o: Orbit, input: { turn: number; tilt: number; zoom: number }): Orbit` with limits pitch 15° to 80°, distance 6 m to 900 m, default `{ yaw: 0.6, pitch: 50°, distance: 14.5 }`. Wiring: `attachOrbit(el: HTMLElement, get: () => Orbit, set: (o: Orbit) => void)`: one finger or left mouse drag turns, pinch or wheel zooms, two-finger vertical drag or right mouse drag tilts. Uses Pointer Events; sets `touch-action: none` on the element.
- Produces, `greyScene.ts`: `buildGreyScene(scene: THREE.Scene): void`: a 200 m ground with a 1 m and 10 m grid, a box 0.5 by 1.75 by 0.3 m at the origin (the height of the person), boxes 3, 9 and 30 m tall nearby for scale, one sun and soft sky light. Greys only.
- Produces, `shotMode.ts`: `parseShot(search: string): Shot | null` where `Shot = { yaw: number; pitch: number; distance: number; quality: Quality; ui: boolean }` from `?shot=1&yaw=&pitch=&distance=&quality=&ui=0|1`, with the orbit defaults for anything missing and values clamped to the orbit's limits. In shot mode the stage draws one frame at a fixed time and sets `document.body.dataset.ready = '1'`.
- Produces, `debug.ts`: with `?debug=1` only, `window.__debug = { stats(), orbit(), setOrbit(o) }`.

- [ ] **Step 1:** Write the failing tests:
```ts
// orbit.test.ts
test('limits hold', () => {
  let o = DEFAULT_ORBIT; for (let i = 0; i < 1000; i++) o = orbitStep(o, { turn: 0, tilt: 1, zoom: 1 });
  expect(o.pitch).toBeCloseTo(rad(80)); expect(o.distance).toBe(900);
  for (let i = 0; i < 1000; i++) o = orbitStep(o, { turn: 0, tilt: -1, zoom: -1 });
  expect(o.pitch).toBeCloseTo(rad(15)); expect(o.distance).toBe(6);
});
test('yaw wraps and stays finite', () => { /* 10,000 turns: 0 <= yaw < 2π */ });
test('zoom is proportional', () => { /* the same zoom input changes distance by the same ratio at 10 m and at 500 m */ });
// shotMode.test.ts
test('not a shot', () => { expect(parseShot('?x=1')).toBeNull(); });
test('defaults', () => { expect(parseShot('?shot=1')).toEqual({ yaw: 0.6, pitch: rad(50), distance: 14.5, quality: 'high', ui: true }); });
test('junk and out-of-range values are clamped, never NaN', () => { expect(parseShot('?shot=1&distance=abc&pitch=999&quality=ultra')).toEqual({ yaw: 0.6, pitch: rad(80), distance: 14.5, quality: 'high', ui: true }); });
```
- [ ] **Step 2:** Run. Expected: FAIL. Implement the pure parts. Run. Expected: PASS.
- [ ] **Step 3:** Implement `stage.ts`, `greyScene.ts`, the orbit wiring, and wire them in `main.ts`. If `createStage` returns `no-webgl2`, show `S.noWebgl` full-screen through `ui/notice.ts` (Task 5 creates that file; for now a plain element) and stop.
- [ ] **Step 4:** Look at it: `npm run dev`, open in the pre-installed Chromium through Playwright at 1194 by 834 with touch, take a screenshot (deviceScaleFactor 2), and check by eye that the 1.75 m marker is about a sixth of the screen's height at the default orbit, the grid is crisp, nothing is stretched after resizing the viewport to 834 by 1194. Fix what is wrong.
- [ ] **Step 5:** `npm run check`. Commit: "Stage, grey test scene and touch camera".

### Task 5: The title screen and the installed app

**Files:**
- Create: `src/ui/dom.ts`, `src/ui/notice.ts`, `src/ui/title.ts`, `src/ui/style.css`, `scripts/icons.ts`, `public/icons/*` (made by the script)
- Modify: `src/game/main.ts`, `src/content/strings/zh.ts`, `vite.config.ts`, `package.json` (script `icons`)
- Test: `tests/unit/ui/title.test.ts` (Vitest with `environment: 'happy-dom'` is NOT added; test the pure view-model instead)

**Interfaces:**
- Consumes: `SaveStore` (Task 3), `S` (Task 1), `Stage` (Task 4).
- Produces, `title.ts`: a pure `titleModel(saves: ListedSave[], usable: boolean): TitleModel` where `TitleModel = { canContinue: boolean; newest: string | null; rows: { id: string; line: string }[]; notice: string | null }`, and `showTitle(root: HTMLElement, store: SaveStore, on: { start(save: Save): void }): void` that renders it. `line` is built from `S` (name, 第N天, played time as 小时 and 分钟).
- Produces, `notice.ts`: `notify(text: string): void` (a line that fades after 4 s, respects reduced motion) and `fatal(text: string): void` (full screen, stays).

Screen, in Chinese from `S`: the game's working title 末日; buttons 新游戏, 继续 (only when a save exists; loads the newest), 存档 (the list; each row has 载入, 导出, 删除 with a confirm step built into the page, never `confirm()`); 导入存档 (a file input); a small line with the version and "© OpenStreetMap contributors, Overture Maps Foundation" placeholder for later credits. 新游戏 in this step makes a save named 第N个存档 with a seed from `crypto.getRandomValues` and enters the grey scene with a 返回标题 button; picking a place comes in step 2. 导出 offers the text as a file download and also a 复制 button, because some shells block downloads.

- [ ] **Step 1:** Write the failing tests for `titleModel`:
```ts
test('no saves', () => { expect(titleModel([], true)).toEqual({ canContinue: false, newest: null, rows: [], notice: null }); });
test('newest first, continue points at it', () => { /* two saves with savedAt 10 and 20: rows order [20, 10], newest is the id of 20 */ });
test('storage unusable shows the notice and no continue', () => { const m = titleModel([], false); expect(m.notice).toBe(S.storageOff); expect(m.canContinue).toBe(false); });
test('played time reads in hours and minutes', () => { /* 3,725 s -> the line contains "1小时2分钟" */ });
```
- [ ] **Step 2:** Run. Expected: FAIL. Implement `titleModel`. Run. Expected: PASS.
- [ ] **Step 3:** Implement `dom.ts`, `notice.ts`, `title.ts`, `style.css` (system Chinese font stack; one accent colour; buttons at least 44 points tall; safe-area padding; dark, plain). Wire `main.ts`: open the store, show the title over the running grey scene; when the store is not usable, `titleModel` already carries the notice.
- [ ] **Step 4:** `scripts/icons.ts` draws the icons by code with `pngjs` into `public/icons/` (192, 512, a 180 apple-touch icon, a maskable 512): a dark square with one lit window in a dark tower silhouette. Add `npm run icons`. Run it and look at the 512.
- [ ] **Step 5:** `vite.config.ts`: `vite-plugin-pwa` with `registerType: 'prompt'` (an update is applied at the next start, never mid-play), a manifest (`name` and `short_name` 末日, `lang` zh-CN, `display` standalone, `orientation` any, `background_color` and `theme_color` `#14161a`, the icons), and precache of every built file. Add `<link rel="apple-touch-icon">` and `apple-mobile-web-app-capable` to `index.html`.
- [ ] **Step 6:** `npm run check && npm run build && npm run preview`, open it through Playwright, screenshot the title at 1194 by 834 and 834 by 1194, and look: readable, nothing under the notch area, buttons large enough. Fix what is wrong.
- [ ] **Step 7:** Commit: "Title screen, save list and the installable shell".

### Task 6: Picture tests, the offline test and the deploy file

**Files:**
- Create: `playwright.config.ts`, `tests/pictures/title.spec.ts`, `tests/pictures/grey.spec.ts`, `tests/pictures/offline.spec.ts`, `tests/pictures/storage.spec.ts`, `tests/pictures/kept/*`, `vercel.json`, `docs/NEXT.md`
- Modify: `package.json`, `CLAUDE.md`

**Interfaces:**
- Produces: `npm run pictures` (`npm run build && playwright test --trace off`) and `npm run pictures:update` (the same with `--update-snapshots`). Playwright serves `dist` with `vite preview` on a fixed port, viewport 1194 by 834, `deviceScaleFactor` 1 for kept pictures, touch on, `reducedMotion: 'reduce'`, kept pictures in `tests/pictures/kept/`, comparison threshold `maxDiffPixelRatio: 0.01`.

- [ ] **Step 1:** Write the specs:
  - `grey.spec.ts`: open `/?shot=1&ui=0`, wait for `body[data-ready="1"]`, compare with the kept picture. A second shot at `&distance=120&pitch=70`.
  - `title.spec.ts`: fresh context, open `/`, compare the title with no saves; tap 新游戏, tap 返回标题, expect 继续 to be visible and one row in 存档.
  - `offline.spec.ts`: open `/`, wait for the service worker to be active, `context.setOffline(true)`, reload, expect the title to be visible; assert no request left the page while offline other than to the same origin from cache (collect `requestfailed` events: none).
  - `storage.spec.ts`: with `indexedDB.open` replaced by a function that throws (an init script), the title shows `S.storageOff` and 新游戏 still enters the grey scene. With `HTMLCanvasElement.prototype.getContext` returning null, the page shows `S.noWebgl`.
  - In `grey.spec.ts`: set the viewport to 834 by 1194 after load and assert the canvas's drawing size equals the viewport times the pixel ratio (Review Focus 5).
- [ ] **Step 2:** Run `npm run pictures:update`, look at every kept picture, then `npm run pictures`. Expected: PASS twice in a row.
- [ ] **Step 3:** `vercel.json` at the root: framework `vite`; `Cache-Control: no-cache` for `/`, `/index.html`, `/sw.js`, `/manifest.webmanifest`; `public, max-age=31536000, immutable` for `/assets/(.*)`.
- [ ] **Step 4:** Update `CLAUDE.md`: a Commands section (`dev`, `build`, `check`, `test`, `pictures`, `pictures:update`, `icons`, the `?shot=1` and `?debug=1` addresses), the layers rule, and under "Where things stand" that step 1 is built. Write `docs/NEXT.md`: step 1 done; step 2 (the place file) is next and needs a plan from the main session; for the main session: point Vercel at the repository root and at `main`.
- [ ] **Step 5:** Run everything once more: `npm run check && npm test && npm run pictures`. Expected: all pass. Commit: "Picture tests, offline test, deploy settings and docs". Push the branch.
- [ ] **Step 6:** Final message to the main session: what works, the commands' results, anything not verified (Safari and a real iPad cannot be checked from the cloud; say so), and the branch and commit.
