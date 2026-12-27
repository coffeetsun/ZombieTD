# Side step: stations that can be boarded, escalators, and a person who turns by the finger. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three things the owner asked for on 27 Dec 2026 after playing.

1. **Every station can be boarded.** Wherever a railway has a station, there are platforms beside its tracks at the height of the tracks, also on viaducts and below ground where the tracks are; there is a way from the street or the station's hall onto every platform; and a train stands at some of them, with doors that the person walks through and seats inside. Nobody drives yet: that comes with the step for cars, and this step leaves what it needs.
2. **Escalators** in malls, stations, department stores and large hotels and offices, beside the stairs and lifts there are. They run while there is power and are stairs without it.
3. **The person on the screen that makes them turns by the finger**, never by themselves, except to show what was just changed (a bag on the back turns the back to the front).

And one check: **stairs, lifts and ways up are looked at again in every kind of building**, in places as new games make them, and whatever is found wrong is mended or named.

**Spec:** the owner's words in `docs/NEXT.md` ("Asked by the owner on 27 Dec 2026"); `docs/superpowers/specs/2026-12-24-part1-place-design.md` for how places and insides are made. Read `CLAUDE.md` and `docs/NEXT.md` first.

**This is one session, on Opus 5.6 at high effort, implementing every task itself.** Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no scheduled tasks, no deploys. Leave `docs/portraits/`, `art/`, `scripts/portraits*` and `vercel.json` alone. Commit messages name no model.

**It runs beside step 4 of part 2** (fighting and wounds, branch `claude/part2-step4-fighting`), which changes `src/sim/fight/`, `src/sim/body/`, `src/sim/zombie/`, `src/game/living.ts`, `play.ts`, the bag screen and the save (version 12). Stay out of those. **This step must not change the save's shape.** If it cannot be done without, stop and say so in the report. Before the last task fetch `main` and merge it in; if step 4 is on it by then, run everything again.

## Global Constraints

- Everything in `CLAUDE.md` holds. Above all: **a place in a save is never made again, no door of a save may move, a floor that was stepped onto is kept.** So:
  - What changes how a place is made is a **fourth way** (`formatVersion` 4) for new games; ways 1 to 3 stay and their recorded prints (`oldCities.test.ts`) hold. Prefer to work platforms out in `src/sim/city/` from what a place file already has, asked for by a version, over putting more into the place file: decide by what task 1 finds and say why.
  - Escalators are a matter of the frame and the rules of insides, which may change for buildings nobody has been in. A kept floor and its kept stairs stay as they are. Raise the version of every rule that changes. If a door must be added it is a new doors rule (5), for new games only.
  - The walk map's `version` is raised when it changes.
- True scale. A platform is some 1.1 m over the rail and 3 m or more wide; a train car is some 20 m by 2.9 m with doors 1.3 m wide; an escalator is 1 m wide at 30 degrees.
- The look is approved: match what is there. New surfaces and models are drawn by code in the palette.
- Budgets as they stand (`scripts/budget.ts`); Medium inside half its budget. A train is one model, instanced.
- Tests never reach the network. Record no new place unless a landmark with a station on a viaduct, one on the ground and one below ground is missing among `tests/places/full/`; then a public station, never a home (`npm run record`).

## Decisions

