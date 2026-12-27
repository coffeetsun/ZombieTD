# Part 2, survival: design

Written 26 Dec 2026 from the owner's answers (`2026-12-26-part2-questions.md`). Marked **(owner)** where they decided and **(my call)** where the main session did. It stands on the whole-game design (`2026-12-24-game-design.md`), which wins where the two differ. **Approved by the owner on 26 Dec 2026** ("approve, changes come later").


## 1. What part 2 is

When part 2 is done, the owner starts a game on the morning the world ends, at their pin, with what is in their pockets. People turn, first where crowds are, then street by street. The owner finds something to hit with, gets into a shop, takes what they can carry, gets hurt, treats it, eats, finds a bed behind a door that closes, sleeps, and does it again the next day, for the first two weeks of the end. Near the end of the part they can drive a car.

Not in part 2: the 系统 and its 商城, 空间 and 积分, the countdown days, choosing and building a home, barricades and traps (part 3); 属性点, skills that grow, 变异体 (part 4); living people who act (part 5). Living people are not seen in part 2: they have fled, hidden or turned **(my call)**. Their traces are everywhere.

## 2. The outbreak

**(owner)** "Zombie maybe first spawn like in public, random place all over the world, then it spread as it bites, so a lot should remain at place around public? Houses should be 'safer'?"

- It begins at an hour of the first morning in a few crowded public places of the map: stations, malls, hospitals, and by the hour schools and offices. Which ones comes from the seed.
- It spreads by bites, outward from those places along the streets, over the first three days. The rule runs without a screen, in coarse steps, building by building: how many living, how many turned, how many gone.
- People flee. Most go home; some were bitten on the way and turn behind their own locked door. Some homes are left in a hurry, some are barricaded from inside, some hold a turned family.
- So where they stand after three days **(my call)**: public places and the streets around them are the densest; workplaces hold who was at work; homes are far safer but never certainly safe: about one in six holds someone turned, most of them behind a closed door.
- Everyone who lived and worked in the place is accounted for **(owner: 5A)**: a block of 200 flats is some 500 people, of whom so many turned here, so many elsewhere, so many gone. Thousands in the place.
- By day most stand still indoors or in shade until something wakes them. At night more of them walk the streets.
- **Who they are.** The family that `household.ts` gives a home are the ones found in it, in what they wore at home; a shop's are its staff and customers. Each has their own look from the seed. Nobody has the player's look.
- **(my call)** No child is ever shown turned or dead, and none can be struck. Children's rooms, toys and school bags tell that part.

## 3. Zombies

