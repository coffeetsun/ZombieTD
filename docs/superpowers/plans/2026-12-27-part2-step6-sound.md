# Part 2, step 6: sound. Implementation Plan

**Goal:** The game is heard. Steps by the surface underfoot, doors, searching, blows and falls, the turned by distance and direction, rain, the hum of power that one day stops. All of it made by code; no music, no recorded files.

**Spec:** `docs/superpowers/specs/2026-12-26-part2-survival-design.md`, section 11 (last point) and section 3 (how far noises carry). Read `CLAUDE.md` and `docs/NEXT.md` first.

**Who builds it:** one agent outside the main session (the owner's Antigravity), on the branch `antigravity/part2-step6-sound`, from `main`. Commit and push after every task. Never push to `main`, never deploy, no pull request. The main session checks and merges.

## Constraints

- Everything in `CLAUDE.md` holds: seven layers that import leftward, no Chinese outside the string tables, rules with no browser APIs. **Sound is drawing, not rule**: it lives in a new `src/render/sound/` (Web Audio) and is driven from `src/game/`. `core`, `content` and `sim` get no audio code. What a sound is (which events, how loud, how far) is a table in `src/content/sounds.ts`.
- **Change no rule, no table that saves depend on, and not the save's shape** (version 12 stays). Do not touch `SPREAD_RULE`, `thingsRule`, doors rules, `NOISES`. If a sound needs an event that is not told yet, add the telling (a name in `happened`, `Told` or `News`) and nothing else.
- **No audio files and no new dependencies.** Every sound is synthesised: noise through filters, short envelopes, a few oscillators. Original work only.
- **iPad Safari first.** Audio starts only after a touch: make and resume the `AudioContext` on the first tap or key, and again when the page comes back. No sound may ever throw or block play when audio is not allowed.
- **Cheap.** At most 24 voices at once, the nearest and loudest first; nothing allocated per frame in the game loop; under 0.5 ms of script a frame at rest.
- Tests never reach the network and need no sound card: the choosing of what sounds (which voice, how loud, where) is a pure function with unit tests; the Web Audio part is thin.

## What is heard

| What | From where | How |
|---|---|---|
| Steps of the person | pace and what is underfoot (road, pavement, grass, tile, wood, carpet, metal stairs, platform); crouching is nearly silent | filtered noise taps, in time with the walk cells |
| Doors | `happened` and `passing.ts`: opened, pushed shut, sliding, a train's doors, a lift | short creak or thud by the door's kind |
| The turned | `Crowd.bodies` near the person: a low groan now and then while wandering, louder when hunting, steps dragging | by distance (gone at about 40 m, halved by a wall or a floor as `MUFFLED` says) and panned left and right by where they are from the camera |
| Beating on a door | `happened` `beat`, `crash` | thumps; splintering when it gives |
| A fight | `Told` of `Fight`: swing, a blow that lands by blunt or blade, shove, kick, fall, held, struggle, bite | short hits; nothing gory |
| Hands | searching (rummage), eating, drinking, pouring, a stove, a bandage, a zip of a bag | quiet, close |
| The body | out of breath after running; a heartbeat when held or badly hurt | low |
| The world | rain by its strength, wind, the hum of power in buildings and of fridges that stops when power fails, escalators running, a tap | beds that fade in and out |
| The screen | a soft tick for buttons, a low tone on death and on waking | few |

The loudness meter already on screen and what the turned hear stay as they are: sound that the player hears is for the player only.

## Tasks

1. **Look first.** `npm install`, `npm run check`, `npm test` (about 8 minutes; timing tests in `tests/unit/sim/city` can fail under load and pass alone). List every event that is told today (`happened` in `src/sim/zombie/crowd.ts`, `Told` in `src/sim/fight/fight.ts`, `News` in `src/game/living.ts`, doors in `src/sim/building/passing.ts`) and write the table of event to sound into `docs/NEXT.md`.
2. **The engine** in `src/render/sound/`: context made on first touch, a master gain, a limiter, voices with distance and pan, beds. A pure `chooseVoices` with tests. A switch and a volume in the settings there are (strings in 简体 Chinese in the string tables), kept in the device's settings and not in the save.
3. **Steps and doors.**
4. **The turned and beating**, by distance, walls and direction.
5. **The fight, hands and the body.**
6. **The world**: rain, wind, power's hum and its stopping, escalators.
7. **Finish.** `?debug=1` gets `sounds()` (what is playing) and `mute(on)`. A play test in Chromium that walks, opens a door and fights with sound on and finds no error and under 24 voices. `npm run check`, `npm test`, `npm run pictures` pass. `CLAUDE.md` and `docs/NEXT.md` brought up to date.

## The report

Write `docs/handoff/sound-report.md` and push: branch and commit, the three results with exact counts, what was built, what could not be tested (a real iPad's speaker, Safari's rules for audio), the weak spots, and what the owner should listen for first.
