# Part 2, step 1: things, bags and looting. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner can search every cupboard, shelf, fridge, drawer, locker and car boot of the place, see what is in it, take what they choose, carry it with weight and bulk, wear a bag, and put things down anywhere, where they stay. Nothing hunts them yet and nothing is needed yet: this step makes the world full of things and the hands to take them.

**Spec:** `docs/superpowers/specs/2026-12-26-part2-survival-design.md`, sections 8, 11, 12 and 13. Read `CLAUDE.md`, `docs/NEXT.md` and the whole-game design first.

**Architecture:** As in part 1. What a thing is, is data in `content`. What is in a container, what a person carries and what it weighs are pure, seeded rules in a new `src/sim/things/`. `render` draws things that lie about and the search; `ui` has the bag screen; `game` keeps it. Nothing of the made world goes into the save: only what was opened, taken and put down.

**Tech Stack:** as before. No new dependencies.

**The look is approved.** Match it. The bag screen is new: it follows the screens there are (`src/ui/`), dark panels, the palette's colours, the strings in the tables.

**This is one session, on Opus 5.6 at high effort, implementing every task itself.** Branch from `main`, work on the branch you were given, commit and push after every task. No pull request, no other sessions, no scheduled tasks, no deploys. Leave `docs/portraits/`, the top-level `art/` folder and `vercel.json` alone.

## Global Constraints

- Everything in `CLAUDE.md` holds: original work only (no real brand, logo or product name, no readable words on a label), true scale, rules apart from drawing, content as data, words in the string tables in 简体 Chinese, saves versioned with a migration and a fixture.
- **Furniture is still made from the plan and never kept.** What is in a piece is made the same way, from the seed, the building, the floor and the piece's place, the first time it is opened, and the same on any device. Only what differs from that is kept.
- A floor kept in a save, and a floor from an old save, are furnished as they are today, so their pieces have contents too.
- No plan, door, storey or place of a save changes. This step adds to the save; it changes nothing that is there.
- **Pacing is slow** (section 9 of the whole-game design). No powers, no 系统商城, no weapons that work yet: a knife is a thing with a weight.
- Budgets hold: nothing is worked out for a container until it is opened, and the frame with things lying about stays inside Medium's half budget.
- The save stays small. A long game that opened 5,000 containers must still export under a few hundred kilobytes more than it does now; measure it.

## Decisions

- **About 250 kinds of thing**, as data in `src/content/things/`, one file for each subject, put together as the pieces are: food and drink (fresh, kept, tinned, with how long each keeps, for step 2), medicine, tools, weapons and ammunition, clothes and bags, light and power, fuel, things to trade, keys, and things with no use but their story. Each has a name (in the string table), weight in grams, bulk in litres, how many go on one pile, which `goods` it belongs to, where it is common (by region, `regionOf`), and what it will be good for, as tags that later steps read. Add at the end of a list and never take one out: saves name things by id.
- **A thing's picture.** Each kind has a small picture for the bag screen and a smaller mark for when it lies in the world. **Left to the owner (see the end): drawn by the image agent, or by code.** Until that is settled, and in any case as the fallback, each kind gets a picture drawn by code from its subject, shape and colours, so that this step never waits for art. The table of things names its picture by id, so that a drawn file can take the place of a coded one with no change of rules or saves.
- **What is in a container** is a rule, `contentsOf` in `src/sim/things/`: from the piece (what it `is`, its `goods`, its size, so its room in litres), the room's role, whose home or which trade or wing it is (`household.ts`, `shop.ts`, `wing.ts`, `firm.ts`), the region, the building's age and how tidy its people are. A fridge in a home of four holds more than one in a bedsit; a chemist's shelves hold medicine; a filing cabinet holds paper and now and then a bottle. `goods: 'none'` and pieces that do not hold are empty. The tables say chances and amounts, not code.
- **Shops hold a lot, homes a little, and most of it is dull.** Most of what is found is ordinary: plates, clothes, papers, tins. Useful and rare things are rare by table. This is what makes looting a game later; get the proportions believable now and say what they are.
- **Things with a story** are made for the home they are in: a photo of as many people as live there, a drawing where a child lives, a letter. No readable text; the bag screen shows a line from the string table.
- **Searching takes time.** Tap a piece that holds: the person walks to where one stands to use it (`stand`), and a search of a few seconds runs, longer for a large piece, shown as a ring over it. Moving away stops it. Then a panel shows what is in it. A piece once searched opens at once. Steps 2 and 4 make it longer in the dark or when hurt: leave the place for that.
- **Carrying has weight and bulk.** The person has hands, pockets (by what they wear) and at most one bag on the back, one over the shoulder and what is held. Each holds so many litres; the whole has a weight. Over a comfortable weight the person walks slower, over a limit they cannot run, over a hard limit they cannot take more. The numbers are a table. Stamina comes in step 2: leave the place for it.
- **Bags** are things that hold things: a plastic bag, a tote, a school bag, a rucksack, a holdall, a suitcase that rolls. Found where they would be. Wearing one shows on the pixel person (a rucksack on the back, a bag in the hand) in all five views.
- **Clothes are things.** What the person wears at the start is their `Look`'s garments, now things they wear. Putting on another garment changes the pixel person at once. Only garments the sheet can draw can be worn; the rest of the clothes found are things to carry (protection is step 5). The player's `Look` stays the one description; say how the two are joined so that 外貌 still works.
- **Putting down and picking up.** From the bag screen a thing is put down where the person stands, or into the open container. Things on the floor are drawn as small pictures lying flat, in piles where many lie, and a tap takes them (a hold shows what is there). They stay for ever. They block nobody.
- **Cars' boots and gloveboxes hold things**, for the parked cars the place has, by the same rule, opened from beside the car. Cars cannot be entered or locked yet.
- **Nothing is locked in this step.** Locks are step 5: say for each kind of container whether it will be lockable, in the table, and leave it open.
- **The save** gets a new version with a migration: what the person carries and wears; containers that were opened, each as what was taken from or added to what the rule gives (not its whole contents, unless that is smaller); things put down, by building, floor and spot. An old save opens with the person carrying what their look wears and nothing else. A fixture of the version before is kept.
- **What stays out**: needs, eating and drinking, spoiling (the data is there, the clock is not), using any tool or medicine, fighting, locks, trading, crafting, the 系统.

