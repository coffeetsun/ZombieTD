# Part 2, step 3: the outbreak and the zombies. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new game begins on the morning the world ends. People turn, first where crowds are, then street by street over three days. Everyone who lived and worked in the place is accounted for, each with their own look. Zombies stand, wander, hear a noise and go to it, see the person and follow, beat on a closed door. The owner can watch the first morning spread and sneak through it. **Nobody can be hurt yet**: a zombie that reaches the person stops at arm's length. That, and fighting, is step 4.

**Spec:** `docs/superpowers/specs/2026-12-26-part2-survival-design.md`, sections 1, 2, 3, 7 (only what a closed door does), 11, 12, 13 and 14. Read `CLAUDE.md` and `docs/NEXT.md` first.

**Architecture:** As before. Who is where and who turned is a pure, seeded rule in a new `src/sim/outbreak/`, in two grains: a coarse one that keeps counts for every building and stretch of street of the place and moves them by the hour, and a fine one that makes bodies of the counts near the player and moves those by the tick. Senses, noise and states are rules in `src/sim/zombie/`. `render` draws many pixel people at once. `game` drives it. A test can run three days of the outbreak with no screen.

**Tech Stack:** as before. No new dependencies.

**The look is approved.** Zombies are the pixel people of part 1 (`src/art/person/sheet.ts`), changed: match it.

**This is one session, on Opus 5.6 at extra-high effort, implementing every task itself.** Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no scheduled tasks, no deploys. Leave `docs/portraits/`, `art/` and `vercel.json` alone.

**It runs beside steps 1 and 2**, which are being built on other branches at the same time (things, bags and the bag screen; the body, needs, time controls, sleep, power and water). So:

- Stay out of what they build: no things, no bag, no needs, no sleep, no power or water, no time controls. Where this step needs one of them (a noise from searching, the speed-up stopping when the person is noticed, a sleeper being woken, lamps drawing the dead), write a small named hook with a test and say in the report where it is.
- **Before the last task, merge `main` into the branch** (fetch it first): by then step 1, and perhaps step 2, are on it. Both raise the save's version. Take the next free version for this step's changes, put its migration after theirs, and make the fixtures and tests right for that order. Then join the hooks to what is there: the speed-up, waking a sleeper, noise from searching. Run everything again after the merge.
- If `main` has neither when you get there, finish on what there is and say so plainly in the report, with what must be joined later.

## Global Constraints

- Everything in `CLAUDE.md` holds. Rules apart from drawing, from the seed, no `Math.random()`, no clock.
- **Pacing is slow.** Weeks 1 to 2: ordinary, slow zombies. No runners, no 变异体, nothing that climbs or opens doors.
- **No child is ever shown turned or dead, and none can be struck** (design, section 2). Homes with children hold their rooms, toys and bags; the count of the place accounts for them as gone, never as bodies.
- **No living people are seen** in part 2: they have fled, hidden or turned. Do not draw them, not even in the first hour: the game begins as the person steps out into streets already emptying, with the turned among them. Their traces are everywhere.
- **Nobody else gets the player's look.** Everyone has their own, from the seed.
- **Dark topics are not avoided**, within section 10 of the whole-game design. A home that holds a turned family is what it is. Nothing sexual, no gore for its own sake.
- **The save stays small**: counts by building and changes only, never the whole made world. Bodies near the player are kept so that a reload finds them where they were.
- No plan, door, storey, kept floor or place of a save changes. Old saves open on the morning of the outbreak, where the person stands.
- **Budgets (design, section 14):** 60 frames a second at High on the M5 iPad with 150 zombies in view in a street and 40 in a mall hall; 80 at Medium. The rules for bodies near the player take no more than 3 ms of a frame; the coarse rule runs a little each frame and never holds one up. Nobody here has that iPad: measure script time a frame, draw calls and triangles as `scripts/budget.ts` does, state them, and do not claim the frame rate.
- Balance is tables in `content`, never numbers in rules.

## Decisions

