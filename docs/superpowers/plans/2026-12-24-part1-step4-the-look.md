# Part 1, step 4: the look outside. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The street looks good up close. Walls, roofs, roads and ground carry pixel-art surfaces that match the pixel person; streets have kerbs, lamps, trees, parked cars and signs; the sun moves, night falls with lit windows, and there are four weathers. **This is the owner's checkpoint: they approve or reject the look before anything else is built on it.** They said of the throwaway test: "everything looks scuff af".

**Architecture:** Surfaces are small tiles drawn by code (`art/surfaces`, pure pixels) and uploaded as one array texture; mesh data gains UVs, a tile number and a per-building tint. Street furniture is worked out as pure positions (`sim/city/props.ts`) and drawn with instancing. The clock, the sun and the weather are rules (`sim`); the renderer only reads them.

**Tech Stack:** as steps 1 to 3. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-part1-place-design.md`, section 7 (all of it), section 8 (cutaway), section 3 (the frame-rate goals), section 12 row 4, section 13 (the look as a risk). Read `CLAUDE.md` and `docs/NEXT.md` first. Look at `tests/pictures/kept/` to see the city as it stands, and at `art/portraits/raw/pilot/style.png` on the branch `portraits/pilot` (`git show origin/portraits/pilot:art/portraits/raw/pilot/style.png > /tmp/style.png`) for the mood of the drawn portraits the world must sit beside: muted, slightly desaturated, grim modern-day.

**This is one session, on Opus 5.6, implementing every task itself.** Branch from `main`, work on the branch you were given, push after every task. No pull request, no other sessions, no Vercel. Leave `docs/portraits/` and the top-level `art/` alone.

## The look, decided

- **Pixel art on real 3D shapes.** Never plain flat-colour boxes, never smooth 3D with pixel people pasted on.
- **One pixel density: 32 texels a metre** on everything near the player (the person is 41 a metre; close enough to read as one world, half the memory). Nearest-neighbour up close, mipmaps far away so nothing shimmers. No texture is ever stretched to fit: tiles repeat in true metres.
- **One palette** of at most 64 colours (`src/content/palette.ts`), shared by surfaces and props, chosen to sit with the person's clothes and skin. Muted and a little cold; the warm colours are saved for lit windows, signs and lamps so that night reads at a glance.
- **Every tile has pixel-level detail a person would notice**: window frames, sills, air-conditioner boxes, stains under sills, cracks in asphalt, drain covers, worn lane paint. One-pixel darker edges where surfaces meet. No gradients, no noise that is only noise.
- **Variety by rule, not by repetition**: several wall styles for each kind of building, a tint for each building from the seed, and odd details (a closed shutter, a broken window, laundry) placed from the seed on a few tiles in a hundred.
- **The city is not yet ruined.** This is the day before: clean enough to be lived in. Wear, not wreckage. Parts 2 and later add the end of the world.

## Global Constraints

- Everything in `CLAUDE.md` under "Rules that do not bend", "Layers" and "Commands" holds. `sim` and the pixel makers in `art` stay pure: same input, same output, no browser APIs.
- True scale. A car is 4.4 by 1.8 by 1.5 m, a lamp post 8 m, a door 0.9 by 2.1 m, a kerb 0.15 m, a storey as the place file says.
- Budget at High on the M5 iPad: under 400,000 triangles and 150 draw calls in view, script under 4 ms a frame, texture memory under 64 MB. Medium inside half the triangles and calls.
- Weather and the hour change only how things look. Nothing in this step changes what the player can do, except that street furniture blocks walking.
- The same place and seed give the same city, down to which windows are lit at a given minute.
- Test places are the four recorded landmarks only. No real shop logos or brand marks: signs show the building's name in plain lettering.
- Saves: the clock is already in the save. If anything else must be kept, raise `SAVE_VERSION` with a migration and a fixture.

## Review Focus

1. Surfaces at grazing angles and far away: a long wall seen along its length, a road to the horizon. No crawling, moiré or blur up close. Picture tests in Task 7 at three distances.
2. A building whose wall is 0.4 m long, 300 m long, or 1.1 storeys high: tiles are cut cleanly at corners and at the roof line, never squeezed. Tests in Task 3.
3. Night: the person, the kerbs and the doors are still readable; the screen is never just black. Picture tests at 23:00 in clear weather and in fog.
4. Street furniture in awkward places: a lamp post inside a building, a car across a junction or half in water, a tree on a carriageway. None may happen; tests in Task 5 walk every prop on every landmark.
5. Coming back from the background after an hour away: the clock moves by the time played, not by the wall clock, and the sky does not jump. Test in Task 1.

---

### Task 1: Clock, sun and weather as rules; the palette

**Files:** Create `src/content/palette.ts`, `src/content/sky.ts`, `src/sim/world/clock.ts`, `src/sim/world/sun.ts`, `src/sim/world/weather.ts`. Tests under `tests/unit/sim/world/`, `tests/unit/content/palette.test.ts`.

**Interfaces:**
- `clock.ts`: `advance(clock: { day: number; minute: number }, realSeconds: number): { day: number; minute: number }` with one game day = 2,400 real seconds (40 minutes), so 0.6 game minutes a real second. `hourOf(clock): number`.
- `sun.ts`: `sunAt(minute: number): { azimuth: number; elevation: number }` (rises 06:00 in the east, highest 12:00 at 60°, sets 18:00; below the horizon at night) and `skyAt(minute, weather): { sun: Colour; sunStrength: number; sky: Colour; ground: Colour; ambient: number; fog: Colour; fogStart: number; fogEnd: number; windowsLit: number /* 0..1 share of windows */; lampsOn: boolean }`, blended from the table in `content/sky.ts` (keys at 0, 5, 6:30, 8, 12, 16:30, 18, 19:30, 22 hours). Night ambient is never under 0.22.
- `weather.ts`: `type Weather = 'clear' | 'overcast' | 'rain' | 'fog'`; `weatherAt(seed: number, day: number, minute: number): Weather`, constant within 3-hour blocks, chosen from the seed with weights clear 5, overcast 3, rain 2, fog 1 (fog only in blocks starting 03:00 and 06:00).
- `palette.ts`: `PALETTE: readonly Colour[]` (at most 64) with named ramps (`concrete`, `brick`, `plaster`, `glass`, `asphalt`, `paint`, `leaf`, `water`, `metal`, `warmLight`...).

- [ ] **Step 1:** Failing tests: 2,400 s is exactly one day; 23:59 rolls to the next day; `advance` by 5 s then 5 s equals by 10 s; the sun's elevation at 06:00 and 18:00 is 0 ± 0.5°, at 12:00 is 60°; `skyAt` is continuous (no channel jumps more than 4% between consecutive minutes over a whole day, in each weather); ambient ≥ 0.22 always; `lampsOn` exactly when elevation < 3°; `weatherAt` is the same for the same seed, day and block, differs across seeds, never fog at noon, and over 1,000 days the shares are within 5 points of the weights; the palette has no duplicates and at most 64 colours.
- [ ] **Step 2:** FAIL, implement, PASS, `npm run check`. Commit, push: "Clock, sun, sky and weather as rules; the palette".

### Task 2: Surface tiles drawn by code

**Files:** Create `src/art/surfaces/tile.ts` (a tiny pixel canvas: rect, line, dither, speckle from an rng), `walls.ts`, `ground.ts`, `roofs.ts`, `index.ts`; `src/content/surfaces.ts` (the list). Tests `tests/unit/art/surfaces/*.test.ts`. A script `scripts/surface-sheet.ts` that writes every tile to one PNG contact sheet for looking.

**Interfaces:**
- A tile is 96 by 96 texels = 3 by 3 m. `drawTile(id: SurfaceId): { size: 96; rgba: Uint8ClampedArray; glow: Uint8ClampedArray /* 0..255: how much this texel lights up at night (windows, signs) */ }`. `SURFACES: readonly SurfaceId[]`; `tileIndex(id): number` is its layer in the array texture.
- Wall tiles are one bay wide and one storey high. Each wall **style** has `ground`, `upper`, `top` (the last storey, with a cornice or parapet line) and `blank` (no windows, for side walls and short pieces). Styles to make, at least: flats ×4 (concrete slab with balconies, tiled, painted render, old shophouse), house ×3, office ×3 (curtain glass, banded windows, stone), shopfront ×4 (glass front, shutter, awning, open stall), mall ×2, hospital ×1, school ×1, industrial ×2 (corrugated, block), hotel ×2, station ×1, public ×2, parking ×1 (open decks), misc ×1. About 30 styles, about 110 tiles.
- Ground tiles: asphalt ×3, asphalt with centre line, with edge line, zebra, pavement slabs ×2, kerb, grass ×2, bare earth, paved square ×2, rail ballast with sleepers, water ×2 (two frames), gravel roof, sheet roof, roof tile ×2 (pitched).
- Every tile must repeat cleanly: its left and right columns, and for ground tiles also top and bottom rows, match their opposite side.

- [ ] **Step 1:** Failing tests: every id draws at 96 by 96; every colour is in the palette; every wall tile's left and right edges tile (column 0 equals what column 96 would be: test by drawing two side by side and checking no vertical seam, defined as the mean colour difference across the join being no larger than across the tile's own middle column pair + 10%); every ground tile tiles both ways; every `upper` wall tile has between 4% and 60% glow texels and every `blank` has 0; no two tiles are pixel-equal; drawing is deterministic.
- [ ] **Step 2:** FAIL, implement, PASS. Run the contact-sheet script and **look at it at 4× size**. Each tile must read as what it is without its label. Redo the ones that do not. Put five of them beside the default person's sprite at the same scale and check they belong together.
- [ ] **Step 3:** `npm run check`. Commit, push: "Surface tiles drawn by code".

### Task 3: Buildings wear their surfaces

**Files:** Create `src/sim/city/facades.ts`, `src/sim/city/roofs.ts`. Modify `src/sim/city/mesh.ts`, `buildings.ts`, `src/render/city/material.ts`, `build.ts`, `cutaway.ts`. Tests under `tests/unit/sim/city/`.

**Interfaces:**
- `MeshData` gains `uvs: Float32Array` (in tiles), `tiles: Uint8Array` (layer per vertex), `tints: Uint8Array` (rgb multiply), `seeds: Float32Array` (one number per building, for lit windows).
- `facades.ts`: `styleOf(b: Building, seed: number): WallStyle` (by kind, from `createRng(seed).fork('style', b.id)`; a building with shops and kind `flats`, `office` or `hotel` uses a shopfront style on its ground storey and its own style above); `tintOf(b, seed): Colour` (within ±8% of white, plus a ramp choice for painted styles).
- Walls are built **bay by bay and storey by storey**: each wall edge is split into whole bays of 3 m centred on the edge, with a `blank` strip of the leftover at each end; an edge under 2 m is all `blank`. Each storey uses its real height from `floors`, mapping one tile to one storey. The top storey uses `top`. Walls under 1.2 storeys tall use `ground` then `top` cut cleanly.
- `roofs.ts`: flat roofs get a parapet 0.6 m high and 0.2 m thick as geometry, and a gravel or sheet tile. A `house` whose outline, simplified at 0.5 m, has 4 to 6 corners and fills at least 80% of its oriented bounding box gets a pitched roof (gable along the long side, ridge 30% of the short side high, eaves overhanging 0.3 m) with roof tiles; any other house keeps a flat roof. Parts with `base` > 0 keep their underside.
- The material: one shader for all buildings, sampling the array texture by layer with nearest filtering and mipmaps, multiplying by tint and light. At night a texel's `glow` shows when `hash(buildingSeed, bay, storey) < windowsLit`, in a warm colour from the palette, per window not per texel.
- Cutaway, fixing what step 3 left: a cut building shows only its lowest metre of wall with a dark top edge and **no cap**, so the person is never hidden under one; buildings are cut only while the camera is within 200 m of the person; a building nearer the camera than the near plane plus 2 m is cut.

- [ ] **Step 1:** Failing tests: a 12 m wall has 4 bays and no blank; a 13 m wall has 4 bays and 0.5 m of blank at each end; a 1.5 m wall is blank; every wall vertex's v is a whole number at storey lines; a 4-storey building's top storey uses the `top` tile and its ground storey a `ground` tile; a `flats` with a shop has a shopfront ground tile; `styleOf` is stable for a seed and varies across 200 buildings of one kind (at least 3 styles seen); a 10 by 8 m rectangular house has a ridge at 2.4 m above the eaves along the 10 m direction and an L-shaped house stays flat; parapet vertices are 0.6 m above the roof; `toCut` returns nothing when the camera is 250 m away; all four landmarks build with no NaN and inside the triangle budget (print the numbers).
- [ ] **Step 2:** FAIL, implement, PASS. **Look** at Shibuya at street level and Levittown at the default view, by day and at 22:00. Fix what reads wrong.
- [ ] **Step 3:** `npm run check && npm test`. Commit, push: "Buildings wear pixel surfaces; pitched roofs; lit windows".

### Task 4: Ground and streets

**Files:** Modify `src/sim/city/ground.ts`, `bridges.ts`, `src/render/city/material.ts`, `build.ts`. Tests `tests/unit/sim/city/ground.test.ts`.

Decisions:
- Street ribbons get UVs in metres (u across, v along) so asphalt and paint run with the road. `main` streets: a centre line and edge lines; `street`: a centre line; `lane` and smaller: none. Lines are tiles, not extra geometry.
- A kerb 0.15 m high is real geometry between carriageway and pavement; pavements use slab tiles.
- Zebra crossings: where a `street` or `main` ends at a `main`, one crossing 3 m wide set back 2 m from the junction, on the joining street. From the rules only, no seed.
- Green, paved squares, rail and bare ground get their tiles in world metres, so the pattern does not swim when the camera moves. Water uses its two frames, swapped every 0.8 s, with a darker 1 m band along the bank.
- Bridges: deck in asphalt, sides with a 1.1 m railing, piers in concrete.
- Rain (Task 6) darkens asphalt and pavement by a `wet` uniform; nothing else.

- [ ] **Step 1:** Failing tests: v along a 100 m street runs 0 to 33.33 tiles ± 0.01; u across an 8 m street runs 0 to 2.67; a `main` gets line tiles and a `lane` does not; kerb tops are at 0.15; a T-junction of a `street` into a `main` gets exactly one crossing, 3 m wide, 2 m back; two crossing `main` streets get none from this rule; all landmarks build inside the budget.
- [ ] **Step 2:** FAIL, implement, PASS, look, fix. Commit, push: "Streets, kerbs, crossings and ground surfaces".

### Task 5: Street furniture

**Files:** Create `src/sim/city/props.ts`, `src/art/props/*.ts` (small models as mesh data with palette colours, pixel-textured where they have faces: car sides, sign faces), `src/render/city/props.ts`, `src/render/city/signs.ts`. Modify `src/sim/city/walk.ts`. Tests `tests/unit/sim/city/props.test.ts`.

**Interfaces:**
- `placeProps(place: PlaceFile, seed: number): Prop[]` with `Prop = { kind: PropKind; x: number; z: number; y: number; turn: number; variant: number; blocks: number /* radius in metres, 0 if it does not block */ }`.
- Kinds and rules, all from the seed and the place, never random at draw time:
  - `lamp`: both sides of `main` every 30 m, one side of `street` every 35 m, at the pavement's outer edge. Blocks 0.15.
  - `tree`: every `tree` point in the place; and in `green` areas one per 60 m² up to 400 a place, at least 2 m from any edge. Three shapes, two sizes. Blocks 0.3.
  - `car`: parked along `street` and `lane`, on the carriageway's edge, facing along the street, one slot per 6 m, each slot filled with chance 0.45 on `street` and 0.25 on `lane`; never within 8 m of a junction or on a bridge. Six body shapes, twelve colours. Blocks as a 4.4 by 1.8 box.
  - `bin`, `bench`, `busStop`, `bicycle`, `hydrant`, `bollard`: on pavements from the seed, sparse (a bus stop every 300 m of `main`). Bins and bollards block.
  - `tank`, `acUnit`, `vent`: on flat roofs of `flats`, `office`, `hotel`, `mall` over 100 m², from the seed.
  - `railing`: along water banks beside streets.
- A prop is dropped if its footprint touches a building's outline, water, a carriageway (cars excepted), another prop, or leaves less than 1.2 m of pavement to walk past.
- `walk.ts` blocks the cells props cover. A person can always get past: after placing, flood-fill the walkable ground and remove any prop that cuts a region of more than 20 m² off from the largest one.
- Drawing: one instanced mesh per prop model, chunked by 200 m like buildings so far ones are dropped by quality. Lamps glow when `lampsOn` (a lit head and a soft pool on the ground as a flat decal, not a real light).
- `signs.ts`: for buildings with a `name` and a shop on the ground storey, a board 0.8 m high above the shopfront on its longest street-facing wall, the name in plain lettering drawn to a small canvas (nearest filtering), background from the palette by the seed. At most 80 signs, the nearest to the person, refreshed as they walk.

- [ ] **Step 1:** Failing tests on every landmark: no prop inside a building, in water, or on a carriageway (cars: within 1.2 m of the carriageway's edge, wholly on it); no two props overlap; no car within 8 m of a junction; lamps on a straight `main` are 30 m ± 1 apart; the walkable ground is still one region (the largest holds over 98% of walkable cells); 2,000 seeded random walks never end inside a prop; the same seed gives the same props and another seed gives different cars; prop counts are printed and the triangle total stays inside the budget.
- [ ] **Step 2:** FAIL, implement, PASS, look (street level on Shibuya and Levittown), fix. Commit, push: "Street furniture, signs, and walking around it".

### Task 6: Light, night and weather on screen

**Files:** Create `src/render/sky.ts`, `src/render/weather.ts`, `src/ui/lookPanel.ts`. Modify `src/game/play.ts`, `src/render/stage.ts`, `src/render/person.ts`, `src/game/shotMode.ts`, `src/content/strings/zh.ts`.

Decisions:
- The play loop advances the save's clock with `advance` by played time only (paused while hidden), and reads `skyAt` and `weatherAt` every frame. The sun's direction, colours, fog, window share and lamps follow.
- The sky is a gradient dome from `skyAt`; a pixel sun and moon; a few stars at night in clear weather; clouds as a slowly scrolling pixel layer in overcast and rain.
- Rain: 1,500 streaks in a 40 m box around the camera (600 at Medium, 0 at Low, where rain is only the wet ground and the fog). Fog: `fogStart` 15 m, `fogEnd` 120 m.
- The person is lit like the world, never darker than 55% so they stay readable, with a faint cool rim at night.
- Shadows at High follow the sun; no shadows while the sun is under 8°.
- **For the owner to judge by looking**, a small 外观 panel in play: 时间 (a slider over the day, and 自动), 天气 (自动 / 晴 / 阴 / 雨 / 雾). These override what is shown without changing the save's clock. Shot mode gains `&hour=<0-24>&weather=<name>`.

- [ ] **Step 1:** Failing tests for what is pure: the loop's clock advance with a hidden-page gap; the panel's override state (自动 returns to the rule); shot-mode parsing of `hour` and `weather` with junk values clamped.
- [ ] **Step 2:** FAIL, implement, PASS. **Look** at one street at 07:00, 12:00, 18:30 and 23:00 in clear weather, then at noon in each weather, then 23:00 in rain. Night must be readable. Fix what is not.
- [ ] **Step 3:** `npm run check && npm test`. Commit, push: "Sky, day and night, weather, and the look panel".

### Task 7: Pictures, numbers, and the gallery for the owner

**Files:** Modify `tests/pictures/city.spec.ts`, kept pictures, `CLAUDE.md`, `docs/NEXT.md`. Create `docs/look/` with a gallery.

- [ ] **Step 1:** Kept pictures (replace step 3's): for Shibuya, Levittown and 札幌駅, the default view at noon; Shibuya at street level along a long wall (grazing), from 120 m, and from 800 m; Levittown at 18:30; Shibuya at 23:00 clear and 23:00 fog; Marina Bay Sands at noon in rain; one with a cut-down building in front of the person showing their whole body. Look at every one.
- [ ] **Step 2:** Measure at High and Medium on Shibuya and on the 6,000-building place, default view and far out: triangles, draw calls, script milliseconds, texture memory. All inside the budget; fix here if not. Put the table in `docs/NEXT.md`.
- [ ] **Step 3:** Make `docs/look/gallery.html`: one self-contained page (pictures inlined as data URLs, at device scale 2, each under 400 KB) with twelve stills that show the look honestly: four hours of the day on one Shibuya street, the four weathers, a suburb, a station, a far view, and one of your own choosing that shows a weak spot. Captions in plain English, one line each. This page is what the owner judges.
- [ ] **Step 4:** Update `CLAUDE.md` (where things stand; the tile, palette and prop rules; the new shot parameters) and `docs/NEXT.md` (step 4 built and **waiting for the owner's verdict on the look**; step 5 is next only after that; known gaps, with what you think looks weakest and why).
- [ ] **Step 5:** `npm run check && npm test && npm run pictures`, all passing. Commit, push. End with a short report: what works, the three commands' results, the measured numbers, where the gallery is, what you think looks weakest, anything not verified (Safari and a real iPad cannot be checked from the cloud), departures from this plan, and the final commit. Then stop.