## Tasks

### Task 1: Measure and look before changing anything

- [ ] Run `npm run check`, `npm test` and `node scripts/budget.ts`, and keep the numbers.
- [ ] Count the pieces that hold, by `goods` and by kind of building, in every landmark: how many containers a place has, and how many a typical home, shop and office floor. Write the table into `docs/NEXT.md`. This is what the amounts are tuned against.
- [ ] Read how a tap finds a piece of furniture today, and whether every piece that holds can be stood before on its room's walk map. List the ones that cannot.

### Task 2: The things, as data

- [ ] `src/content/things/` with the lists, a guard that every thing has a string, a weight, a bulk and a picture, and that no id was taken out.
- [ ] The pictures drawn by code, and a script `scripts/things-sheet.ts` that puts every thing on contact sheets beside a hand for size, into `out/`. Look at all of them.
- [ ] Strings in 简体 Chinese for every name and for the lines of things with a story.

### Task 3: What is in a container

- [ ] `contentsOf` and its tables, pure and seeded, with tests: the same piece gives the same things on any run; a fridge holds food and a wardrobe clothes; a container never holds more litres than it has; nothing is made for a piece that does not hold.
- [ ] Add to the sweep (`tests/helpers/sweep.ts`): every container of every floor of the landmarks can be made, within a time that keeps `npm test` near what it takes now.
- [ ] A script `scripts/loot-sheet.ts <landmark> <kind>`: what twelve homes, shops or floors of a kind hold, as lists with totals, so that the proportions can be read. Tune until a home, a supermarket, a chemist, an office and a warehouse are believable, and write the totals into `docs/NEXT.md` (how many days of food one home holds, how many a supermarket).

### Task 4: Carrying

- [ ] The person's holds, weights and limits as rules and tables, with tests. Walking speed follows the weight.
- [ ] Bags as things that hold things. The pixel person drawn with a bag, in every view and while walking and running. Look with `scripts/people-sheet.ts`.
- [ ] Clothes worn as things, joined to `Look`.

### Task 5: Searching and taking, in the world

- [ ] Tap a piece that holds: walk to it, search with the ring, open the panel. Works by touch alone and with a mouse; a key for the nearest piece on a PC.
- [ ] The panel: what is in it on one side, what is carried on the other, tap to move, hold for how many, a button to take all that fits. Weight and room shown as it changes.
- [ ] Things on the ground: drawn, tapped, taken, put down. Within the budget with 500 things lying in one hall.
- [ ] Boots and gloveboxes of parked cars.

### Task 6: The bag screen

- [ ] What is carried, worn and held, by where it is, with weight and room; move between holds; put on, take off, put down. A line about each thing from the string table.
- [ ] It stops what it started when closed, like every screen.

### Task 7: The save

- [ ] The new version, the migration, the fixture, and tests: an old save opens; a save with opened containers and things put down comes back the same; a container changed and then left is the same after a reload on another seed-identical device.
- [ ] Measure a save after 5,000 opened containers and 2,000 things put down, in storage and as an exported file.

### Task 8: Pictures and finishing

- [ ] Picture tests for the search panel, the bag screen, and things lying in a room. A walk in the long walk that searches a home and carries its food out.
- [ ] `docs/look/things.html`: the contact sheets, a kitchen with its cupboards open one after another, a supermarket's shelves as lists, the bag screen, the person with each bag.
- [ ] `CLAUDE.md` and `docs/NEXT.md` brought up to date: where things are, how to add one, what the save keeps.
- [ ] `npm run check`, `npm test`, `npm run pictures` pass. A fresh reviewer reads the step; mend what is serious.

## The report at the end

What was built, the numbers (containers in a place, things in a home and in a supermarket, the save's size), what could not be tested (Safari, a real iPad: say exactly what the owner should try, searching and the bag screen by touch first), the weak spots, and what step 2 (the body, needs and time) finds ready.

## Left to the owner

**Who draws the 250 pictures of things.** The design said by code. Since 26 Dec 2026 the owner has an image agent with no limit on pictures. The main session's pick: the image agent draws them, in the drawn style of the portraits, because the bag screen is where the player looks at things closely and drawn pictures read better there; code keeps its pictures as the fallback and for the small marks in the world. This step is built so that either answer works.