- **Who is in the place.** Before anything turns, the rule says who lives and works where at the hour the outbreak begins: households from `household.ts` (the same families the furniture was made for), staff and customers of shops by trade and hour, firms' people in offices, patients and staff in hospitals, pupils and teachers in schools on a school day, travellers in stations, guests in hotels. Buildings nobody has entered have no plan yet, so their people come from the building's kind, size and floors by table, and must agree with what the plan gives once it is made. Thousands in a full place; say the totals for each landmark.
- **The first morning.** At an hour the seed chooses between 8:30 and 10:30 it begins in two to five crowded public places (stations, malls, hospitals first; by the hour schools and offices), chosen by seed and by how many people are there. A new game starts at 8:00, so the owner has a short while of a normal morning with empty-looking streets and then hears and sees it start. An old save opens at that same morning.
- **The coarse rule.** Hour by hour, building by building and street by street: how many living, how many turned, how many gone. It spreads by bites outward along the streets, people flee and most go home, some bitten on the way turn behind their own door. After three days it stands as the design says: public places and their streets the densest, workplaces holding who was at work, homes far safer, about one in six holding someone turned, most behind a closed door. A test runs three days on every landmark and holds these proportions within ranges. It then goes on slowly: by day most stand still indoors or in shade, at night more walk the streets.
- **What the outbreak did to a building** is its story, from the same rule: left in a hurry (door open, things dropped), shut up from inside, holding its turned family, emptied early, a place where many died. Step 5 will read locks from this and step 1's contents may read it later; in this step it decides which doors stand open and what lies about (bags dropped, a chair over, dark stains by table; `src/content/traces.ts` is where such things already are).
- **From counts to bodies.** Within about 120 m of the player a count becomes bodies with a place, a look and a state, the same bodies each time that spot is reached; beyond it bodies fall back into counts. Bodies inside buildings are made for the floors that `src/game/insides.ts` holds and for ground floors near the person; a tower's upper floors stay counts until the person is near them.
- **Their looks.** Each is one of the people who was there: the household's own members at home in what they wore at home, staff in their trade's clothes, by `Look`. Turned: skin paler and greyer, dark at the eyes and mouth, clothes torn or stained, a few with a wound, a stooped stand and a dragging walk drawn as cells of their own in all five views. Every one differs. A sheet for many people must not cost a texture each: pack them, share what can be shared, and say how.
- **Senses (the owner: 6A).** They hear well and see badly. Noise is a number with a reach: walking near silent, running about 15 m, forcing a door 40 m, breaking glass 60 m, a car 100 m, a gunshot 250 m. Walls halve it; rain covers it. They see a moving person at about 25 m by day in the open, 8 m at night or in rain, and not through walls or furniture taller than a person crouching. All of it tables. In this step the noises that exist are walking, running, doors and the zombies' own beating; the rest are in the table for later steps.
- **States.** Still, wandering, drawn (going to where a noise was), hunting (they have seen the person), and beating on a door. Feeding is in the table and unused. A drawn one that finds nothing wanders there; one that hunts and loses the person goes to where it last saw them.
- **Moving.** Slower than the player's walk. They do not run, climb or open doors; stairs slow them greatly. They find their way with the walk maps there are (`path.ts`, `route.ts`), but many at once must not each search: share ways toward one noise or one person (a field over the chart and over a floor's map), and let those far from the person think seldom. They do not stand in each other, and a crowd at a door spreads along the wall.
- **Doors.** A closed door stops them. The player can close any door behind them: outer doors and inner doors with leaves get a closed and an open state that is kept in the save, shown, and on the walk maps. Sliding doors of malls stand open while there is power (step 2's hook) and can be pushed shut. If they know the person is behind a door they beat on it, which is a noise that draws more. A weak door (an inner door, a glass shop front) gives after a time and stays broken, in the save; a strong one (a flat's front door, a shutter) holds for hours against a few. The strengths are a table by the door's kind.
- **Reaching the person.** A zombie at arm's length stops, reaches and presses; the person is slowed while crowded and can always walk out of a crowd of a few. Being cornered by many holds them until they find a gap. Nothing is hurt. Step 4 turns this into the lurch and the bite.
- **Crouch** (design, section 11): a button; slower, quieter, harder to see, and hidden behind furniture lower than a standing person.
- **What the player sees and hears of it.** How loud the person is right now, small on screen. A mark over a zombie that has noticed them. No sound yet (step 6): leave the events that sound will hang on, named.
- **Drawing many.** One instanced mesh for the pixel people near the person, facing the camera as the player's does, with their cells from the packed sheets; the nearest 150 at High, 80 at Medium, 40 at Low, a crowd beyond that drawn as its nearest part. Inside buildings they are cut and hidden as furniture and walls are, so that nothing shows through a wall.
- **The save** gets a new version with a migration: the outbreak's hour and seed, counts by building where they differ from the rule, bodies near the player, doors that were closed or broken. Everything that the rule gives again from the seed is not kept.
- **What stays out**: hurting and being hurt, weapons, wounds, infection, the dead that stay dead, locks and keys, sound, cars, the living, anything of steps 1 and 2.

