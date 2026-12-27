# Part 2, step 4: fighting, wounds and dying. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The turned can hurt the person, and the person can put them down. A tap on one of them sends the person there to fight by themselves, blow after blow; the owner chooses whom, where to stand and when to leave. Bare hands buy room, something grabbed is a real fight against one, a proper tool makes one manageable and three a reason to go. Whoever is not struck back in time grabs, and a grab risks a bite. Wounds have a place and a kind, take something until they heal, and are treated with what was looted. A bite may bring days of fever. At the point of death the game goes back to the last morning. The dead stay where they fall.

**Spec:** `docs/superpowers/specs/2026-12-26-part2-survival-design.md`, sections 3, 4 (without guns), 5, 11, 12, 13, 14 and 16. Read `CLAUDE.md` and `docs/NEXT.md` first; "What step 4 finds" there lists what is ready.

**Architecture:** As before. What a blow does, who grabs whom, what a wound takes and how it heals are pure, seeded rules in a new `src/sim/fight/` and in `src/sim/body/`, with every number in `src/content/`. `Crowd` learns that its bodies can be struck, staggered, put down and can lurch and grab. `Living` learns wounds, treating and the new ways to die. `game` drives it, `render` draws blows, falls and the dead, `ui` shows wounds on a small figure. A test fights a hundred fights with no screen.

**Tech Stack:** as before. No new dependencies.

**The look is approved.** New drawings (a swing, a shove, a kick, staggering, falling, lying) are cells of the pixel people there are: match them.

**This is one session, on Opus 5.6 at extra-high effort, implementing every task itself.** Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no scheduled tasks, no deploys. Leave `docs/portraits/`, `art/`, `scripts/portraits*` and `vercel.json` alone. Commit messages name no model.

## Global Constraints

- Everything in `CLAUDE.md` holds. Rules apart from drawing, from the seed, no `Math.random()`, no clock. The same moves on the same seed give the same fight.
- **The player controls one person.** They fight by themselves once sent; no button is pressed for each blow.
- **Pacing is slow.** Ordinary, slow zombies: a lurch at arm's length and no more. No runners, nothing that climbs, nothing stronger than a person was.
- **No child is ever shown turned or dead, and none can be struck.** Nothing about the census changes.
- **Dark topics are not avoided**, within section 10 of the whole-game design. A fight is ugly and short. No gore for its own sake: a wound is a mark and a stain, the dead lie as people.
- **Balance is tables in `content`, never numbers in rules** (design, section 16): the owner will try it by touch and it will be tuned after, quickly. Keep every table small enough to read at once.
- **The body of step 2 stays as it is.** Wounds and fever join where it says (`hurt`, `effectsOf`, `ill`); a day with no fight in it must come out exactly as before (`scripts/days.ts` prints the same).
- **`SPREAD_RULE`, `thingsRule`, the doors rule and the tables of power and water do not change.** The coarse counts take no notice of the player except through `shifts`, as now.
- **The save** gets version 12 with a migration and a fixture of version 11. It stays small: wounds, skills, what is held, the dead near where they fell, never the made world.
- **Budgets (design, section 14):** 150 in a street and 40 in a hall at High, 80 at Medium, as step 3 left them; the rules for bodies near the person within 3 ms of a frame with a fight going on. Measure as `scripts/budget.ts` does and state it. Nobody here has the iPad.

## Decisions

