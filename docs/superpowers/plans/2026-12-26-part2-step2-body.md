# Part 2, step 2: the body, needs, time and sleep. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner can live through days. The person gets hungry, thirsty and tired, eats and drinks what they found, tires when they run or carry too much, and sleeps in a bed behind a closed door. Time can be paused and sped up. Power and water work, then fail within the first two weeks; fridges stop and food spoils. Sleeping keeps the world, and the game can go back to that morning. Nothing hunts the person yet: this step is the clock and the body that the outbreak will press on.

**Spec:** `docs/superpowers/specs/2026-12-26-part2-survival-design.md`, sections 5 (its last point), 6, 10, 11 and 12; the whole-game design, sections on time and pacing. Read `CLAUDE.md` and `docs/NEXT.md` first, and what step 1 built (`src/sim/things/`, the bag screen, the save's new parts).

**Architecture:** As before. The body is a pure, seeded rule in a new `src/sim/body/`, moved forward by game minutes; power, water and spoiling are rules in `src/sim/world/`. Tables in `content` hold every number. `ui` shows the body and the time controls; `game` drives the clock and keeps the save of the last sleep.

**Tech Stack:** as before. No new dependencies.

**The look is approved.** Match it.

**This is one session, on Opus 5.6 at high effort, implementing every task itself.** It starts after step 1 is merged. Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no scheduled tasks, no deploys. Leave `docs/portraits/`, `art/` and `vercel.json` alone.

## Global Constraints

- Everything in `CLAUDE.md` holds. Rules apart from drawing: a test must be able to live fourteen days with no screen.
- **Needs are light** (the owner: 11A): a reason to go out, not a chore. Nobody starves in an afternoon. If in doubt, make a need slower and its warning earlier.
- **Pacing is slow.** No 系统, no powers, no growth of skills here.
- Every number is in a table in `content`, so that balance is changed without touching rules. Say the numbers in the report.
- The save changes shape: a raised version, a migration, a fixture of the version before. Old saves, from part 1 and from step 1, open with a rested, fed person on the morning they stand in.
- The world does not wait: the calendar moves by game days whether the person acts or not, and what fails, fails by the calendar.
- Nothing that a later step needs is closed off: wounds, sickness and fever (step 4) and zombies that wake a sleeper (step 3) will press on the same body and the same sleep. Leave named places for them and say where.

## Decisions

- **The body is a few numbers that move slowly**: fullness, water, rest, stamina, and health, which only this step's hunger and thirst can lower, and only after days. Each need has stages with a name (fine, peckish, hungry, starving, and the like), and the stages are what the player sees and what slows them: no bars that drain while watching.
- **How fast** (to be tuned, as tables): two meals and about two litres a day keep a person fine. A missed meal is felt the next morning; two days without food make them slow and weak; a week is dangerous. A day without water is bad, three are deadly. A night without sleep makes the next day hard; nobody can stay awake past the second night.
- **Eating and drinking** are things used from the bag screen or straight from an opened container, and take a little time. What a thing gives is in step 1's table of things (add what is missing there: energy, water, how well it keeps, whether it needs cooking or a tin opener). Raw meat and spoiled food can make sick: a day of weakness, nothing worse, in this step.
- **Cooking is small here**: a stove or a camping stove with power or gas, a pot, and water make raw things safe and some dry things edible; boiling makes bad water safe. No recipes.
- **Stamina** falls with running, with carrying over the comfortable weight (step 1's limits) and with being hungry, thirsty or tired, and comes back by walking, standing and best by sitting. Out of breath means walking only. Step 4's fighting will spend the same stamina.
- **Time.** One game day is 40 real minutes. A pause button that stops everything. A speed-up (several rates up to about sixty times) that works only while the person is still or resting; step 3 will stop it when something has noticed them: leave that hook. Waiting on a seat or bed is how the owner passes a dull afternoon.
- **Sleep.** On a bed, a sofa, a mattress or a sleeping bag; best in a bed, behind a door that is closed (locks are step 5: closed counts now). The night passes in seconds on screen. How long and how well depends on how tired, hunger and thirst, the place, light and noise. The person wakes by themselves, or early if hungry or thirsty enough; step 3 will wake them when something comes: leave that hook.
- **Going back to the last sleep.** On waking, the whole running save is kept beside itself as "this morning". A nap of at least an hour in a closed room counts too. If the person dies (in this step only of thirst or hunger), the game says so plainly and goes back to that morning. One such save, the newest; the first is made when a game begins. It is exported with the save. Measure what it adds to storage and to the exported file, and keep it small (the place is not kept twice).
- **Power.** On at first. It fails once for the whole place on a day the seed chooses between day 4 and day 9, after a day or two of flickering and short cuts. With power: lamps in rooms can be switched (rooms were lit by rule in part 1; now a switch by the door), fridges and freezers keep food, lifts run, electric stoves and kettles work, sliding doors open by themselves. Without: none of that. Lifts stop at a floor and open; sliding doors can be pushed apart by hand, slowly; nobody is ever shut in. Street lamps and lit windows go dark, so nights are black and a torch matters: torches and batteries from step 1 now work and run down.
- **Water.** Taps, sinks, baths and toilets' cisterns give water while the mains run: clean at first. It fails between day 7 and day 14, later than power and a few days after it, with brown water for a day before. After that: bottled water, cisterns and tanks (a finite amount each, by the plan), water butts and ponds (unsafe until boiled or filtered). Bottles and containers can be filled.
- **Spoiling.** Each food has how long it keeps: cold, at room warmth, and frozen. A thing's age starts at the outbreak for what was in homes and shops then, and when it is opened or cooked for what the player makes. Kept in a working fridge or freezer it ages slowly; when the power fails every fridge becomes a cupboard. The bag screen shows fresh, going off, spoiled. Worked out from the calendar when a thing is looked at, never ticked for every thing in the world.
- **Weather and the body** stay out, except that rain can fill a bucket left outside (a small thing the owner will like; leave it if it costs much).
- **What the player sees** (design, section 11): small and quiet, the hour and day; hunger, thirst and tiredness only when they matter, as a word and an icon, not as bars; stamina only while it is being spent. A panel behind it with the body in full. The time controls by the clock.
- **Marks on the person**: the pixel person walks slower and droops when worn out. Nothing on the portrait yet.
- **What stays out**: wounds, bleeding, treatment, infection and fever, fighting, zombies and their waking a sleeper, locks, growing skills, illness beyond bad food and bad water, temperature, washing, mood.

## Tasks

### Task 1: Measure and look before changing anything

- [ ] `npm run check`, `npm test`, `node scripts/budget.ts`; keep the numbers. Measure the save's size as step 1 left it.
- [ ] Read step 1's table of things: list what each food and drink still lacks for this step, and which things become usable now (torch, batteries, stove, pot, kettle, tin opener, water containers, filter, bucket, sleeping bag, pillow, blanket).
- [ ] Count beds, sofas, taps, fridges, stoves and switches-to-be in a typical home, hotel and office floor of the landmarks, so that the rules have something to stand on. List the pieces of furniture that need to say more about themselves (a tap gives water, a bed can be slept in), and add it as data.

### Task 2: The body

- [ ] `src/sim/body/`: needs, stages, stamina, health, moved by game minutes and by what the person does. Tables in `content`. Tests: a person who eats twice and drinks is fine after fourteen days; one who does not eat is slow by the third day; one who does not drink dies on the fourth; the same seed and the same acts give the same body.
- [ ] Eating, drinking, bad food, and resting, as acts on the body.
- [ ] A script `scripts/days.ts` that lives fourteen days by a written routine and prints the body each morning, for tuning. Tune until it reads as the design says, and write the table into `docs/NEXT.md`.

### Task 3: Time

- [ ] Pause, speed-up and its rules, waiting on a seat. The clock stays the save's; `worldTime.ts` still serves the 外观 panel without touching it.
- [ ] Everything that moves with time goes by game minutes, not frames: at sixty times nothing breaks, skips or costs more than at one.

### Task 4: Sleep, and the morning that is kept

- [ ] Sleeping on what can be slept on, the night passing, waking and why.
- [ ] The save of the last sleep: made on waking and at the start, kept beside the running one in storage, exported and imported with it, small. Going back to it on death, with a plain screen that says what happened.
- [ ] Tests: sleep, walk away, die of thirst, come back to the morning with the world as it was; export and import keep it; an old save gets one when it is opened.

### Task 5: Power and water

- [ ] The calendar of failing, from the seed, with the days of warning. Tests hold the ranges.
- [ ] Power in the world: switches and lamps in rooms, lit windows and street lamps gone dark after it fails, fridges, stoves, lifts, sliding doors, the torch and its batteries. Look at a street and a flat at night before and after.
- [ ] Water in the world: taps, cisterns, tanks, filling containers, boiling and filtering, bad water.
- [ ] Inside the budget at night with a torch; Medium holds.

### Task 6: Spoiling and cooking

- [ ] Age and state of food from the calendar, cold and frozen keeping, the fridge that stopped. Shown on the bag screen and in containers.
- [ ] Cooking and boiling on what works.
- [ ] `scripts/loot-sheet.ts` (step 1) now also says how many days of food and water a home, a shop and a supermarket hold on day 1, day 7 and day 14. Write it into `docs/NEXT.md`: this is the number the whole part is balanced on.

### Task 7: The screen

- [ ] The quiet signs, the panel of the body, the time controls, the choices on a bed, a tap, a stove, a switch. Touch alone; keys on a PC.
- [ ] Strings in 简体 Chinese.
- [ ] Picture tests for each; a walk in the long walk that lives two days: eats, drinks from a tap, sleeps, wakes, finds the power gone.

### Task 8: The save, pictures and finishing

- [ ] The new version, migration and fixture; old saves of every earlier version open.
- [ ] `docs/look/days.html`: a day in pictures (morning, a meal, the afternoon sped up, night with lamps, sleep, the morning kept), the street before and after the power fails, a fridge on day 1 and day 10, the panel of the body in each stage.
- [ ] `CLAUDE.md` and `docs/NEXT.md` brought up to date.
- [ ] `npm run check`, `npm test`, `npm run pictures` pass. A fresh reviewer reads the step; mend what is serious.

## The report at the end

What was built; the numbers (how fast each need moves, the days of failing, days of food and water in a home and a supermarket, what the kept morning costs in storage); what could not be tested (Safari, a real iPad, and whether forty minutes a day feels right: say exactly what the owner should try, and for how long); the weak spots; the hooks left for step 3 (what wakes a sleeper, what stops the speed-up) and step 4 (wounds on the same body); and what step 3, the outbreak and the zombies, finds ready.
