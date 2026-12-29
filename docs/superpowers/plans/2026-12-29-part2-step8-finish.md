# Part 2, step 8: the finish

The last step of part 2 (design, section 15): "balance over the first two weeks, Medium inside its budget, a long played test". After it somebody can play part 2 as a whole.

Steps 1 to 7b are on `main` (`583fcec`), save version 16. Nothing new is designed here. This step measures the whole, turns numbers, reads step 7 a second time, and mends the roughest edges that the steps left.

## What must hold

- **No rule that saves have seen changes**: `thingsRule` 1 and its tables, `SPREAD_RULE` 1 and 2, the doors rules, `VEHICLES_RULE` 1, power and water (`src/content/utilities.ts`), the storeys, the ways of making a place. Their tests hold recorded prints; none of those prints is made again.
- **Turned by tables, never by guess.** Every number that is changed is changed because a table of a script says so, and the table before and after goes into `docs/NEXT.md`.
- **What may be turned**: `src/content/body.ts`, `wounds.ts`, `treating.ts`, `weapons.ts`, `zombies.ts`, `guards.ts`, `gear.ts`, `holds.ts`, the times and odds of `locks.ts` (never which door is found locked), `vehicles.ts` (never how a vehicle is found), `climbing.ts`, `sounds.ts`, `keeping.ts` only where no save can tell.
- **The look stays.** The owner approved it; nothing is restyled.
- **Pacing is slow**, and it is a 爽文 with some struggle: somebody careful lives; somebody careless can die in the first days; nobody is safe by day 14 without work.
- The save stays version 16 unless a task needs a field. Then 17, a migration, a fixture of 16.
- No test is loosened to pass. A limit that is changed on purpose is named in the report.

## Tasks

### 1. Somebody who lives two weeks, with no screen

`routine.ts` lives days by the body alone. Build beside it one survivor who plays the rules: `tests/helpers/` and `scripts/weeks.ts [landmarks] [how many] [days] [who]`.

- They start where a new game starts, at eight on the first morning, and do what a plan says: search the home, eat and drink from what was found, sleep closed, go out for what runs low, fight or run by the odds, treat wounds, take a bicycle or a car when far.
- Three kinds of player (`who`): **careful** (crouches, avoids, sleeps closed, treats at once), **plain** (walks, fights one, runs from three), **careless** (runs, fights all, sleeps anywhere, drives everywhere).
- It uses the real parts: `Crowd`, `Fight`, `passed`, `Moves`, the contents rule, the routes. Where the walking of every stride is too slow for two weeks, the way is costed by the route's length and what stands along it; say in the script's head what is real and what is costed.
- It prints, for each landmark and kind of player over many seeds: who lives to day 3, 7 and 14, what they died of and when, days of food and water found within 100, 300 and 800 m, wounds had and treated, how often a night was broken, kilometres on foot and on wheels.

No number is changed in this task.

### 2. Balance of the first two weeks

Read the table of task 1 and turn the numbers until it says this, on at least Marina Bay, Shibuya, Levittown, Toa Payoh or Jurong East, and one place with hardly any map:

- **Careful**: about nine in ten live to day 14. Those who die, die of something that they could have seen coming.
- **Plain**: about half to two thirds live to day 14.
- **Careless**: most are dead within three days.
- **Food and water**: a home feeds its people for some days, never for two weeks; by the day water fails (it is within two weeks, by the seed) somebody careful has had reason to go out at least three times. Nobody starves in week one with shops in reach.
- **A bite** is frightening and not a sentence: by the tables of step 4 and 5, with what a pharmacy holds.
- **A car** is worth its noise only for a long way or a heavy load; a bicycle is the quiet choice.
- **A gun** ends one bad moment and begins the next.

Where a fixed table stands in the way (what homes hold), turn the other side (what a body needs, how long things keep cold where no save can tell). Where nothing free can mend it, write it down for the owner with the number and a proposal: do not make a new rule's version in this step.

### 3. A second reading of step 7

Step 7 had no reviewer. Read it as one who did not write it, for bugs and not for style: `src/sim/vehicle/` (`fleet.ts`, `ground.ts`, `drive.ts`, `crash.ts`, `about.ts`, `railway.ts`, `found.ts`, `wheels.ts`), `src/game/motoring.ts`, `rails.ts`, `src/render/vehicles.ts`, the save of version 16 and its migration.

