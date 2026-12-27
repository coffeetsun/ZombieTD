# The game: whole design

Working title: 末日 (the repository is `ZombieTD`, named before the idea moved away from tower defence). The real name is the owner's to choose.

Status: approved by the owner on 24 Dec 2026 ("Approve design"), written from their answers in the main session. Lines marked **(owner)** are the owner's own words or decisions. Lines marked **(my call)** were decided by Claude and are open to change.

This document covers the whole game. Each of its seven parts (section 13) gets its own design and plan before it is built.

## 1. What it is and why

A lone-survivor sandbox in the browser. The end of the world comes to a real place the player chooses, their own home if they like, and they 苟 through it: hoard, fortify, scavenge, grow, and in the end run a base.

In the owner's words: "more of a sandbox game, like base management in 末日, so like those 小说, 末日来临, 我独自苟活", "using real world map data", "I have 系统 on my side", "less like tower defence, more like Project Zomboid, heavily inspired by that, but just make it play on browser".

Four things define it:

- **You are one person (owner: "The big key part is I mostly control only me, myself").** Always one body on the ground, moved by hand. Traps, defences, gadgets and later recruits are things you place, buy or give orders to. You never take control of anyone else.
- **A real place.** At new game the player picks any spot on Earth. Its real streets and buildings become the map.
- **A 系统 on your side.** It wakes a few days before the end, and only you have it. It is the 金手指 of the genre: a shop, a store of 积分, tasks, a 空间, and later more.
- **爽文, with some bite (owner: "also have some struggle, not major, but just enough so it isn't purely boring").** You are always ahead of the world. Pressure is regular but a setback costs things, not the save.

### Originality rule

Project Zomboid and the 末日 web novels say what kind of game this is. Nothing of theirs is copied: no names, characters, story, maps, art, music, interface layouts or exact rules. Where something is common to the genre (hunger, barricades, a system shop, 晶核, 异能) we build our own version with our own terms and numbers. Anyone adding content keeps to this.

## 2. Goals, non-goals, anti-goals

**Who it is for (owner: "Only for me").** The owner alone. There is no public release to plan for: no age gate, no range of other people's devices, no load on the map service beyond one player. The repository is public today; nothing private goes in it.

**Goals**

- Opens from a link in Safari on an iPad, can be added to the home screen, plays well by touch. Also plays with keyboard and mouse on a PC.
- The player recognises their own neighbourhood and their own block.
- **Every building can be entered (owner: "any fake building I encounter in game is always a bummer").**
- The first weeks, with only you, your home and ordinary zombies, are fun on their own.
- Growth is slow and felt (owner: "the pacing gotta be slow. Like slow slow slow"), and each day still brings something home.
- A world outside that lives without you: other people and other bases that grow, fight and fall.
- An end game of base building and resource management (owner: "The end game is a base building, resource management kind of game").
- Built in seven parts, each playable before the next starts.

**Non-goals** (not now; none is ruled out for ever)

- Multiplayer, accounts, a server, anything paid.
- A written main story. The world makes its own stories. Room is left for one.
- Music and voice. Sound effects come with part 2.
- A native app.
- True floor plans. Insides are invented to fit what a building is.

**Anti-goals** (it has failed if any of these is true, even if it runs)

- It reads as a copy of Project Zomboid.
- A door that does not open, or a building that is only a painted box.
- A starvation simulator: needs that feel like chores.
- Powers and monsters arrive so fast that the early game is skipped.
- The player loses everything to one mistake.
- It stutters or drains an iPad so badly it is unpleasant to play.
- The player's home address ends up anywhere but their own device.

## 3. Constraints

