# 末日 (working title)

A lone-survivor sandbox in the browser: the end of the world comes to a real place the player picks, and they 苟 through it with a 系统 on their side. A 3D city built from real map data, pixel people, every building enterable. The owner plays on an iPad. The repository is named `ZombieTD` from before the idea moved away from tower defence.

## Where things stand

Part 1, steps 1 and 2 are built: an installable offline app with versioned saves; and a new game that searches for any place, downloads 800 m around a pin once, and keeps it as a **place file** in the save. The place is shown as a flat map. Behind it is still the grey test scene; the 3D city is step 3. `docs/NEXT.md` says what comes next. The whole-game design and the part 1 design are approved; part 1's steps are being planned one at a time. The game's code lives on `main`; step branches start from it and are merged back by the main session. The live build is at zombietd.vercel.app (the main session deploys it by hand). A throwaway test from before lives on the branch `claude/spike-place`. Start here:

- `docs/superpowers/specs/2026-12-24-game-design.md`: the whole game. Read it before any work.
- `docs/superpowers/specs/2026-12-24-part1-place-design.md`: part 1, the place. Its section 12 is the order of steps.
- `docs/mockups/camera-views.html`: the three camera views the owner chose from (they chose C).
- Designs go in `docs/superpowers/specs/`, plans in `docs/superpowers/plans/`.

## Commands

Node 22. `npm install` first.

| Command | What it does |
|---|---|
| `npm run dev` | the game while working on it |
| `npm run build`, `npm run preview` | the built game in `dist/`, and serving it |
| `npm run check` | types, string tables, and the guards (layers, pure rules, no Chinese outside the tables) |
| `npm test` | every Vitest test, guards included |
| `npm run pictures` | builds, then compares the kept pictures and runs the offline and storage tests in Chromium |
| `npm run pictures:update` | makes the kept pictures again. Look at each one before committing it |
| `npm run record -- <name> <lat> <lon> [radius]` | records a public landmark's raw map features into `tests/places/`. Never a home |
| `npm run icons` | draws the app icons into `public/icons/` |

Addresses for looking: `?shot=1&yaw=&pitch=&distance=&quality=high|medium|low&ui=0|1` draws one still frame (angles in degrees, distance in metres) and sets `data-ready="1"` on the body. `?debug=1` adds `window.__debug` with `stats()`, `orbit()` and `setOrbit()`.

## Layers

`src/` has seven layers that import only leftward: `core` (maths, seed), `content` (tables and strings), `sim` (rules and the save's shape), `art`, `render` (three.js), `ui`, `game` (the entry, storage). Imports name the `.ts` file. `core` and `sim` use no browser APIs, clock or `Math.random`. Tests in `tests/guards/` hold all of this.

**Everything reads the place file, never the map's tiles.** The way in is one direction: `src/game/fetch/` reads tiles into `RawFeatures` (`src/sim/place/raw.ts`), `makePlace` (`src/sim/place/make.ts`, pure, seeded) turns those into a `PlaceFile` (`src/sim/place/shape.ts`), and the save keeps it. A place already in a save is never made again. What the map's words mean to the game is in `src/content/overtureKinds.ts`. Picture tests never reach the network: `tests/pictures/map.ts` answers from the recorded landmarks.

A change to the save's shape means: raise `SAVE_VERSION` in `src/sim/save/shape.ts`, add a migration in `migrate.ts`, and keep a fixture of the old shape.

## Rules that do not bend

- **Original work only.** Project Zomboid and the 末日 web novels say what kind of game this is. Copy nothing of theirs: names, characters, story, maps, art, music, interface layouts, exact rules.
- **The player controls one person, always.** Defences, gadgets and recruits are placed, bought or given orders.
- **Every building can be entered.** No painted doors.
- **True scale.** The person is 1.75 m beside real buildings; doors, furniture and cars are real size.
- **Everyone looks different.** The player makes their own person; survivors and zombies each get their own look. Nobody else gets the player's look. Women get about three times as many portrait looks as men; the split of people stays even. Drawn anime-style portraits are wanted and not designed yet (whole-game design, section 6a).
- **Rules apart from drawing.** What decides what happens runs with no screen and no browser APIs, from a seed, with no `Math.random()`.
- **Content is data, words are in string tables.** The game is in 简体 Chinese; code and docs are in English.
- **iPad first** (the owner's has an M5 chip). Touch works for everything.
- **The player's chosen place stays on their device.** Never in this repository, which is public.
- **Dark topics are part of the world and are not avoided**, within the lines in section 10 of the design: the player cannot rape; sexual violence is told, never shown, and only involves adults.
- **Pacing is slow** (section 9 of the design). Do not bring powers or monsters forward.
- **Saves are versioned**, with a migration for every change of shape.

## Working with the owner

- Plain, short wording. They write English with Chinese for the world's own terms.
- They are the "lazy decision maker": work out the logic yourself, show it briefly, and ask only for decisions. Offer choices with your pick.
- They judge by looking. Show pictures or a link, not descriptions.
- Ask about what they want, decide how to build it yourself and say what you decided.
- The game is for the owner alone. There is no public release.

## Sessions and models

- **The main session is the command centre.** It designs, plans, keeps these documents current, and starts other sessions. It does not build steps.
- **Every other session runs on Opus 5.6 (the owner asked, 24 Dec 2026).**
- **Never start a session without the owner's yes.** Say what it is for and ask, each time.
- One session per step of a plan. At the end, say what is finished and what the next session is for.
- Keep this file and the docs current, so a fresh session needs no retelling.