- **What a station is.** The map gives tracks, some platforms as areas, station buildings, and points that name a station or a stop. Today platforms are made only where the map has an area for one beside a raised track (`platformsOf` in `src/sim/city/structures.ts`). From now on a station has platforms whether the map draws them or not: where a station building or a station's point lies at a railway, platforms of 60 to 200 m are laid along the tracks there, an island between two tracks or one at each side, by what the map shows and otherwise by how far apart the tracks lie. Trams and light rail get low kerbs of 0.3 m in the street.
- **Getting on.** Every platform has at least two ways: stairs, and where the station is large also a lift and an escalator. On the ground: a ramp or steps at the ends and a crossing or a footbridge between platforms. On a viaduct: from the hall of the station under or beside it, through its gates, up; where there is no building, stairs from the pavement. Below ground: the station's floors below (`below.ts`) get the platforms and the tracks in a hall of their own, reached from the concourse. The reach check holds for all of it: **a test walks from the street onto every platform of every landmark.**
- **Trains.** At about half of all platform edges of a place, by the seed and never the same at both sides of a small station, a train stands: two to eight cars by the length of the platform, in one of a few liveries by region (original, no real operator's colours or marks). Its doors stand open at the first morning where the story of the station says people fled, shut elsewhere; a shut one opens by a tap as a sliding door without power does. Inside: seats, poles, straps, a cab at each end with a door. People and the turned are counted in them by the census only if that needs no new `SPREAD_RULE`; otherwise trains are empty and the report says so. Trains are scenery with a walk map of their own, as a floor is; they are not kept in the save.
- **For driving later.** Leave, named and tested: the line a train stands on as a run of track with its length and where it ends in the place (`rails.ts` has the runs), which runs join, and where the buffers or the place's edge are. Nothing moves yet.
- **Escalators.** A pair (up and down) beside the main way of a mall's concourses at each floor, in stations between hall and platforms, in department stores, and in the lobby of large hotels and office towers for the first floor only. They are a stair on the walk map with their own model (steps, balustrades of glass, a handrail), and whoever stands on one that runs is carried at 0.5 m a second, faster if they walk. They ask `Living.power()` as lifts do. They take the place of no stair that a kept building has.
- **The check of stairs and lifts.** A script goes through every building of every landmark as a new game makes it and counts, by kind: floors with no stair, stairs that end, lifts in buildings under four floors and none in those over six, floors that only `fellBack` reaches. What is wrong is mended in rules for unkept buildings; what cannot be is listed in `docs/NEXT.md`.
- **Turning the person.** On the screen that makes them (`src/ui/makePerson.ts`), at new game and behind 外貌: the figure stands still and faces the front; a finger or the mouse drags it around through its eight directions; two small arrows do the same for keys. It walks on the spot as now. It turns by itself only when what was changed would not be seen from where it faces (something on the back, the hair's back), and then by the shortest way.
- **What stays out:** driving trains, bicycles and motorbikes that are ridden (the step for cars), ropes and ladders (a later step of part 2), timetables, tickets that mean anything, anything of step 4.

## Tasks

### Task 1: Look before changing anything

- [ ] `npm run check`, `npm test`, `node scripts/budget.ts`; keep the numbers.
- [ ] For every landmark: how many stations the map names, how many have a platform today, how many of those can be walked onto from the street, and what the map gives at each (`scripts/layers.ts`, `scripts/map-sheet.ts`). Pictures of three stations from above and from the platform. Write the table into `docs/NEXT.md` and decide there whether platforms go into the place file or are worked out in the city.
- [ ] The check of stairs and lifts, as a script and a table.

### Task 2: Platforms and the ways onto them

- [ ] Platforms at every station: on the ground, on viaducts, below ground. On the walk maps, drawn, with their edge line, shelters, benches and signs (the station's name from the map, in its own script as elsewhere).
- [ ] The ways on, and the test that walks onto every platform.

### Task 3: Trains

- [ ] The model and its insides, the liveries, where they stand, their doors. A sheet beside the person with `scripts/furniture-sheet.ts` or one like it.
- [ ] Walking in and through, by tap and by steering. What driving will need, named and tested.

### Task 4: Escalators

- [ ] In the frame and the rules of malls, stations, department stores, hotels and offices; versions raised; kept buildings untouched (a test with a kept mall floor from a fixture).
- [ ] The model, being carried, power.

### Task 5: The person who turns by the finger

- [ ] As decided. A play test in Chromium by touch and by mouse.

### Task 6: Pictures and finishing

- [ ] Merge `main`; run everything again.
- [ ] Picture tests: a platform on a viaduct with a train, one on the ground, one below ground, the inside of a car, escalators in a mall hall with and without power, the screen that makes the person turned by a finger. A walk in the long walk: from the street through the gates, up an escalator, onto a platform, through a train and out at its other end.
- [ ] `docs/look/stations.html`: every landmark's stations before and now, the train, the escalators, the table of stairs and lifts.
- [ ] `CLAUDE.md` and `docs/NEXT.md` brought up to date.
- [ ] `npm run check`, `npm test`, `npm run pictures` pass. A fresh reviewer reads the step; mend what is serious.

## The report at the end

What was built; the numbers (stations and platforms in each landmark, how many can be boarded, what a train and an escalator cost to draw, what the check of stairs found and mended); what only new games have and what old saves get; what could not be tested (Safari, a real iPad, the owner's own place); the weak spots; and what the step for cars finds ready for trains.