- **Weeks 1 to 2: ordinary and slow** (whole-game design, section 9). A walk slower than the player's walk; a lurch at arm's length. They do not run, climb, open doors or use stairs well: stairs slow them greatly.
- **Senses (owner: 6A).** They hear well and see badly. Noise is a number with a reach: walking is near silent, running carries about 9 m (15 until the owner tried it, 27 Dec 2026), forcing a door 40 m, breaking glass 60 m, a car 100 m, a gunshot 250 m. Walls halve it; rain covers it. They see a moving person at about 25 m by day in the open, 8 m at night or in rain, and not through walls or furniture taller than a person crouching.
- **States.** Still, wandering, drawn (going to where a noise was), hunting (they have seen you), feeding. A drawn zombie that finds nothing wanders there. One that hunts and loses you goes to where it last saw you.
- **Doors.** A closed door stops them. They beat on it if they know you are behind it, which is itself a noise that draws more. A weak door (an inner door, a glass shop front) gives after a time; a strong one (a flat's front door, a shutter) holds for hours against a few.
- **How many are alive in the rules at once (my call).** Within about 120 m of the player each one is a body with a place and a state. Further off a building or a stretch of street only has a count, which moves by the coarse rule (noise still draws counts toward it). Crossing that line turns counts into bodies and back, the same bodies each time. No more than 150 are drawn at High and 80 at Medium; a crowd beyond that is drawn as its nearest part.

## 4. Fighting

- **(owner: 1A)** Tap a zombie and the person goes to it and fights by themselves, blow after blow. The owner chooses whom, where to stand, and when to leave: a tap elsewhere breaks off. A tap on another zombie changes target.
- **(owner: 2C)** "Real fight for a normal human without weapon, or with simple 'weapon'; if have knife, bat or actual weapon then it gets easier with skill."
  - Bare hands: a shove and a kick. One zombie can be put down, slowly, and it will likely cost a wound. Mostly it buys the room to get away.
  - Something grabbed (a chair leg, a pan, a bottle, an umbrella): a real fight against one; breaks soon.
  - A proper tool or weapon (kitchen knife, bat, crowbar, hatchet, pipe): one zombie is manageable, two are a risk, three or more means leave.
  - Skill: each kind of weapon is used better the more it has been used (faster, surer, less tiring). A small number that grows by doing; part 4 builds the full skills on it.
- **What decides a blow (my call):** the weapon's reach, speed and weight; the person's stamina, wounds and skill; whether the zombie faces them; how many are in reach. From the seed, the same each time for the same moves.
- **Stamina.** Blows, running and carrying spend it; standing and walking bring it back. An exhausted person swings slowly and is grabbed.
- **Being grabbed.** A zombie in reach that is not struck back in time grabs. A grab is broken by the person by themselves, at a cost of stamina; while held, each second risks a bite. Thick clothes (a leather jacket, work gloves, boots) turn some bites into bruises: looting clothes matters.
- **Weapons wear.** Knives dull, bats crack, makeshift things break.
- **Guns (owner: 9A).** As rare as in the real place: a table by country says how many homes, shops and police stations hold one, from almost none (Singapore, Japan) to many (the United States). They kill at a distance and call everything within 250 m. Ammunition is scarcer than guns.
- The dead stay where they fall, in the save.

## 5. Wounds, sickness and dying

- Wounds have a place and a kind: bruise, scratch, cut, deep wound, bite, sprain, break. Each takes something (speed, grip, stamina, carrying) until it heals, and bleeding takes health until it is stopped.
- Treating: clean, bandage, splint, stitch (needs the things, a quiet minute and for the harder ones some skill). Untreated wounds may fester.
- **(owner: 3A)** A bite may infect, more likely the deeper it is. Cleaning it at once and the right medicine within a day (found in pharmacies, clinics, hospitals, some homes) stops it. Untreated it is days of fever: weak, slow, seeing badly, needing water and rest. It does not kill and does not turn the player.
- **(owner: 4B)** At the point of death the game goes back to the last time the person slept. So sleeping is what makes a day safe: the world as it was on waking is kept beside the running game. The first one is made at the start. **(my call)** A nap of an hour in a closed room counts too, so that a long day can be made safe in the middle.

## 6. Needs

**(owner: 11A)** Light, as the whole-game design says: a reason to go out, not a chore.

- Eat twice a day, drink more often, sleep at night. Going without makes the person slow and weak over days; nobody starves in an afternoon.
- Sleep needs a bed or something like one and is only safe behind a door that is closed. Sleeping skips the night unless something comes. Tired people fight and run worse.
- Water runs from taps and power stays on at first, then both fail one after the other within the first two weeks (whole-game design): fridges stop and what is in them spoils by its kind; taps run dry and bottled water, tanks and boiling matter.

## 7. Doors and locks

**(owner: 7A)**

- Whether a door is locked comes from the building's story in the outbreak: a home left in a hurry stands open; one whose people are out, or inside, is locked; shops are locked or shuttered by the hour it began.
- Three ways in: pick the lock (quiet, slow, needs picks or a hairpin and gets better with use), force it (a crowbar or a shoulder, loud, may break the door for good), or a key (on a hook inside, in a bag, on the one who lived there).
- Shutters, police cells, safes and gun cabinets are harder: tools and time, or their key.
- The player can close any door behind them and lock one they have the key for or that locks from inside. Barring and barricading is part 3.
- A broken door stays broken, in the save.

## 8. Things and looting

**(owner: 8A)**

- Every piece of furniture that `holds` something has contents, made from the seed the first time it is opened by what it is, what its `goods` are, whose home or which trade it is, and what the outbreak did there. Once opened, what is left in it is kept in the save.
- Searching takes a few seconds for each piece (longer in the dark or when hurt). The owner sees what is in it and takes what they choose.
- What the person carries has weight and bulk: pockets, then a bag, larger bags found later. Too heavy makes them slow and tired. Things can be put down anywhere and stay there.
- Kinds of things: food and drink (fresh, kept, tinned), medicine, tools, weapons and ammunition, clothes and bags, light and power (torches, batteries), fuel, things to trade later, keys, and things with no use but their story (photos, letters, a child's drawing).
- **(my call)** About 250 kinds of thing in part 2, as data, each with a small picture drawn by code in the game's look.
- Clothes worn change how the person looks, on the pixel person at once and on the portrait when portraits exist.

## 9. Cars

**(owner: "Cars soon")** A step of its own at the end of part 2.

- A parked car can be opened (unlocked, a key, or a broken window, which is loud), started with its key or by wiring it (a skill, slow), and driven by the stick or keys along streets, with real size and weight.
- It needs fuel, is loud (100 m), can be damaged, can knock zombies down at a cost to itself, and stops for good when wrecked. A boot and seats carry far more than a bag.
- Roads blocked by cars left in the outbreak are part of the place: not every street can be driven.
- Inside the 1.6 km of a place a car is for hauling and for getting out of trouble. Leaving the place by car is part 7.
- Needs from part 1's step 10: lanes, kerbs, ramps and car parks that a car can use.

## 10. Time

One game day is about 40 real minutes (whole-game design). A pause button. A speed-up that only runs while nothing has noticed the player. The calendar is days since the outbreak; part 3 later puts the countdown in front of it.

## 11. Screen and touch

- Always on screen, small: health with wounds as marks on a little figure, stamina, hunger and thirst only when they matter, how loud the person is right now, the hour and day.
- Tap a zombie to fight, a door to open (hold for the choice: pick, force, knock), furniture to search, a thing on the ground to take.
- A bag screen: what is carried, worn and held, with weight.
- A crouch button: slower, quieter, harder to see.
- Everything works by touch alone; keys on a PC.
- **Sound comes with part 2** (whole-game design): steps by surface, doors, blows, groans by distance and direction, rain, the hum of power that later stops. Made by code where possible, no music.

## 12. The save

- A new version with a migration: the calendar, the person's body (health, wounds, sickness, needs, stamina, skills by use), what they carry and wear, the outbreak's state by building (counts), the bodies near the player, the dead, doors that were changed, containers that were opened, things put down, the state of power and water, cars that were moved.
- Beside the running save, the one from the last sleep.
- Old saves from part 1 open on the morning of the outbreak, where the person stands.
- All of it stays small: counts by building and changes only, never the whole made world.

## 13. Rules apart from drawing

Everything in sections 2 to 10 is rule: pure, seeded, no browser, in `sim`. It can run a day of the outbreak in a test with no screen. `render`, `ui` and `game` only show and steer it.

## 14. Budgets

60 frames a second at High on the M5 iPad with 150 zombies in view in a street and 40 in a mall hall. The rules for bodies near the player take no more than 3 ms of a frame; the coarse rule for the rest runs a little each frame.

## 15. Steps, in order

| # | Step | What the owner can do after it |
|---|---|---|
| 1 | Things, bags and looting; the bag screen | search every cupboard and shelf, carry things, put them down |
| 2 | The body: needs, stamina, time controls, sleep and going back to the last sleep; power and water failing, food spoiling | live through days with nothing hunting them |
| 3 | The outbreak and the zombies: who turns where, standing and walking, senses, noise, doors that hold them; nobody can be hurt yet | watch the first morning spread and sneak through it |
| 4 | Fighting, weapons, wounds, treatment, infection, dying | fight and get hurt |
| 5 | Locks: picking, forcing, keys; clothes that protect; guns by country | break into anywhere |
| 6 | Sound | hear it |
| 7 | Things that are ridden and driven (the owner, 27 Dec 2026): bicycles, motorbikes, cars, and a train taken from a station | ride and drive |
| 7b | Ropes and ladders (the owner, 27 Dec 2026): up to a balcony, down from a window, over a wall | climb |
| 8 | Finish: balance over the first two weeks, Medium inside its budget, a long played test | play part 2 as a whole |

Each step gets its own plan and one session, as in part 1.

## 16. Risks

- **How a fight feels by touch** cannot be judged in the cloud. Step 4 ends with the owner trying it, and is tuned after.
- **Crowds**: many bodies finding their way at once. The coarse rule and the cap are the guard; step 3 must prove 150.
- **Balance of "a real fight"**: too hard is a chore, too easy is no struggle. Tables, not code, so that it can be tuned quickly.
- **Going back to the last sleep** can cost up to a day (40 minutes). The nap rule softens it.

## 17. Left open

- Whether bodies of the dead rise again if not dealt with. **(my call for now)** No.
- Animals. Not in part 2.
- Whether the person talks to themselves (short lines in 简体 Chinese as a voice for the lone survivor). Wanted by the genre; to be asked.