Look hardest at: the walk map that is lent and copied (a square lifted and never put back, a car put down on somebody, on a ladder's foot, in a doorway, half on a deck); a train that carries people, the dead and things, and is saved half way; a car left on a ramp or in a gate; getting out where there is no room; a save made in a moving car and loaded; what the crowd does to somebody who sleeps in a car; time hurried while driving; 3,000 moves by chance with a boot in them; whoever dies in a car and goes back to the morning.

Write what was found into `docs/review/step7.md`, the most serious first, each with a test that fails. Mend all that are wrong for the player or for a save. Do the same, shorter, for where steps 7 and 7b meet (ladders and ropes in roads, a car under a window, a roof and a vehicle).

### 4. Medium inside its budget, everywhere

`node scripts/budget.ts` on every landmark at all three levels, and with `turned`, `night`, `stations` and `driving`. Everything inside, at Medium with room to spare as step 9 of part 1 left it.

- Known over: script time of a drive through Marina Bay while insides along the way are made (5.1 ms against 4). Insides near a car at speed can be asked for later or made in smaller steps.
- The two pictures with a flicker at the foot of an escalator (step 7b's report): find the cause and mend it.
- Memory: textures and meshes after an hour's play across a whole place must not grow without end. Measure it in task 5.

### 5. A long played test

In Chromium, by `?debug=1`, one spec of the project `walk` (it may take some minutes; keep it out of the quick ones):

- A new game in a recorded landmark is played for three days of the game with all of it: search, carry, eat, cook, sleep, wake, a fight won and one fled, a wound treated, a lock picked and one forced, a window, a ladder, a rope, a bicycle, a car driven and crashed, a train, time hurried, a death and the morning again.
- At the end: no error on the console, no frame over the budget's worst, memory within a limit that the first hour sets, the save small enough (say what it weighs and what of), and the save exported, imported and played on with the same things in the same places.
- **Every old save still opens and plays**: each fixture of an older version (8 to 15) is loaded, stepped into, walked, and written again.
- The offline app: the built game is installed, taken off the network, and a kept game goes on.

### 6. The roughest edges

In this order; stop where the time is better spent on tasks 1 to 5, and say where.

1. **Somebody is seen in the seat** of a car and on a train's cab seat, and a car that was crashed looks crashed (dents and a broken lamp by `damage`, in the model's own colours; no new texture layers if the budget does not have them).
2. **Going through a window has a drawing** (one more cell of the climbing sheet), and ladders and ropes are not drawn through ledges and canopies below them: set them clear, or let the piece open around them.
3. **Rounds come out of a gun again** (`moves.unload`), so that two pistols make one full one.
4. **Small street things give way to a car**: bins, cones, signs and light barriers fall and stay fallen (kept in the save as a change, like a car that moved); posts, trees and cars still stop it.
5. **Escalators that stand open in hotels and towers** (task 6 of part A of `2026-12-27-mending-after-step4.md`): only if it fits as that plan says, for new games, with a rule's version for floors that were visited. Otherwise leave it and say so.

Not in this step: shooting from or through a window, bows, trains below ground, cars in basements that were furniture, portraits in the game.

### 7. Part 2 on one page, and the owner's list

- `docs/look/part2.html` by a script `scripts/part2-gallery.ts`, as `part1.html` is: one page that walks through a first fortnight in pictures, a few of each step, with the tables of task 1 before and after.
- In `docs/NEXT.md`, **one short list for the owner at the top of the lists**: the ten things to try first on the iPad for all of part 2, in the order of a first game, each with what to say if it feels wrong and which table turns it. The long lists stay below it.
- `CLAUDE.md`: where things stand, new scripts in the table, anything a fresh session must know. `docs/NEXT.md`: numbers, what was turned and why, what is left.

## At the end

`npm run check`, the whole of `npm test`, `npm run pictures`. Look at every kept picture that changed. Report to the main session: what each task found and changed, the table of who lives before and after, what the second reading found, what is over any budget, which checks ran on which commit, what was not tested, what is left and why, and what the owner should try first. No deploy, no pull request.
