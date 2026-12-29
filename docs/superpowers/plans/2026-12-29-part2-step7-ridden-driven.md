# Part 2, step 7: things ridden and driven. Implementation Plan

**Goal:** The owner rides and drives. Bicycles and motorbikes that stand in the place are taken and ridden; parked cars are opened, started and driven along streets, with fuel, noise and damage, and carry far more than a bag; a train is started and runs along its track.

**Spec:** `docs/superpowers/specs/2026-12-26-part2-survival-design.md`, section 9 and the row for step 7 of section 15; the paragraph on powers that move a person in the whole-game design (nothing may assume that a person always stands on a floor). Read `CLAUDE.md` first, then `docs/NEXT.md`.

**Branch:** `claude/part2-step7-driven`, from `main`. Another session builds ropes, ladders and windows at the same time on `claude/part2-step7b-ropes` (walls, windows, balconies, `src/sim/building/`, the person's drawings of climbing). Keep to streets, vehicles and trains; merge `main` in before the last task.

## What is there

- `carSteps` in `src/sim/city/cars.ts` is the one plan of where cars stand; `lanes.ts` says which way each lane goes, left or right by region; a test holds 2.7 m free in every road; ramps lead into car parks below ground (`ramp.ts`).
- Parked cars and bicycles are street things (`props.ts`), on the walk map from the start; cars are containers already (boot, glove box) and `hasLights` says which shine.
- Car keys, petrol and diesel cans, a car battery, a bicycle pump are things; step 5 gave keys their locks by name (`keys.ts`) and left cars' doors and boots to this step.
- Trains stand (`trains.ts`); `runs.ts` says what a train goes along and what is at its ends; `aheadOf` what lies before it.
- `noise(kind, at)`; the crowd; `Dead`; sound by table (`src/content/sounds.ts`).

## Constraints

- Everything in `CLAUDE.md` holds. How a vehicle moves is a rule in `sim`: pure, seeded, stepped by fixed time so that the same input gives the same drive; every number in `src/content/vehicles.ts`.
- **A place is never made again and street things follow from the seed.** A vehicle that is moved is kept in the save as a change (where it stands, its fuel, damage, what is in it); one that nobody touched follows from the rule as before. The walk map's squares under a car that left are free, and under one that was put down are taken: do it as an overlay like `shutOn`, and never change the map's own squares.
- **The save becomes version 14** with a migration and a fixture of 13.
- No change to `thingsRule` 1, `SPREAD_RULE`, the doors rule or how a place is made. Which cars have fuel, a key in them or near them, a flat battery, follows from the story of where they stand, by a rule of its own with a version.
- iPad first: the thumb-stick steers and a second control gives speed and brake; keys on a computer. The camera follows from further back at speed. Budgets hold at High with a car at speed through the fullest street (measure it).
- Original work only: no real makes, badges or liveries. No child is ever struck.

## Tasks

1. **Measure and decide.** How many cars, bicycles and motorbikes each landmark has and where; how many streets can be driven end to end with the cars that stand in them; write it into `docs/NEXT.md`. Decide the table of vehicles: bicycle, motorbike or scooter (add as street things where the region has them, for new and old games alike only if that changes nothing kept; else for new games, and say so), car, van.
2. **Vehicles as things that are somewhere.** One list of vehicles for a place: those of the rule, and what the save says is different. Taking one from the walk map and putting one down; kept in the save.
3. **Bicycles.** Tap one to take it; ridden faster than running for less breath, nearly silent, no carrying of large things; cannot go up stairs or indoors but can be pushed; a flat tyre by luck and the pump mends it. Drawn with the person on it (the look is approved: match it), all five views.
4. **Cars: getting in.** Doors and boots lock by the story (step 5's menu: key, a pick, a broken window which is loud and leaves glass); the key is in the home or on the one it belonged to, by `keys.ts`. Starting: the key, or wiring it (slow, a practice of its own, may fail). Fuel in the tank by rule; a can fills it; a hose takes it out of another car.
5. **Cars: driving.** A rule for a body with real size and weight on streets: speed, turning circle, braking, kerbs, what it cannot pass. It keeps to what `carSteps` and lanes allow physically, but the owner may drive anywhere a car fits. Hitting things: street furniture, parked cars, walls (damage to the car, hurt to the person by speed, with a seat belt of luck); hitting the turned knocks them down or kills by speed, at a cost to the car. Damage by part in a small table (engine, tyres, glass); wrecked is for good. Ramps into car parks work. Noise by speed (100 m at a drive, as designed), heard by the crowd; lights at night are seen.
6. **Motorbikes and scooters**: between the two; quick, loud, no boot, a fall hurts.
7. **Carrying.** Boot and seats as containers that travel with the car; loading from the bag screen.
8. **A train, kept simple** (the owner, 29 Dec 2026): in the cab of a standing train with power on the line or its own engine, one control starts it; it runs along its run at a set pace to the next station, the buffers or the edge of the place and stops; whoever is aboard rides, doors hold as they do, it is loud and calls. At the edge of the place it stops: leaving is part 7. No junction is chosen, no timetable. If no train of a landmark can move at all by its run, say so.
9. **The turned and vehicles.** They follow the noise, beat on a car that stands with somebody in it, and are in the way; `isHunted`, sleep in a car (closed, but glass), getting out among them.
10. **Screen, sound, debug.** Controls for riding and driving, fuel and damage shown, what a tap on a vehicle offers; sounds in the table (engine by speed, tyres, a crash, a bicycle's chain, a train); `?debug=1` and `?shot=1` get what the gallery needs.
11. **Finish.** `docs/look/driving.html` by a gallery script like the others. Merge `main`; `npm run check`, `npm test`, `npm run pictures` in full; budgets measured; `CLAUDE.md` and `docs/NEXT.md` current, with what the owner should try first and which tables to tune.

## Left out

Leaving the place by car (part 7), mending engines and bodywork beyond a tyre and a battery, trailers, boats, other people driving, traffic on the first morning.
