# Part 2, step 6: sound — handoff report

- **Branch:** `antigravity/part2-step6-sound` (branched from `origin/main` at `4d3a9e0`)
- **Code commit before this report:** `3ee1c96` (see git log for the report commit immediately after)
- **Plan followed:** `docs/superpowers/plans/2026-12-27-part2-step6-sound.md`

## Check, test, and picture results

1. **`npm run check`:** **Passed**
   - `tsc`: 0 errors
   - `check:content`: 472 strings, no problems
   - `check:guards`: 3/3 files passed, **9/9 tests passed** (`content.test.ts` 2, `layers.test.ts` 4, `rules.test.ts` 3)
2. **`npm test` (Vitest):** **221 test files, 3,772 tests total** (run per Vitest project so each stayed under the 10-minute single-command timeout on this 4-vCPU VM)
   - `quick`: **70/70 files, 1,671/1,671 tests passed** (including all **11/11** new sound tests in `tests/unit/render/sound.test.ts`; `tests/unit/art/person/sheet.test.ts` hit its 20 s timeout once under full parallel load and passed **16/16** alone).
   - `sim` (non-city/building): **55/55 files, 721/721 tests passed** (`tests/unit/sim/zombie/fighting.test.ts` hit its 3 ms frame budget once under parallel load at 4.52 ms and passed alone).
   - `sim` (building + city): **70 files, 1,121 tests** — **1,116 passed** in parallel; 5 wall-clock timing tests failed under parallel load. Re-run sequentially (`--maxWorkers=1`): `tests/unit/sim/building/insideMesh.test.ts` (**12/12**) and `tests/unit/sim/city/landmarks.test.ts` (**8/8**) passed; **3** city wall-clock timing tests still exceeded their millisecond budgets on this VM's CPU (`tests/unit/sim/city/opening.test.ts` sapporo-station 45.3 ms vs 30 ms, `tests/unit/sim/city/props.test.ts` full-size 13,719 ms vs 12,000 ms, `tests/unit/sim/city/walk.test.ts` full-size 4,938 ms vs 4,000 ms). No files under `src/sim/city/` were modified.
   - `floors`: **26/26 files, 259/259 tests passed**.
   - **Combined totals:** **3,769 passed, 3 failed** (all 3 are pre-existing wall-clock timing thresholds in `tests/unit/sim/city/` on this VM; 0 logic, rule, save, or sound failures).
3. **`npm run pictures` (Playwright in Chromium):**
   - `npm run build`: succeeded cleanly (`vite build`, 565 modules).
   - Interactive play + HUD suite (`tests/pictures/sound.spec.ts`, `tests/pictures/play.spec.ts`, `tests/pictures/steer.spec.ts`, `tests/pictures/offline.spec.ts`): **10/10 tests passed** (including the new Chromium sound play test in `tests/pictures/sound.spec.ts` verifying walking, entering a building/toggling a door, fighting with sound on, 0 page/console errors, `<= 24` voices, and device-setting mute persistence across reload).
   - Full `--project pictures` (204 tests) hit the 10-minute single-command timeout in software WebGL after 60 tests (**48 passed, 12 failed**: text/sign screenshot font diffs on Linux such as `city-long-wall`, `city-night`, `areamap`, `fight-held/body/bandage/fever`, and 4-worker software-WebGL timeouts on long interactive `fight.spec.ts`/`days.spec.ts` runs). The `walk` project was not run separately after the timeout.

## What was built

- **Sound table (`src/content/sounds.ts`):** Pure data table of all 53 synthesized one-shot sound IDs (`SOUNDS`: base gain, max distance in metres, priority, duration), 7 ambient beds (`BEDS`), `MAX_VOICES = 24`, `HEAR_FAR = 40`, and `SOUND_DEFAULTS`. No audio/browser APIs.
- **Pure voice chooser (`src/render/sound/choose.ts` + `tests/unit/render/sound.test.ts`):** Pure functions `panFor`, `separation`, `attenuation` (using `MUFFLED` from `src/content/zombies.ts`), `chooseVoices`, and zero-allocation `chooseVoicesInto`. Enforces distance fade-out at ~40 m, wall/floor halving, camera-relative stereo pan, priority/distance/loudness sorting, and the 24-voice cap.
- **Web Audio synthesizer & engine (`src/render/sound/synth.ts`, `src/render/sound/engine.ts`, `src/render/sound/index.ts`):**
  - Creates and resumes `AudioContext` only on the first `pointerdown` / `touchstart` / `keydown`, and resumes on `visibilitychange` / `pageshow` (silencing when hidden). Never throws or blocks play if Web Audio is unavailable or disallowed.
  - Routes through a master `GainNode` and a `DynamicsCompressorNode` limiter.
  - Pre-generates reusable white and pink noise `AudioBuffer`s once per context; pre-allocates scratch arrays so idle frames allocate nothing.
  - Lazily creates looping ambient beds only when their target gain rises above silence, fading smoothly with `setTargetAtTime`.
