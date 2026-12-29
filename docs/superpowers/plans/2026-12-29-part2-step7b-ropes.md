# Part 2, step 7b: ropes, ladders and windows. Implementation Plan

**Goal:** The owner climbs. A window is opened or broken and climbed through; a ladder is carried, set against a wall and climbed to a window, a balcony or a low roof; a rope is tied and let down from a window or a balcony and climbed down and up; a low wall or fence is climbed over.

**Spec:** the row for step 7b in section 15 of `docs/superpowers/specs/2026-12-26-part2-survival-design.md`; section 7 (ways in); the paragraph on powers that move a person in the whole-game design: **build this so that a person can be somewhere that is no floor** (on a wall, on a rope, in the air between), because jumps, walls and flight of part 4 will use the same thing. Read `CLAUDE.md` first, then `docs/NEXT.md`.

**Branch:** `claude/part2-step7b-ropes`, from `main`. Another session builds vehicles at the same time on `claude/part2-step7-driven` (streets, cars, trains, `src/sim/city/cars.ts`, the save's version 14). Keep to walls, windows, balconies and the person's climbing; merge `main` in before the last task. **Both steps change the save**: take version 14 if `main` is still at 13 when you merge, else 15, and say which.

## What is there

- A wall is one piece of mesh whose windows follow a rule (`spotOn` in `facades.ts`, `src/content/windows.ts` says where each wall's picture has its panes); balconies are known by the home (`outworks.ts`, `facadeOf`); inside, panes are in the plan.
- `Accidents` gives cuts by glass, and a window that is climbed asks `step` with `pane` (see "What step 5 finds" in `docs/NEXT.md`); falls give sprains.
- Rope and ladder are things already (`rope`, `ladder` in `src/content/things/tools.ts`). `thingsRule` 1 is fixed.
- Walking has levels and floors; `route.ts` joins floors, stairs and doors. Step 5 has the menu before a lock (`locksmith.ts`) and locks on doors.

## Constraints

- Everything in `CLAUDE.md` holds. Rules pure and seeded in `sim`; numbers in `src/content/climbing.ts`.
- No door of a save moves; a window is no door of the doors rule. Which windows open, are locked or barred is a rule of its own with a version, from the story of the home like locks; what the player opened or broke, and ladders and ropes that are set, are kept in the save.
- No change to `thingsRule`, `SPREAD_RULE`, or how a place is made. Old saves get all of it if that can be done without changing what they hold.
- The turned do not climb ropes or ladders and do not come through a window above the ground; through a broken window on the ground floor they do, slowly.
- The look is approved: match it. iPad first.

## Tasks

1. **Measure and decide.** How many ground-floor windows, balconies within a ladder's reach and low roofs each landmark has; how often homes hold a rope or a ladder under rule 1 (`scripts/rare.ts`); write it into `docs/NEXT.md`.
2. **Somewhere that is no floor.** A way for a `Spot` to say that somebody is on a climb (which, and how far along), saved like that; the walker, the camera, the crowd's senses, sleep and the keeper all take it. Keep it general: a climb is a line through the air with a pace and a cost.
3. **Windows.** By rule which pane of a room is a window that opens; open, shut, locked, broken as states with the doors'. From inside it is opened by hand; from outside on the ground floor it is tried, forced (step 5's menu and noise) or broken (loud, glass lies, edges cut unless something is laid over them or gloves are worn). Climbing through takes seconds and breath. Drawn open and broken in the wall's mesh or as a small piece over it, also from the street.
4. **Ladders.** Carried (bulky, both hands), set against a wall where the ground is free; reaches a first-floor window or balcony or a roof up to its length; climbed up and down; can be pulled up after oneself or pushed over. Stays where it stands, in the save.
5. **Ropes.** Tied to a railing, a radiator or heavy furniture near a window or on a balcony; let down by its length (ropes join); climbed down fast and up slowly at a cost of breath by weight carried; wounds to hands or arms make it worse; a fall by luck when exhausted, hurt by height (the tables of `Accidents`). Stays, in the save.
6. **Low walls and fences**: climbed over where they are lower than a person, by the same climb.
7. **Routes.** `route.ts` knows open windows, set ladders and ropes as ways, so a tap sends the person by them when it is the short way, and never by one that would hurt without being asked.
8. **The turned.** As the constraint says; one that follows to a ladder stands below and beats; noise and sight from a wall count.
9. **Screen, drawings, sound, debug.** What a tap on a window, a railing with a rope in the bag, a ladder offers; the person climbing (a few columns more on their sheet, in all views that are seen); sounds in the table; `?debug=1` and `?shot=1` for the gallery.
10. **Finish.** `docs/look/climbing.html` by a gallery script. Merge `main`; `npm run check`, `npm test`, `npm run pictures` in full; budgets; `CLAUDE.md` and `docs/NEXT.md` current, with what the owner should try first.

## Left out

Climbing bare walls and pipes, jumping between roofs, grappling hooks, powers (part 4), barricading windows (part 3).