- **Sending.** A tap on one of the turned sends the person to it (the real way there, as for furniture) and they fight it until it is down, they are told otherwise, or they cannot go on. A tap elsewhere breaks off; a tap on another changes target; steering breaks off. They face whom they fight. If the target is behind a shut door they stop before it. While nothing is chosen and one of them reaches, the person shoves it off once by themselves and no more: standing still is never a fight.
- **What is in the hand.** One thing is held to fight with, chosen in the bag screen (拿在手里) and kept in the save; with nothing, bare hands. The things there are already say what they are (`hit`, `cut` in their tags): a table in `src/content/weapons.ts` gives each its reach, how long a blow takes, how hard it lands, how tiring it is, how loud, and how many blows it lasts. Three classes as the design says: **bare hands** (shove and kick), **grabbed** (a pan, a bottle, a chair leg, an umbrella, a rolling pin: whatever of the 349 things would do, by a tag in that table and not by changing `things.ts`), and **proper** (kitchen knife, bat, crowbar, hatchet, pipe, hammer, machete, baton, spear). Stun things, shields, bows, slingshots and guns are step 5 or later: leave them unusable and say so.
- **A blow.** Takes its time, spends breath, and lands or does not by a seeded draw from: the weapon, breath and needs (`effectsOf`), wounds of the arm, skill, whether the target faces the person, and how many are in reach. A blow that lands staggers (it stops and steps back for a moment), knocks down (it lies and gets up slowly), or puts it down for good, by how much it has taken and where the blow went. Blades do more and stagger less; blunt things stagger more. A shove always makes room and never kills. A kick at one that lies is how bare hands finish, slowly.
- **What the turned can take** is a small number each, from the seed, the same body the same number. Putting one down with a proper weapon is some three to six blows, with something grabbed eight to twelve and likely the thing breaks first, with bare hands a minute and more.
- **Their side.** One that hunts and is within reach lurches after a wind-up that can be seen (so a blow in time stops it). A lurch that is not stopped grabs. Held, the person breaks free by themselves at a cost of breath, sooner with strength left and later with several holding; each second held draws for a bite or a scratch. Two in reach while one is being struck is where it turns: the second lurches unanswered. From behind it is worse. An exhausted person swings slowly and breaks free slowly.
- **Clothes.** A table says how much each garment that is worn turns a bite on its part of the body into a bruise (thick jackets, work gloves, boots, a helmet). Use what `carry.worn` and the garments' tags say today; step 5 adds to it.
- **Wounds.** Each has a place (head, chest, belly, each arm, hand, leg, foot) and a kind (bruise, scratch, cut, deep wound, bite, sprain). Breaks are in the table and given by nothing yet (falls come later). Each takes something until it heals, through `effectsOf`: a leg pace and running, an arm how fast and sure blows are and how long hands take, a hand what can be held, the chest breath. Bleeding lowers health by the minute until it is stopped. Healing is by game days, faster rested, fed and treated; the stages are few and named. Six at most are kept; a seventh worsens the nearest.
- **Treating** uses the things there are (`heal`, `clean`, `bandage` and the like in their tags; read them and make a table, `src/content/treating.ts`): clean (water and soap, alcohol, antiseptic), bandage (bandages, or cloth torn from a garment, worse), stitch a deep wound (needle and thread or a kit, and it can fail without skill), a pill against pain, antibiotics. Each is a `Doing` with the ring and takes game minutes, by `Moves.turn`. An untreated cut or bite may fester: a `kind` of `ill`.
- **Infection (owner: 3A).** A bite may infect, more likely the deeper it is. Cleaned within the hour the chance falls a great deal; the right medicine within a day stops it. Untreated it is three to five days of fever: slow, weak, breath short, seeing badly (the picture dims at its edges), thirstier, needing rest. **It does not kill and does not turn the player.** The draw is made at the bite from the seed and kept, so that going back to the morning does not hide it: but what is told to the player is only what they could know.
- **Dying (owner: 4B).** Health at none by blood, by wounds, or by being held by many with no breath left. `diedOf` learns these with their words. Then as in step 2: back to the kept morning, with the dead of that morning and the wounds of that morning.
- **Skill by use.** A small number for each class of weapon (hands, blunt, blade, long) that grows with blows that land, and one for treating. It makes blows a little faster, surer and less tiring; tables say how much. Part 4 builds the full skills on these, so keep the shape plain.
- **Wear.** Every blow takes from a weapon (`q` of its stack, as for a torch): knives dull and do less, bats crack, grabbed things break after a few. A broken thing is gone or becomes its broken self where one exists.
- **The dead stay.** One that is put down lies where it fell, as itself, in the save (as a `Stray` is remembered; its count leaves its street or floor through `shifts`). They are drawn lying, in the same mesh, and can be walked past. They are not searched yet. How many are kept has a limit like the strays; beyond it the oldest far from the person become part of what lies about. They do not rise (design, section 17).
- **Noise.** Blows, falls and a struggle are heard (`NOISES` gets them): a fight in a street calls the street. That is the reason to leave.
- **Hurried time and sleep.** A wound that bleeds stops hurried time once and wakes a sleeper; pain makes sleep give less. Fever makes a night longer. Through `isHunted()`, `wakes()` and `wokenBy`.
- **On screen** (design, section 11): a small figure with wounds as marks, beside the needs; the ring of a blow is not shown, the wind-up of a lurch is (in the drawing, not as an icon). Held: the screen says so and how many. 身体 lists each wound, what it takes, and what can be done about it with what is carried. All words in 简体 Chinese in the string tables.
- **What stays out:** guns, bows and anything thrown, stun things and shields, locks, sound, cars, the living, searching the dead, anything rising again, traps.