- **Device (owner)**: mainly an iPad with an M5 chip, in Safari or added to the home screen; later a PC, where there are "no more worries". **(my call)** 60 frames a second at High on the M5; Medium holds 30 on an ordinary recent iPad.
- **Language (my call, as in the owner's other game)**: every word the player sees is 简体 Chinese. Words live in string tables. Code, comments and these documents are in English.
- **Internet (my call)**: needed once at new game, to fetch the chosen neighbourhood, and again only when the player travels to a new area (part 7). After that the game plays with no connection. Nothing else in play calls the network.
- **No server (my call)**: a static site. Rules run on the device. Saves live on the device (IndexedDB) with export and import as a file.
- **Privacy**: the chosen place is kept only in the save on the device. It is never written into the repository, which is public, and never sent anywhere except as the map request itself.
- **Map data (my call)**: OpenStreetMap or data built from it, which is free to use with credit shown in the game. Which service to fetch from is settled in part 1's design.
- **Art is made by code (my call)**: there is no artist. Buildings, insides, people and zombies are generated. The pipeline also accepts ordinary PNG sprite sheets so hand-made art can replace it later.
- **Sessions**: the game is built over many Claude sessions. The main session plans and starts others; every other session runs on Opus 5.6 **(owner)**. No session is started without the owner's yes. The repository carries everything a fresh session needs (`CLAUDE.md`, these documents, plans).
- **Hosting (my call)**: Vercel, which the owner already uses. Connecting the repository is the owner's step.

## 4. Approaches

Three ways to build it were weighed.

1. **A fresh project on the same tools as the owner's 江湖 (chosen, my call)**: TypeScript, Vite, three.js, an installable offline web app, tests with Vitest and picture tests with Playwright. The habits that worked there are kept: rules apart from drawing, everything from a seed, content as data, versioned saves. No code is shared; ideas are. It is proven on the owner's iPad and a fresh session can pick it up from the documents.
2. **Build on 江湖's code, as a fork or shared library.** Rejected: its renderer is tuned for hand-laid scenes and a pixel-exact camera, while this game needs thousands of generated buildings and a camera that turns. Sharing code would tie two games together so that a change for one breaks the other.
3. **A game engine exported to the web (Godot, Unity).** Rejected: a large download, weaker in Safari on iPad, harder to make work offline, and it gives up everything already known to work.

The owner handed the how to Claude ("I trust your decision making").

## 5. The place

- **Anywhere (owner)**. At new game the player searches for a place or drops a pin. The game fetches that neighbourhood once: streets, building outlines, heights where known, and what each building is (supermarket, clinic, school, police post, flats).
- **Size (my call)**: about 1 to 2 km around the pin to start. Enough for home, shops, a clinic and places to fear.
- **Expansion (owner)**: the edges open later, and the player can leave for another place: "if I choose Tokyo, I can drive out to maybe Sendai, but of course on the way there things might happen" (part 7).
- **The look (owner, chosen from three pictures in `docs/mockups/camera-views.html`)**: a 3D city with pixel people, seen from above and behind. The camera turns and zooms. Real outlines rise to their real heights; where the data has no height, the game guesses from the kind of building.
- **Every building is enterable (owner)**. An inside is generated the first time the player steps in, from the building's own seed, so it is the same every time. It fits the kind of building. A 40-storey block has every floor, each made when first needed.
- **What exists as rooms at one moment (my call)**: the floor the player is on, the floors just above and below it, and every floor that is part of the player's base, together with the street outside. A fight on the stairs while the player is two floors up, or recruits working on another floor of the base, must be real. Part 1 builds the world this way from the start, so the base of part 6 needs no rebuild. A base may grow to span several floors and, later, several buildings.
- **What is kept**: only what the player changed (doors broken, loot taken, things built). The rest is made again from the seed.
- **Real shops matter (my call)**: a real supermarket holds food, a clinic medicine, a police post weapons.
- **Living high up (my call)**: safer, and the stairs are a chokepoint, but hauling loot is harder.
- **Where the map is thin (my call)**: some places have outlines but no heights or shop kinds, and some have few buildings at all. The game fills the gaps: it guesses heights, and if the area lacks an essential (food, medicine, tools) it gives that role to a suitable real building, from the seed. It never invents streets or buildings that are not there. If a spot has too few buildings to play, the game says so and asks for another.
- **Staying light (my call)**: from outside a building is a box with a window pattern. Near zombies are bodies; far ones are counts per street that drift and become bodies as the player comes close.

## 6. You

- **True scale (owner, 24 Dec 2026: "go 1x, I don't want narrow alleys").** The person is drawn at real size beside real buildings, about 1.75 m. Doors, furniture and cars are real size too. Readability comes from a detailed drawing (about 48 by 72 pixels) and a camera that starts close, with the person about a sixth of the screen's height.
- One body, moved by hand. **(my call)** Tap to walk, tap a zombie to attack, tap a thing to loot or use. Keyboard and mouse on a PC.
- **Needs (my call)**: hunger, thirst, sleep and injury exist and stay light. They are a reason to go out, not a chore.
- **Setbacks (my call)**: a bad night costs supplies, a wall, an injury, a recruit. It does not end the save. What exactly happens when the player would die is settled in part 2's design.
- **Time (owner: "40 minutes a day")**: real time, one game day is about 40 real minutes. **(my call)** A pause button, a speed-up for quiet stretches, and sleeping skips the night unless something attacks.

## 6a. How people look

- **The player makes their own person, and everyone looks different (owner, 24 Dec 2026: "I want survivor to look different too. So it is not a plain same look for everyone").** Every survivor, and **(my call)** every zombie, has their own look from a seed.
- **Pixel people in the world**, drawn in layers by code: body, skin, face, hair, clothes, and what they carry and wear.
- **Drawn portraits (owner, 24 Dec 2026).** "Everyone, or every important enough character gets a drawn portrait. A proper anime style drawn, else pixel art kinda boring." Layered like the pixel person for clothes, cosmetics and gear, with a detailed face built from features: "maybe 30 each features, like eyes, noses etc", so that the combinations run to hundreds of millions. The portrait changes when clothes and gear change.
- **One description, two drawings (my call).** A person's look is stored once as a list of choices; the pixel person and the portrait are both drawn from it, so they always agree.
- **Women get more looks (owner, 24 Dec 2026).** Not more women than men: the split of people stays about even. Women get about three times as many choices of each portrait part as men (about 30 against 10), because the owner likes to see pretty female portraits. All are adults.
- **Nobody else looks like the player (owner, 24 Dec 2026: "whatever I chose for my character, no other should replicate my look").** When a person's look is made from the seed, it is checked against the player's, and made again if the face and hair match. If the player changes their look later, nobody already met is changed; only people not yet met are checked against the new look.
- **Where the drawn parts come from (owner, 24 Dec 2026).** Made ahead of time with an image model by the owner, with prompts and steps from Claude: "give me prompt and step by step instruction while I work with another model on my end, I believe we can make that work." The method **(my call)**: one master picture per kind of person, every part made by editing only that part on the master so all parts line up, then cut and stacked by code; skin, hair and eye colours are repainted by code. The steps and prompts are in `docs/portraits/guide.md`. A pilot of 22 pictures comes first; the cutting tool and the full lists of about 30 a feature follow once the pilot holds together. The rest of the portrait design (where portraits show, expressions, wounds and dirt, zombies) is still to be written before part 3.

## 7. The 系统

- Wakes a few days before the end (owner: "few days before"). Only the player has it.
- **积分 (my call)**: earned by killing zombies, living another day, and 系统任务 ("clear the pharmacy", "hold out tonight").
- **商城 (owner: "buy gadgets, defence, whatever else from 系统商城")**: supplies, weapons, defences, blueprints, gadgets, later recruits. **(my call)** It never sells everything, so looting real buildings still matters.
- **空间 (owner, with section 9)**: a store for 囤货 that goes with the player. Small at first.
- **The countdown (owner)**: the game opens in the last few normal days. The player spends savings, stocks up, reinforces the door, chooses who to warn. **(my call)** The normal city in those days stays simple: shopping is done through menus, not a simulated living city.

## 8. Home and defence

- The first base is the player's own home. They can move base later (owner: "allow option for expansion or change of base").
- Barricades, traps and bought defences are placed by the player around the base. This is where the game's tower-defence side lives (owner: "the traps, maybe eventually recruit other survivors or buy gadgets, defence ... that's like base defence style").
- Zombies and, later, people attack the base. Nights and 尸潮 are the regular pressure.
- **While the player is out (my call)**: the home is not safe just because nobody is looking. It can be attacked or robbed while the player scavenges, and what was built there (doors, traps, later recruits) defends it by the same rules, worked out without a screen. This is why defences matter and why every trip carries some risk. From part 3 on, the rules must be able to run the home off screen.
- **When the player moves to another city (my call, part 7)**: the place left behind keeps living in a simple way (who holds it, what is left of it) and the player can return to it. The save holds every place visited; only one is fully alive at a time.
- The flat fortified alone in week one is meant to grow, step by step, into the base of the end game.

## 9. Growth and pacing

**Fully supernatural, in slow layers (owner: "Yes B, but the pacing gotta be slow").** The timeline below was approved by the owner.

| When | What changes |
|---|---|
| Days −5 to 0 | Countdown. 囤货. The 系统 gives only the 商城 and a small 空间. |
| Weeks 1–2 | Outbreak. Ordinary slow zombies. Power and water run, then fail one by one. |
| Months 1–2 | First 属性点 start to matter. Other survivors show themselves; the first robbers. |
| Months 3–5 | First 变异体, rare and frightening. 晶核 appear. Bases form outside. |
| Month 6 onwards | The player's first 异能. A few 异能者 among other people. |
| Year 1 and beyond | 尸王, bases as real powers, driving out to other cities. |

**The calendar drives it (my call).** The world moves by game days and does not wait for the player, so sleeping and speed-up bring the next stage sooner in real hours. With nights slept through, month 6 is roughly 80 to 120 hours of play. The speed-up only runs while nothing threatens the player.

**When the base begins (my call).** The first one or two people may join in months 1 to 2 and simply live with the player. From about month 3 there are enough people and needs that the home must be run: jobs, food, water, power. That grows into the full end game by year 1. So parts 5 and 6 fill in the same months that part 4 escalates; they are built after it but do not come after it in the game's own time. Slow applies to how the world and the player's powers escalate. Day to day the game stays 爽: every trip brings something back and every day the base is a little better.

## 10. The outside

**The world outside is lawless and nothing is avoided (owner: "we don't avoid topics").**

- Other survivors and other bases live their own lives whether or not the player is watching: they gather, trade, fight, grow and fall.
- People out there rob, raid, enslave and rape (owner: "it happens, in the world setting"). The player meets it as threats, rumours, aftermath, people who can be rescued and enemies who have earned what they get.
- The player's own choices are wide: romance, trade, alliance, threats, blackmail, raiding, or staying out of it.
- **The player cannot rape (owner: "I don't do it").**
- **(my call)** Sexual violence is a fact of the world that is told, never shown, and only ever involves adults. Romance likewise fades out rather than being shown.
- Recruits join the player's base later. They act on their own; the player gives orders and never controls them.

## 11. The end game

A base to run (owner). Recruits with jobs, food, water and power to keep flowing, defences to design, other bases to trade with, fight or absorb. The player is still one person on the ground, now with people and a place that depend on them.

## 12. How the code is kept

All **(my call)**, carried over from what worked in 江湖:

- **Rules apart from drawing.** Everything that decides what happens runs with no screen and no browser APIs, from a seed, with no `Math.random()`. It can be tested and replayed.
- **Content is data, words are in string tables.**
- **Saves are versioned**, with a migration for every change of shape.
- **Pictures are tested.** Still pictures of fixed scenes are kept and compared, because the owner judges by looking.

## 13. The parts, in order

Approved by the owner ("this order is right, start with the place").

| # | Part | Playable when done |
|---|---|---|
| 1 | The place | Pick any spot on Earth, walk its streets in 3D, enter every building |
| 2 | Survival | Zombies, fighting, looting, hunger and injury, day and night, saving |
| 3 | Home and 系统 | The countdown, 囤货, 空间, 积分, 商城, 任务, barricades and traps |
| 4 | Growth | 属性点, 技能, 变异体, 晶核, later 异能, on the slow timeline |
| 5 | The outside | Other survivors and bases: trade, robbery, raids, romance, blackmail |
| 6 | The base | Recruits, jobs, production, defence design |
| 7 | The road | Driving out to another city, with things happening on the way |

**Powers that move a person (the owner, 27 Dec 2026).** Among the 异能 and 变异 of part 4, on the slow timeline: jumping high, walking and climbing on walls, flying, and moving or floating things by will. So nothing built before then may take for granted that a person stands on a floor: walls, roofs and the air over a street are places where somebody can be.

Parts 1 to 3 together are the first real game. Parts 4 to 7 each add a layer without redoing what is below. The place comes first because everything stands on it and it carries the biggest risk: real map data, every building enterable, smooth on an iPad.

## 14. Left to each part's design

- Part 1: which map service, how a neighbourhood is fetched and kept, how insides are generated for each kind of building, how floors above the player fade, the limits that keep an ordinary iPad smooth.
- Part 2: how fighting feels by touch, what happens at the point of death, how noise and sight draw zombies, the save's shape.
- Part 3: the 商城's stock and prices, what the countdown days hold, how building and traps are placed.
- Parts 4 to 7: their own designs, when reached.
- The name of the game and any story: the owner's, when they wish.