## Tasks

### Task 1: Measure and look before changing anything

- [ ] `npm run check`, `npm test`, `node scripts/budget.ts`; keep the numbers.
- [ ] Measure what drawing people costs today: 150 copies of the player's person in a street of Shibuya and 40 in the hall of a mall, as script time, calls and triangles. This is the floor the step works up from.
- [ ] Count, for every landmark, the homes, shops by trade, offices, schools, hospitals and stations, and what `household.ts`, `shop.ts`, `firm.ts` and `wing.ts` already say about their people. Write the table into `docs/NEXT.md`.

### Task 2: Who is in the place

- [ ] The people of every building at the hour it begins, by plan where there is one and by table where there is none, agreeing with each other. Totals for each landmark, tested: a block of 200 flats is some 500 people.
- [ ] Each one's look from the seed, nobody with the player's.

### Task 3: The coarse rule

- [ ] The outbreak by the hour over counts: where it begins, how it spreads, who flees where, what each building's story is. In steps (`src/core/steps.ts`), a little each frame.
- [ ] Tests on every landmark: three days run with no screen in a few seconds; the proportions of the design hold within ranges; the same seed gives the same days; everyone is accounted for at every hour (living, turned and gone add up).
- [ ] A script `scripts/outbreak-sheet.ts <landmark>`: the place from above at hour 0, 2, 6, 24 and 72 with the counts as colour, into `out/`. Look at each landmark and tune the tables until it reads as a spread from the crowded places outward.

### Task 4: Bodies, senses and states

- [ ] Counts into bodies near the player and back, the same each time. Tested by walking a circle and finding the same people.
- [ ] Noise, sight, crouch, the states and how they follow one another, as pure rules with tests: a run past a hall draws those within reach; a wall halves it; at night they see 8 m; a lost hunt ends where the person was last seen.
- [ ] Moving in crowds on the walk maps, with shared ways. Tested: 150 in a street go to one noise without any standing in another or in a wall, inside 3 ms of rules a frame.

### Task 5: Doors that hold

- [ ] Closed and open as a state of every door with a leaf, by tap, kept in the save, on the walk maps, drawn.
- [ ] Beating, giving way, broken for good, by the table. Tested on an inner door and a flat's front door.

### Task 6: Drawing them

- [ ] The turned person on the sheet: colours, clothes, the stand and the walk, in five views. Look with `scripts/people-sheet.ts`, forty of them at once.
- [ ] Many at once, instanced, cut inside buildings. 150 in a street and 40 in a hall at High, 80 at Medium, inside the budget. `scripts/budget.ts` learns these two views.
- [ ] Traces of the story of a building: open doors, things dropped, stains.

### Task 7: The first morning, in the game

- [ ] A new game: 8:00, the quiet, the hour it starts, the spread. An old save: the same morning where the person stands.
- [ ] How loud the person is, the mark of being noticed, the crouch button. Touch alone; keys on a PC. Strings in 简体 Chinese.
- [ ] Reaching the person: pressed, slowed, never hurt.
- [ ] `?debug=1` gets what is needed to look: the outbreak's hour, counts near the person, set the hour of the outbreak, make a noise at a spot.

### Task 8: Join, save, pictures and finishing

- [ ] **Merge `main`** as said above; the save's version, migration and fixtures in the right order; the hooks joined to steps 1 and 2 where they are there.
- [ ] Picture tests: a street of Shibuya an hour in, a mall hall, a home with its turned family behind a closed door, a door being beaten. A walk in the long walk: out of a flat, a noise made, a crowd drawn to it, round them crouching, into a shop, the door closed behind.
- [ ] `docs/look/outbreak.html`: the sheets of the spread for three landmarks, forty of the turned, the street and the hall with their numbers, the first morning in six pictures.
- [ ] `CLAUDE.md` and `docs/NEXT.md` brought up to date.
- [ ] `npm run check`, `npm test`, `npm run pictures` pass. A fresh reviewer reads the step; mend what is serious.

## The report at the end

What was built; the numbers (people in each landmark, where they stand after three days, what 150 and 40 cost at each quality, the rules' time a frame, the save's size); what could not be tested (Safari, a real iPad, the frame rate itself: say exactly what the owner should try, sneaking past a crowd by touch first); the weak spots; which hooks are joined to steps 1 and 2 and which wait; and what step 4, fighting, finds ready.