## Tasks

### Task 1: Measure and look before changing anything

- [ ] `npm run check`, `npm test`, `node scripts/budget.ts ... turned`, `node scripts/days.ts 14`; keep the numbers.
- [ ] List every thing whose tags make it a weapon, something to grab, something to treat with, or a garment that could protect, with how often a home, a shop and a hospital of each landmark holds one (`scripts/loot-sheet.ts`). Write the table into `docs/NEXT.md`: it says whether a flat has a bandage and a knife.

### Task 2: Blows, as pure rules

- [ ] `src/content/weapons.ts` and `src/sim/fight/`: a blow, what it does to one of the turned, wear, skill. Tests: the same seed the same fight; the three classes come out as the design says over a thousand fights each (one against one, two, three), written as a table by a script `scripts/fights.ts`.
- [ ] Tune the tables with that script until: bare hands against one mostly ends in getting away or a wound; a bat against one is won nine times in ten with a bruise or less; against two it costs a wound more often than not; against three it is lost or fled.

### Task 3: Their side

- [ ] Lurch, grab, hold, breaking free, bite or scratch, by the table, in `Crowd` and `src/sim/zombie/`. Struck, staggered, down, getting up, dead. Tests on each, and that the 3 ms hold with a fight among 150.
- [ ] Clothes that turn a bite.

### Task 4: Wounds, treating, fever

- [ ] Wounds in the body: places, kinds, what each takes, bleeding, healing by days. `scripts/days.ts` learns routines with a wound in them and prints them; a day with none is as before, tested.
- [ ] Treating as `Doing`s with the things there are; festering; infection and fever, drawn once and kept.
- [ ] The new ways to die and going back.

### Task 5: The dead that stay

- [ ] Kept, counted out of their street or floor, drawn lying, with a limit. Tested: forty put down in a street are forty fewer in its count after leaving and coming back, and lie where they fell after a save and a load.

### Task 6: In the game

- [ ] A tap on one of the turned: going, fighting, breaking off, changing target. What is held, from the bag screen. Touch alone; keys on a PC.
- [ ] Drawing: the swing, the shove and kick, their stagger, fall and lying, the wind-up of a lurch, being held. Look with `scripts/people-sheet.ts` and `scripts/turned-sheet.ts`.
- [ ] The small figure with wounds, 身体 with treating, the words for all of it.
- [ ] `?debug=1` and the shot addresses get what is needed to look: give a wound, hold a weapon, put one of them before the person, fight it out at once.

### Task 7: Save, pictures and finishing

- [ ] Save version 12, migration, fixture of 11; the kept morning carries wounds, skills and the dead.
- [ ] Picture tests: a blow landing in a street, held by two in a corridor, a street with its dead, 身体 with three wounds, a bandage going on, the fever. A walk in the long walk: out with a bat, one put down, a second comes, away, a door shut, a wound treated.
- [ ] `docs/look/fight.html`: the table of fights, the weapons beside a hand, the drawings, a fight in six pictures, wounds and treating, the dead in a street after a day.
- [ ] `CLAUDE.md` and `docs/NEXT.md` brought up to date, with what the owner should try first.
- [ ] `npm run check`, `npm test`, `npm run pictures` pass. A fresh reviewer reads the step; mend what is serious.

## The report at the end

What was built; the numbers (the table of fights by class and by how many, how many homes hold a weapon and a bandage, how long wounds take, what a fight costs a frame, the save's size with two hundred dead); what could not be tested (Safari, a real iPad, and above all **how a fight feels by touch**: say exactly what the owner should try, one against one with bare hands first, then a bat, then two at once, then getting away from a grab); the weak spots; every table the owner might want turned, by name; and what step 5 (locks, clothes that protect, guns) finds ready.