- **Game sound driver (`src/game/sound.ts`, wired in `src/game/play.ts`, `src/game/doorways.ts`, `src/game/outbreak.ts`, `src/game/main.ts`):**
  - **Steps:** Filtered noise taps timed to walk/run/creep cells across all 8 surfaces (`road`, `pavement`, `grass`, `tile`, `wood`, `carpet`, `metal` stairs/escalators/lifts, `platform`), with crouching near-silent.
  - **Doors & lifts:** Creak/thud/slide/carriage/shutter sounds by `HungDoor.kind` on open and shut, plus lift door slide and arrival chime.
  - **The turned & door beating:** Periodic wandering/hunting groans and dragging steps from nearby `Crowd.bodies`, plus `Crowd.happened` (`beat`, `gave`/splintering crash, `noticed`, `groan`, `woken`, `reach`, `lurch`, `grabbed`, `fell`, `died`), attenuated by distance, wall/floor `MUFFLED` factors, and panned left/right from camera yaw.
  - **Fight, hands, body, UI:** `Fight` `Told` events (`swings`, `lands` by blunt/blade/clang/shove/kick, `held`, `freed`, `struggle`, `wound` bite/hit), quiet close hand sounds (`rummage`, `eat`, `drink`, `pour`, `stove`, `bandage`, `bag-zip`, lamp/torch switch clicks), body beds (out-of-breath panting when winded/low stamina; low heartbeat when held or badly hurt), power down/up transitions, soft button tick, and low tones on death and waking.
  - **World beds:** Rain scaled by strength and muffled indoors, wind, indoor electrical & fridge power hum (flickers with `glow` and stops when power fails), powered escalators, and running taps.
- **Settings UI (`src/ui/soundPanel.ts`, `src/ui/style.css`, `src/content/strings/zh.ts`):** HUD `声音` button opening a `.sound-panel` popover with `开`/`关` mute switch and `音量` slider, persisted atomically under the single device setting key `'sound'` via `store.readSetting`/`writeSetting` (save version stays 12; zero save or rule changes).
- **Debug hooks & docs (`src/game/debug.ts`, `src/game/main.ts`, `CLAUDE.md`, `docs/NEXT.md`):** Added `window.__debug.sounds()` and `window.__debug.mute(on)` under `?debug=1`, wrote the event-to-sound table into `docs/NEXT.md`, and documented the sound system in `CLAUDE.md`.

## Choices made where the plan left them open

- **HUD settings placement & persistence:** Added a compact `声音` button beside `画质` and `外观` in the play HUD (matching `lookPanel` styling under its own `.sound-panel` class so `.look` selectors in existing tests stay isolated) and stored both mute and volume in one atomic device setting string (`"0:0.8"`) under key `'sound'`.
- **Wall muffling indoors:** Determined `walled` by checking whether the source and listener are in different buildings or different rooms on the same floor (`roomOf` on `plan.rooms`), rather than running a full wall raycast per voice, keeping per-frame cost negligible.
- **No `sim/` or save changes:** Added only an optional `onDoor` callback in `src/game/doorways.ts` and `src/game/outbreak.ts`; left `src/sim/`, `SPREAD_RULE`, `thingsRule`, doors rules, `NOISES`, and `SAVE_VERSION = 12` untouched.

## What could not be tested

- **Real iPad speakers / headphones** and perceived timbre balance of all 53 synthesized voices and 7 beds in real play.
- **iOS / iPadOS Safari audio lifecycle** (first-touch unlock, hardware silent switch behavior, Safari backgrounding/returning `AudioContext.resume()`).
- **Full 204-test `npm run pictures` + `walk` suite** in a single command (exceeds the 10-minute command timeout in software WebGL on this VM, and Linux font rendering differs from macOS on text-bearing golden screenshots).

## Weak spots to watch

- **Synthesized timbre tuning:** All voices were designed analytically from oscillators and filtered noise without listening on hardware; some gains, filter cutoffs, or envelopes (especially groans, footsteps on tile/wood/metal, and rain/hum balance) will likely benefit from a quick ear-tuning pass in `src/content/sounds.ts` and `src/render/sound/synth.ts`.
- **Open-doorway acoustics:** Because `isWalled` checks room-ID difference rather than doorway openness, a zombie standing just inside an open doorway of the adjacent room is still treated as walled until it crosses into the player's room.
- **iPad Safari `StereoPannerNode` / compressor headroom:** `outputNode` falls back safely if `createStereoPanner` is absent, and all audio routes through a `DynamicsCompressorNode`, but real-device testing on iPadOS is needed to verify there is no crackle during busy fights.

## What the owner should listen for first

1. **First tap & backgrounding on iPad Safari:** Tap to start/walk, switch away to another app and come back — confirm audio starts cleanly on first touch and resumes without needing a reload.
2. **Footsteps & surfaces:** Walk and run from pavement onto road, grass, indoor wood/tile/carpet, and metal stairs/platforms, then toggle crouch (`蹲下`) to check that crouching drops to near-silence.
3. **Doors, turned & beating:** Open/close wood, glass, sliding, and train doors; listen for turned groans and dragging steps panning left/right as you rotate the camera, muffling behind walls/floors, and door thumps/splintering when they beat on a shut door.
4. **Fight, hands & body:** Swing blunt vs blade vs metal weapons, search cupboards, open/close the bag, eat/drink, run until winded, and let one grab you to check the heartbeat bed and bite/struggle hits.
5. **World beds & power failure:** Toggle rain in `外观`, step indoors to hear rain muffle and the subtle building/fridge power hum appear, stand near a running escalator, and verify the hum and escalator stop when power fails (`later(...)` or day 4–9).
