# What is done, what is next

## Done

- **Part 1, step 1: foundations.** Branch `claude/part1-step1-foundations`. The app opens, installs, works with no internet, and keeps versioned saves with export and import. Behind the title is a grey scene with a 1.75 m marker and boxes 3, 9 and 30 m tall.

- **Part 1, step 2: the place file.** Branch `claude/part1-step2-place-file`. 新游戏 searches for a place, moves a pin, downloads it once, and shows it flat with every building's kind, height and floors. The place is kept in the save (version 2). 地图 in the game opens the area map with tags.

- **Part 1, step 3: the city as shapes.** Branch `claude/part1-step3-city-shapes`. After 开始 the player stands in their own place in 3D, in plain colours. A thumb in the lower left walks and, pushed far, runs; anywhere else one finger turns, a pinch zooms, two fingers tilt. On a PC: WASD or arrows, Shift, drag, right drag, wheel. 画质 changes the quality. Saves are version 3 (the person's look).

- **Part 1, step 4: the look outside.** Branch `claude/part1-step4-the-look`. Pixel surfaces on every wall, roof, road and lawn; pitched roofs on houses; kerbs, road lines and crossings; street lamps, trees, parked cars, bus stops, vending machines, signs with the buildings' own names; day and night on the game's clock with lit windows; clear, overcast, rain and fog. 外观 in play shows any hour and weather.

- **Part 1, step 5: walking, doors and your own person.** Branch `claude/part1-step5-walking`. A tap walks there, along pavements, over crossings and bridges; far taps and double taps run. A tap on a building goes to its door; where nobody can go, to the nearest spot, with a red mark and a line that says so. 地图 can be tapped too. Every building has its real doors: main, shop, back, and bays for lorries. After the place the player makes their person, and 外貌 changes them in play.

- **Part 1, step 6: the frame for insides.** Branch `claude/part1-step6-insides-frame`. Every building can be entered. A tap on a building walks to its door, and a second one goes in; the thumb does the same. Inside, a tap walks there, a tap on a stair climbs it, one on the street walks out by the nearest door. From five floors up there are lifts: stand in one and choose a floor. Some large blocks, offices and malls have a basement. Walls in the way are cut down, windows are where they are outside, and doors swing open. Rooms are bare. Visited floors are kept in the save (version 4).

- **Part 1, step 7: insides for homes.** Branch `claude/part1-step7-homes`. Blocks of flats have corridors, flats with numbers beside their doors, and lobbies with letter boxes; flats are cut in a dozen ways, houses in ten. 142 kinds of furniture and small things are fitted to every room by pattern, by who lives there, how tidy they are and how old the building is. Balconies are open to the air. Lamps are lit at night where the windows are. Floors in older saves stay as they were and are furnished. Twelve pictures: `docs/look/homes.html`.

- **Part 1, step 8a: shops, food, hospitals, police and fire stations.** Branch `claude/part1-step8a-shops`. Every point on the map is a shop, a bar, a doctor or whatever else it really is, on a floor of its own, and its rooms are full of that: 28 trades, some 300 new things. Shops have stock, a kitchen or an office behind them; supermarkets have aisles, tills and cold rooms. Hospitals have wards, a theatre, X-ray, a pharmacy and a mortuary; police stations cells and an armoury; fire stations engines behind their bay. Doors between rooms swing. The middle of deep blocks is laundries, bicycles and common rooms in place of storage. New games have a few doors more (doors rule 2); no door of an old save has moved, and its floors stay as they were and are furnished (save version 5). Sixteen pictures: `docs/look/shops.html`.

- **Part 1, fixes after 8a.** Branch `claude/part1-fixes-review`. All 12 findings of `docs/review/report.md` are put right; each says there what became of it. Play is kept while it goes on, not only when the game is left. A save open in two tabs belongs to one of them, and the other can take it over (在这里继续). A touch that iPadOS takes away spoils nothing after it. Houses are planned three times as fast, a city opens in short steps, and whoever waits at a door is served first. Nothing looks different, and the same seed gives the same place. The tests take 4 minutes in place of 9.

- **Part 1, step 8b: offices, schools, hotels and malls.** Branch `claude/part1-step8b-work`. An office block has a lobby and, floor over floor, firms of eight types, each with its own colours and its own way to work. A school has classrooms, science, art and music rooms, a hall, a canteen and a gym; small ones are nurseries or a floor of evening classes. A hotel has a lobby, somewhere to eat, now and then a pool, and floors of numbered rooms with their bathrooms; suites are at the top. A mall has concourses lined with open shops, a food court with stalls, a department store or a market hall, toilets and a guard. 166 new things to stand in them. Halls are furnished a part at a time, the nearest first. No door, stair or kept floor of an old save has moved, and bare floors that were visited are furnished as what they are; the save's shape is the same (version 5). Sixteen pictures: `docs/look/work.html`.

- **Part 1, step 8c: everything else.** Branch `claude/part1-step8c-rest`. Warehouses have racks to the roof with a forklift's way between them, factories lines of machines for one of seven trades, garages cars on lifts. A station is a hall, a line of gates and what lies behind them, with shops and offices above a large one. Car parks have lanes, numbered bays, columns and a ramp on every deck, and cars in fewer bays the higher one goes. Churches, mosques, synagogues, temples and shrines are each furnished as their own; libraries have stacks and a corner for children, museums a round of rooms, theatres rows before a stage, town halls counters and a council chamber, courts courtrooms and cells. Sheds, garages, kiosks and huts are what they are there for. Every basement has something in it: cages with the numbers of flats, cellars, stores, closed stacks, plant rooms with a generator, or cars. About 200 new things to stand in them, and two new goods, `fuel` and `materials`. A new landmark for looking, `digbeth`. No door, storey or kept floor of an old save has moved, and bare floors that were visited are furnished as what they are. The save is version 6: a building may say its `sort`. Sixteen pictures: `docs/look/rest.html`.

- **Part 1, step 9: finishing.** Branch `claude/part1-step9-finish`. **Part 1 is built.** First the owner's notes of 26 Dec: the person has profiles and views half way between, with eyes, faces, hair and clothes drawn finer; two keys at once steer diagonally; a mall, a station and a large shop have a few entrances with sliding doors 3 m wide in place of a door for every shop; and blocks of flats in Singapore and Malaysia stand on void decks, with tables, letter boxes and lifts, while elsewhere they have a lobby, shops, or parking between columns, by region. Then: a place with hardly any map gets streets, woods and houses guessed from what there is, and starts with a warning. Rooms differ more: buildings have an age, homes the habits of their region, and rooms the traces of who uses them. Rain falls beyond the windows, the sun lies on floors, lift doors show where the car is, halls of one storey have tall glass, large roofs have plant, trees have seven shapes, some parked cars have their lights on, shops shut at night. A save goes out as one file and comes back, and the game reminds after every two hours of play. Medium is inside half the budget. New games have doors rule 3 and the second way of making a place; no door, storey or kept floor of an old save has moved, and its place is untouched. The save is version 7. Twenty-four pictures, and four before and now: `docs/look/part1.html`; the people: `docs/look/person.html`.

- **Part 1, step 10: a truer map.** Branch `claude/part1-step10-map`, from the owner's notes of 26 Dec on their own neighbourhood. New games only. More of the map's own layers are read (service roads, one-way, car parks, platforms, playgrounds, pitches, roofs). Outlines that are no building are what they are: a viaduct's piers, decks for people on foot, roofs on posts, tanks, steel trees; 87 of them in nine places, 45 of which had been homes. Every track is drawn, on viaducts with columns that one walks under, with platforms at stations. Parks have paths, beds, ponds, shelters, playgrounds, courts and lamps. Cars stand in marked bays, at kerbs where a region allows it, and on drives; none stands anywhere else. Malls, hotels, hospitals, stations, large offices and schools have a drop-off where the street has room, and 23 car parks below ground have a ramp that one walks down: gate, barrier, booth and lane. Flats have balconies by the home, large doors a roof, malls a terrace over it, houses porches and carports. Roads know their lanes and which way cars go, for the day when somebody drives. New games have the third way of making a place and doors rule 4; the save is version 8. No door, storey or kept floor of an old save has moved, and its place is untouched; some offices and schools in old saves are furnished a little differently (33 of 536 floors looked at). Eighteen views, ten of them before and now: `docs/look/map.html`.

- **Part 2, step 1: things, bags and looting.** Branch `claude/part2-step1-things`. The place is full of things: 349 of them, each with a name, a line, a weight, a bulk and a picture that the owner's image agent drew, lie in every cupboard, shelf, fridge, drawer, machine and car boot, by what the room is for, who lives there and what the shop sells. A tap on a piece of furniture or a parked car walks there; a ring shows the search; then what is in it stands beside what the person carries. A tap takes or puts back, a hold asks how many, one button takes all that fits. Things have weight and bulk and lie in pockets, in hands, or in bags on the back, over the shoulder and in the hand, and the person is seen with each bag. Much weight makes them slow, more keeps them from running. 背包 shows what they have; there they put clothes on and lay things down, which stay where they were put. The save (version 9) keeps only what is different from what the rule gives. **Nothing can be used yet**: no eating, fighting, locks or crafting. The look of it: `docs/look/things.html`.

- **Part 2, step 3: the outbreak and the zombies.** Branch `claude/part2-step3-outbreak`. A new game begins at eight on a working morning with everybody in the place accounted for: at home, at work, at school, in shops and streets, by the plans of its buildings. Between half past eight and half past ten some turn where the crowds are, and it goes from there building by building and street by street; after three days one in twenty (a small town) to one in four (malls) has turned, one home in five to nine holds somebody, and most others are gone. Near the player they are people of the place with their own look, clothes and wounds. They stand, wander, hear, see, follow, press and beat on doors; a door that is shut holds for a while by what it is made of. Crouching is quiet and hides behind low things. What happened in each home shows in its doors, chairs, stains and dropped things. Nobody can be hurt yet. Saves are version 10, and an older save begins its first morning again. `docs/look/outbreak.html` shows it.

- **Part 2, step 2: the body, needs, time and sleep.** Branch `claude/part2-step2-body`. The person gets hungry, thirsty and tired over hours and days, eats and drinks out of the bag or straight from a cupboard, drinks and fills bottles at taps, cooks and boils at a stove, and sleeps in beds, on sofas and on the floor. A word and a small sign say what matters, and a panel says it in full. The clock stands at the upper right with a button that stops everything and four speeds; hurried time and sleep stop when something comes. Every room has its own lamps with a switch by the door; the power flickers, is cut and goes for good between day 4 and day 9, the water between day 7 and day 14, and then streets and rooms are dark, fridges are cupboards, lifts stand and panes are pushed apart by hand. Torches and batteries work and run down. Food goes off by its kind and by where it lies. Waking behind a closed door keeps that morning, and whoever dies of thirst or hunger goes back to it. Saves are version 11; an older one goes on at its hour with a person who is rested and fed. `docs/look/days.html` shows it.

- **Part 2, step 4: fighting and wounds.** Branch `claude/part2-step4-fighting`. A tap on one of the turned sends the person at it, and they fight by themselves until it lies for good: they go up to it, wait for one that comes, face it, strike, and stop before a door that is shut. The stick, or a tap on anything else, breaks it off. 44 things can be held to fight with (拿在手里 in the bag), 21 of them good at it; each has its reach, noise and wear, and is seen in the hand. Bare hands shove and kick. The turned stagger, fall, get up again, draw back and lurch, and hold on: whoever is held struggles by themselves, by their breath, and is bitten and scratched meanwhile, less through thick clothes. Wounds of seven kinds on eleven places slow, tire and weaken, bleed, close in days, and fester when dirty; 身体 shows them on a small figure with buttons to clean, bind, sew and splint with what is at hand. A bite may bring a fever of days, which the right medicine stops. Fighting and treating are learned by doing. One may bleed to death, die of wounds or go down under three of them, and then goes back to the kept morning. Those put down stay where they fell, in streets and on floors, 240 at most; who falls on a stair lies on the landing. Saves are version 12. Running is heard at 9 m in place of 15, as the owner asked after trying step 3. `docs/look/fight.html` shows it.

- **Side step beside part 2, step 4: stations that can be boarded, trains, escalators.** Branch `claude/side-stations-escalators`, from the owner's asks of 27 Dec. In new games every station has platforms at the height of its trains, with a yellow line, roofs, benches and the station's name, and one walks onto each from the street: up stairs or escalators out of the hall, up stairs in the open, or over planks at an end that slopes down. Stations of trains below ground have a hall with gates and a platform between two tunnels. Trains of two to eight cars stand at about half of the edges; one goes in through a door that is pushed apart by hand (it stands open where people ran), walks through all cars, sits nowhere yet, and finds a cab at each end. Malls have escalators through all their floors of shops, and tall hotels and office towers one pair from the lobby; they carry you while there is power and are stairs after that. The person who is being made faces you and turns by the finger, by the mouse or by two arrows, and by themselves only to show what is at their back. New games have the fourth way of making a place. The save has the shape it had (12): no door, stair or kept floor of an old save has moved. `docs/look/stations.html` shows it.

- **Mending after step 4 and the stations, part B.** Branch `claude/mending-b`, by `docs/superpowers/plans/2026-12-27-mending-after-step4.md`. **Every save has:** the turned come up out of a station's hall to its platforms after somebody and go down again, and see and catch them up there; shut doors of trains in the open hold them, who beat on them and come in when they give; glass where a pane was beaten in or strewn cuts feet, its edges cut hands and arms, whoever runs up stairs with no breath, or has not slept for days, may fall and sprain something, and a fight that goes badly gives cuts and now and then a deep wound. **Only new games have:** people on the trains when it begins, some of whom turned there and stand in the cars; a second way onto two platforms; lifts from large halls to each platform and down to the trains below ground; a lift in three slim blocks, and a door for half of a mall. The save has the shape it had (12), but new ones say 2 for the rule of the outbreak and 5 for the doors, and their place the fifth way.

- **Part 2, step 5: locks, clothes that protect, guns.** Branch `claude/part2-step5-locks`. Doors are locked by what happened behind them: whoever left for work locked up, whoever fled did not, whoever hides bolted theirs, and shops that had not opened yet stay shut. Whoever is sent in comes to the door, and a menu says what can be done with what they have: the right key, picks (or wire and tweezers, badly), bolt cutters, a crowbar, what is in their hand, a shoulder, and knocking to hear who is there. Cupboards, tills, glass cases, machines, gun racks and safes lock too. 锁门 locks a door behind oneself, and sleep behind a locked one is better. Those who were put down can be searched; some have the key of their home on them, and it says where that is. Gloves, helmets, knee pads, boots and a fireman's coat are worn from the bag, show on the person, turn teeth, and cost a little pace and breath. Four guns are aimed and shot by a tap, loaded round by round (装弹), and call everything within 250 m. A lock that is tried, picked, turned, levered or knocked at is heard, and so is each gun, an empty one and a round that goes in. `docs/look/locks.html` shows it. Saves are version 13. **Every save has all of it**, but in buildings that an older save had visited nothing is found locked (one can lock them oneself); nothing is for new games only.

- **Part 2, step 6: sound, and part A of the mending.** Branch `claude/bring-in-sound-mending-a`, built by the owner's Antigravity, brought in and reviewed here. **The game is heard**, all of it made by code: steps by the floor that is drawn, doors by what they are, the turned to the left and right and through walls, beating, blows, hands, breath and heart, rain, wind, and the hum of power that one day stops. 声音 has a switch and a volume, kept on the device. **Part A:** one of the turned that is struck reels for a moment and is marked at once; blood and bandages show on the person, on the arm or leg where they are; what takes both hands is held in both; trains have benches to sit on and, where people ran, their bags. No rule, no table that saves depend on and no shape of the save has changed. What the review found and put right is in `docs/handoff/review-sound-mending-a.md`.

- **Part 2, step 8: the finish.** Branch `claude/part2-step8-finish`. **Part 2 is built.** A program lives two weeks by the whole game with no screen (`scripts/weeks.ts`), careful, plain or careless, and the numbers were turned by what it says: a fight of somebody hurt or out of breath is no longer lost before it begins, while one of somebody unhurt comes out as before. In quiet places nearly everybody now lives who is careful or plain; in the middle of a large city hardly anybody does, before and now. Step 7 was read a second time by one who did not write it: 16 faults, all mended, each with a test (`docs/review/step7.md`). Whoever drives is seen in the seat, and a car that crashed looks it. Going through a window has a drawing, ropes hang clear of balconies, rounds come out of a gun again (退出子弹 in the bag), and the foot of an escalator does not flicker any more. A long game and every old save are played in the browser by a test. `docs/look/part2.html` shows part 2 on one page. Saves stay version 16.

- **Part 2, step 7b: windows, ladders and ropes.** Branch `claude/part2-step7b-ropes`. Every window that opens is a second way into and out of a building. Some stand open, most are latched, some have bars, by region; whole fronts of glass only break. A button (V on a keyboard) says what is near, 窗户 or 梯子 or 绳子, and its menu what can be done: open, shut, latch, break in, lay a blanket over the splinters, climb through, set a ladder, tie a rope. A ladder of 5 m goes up to a first floor, a balcony or a low flat roof, and can be pulled up or pushed over. A rope is tied to something heavy in the room; as many as it takes are knotted together, and the menu says how far the end is from the ground. It is slow and hard to go up and quick to go down; load, hurt arms and breath count, and whoever has no breath left falls, is hurt by how high it was, and may break something. Low walls, hedges and railings are climbed over. Whoever is sent somewhere takes these ways by themselves when they are shorter, and never one that would hurt. The turned come in by a window on the ground floor that is open or broken, seven seconds each, and climb nothing else: they stand below and beat. An open window on the ground floor makes a room not closed for sleep. A game that is left half way down a rope opens there. `docs/look/climbing.html` shows it. Saves were version 15 with it. **Every save has all of it, and nothing is for new games only**; in buildings that an older save had visited before there were locks no window is latched or stands open until somebody changes it.

- **Part 2, step 7: things ridden and driven.** Branch `claude/part2-step7-driven`. Every car in the street can be got into: open by what happened there, or with its key, a pick, or an elbow through the window, which is loud and may cut. It starts with its key or by its wires, which is learned by doing. The left thumb steers, the right one has the pedals, and the camera comes round behind. A tank is finite; cans fill it, a hose draws from others, a battery and a tyre can be changed or pumped. Whoever drives into something loses engine, glass and tyres, and is hurt by how hard it was. The turned hear an engine for a hundred metres and come, are run down, and beat on a car with somebody in it until its window gives. Cars go down the ramps into car parks. Bicycles, scooters and motorbikes stand beside doors: a bicycle is hardly heard and goes by breath. Boot, glove box and seats hold things and go along. One can sleep on the seats, with everybody around looking in. In the cab of a train that stands in the open one lever starts it: it goes along its track to the next platform, or to the end of it, with everybody aboard. **All of it is in every game**, older ones too; trains only where a place has them (those made since stations can be boarded). Saves are version 16. `docs/look/driving.html` shows it.

- **A warning before a crowded place.** Branch `claude/crowded-warning`. Whoever chooses the middle of a large city for a new game is told 这里人太多, and that few last two weeks there, before they make their person: 还是在这里开始 goes on, 换个地方 goes back to the search. A person who was made already is kept, a place is asked about once, and a quiet one says nothing. No rule and no save changed.

- **Drawn portraits in the game.** Branch `claude/portraits-in-game`, plan `docs/superpowers/plans/2026-12-30-portraits-in-the-game.md`. The player builds their face part by part (五官 on the screen of making, and behind 外貌), or by 随机; skin, hair colour, eyes and the length of the hair move the pixel person with it. The portrait is on the screens of the body and the bag, in the clothes, hat, glasses and mask that they wear, with cuts and plasters of the head. Whoever is put down and searched has their own face, dead, and nobody has the player's. Saves are version 17; older ones get a face that agrees with how the person looks. `docs/look/faces.html` shows it.
- **What is worn, and wounds of the living, in the portraits.** Branch `claude/portraits-worn`. 32 new pictures are cut and joined, none was left out. Women have a cap for short hair, both have a bicycle helmet, a hard hat, a gas mask and sunglasses, men a motorcycle helmet; hair that would stand higher than a hat is taken away. A bite, stitches, a rag and a bandage show on a head. T-shirts, waistcoats, dungarees, raincoats, winter coats, a protective vest, a firefighter's coat and a man's sweater are drawn as such and dyed. Nobody in an old save has another face: chance chooses only from the parts that there were, and the wounds of the dead are the same; their clothes are the better drawn ones, and a woman with short hair who had a cap shows it. The save stays version 17. `docs/look/faces.html#worn` shows each part.

## Next

- **The owner tries the faces** (the first list below).
- **Pictures that are missing**: five of `docs/portraits/worn-brief.md` that the image agent could not get right: a motorcycle helmet on a woman, a cap on a man, a clean bandage around a man's head (he has the rag), and a scab for both. Stitches are on the forehead, so hair that falls over it hides them.
- **Portraits are in the game** on a branch, to be merged (the owner, 30 Dec 2026: the player and the dead have one; skin, hair colour and length of hair are linked with the pixel person; things worn and wounds of the head show; built before part 3). Design and plan: `docs/superpowers/plans/2026-12-30-portraits-in-the-game.md`.
- **The owner tries driving** (the first list below) and says what to turn: "The tables of driving" names them.
- **The owner tries windows, ladders and ropes** (its list is the one after that).
- **All of part 2 is on `main` and live** (`e766807`, save version 16, deployed 30 Dec 2026).
- **The owner decided (30 Dec 2026): the middle of a large city stays as deadly as it is, and the game only warns** (这里人太多) before a new game starts there, and lets it start all the same. No third spread rule. Quiet places stay as easy as they are until the owner has played. The warning is built on the branch `claude/crowded-warning`, to be merged and deployed ("The warning before a crowded place" under the numbers of step 8).
- **The owner plays part 2 as a whole**: ten things in one new game, the first list below, with `docs/look/part2.html` before it.
- **Until Tuesday 29 Dec 2026, 4:00 in Singapore, easy work goes to the owner's Antigravity** (the owner, 27 Dec 2026: usage here is low). Its prompts are in `docs/handoff/antigravity-prompts.md`; it works on branches `antigravity/…` and writes a report into `docs/handoff/`. The main session checks and merges.
- **The owner listens** (the first list below). How loud and how far each sound is stands in `src/content/sounds.ts`, how it is made in `src/render/sound/synth.ts`: nobody has heard any of it on a real speaker yet, only measured it.
- **Left of the mending** (`docs/superpowers/plans/2026-12-27-mending-after-step4.md`): task 6 of part A, escalators in hotels and towers that stand open. Their walls are walls of the plan: shelves and pictures are set against them, and the turned do not see through them. Glass there is a new kind of wall for the plans of new games, with a rule's version for floors that were visited, and not a change of drawing.
- **The owner tries the stations** (the list "Stations, trains and escalators" below), in a new game: older ones have none of it but the escalators.

- **The owner tries the fight by touch** (its list is the first below) and says what to turn: every number is in a table, named under "The tables of the fight".
- **The owner starts a new game in their own neighbourhood** and says what is still wrong there: nobody here has seen it. Only new games have what step 10 changed.
- **The owner plays part 1 as a whole on the iPad** (one list below, the most important first).
- **The owner tries steps 1, 2 and 3 of part 2** (their lists are below, after that of the fight).
- **Portrait parts.** The second batch and the redraws are cut and on `docs/look/portraits.html`. Nine of the eleven poor parts were drawn again by `docs/portraits/again2-brief.md` and are in (folders `f-again2`, `m-again2`). The image agent could not make two show at the size of a portrait and left them: the woman's mark 07 and mouth 23, both scars on the lip. They stay in use as weak parts.
- **The owner tries locks, clothes and guns** (the first list below) and says what to turn: "The tables of locks and guns" names them.
- **Asked by the owner on 27 Dec 2026, not planned yet:**
  - **The player chooses their exact drawn portrait** when portraits come into the game, part by part. That exact combination is then given to nobody else; each part alone still is.
  - Bicycles, motorbikes and a train that are ridden are built (step 7); **ropes and ladders** are step 7b there; **powers that move a person** (high jumps, walls, flight, floating things) are written into the whole-game design for part 4.
- **Portraits.** All raw pictures are on the branch `portraits/full` (386 by the owner's image agent). The tool in `scripts/portraits/` cuts, stacks and repaints them, living and dead; `docs/look/portraits.html` is for the owner to judge.
- **Part 2, survival.** The owner answered the questions (`docs/superpowers/specs/2026-12-26-part2-questions.md`); the design is `docs/superpowers/specs/2026-12-26-part2-survival-design.md` and is approved (26 Dec 2026). Its section 15 is the order of steps; each needs a plan.

## Try first: faces

In a new game, or in an old one behind 外貌:

1. Make a person with 五官: a tab for each kind, a tap for each part. Is anything hard to hit, too small, or slow to come?
2. 随机 a few times. Say which faces look wrong; a part is named by its kind and number.
3. Change skin, hair colour and hair: the small person goes along. Within the same length 小人的发型 gives others.
4. Open 背包, put on glasses, a dust mask and a woolly hat: the portrait has them. Helmets, a gas mask and sunglasses show too, but no motorcycle helmet on a woman and no cap on a man.
5. Search one of those you put down: their face, dead. Search them again: the same.
6. Get a cut on the head, look at the body, bind it: a plaster.
7. When you die you see your own face dead. Say if you do not want that (`dies` in `src/game/play.ts` and `deathScreen`).

### What portraits cost (measured 30 Dec 2026, Chromium painting in software; an iPad is faster)

| Side of a part | All 740 files | One face: work | One face: until it is there |
|---|---|---|---|
| **640, as shipped** | 6.5 MB | 0.09 to 0.12 s | 0.26 to 0.33 s |
| 512 | 4.9 MB | 0.12 to 0.17 s | 0.32 to 0.48 s |
| 384 | 3.2 MB | 0.07 to 0.11 s | 0.17 to 0.26 s |

The differences in time between 640 and 512 are noise of the machine; making is spread over frames, 5 ms in each or a quarter of a slow one, and no frame had more than 10 ms of it. A part that is opened is 3.3 MB at most (colour and shares of paint), but only the box with something in it is kept: 16 MB in all while a face is being changed, and nothing once it is made. A made portrait is 1.5 MB at the largest, and 8 MB of them are kept. On an iPad (two pixels a point) the portrait is some 620 pixels wide where a person is made, 540 high at the end, 480 high for one who is searched, 360 at the body, 320 in the bag. So 640 is what the largest needs, and it is shipped. The parts go into the build as 32 packs, one for each kind.

## Part 2, step 6: event to sound

Audit of every event emitted today across `Crowd.happened` (`src/sim/zombie/crowd.ts`), `Fight` `Told` (`src/sim/fight/fight.ts`), `Living` `News` / `Doing` (`src/game/living.ts`), and doors (`src/sim/building/passing.ts`, `src/game/doorways.ts`, `src/game/lift.ts`), mapped to synthesized Web Audio sounds:

| Source | Event / state | Sound id | How it sounds & notes |
|---|---|---|---|
| `walk` + `person` walk cells | Player footstep (`speed`, `crouched`, surface underfoot) | `step-road`, `step-pavement`, `step-grass`, `step-tile`, `step-wood`, `step-carpet`, `step-metal`, `step-platform` | Filtered noise tap timed to walk/run/creep cells; crouching nearly silent |
| `doorways.ts` / `passing.ts` | Door opened or pushed shut (`HungDoor.kind`) | `door-wood-open`, `door-wood-shut`, `door-metal-open`, `door-metal-shut`, `door-glass-open`, `door-glass-shut`, `door-slide`, `door-carriage`, `door-shutter` | Short creak, latch click, slide whoosh, or thud by `HoldKind` |
| `lift.ts` (`createRide`, `Cars`) | Lift doors close/open, ride hum | `lift-door`, `lift-chime` | Soft mechanical slide + gentle arrival tone |
| `Crowd.happened` | `groan`, `noticed`, `woken`, `reach` | `turned-groan`, `turned-hunt` | Low formant groan (wandering) or sharper raspy groan (hunting), distance <= 40 m, `MUFFLED` wall/floor attenuation, stereo pan |
| `Crowd.happened` / `Crowd.bodies` | `step` / moving nearby bodies | `turned-step` | Soft dragging shuffle timed per nearby moving body, distance + wall/floor + pan |
| `Crowd.happened` | `beat` | `door-beat` | Heavy dull thump at door spot, distance + wall/floor + pan |
| `Crowd.happened` | `beat`, `gave` with `holds` of glass (shops, panes, trains) | `door-beat-glass`, `glass-break` | A pane that rattles, and one that falls |
| `Crowd.happened` | `gave` (noise `crash`) | `door-crash` | Loud splintering burst at door spot, distance + wall/floor + pan |
| `Crowd.happened` | `lurch`, `grabbed` | `turned-lurch` | Quick raspy exhale / grab rustle |
| `Crowd.happened` | `struck`, `fell`, `died` | `body-fall` | Dull thud when one falls or dies (`struck` covered by `Fight` `lands`) |
| `Crowd.happened` | `lost` | *(silent)* | State transition only |
| `Fight` `Told` | `swings` (`blow`, `shove`, `kick`) | `swing-light`, `swing-heavy`, `shove`, `kick` | Short air whoosh or cloth/foot sweep |
| `Fight` `Told` | `lands` (`how`, `blow.weapon.skill`, `blow.weapon.loud`) | `hit-blunt`, `hit-blade`, `hit-clang`, `hit-shove`, `hit-kick` | Short impact thud, crisp slice, or metallic ring; nothing gory |
| `Fight` `Told` | `misses` | *(covered by `swings`)* | Swing already sounded |
| `Fight` `Told` | `held` | `held-grab` | Close cloth grab + heartbeat bed starts |
| `Fight` `Told` | `freed` | `held-free` | Shove-off burst + exhale |
| `Fight` `Told` | `wound` (`bite`, `scratch`, `bruise`, `turned`) | `wound-bite`, `wound-hit` | Sharp crunch/snap for bite, dull thud for bruise/scratch |
| `Fight` `Told` | `noise` (`struggle`) | `struggle` | Short muffled scuffle while held |
| `Fight` `Told` | `breath`, `hurt`, `worn`, `learns`, `done`, `gone` | *(silent / `News` handles `broke`)* | Continuous stats or UI only |
| `Living` `News` | `woke` | `ui-wake` | Soft low rising tone on waking |
| `Living` `News` | `power-off`, `power-cut` | `power-down` | Pitch-dropping electrical whine as power dies; stops power hum beds |
| `Living` `News` | `power-back` | `power-up` | Short hum swell |
| `Living` `News` | `winded` | `breath-pant` | Out-of-breath exhale (also driven by low stamina after running) |
| `Living` `News` | `broke` | `weapon-break` | Short wood/glass snap |
| `Living` `News` | `fell`, `hunted`, `moving`, `power-warns`, `water-brown`, `water-off`, `ill`, `batteries`, `torch-out`, `not-tired`, `kept`, `bleeds`, `fever`, `fester`, `sewn-badly`, `hurt`, `dull`, `held`, `freed`, `behind-door`, `no-way`, `cannot-hold`, `refused` | *(notice only; `hurt`/`held`/`freed` sounded via `Fight`)* | Visual notification or already sounded |
| `Living` `on.died` | Player death | `ui-death` | Low descending tone on death |
| `Living` `Doing` | `eat`, `drink`, `fill`, `cook`, `boil`, `pill`, `clean`, `bind`, `sew`, `splint` | `hand-eat`, `hand-drink`, `hand-pour`, `hand-stove`, `hand-bandage` | Quiet, close hand sounds while doing |
| `Mishaps` | `fell`; cut by glass underfoot or in a frame; a step on glass | `body-fall`, `wound-hit`, `step-glass` | A thud of their own; crunching under each step |
| `Living` `clicked` | `turnLamp`, `turnTorch` | `switch-click` | Crisp plastic click |
| `Things` / `play.ts` | Searching (`RUMMAGES`), opening/closing bag (`toggleBag`) | `hand-rummage`, `bag-zip` | Soft rummaging rustle; short zipper sweep |
| `Body` state | Low stamina after running; held or badly hurt (`health < 0.45`) | `bed-breath`, `bed-heartbeat` | Low rhythmic breath / heartbeat bed |
| `Motoring` | An engine that is on, by pace; wheels on a road, a chain | `motor`, `wheels` (beds) | A low growl that rises; a hiss of tyres, or the tick of a bicycle |
| `Motoring` | Doors, a key pressed, starting, stopping, the horn | `car-door`, `car-chirp`, `engine-crank`, `engine-off`, `horn` | A thud, two pips, a starter that turns, an engine that dies away, two tones |
| `Motoring` | A crash, a bump, a kerb that is too much, brakes | `crash`, `bump`, `tyre-burst`, `tyre-skid`, `glass-break` | Crumpling metal and glass by how hard it was |
| `Rails` | A train starts, goes, stops | `train-bell`; `motor` and `wheels` (beds) | A chime; a hum and rolling that rise with its pace |
| World state | Rain strength, wind, indoor power hum & fridges, powered escalators, running tap | `bed-rain`, `bed-wind`, `bed-hum`, `bed-escalator`, `bed-tap` | Smoothly fading looping beds |
| `Climber` / `play.ts` | A hand further on a ladder, on a rope, a leg over a sill or a fence, feet on the ground again | `climb-ladder`, `climb-rope`, `climb-sill`, `climb-land` | A light ring of metal, a creak of fibre, cloth over wood, a soft double thud; by how far they got |
| `Climber` | A ladder set or taken, one that falls, a rope tied or loosed | `ladder-set`, `ladder-fall`, `rope-tie` | Two knocks of metal, a clatter, a rub of rope |
| `Climber` | A pane that is opened or shut (one beaten in is `glass-break`) | `pane-open`, `pane-shut` | A frame that slides, and one that closes |
| UI (`ui/`) | Button press | `ui-tick` | Soft short tick on button click |

## Numbers from part 2, step 1

**What holds things** (`node scripts/containers.ts <landmark> [one building of so many]`): pieces of furniture that something is in, by its `goods`. One building of six was furnished on its lowest floors, in the middle and at the top, and stands for the others, so these are good to a fifth or so. Beds are not counted: nothing is in them.

| | Buildings | Containers | food | drink | medicine | tools | clothes | books | electronics | home | money | weapons | records | fuel | materials | Cars in the streets |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| bowdoin-square | 355 | 340,855 | 32,242 | 2,432 | 8,789 | 1,597 | 35,936 | 10,052 | 3,975 | 60,461 | 706 | 0 | 170,468 | 104 | 0 | 176 |
| digbeth | 165 | 27,473 | 2,196 | 648 | 434 | 1,702 | 2,984 | 1,620 | 2,059 | 8,696 | 170 | 0 | 4,282 | 1,306 | 798 | 309 |
| harvard-yard | 119 | 167,717 | 7,882 | 2,762 | 2,234 | 1,148 | 22,377 | 25,030 | 17,863 | 56,401 | 188 | 0 | 29,246 | 53 | 0 | 92 |
| jurong-east | 191 | 315,382 | 36,388 | 3,894 | 9,217 | 4,704 | 57,679 | 23,023 | 9,717 | 66,893 | 2,650 | 0 | 81,565 | 352 | 0 | 20 |
| levittown | 141 | 13,460 | 1,736 | 275 | 723 | 525 | 2,685 | 1,182 | 1,091 | 3,475 | 142 | 0 | 812 | 36 | 0 | 623 |
| marina-bay-sands | 232 | 731,229 | 39,315 | 11,697 | 8,289 | 18,060 | 127,893 | 58,019 | 25,642 | 238,180 | 11,754 | 0 | 183,666 | 896 | 244 | 138 |
| sapporo-station | 134 | 132,292 | 7,620 | 1,925 | 3,393 | 563 | 15,243 | 10,428 | 2,517 | 23,233 | 1,147 | 0 | 64,239 | 8 | 0 | 45 |
| shibuya-crossing | 450 | 182,856 | 26,407 | 5,172 | 5,490 | 3,924 | 35,341 | 13,243 | 5,130 | 48,597 | 2,648 | 0 | 25,485 | 116 | 0 | 15 |
| toa-payoh | 67 | 183,429 | 34,521 | 1,046 | 7,838 | 2,863 | 43,523 | 13,375 | 7,646 | 29,052 | 595 | 0 | 22,018 | 207 | 0 | 105 |
| lalibela | 112 | 1,953 | 365 | 32 | 83 | 72 | 391 | 303 | 52 | 329 | 15 | 0 | 78 | 0 | 0 | 14 |
| kansas-crossroads | 6 | 308 | 15 | 6 | 27 | 14 | 57 | 20 | 6 | 73 | 2 | 0 | 13 | 1 | 67 | 0 |

On average a building holds: flats 925, house 44, shop 633, office 3,009, public 194, misc 10, food 97, police_fire 333, hospital 803, station 1,432, school 2,747, hotel 1,425, industrial 98, parking 300, mall 29,235, supermarket 1,973. A home has some 17 in a block of Shibuya and 49 in a house of Levittown; a supermarket of 4,900 m² 750 in its food hall; an office floor of a firm 20 to 60, a large one some 350.

**Where one stands to search.** Pieces with a `stand` had their place free on every floor looked at. Those that need none (bedside tables, shelves and coats on walls, suitcases, a television in a corner) have a spot within an arm's length in all but 0.1 to 0.4% of cases; from there somebody leans over from up to 2 m (`standAt` in `src/sim/things/reach.ts`). The sweep holds every landmark to that.

**What lies in them** (`node scripts/loot-sheet.ts <landmark> <kind>`, twelve of each or as many as there are, on average):

| | Containers | of them empty | Things | Weight | Food for one person |
|---|---|---|---|---|---|
| A flat in Shibuya | 17 | 2 | 84 | 29 kg | 4.9 days (0.3 to 14.9) |
| A house in Levittown | 49 | 5 | 271 | 81 kg | 5.8 days (2.4 to 11.3) |
| The food halls of Levittown's supermarkets | 516 | 9 | 7,629 | 3.1 t | 1,707 days (933 to 2,481) |
| Its chemists | 600 | 8 | 8,806 | 1.2 t | 72 days |
| An office floor in Sapporo | 109 | 12 | 619 | 97 kg | 7.7 days |
| A works or warehouse in Digbeth | 147 | 12 | 5,010 | 3.6 t | 392 days (0 to 2,480: some store food) |

One supermarket feeds one person for years while nothing spoils and nobody else takes any. That is what the shelves of a real one hold; step 2 lets fresh food spoil, and the steps with other people let shops be emptied.

**What a save grows by**: 5,000 opened containers and 2,000 piles put down are 280 KB more in storage and 52 KB more in an exported file (`tests/unit/sim/things/saveSize.test.ts`).

**The pictures**: all 349 are drawn, on six sheets of 1,536 by 1,536 and one of small ones for the world, 2.3 MB in all. The app keeps them for playing without internet. The 349 raw ones stay on the branch `art/things` (117 MB unpacked); never merge it into `main`.

**What it costs to draw**: 500 piles lying in the largest hall of Levittown and of Marina Bay Sands add one or two calls and at most 6,000 triangles; at Medium the fuller of the two is then at 165,528 triangles and 71 calls, of 200,000 and 75. Textures grow by 3 MB when the first thing lies about.

**The long walk** (`tests/walk/haul.spec.ts`) searches a house in Levittown from room to room: 31 pieces on two floors, all of them reached, and its food carried out to the street.

### What later steps find

- `lockOf` in `src/content/loot/fills.ts` says which pieces can have a lock, for step 5.
- `felt` and `paceOf` in `src/sim/things/carry.ts` say what a weight does to walking and running; the body's own `effectsOf` is multiplied with it in `play.ts`.

## Numbers from part 2, step 2

**How fast the body moves** (`node scripts/days.ts`; the table is `src/content/body.ts`): awake an hour takes 100 kcal, 100 ml and an hour of rest; asleep 70 kcal and 45 ml, and it gives 2.1 hours of rest in a good bed. 2,600 kcal, 2,100 ml and 16 hours go in at most.

| Living so | The next morning | Day 3 | Day 4 | Day 8 | In the end |
|---|---|---|---|---|---|
| Two meals, two litres, a bed | well | well | well | well | well on day 14, the same every morning |
| One litre a day | a little thirsty | parched, pace 0.94 | the same | the same | the same: nobody dies of it |
| Nothing to eat | peckish | weak, pace 0.84 | the same | health 0.67, pace 0.70, no running | dies on day 12 |
| Nothing to drink | parched, pace 0.94 | health 0.92, pace 0.66 | dies at two in the afternoon | | |
| Never lies down | very tired, pace 0.94 | falls asleep on the spot some 42 hours after waking | | | |
| A sofa every night | well | well | well | well | 7.7 hours of rest left on day 14, where a bed leaves 15 |

A run from full breath lasts some hundred seconds of play and is back after thirty (sitting) to eighty (walking); hunger, thirst, tiredness and weight shorten it. So whoever is sent far with a run comes there later than before: twenty buildings of Shibuya took 24.3 minutes of play without breath and take some 30 with it. Spoiled food makes ill in six of ten cases, raw meat in four, bad water in four, food that is going in one of sixteen: weak for 16 to 26 hours, from one to four hours later.

**When things fail**: the power on day 4 to 9, after 26 to 46 hours of flickering and short cuts of 4 to 38 minutes; the water on day 7 to 14, two to five days after the power, brown for a day before. Seed 1 (the stills and tests): power on day 5 at seven, water on day 10.

**What is still good** (`node scripts/loot-sheet.ts <landmark> <kind> <how many> brief`, power gone in the middle of day 6), days for one person: food as it is, food that wants a pot, drink.

| | Day 1 | Day 7 | Day 14 |
|---|---|---|---|
| A flat in Shibuya | 2.3, 2.5, 1.2 | 1.7, 2.2, 0.8 | 1.6, 2.2, 0.8 |
| A house in Levittown | 3.8, 0.7, 0.9 | 3.5, 0.5, 0.7 | 3.3, 0.5, 0.6 |
| A convenience shop in Shibuya | 111, 39, 30 | 100, 32, 25 | 99, 28, 24 |
| An office floor in Sapporo | 5.2, 1.1, 5.8 | 4.8, 0.1, 5.6 | 4.6, 0.0, 5.5 |
| A supermarket in Levittown | 928, 479, 536 | 783, 330, 473 | 682, 288, 358 |

So a home feeds one person for four or five days and has one day of drink in it: after the water stops it is water that sends somebody out, not food. A cistern holds 6 to 9 litres, a boiler 90, both once.

**What can be used** (`node scripts/uses.ts`), on average:

| | Beds | Seats | Water | Stoves | Cold places |
|---|---|---|---|---|---|
| A flat | 1.2 | 6.2 | 3.8 | 1.0 | 1.0 |
| A house | 2.5 | 10.6 | 3.6 | 1.2 | 1.0 |
| A floor of a hotel | 12.8 | 189 | 33 | 1.9 | 7.4 |
| A floor of offices | 0 | 50 | 15 | 0.5 | 4.5 |

**The kept morning** is 0.8 KB beside a fresh game. Beside one with 5,000 opened containers and 2,000 piles it is 281 KB in storage and 53 KB in an exported file, as much as those are themselves (`saveSize.test.ts`).

**What it costs to draw**: nothing that can be measured in the fullest street and hall with the turned (Shibuya: 106 calls and 177,672 triangles at High, 67 and 88,089 at Medium, as before). By night with a torch and no power Medium is at 96,045 triangles, 69 calls and 30 MB at most. A night of eight hours is some 8,000 stretches of the rules, 0.1 ms each here.

## Numbers from part 2, step 8

**Who lives.** 120 lives on the tables before this step and 120 on those of now, each two weeks long: ten a place for careful and plain, four for careless, by the same player, the same seeds and the same code (`node scripts/weeks.ts`, kept in `scripts/weeks-numbers.json`).

| Place | Who | Alive after 3 days, before | now | After 7, before | now | After 14, before | now | Days lived, before | now |
|---|---|---|---|---|---|---|---|---|---|
| Levittown | careful | 10 of 10 | 9 of 10 | 10 of 10 | 8 of 10 | 9 of 10 | 8 of 10 | 14.0 | 14.0 |
| Levittown | plain | 10 of 10 | 10 of 10 | 10 of 10 | 10 of 10 | 6 of 10 | 10 of 10 | 14.0 | 14.0 |
| Levittown | careless | 1 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0.9 | 0.3 |
| Lalibela | careful | 10 of 10 | 10 of 10 | 10 of 10 | 10 of 10 | 8 of 10 | 9 of 10 | 14.0 | 14.0 |
| Lalibela | plain | 10 of 10 | 10 of 10 | 9 of 10 | 10 of 10 | 7 of 10 | 9 of 10 | 14.0 | 14.0 |
| Lalibela | careless | 4 of 4 | 4 of 4 | 1 of 4 | 1 of 4 | 0 of 4 | 0 of 4 | 5.8 | 5.7 |
| Toa Payoh | careful | 8 of 10 | 8 of 10 | 3 of 10 | 6 of 10 | 2 of 10 | 4 of 10 | 4.3 | 8.8 |
| Toa Payoh | plain | 4 of 10 | 5 of 10 | 2 of 10 | 2 of 10 | 0 of 10 | 0 of 10 | 1.8 | 2.9 |
| Toa Payoh | careless | 1 of 4 | 1 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0.4 | 0.5 |
| Shibuya | careful | 3 of 10 | 4 of 10 | 0 of 10 | 0 of 10 | 0 of 10 | 0 of 10 | 1.3 | 2.6 |
| Shibuya | plain | 3 of 10 | 3 of 10 | 0 of 10 | 0 of 10 | 0 of 10 | 0 of 10 | 1.4 | 2.2 |
| Shibuya | careless | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0.3 | 0.4 |
| Marina Bay | careful | 3 of 10 | 1 of 10 | 3 of 10 | 1 of 10 | 3 of 10 | 1 of 10 | 1.0 | 1.0 |
| Marina Bay | plain | 1 of 10 | 3 of 10 | 1 of 10 | 3 of 10 | 0 of 10 | 3 of 10 | 1.1 | 0.8 |
| Marina Bay | careless | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0.2 | 0.2 |
| **all** | careful | 34 of 50 | 32 of 50 | 26 of 50 | 25 of 50 | 22 of 50 | 22 of 50 | 10.3 | 7.4 |
| **all** | plain | 28 of 50 | 31 of 50 | 22 of 50 | 25 of 50 | 13 of 50 | 22 of 50 | 5.3 | 6.3 |
| **all** | careless | 6 of 20 | 5 of 20 | 1 of 20 | 1 of 20 | 0 of 20 | 0 of 20 | 0.4 | 0.4 |

What it says, and what it does not:

- **Turning the tables did nothing that can be shown for somebody careful** (22 of 50 before and now), and probably helped somebody plain: 13 of 50 before, 22 now. A difference like that comes by luck about one time in eleven.
- **What the plan asked (nine in ten careful, half to two thirds plain) holds in quiet places only.** In Levittown and Lalibela 17 of 20 careful ones live, before and now, and of the plain ones 19 of 20, which is more than was asked (13 before). In Toa Payoh 4 of 10 and none, in Shibuya nobody, at Marina Bay 1 and 3 of 10.
- **Somebody careless** dies on the first day as a rule, in the open country of Lalibela after about six.
- They die of teeth: of the 76 deaths of now 53 come while they are held, 19 of blood lost after it, 4 of thirst. The player is a program with plain habits. A person sees more, and also makes other mistakes.

| Who, now | Food found within 100, 300, 800 m (days) | Drink | Wounds | Bites | Fevers | Treated | Nights shut in | Times out | before the water failed | Put down | Ran from | km on foot | on wheels |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| careful | 3.3, 8.2, 0.5 | 1.3, 3.8, 0.2 | 14.1 | 5.2 | 0.2 | 5.6 | 79.5% | 6.9 | 7.4 | 1.6 | 5.8 | 4.7 | 0.1 |
| plain | 3.1, 6.7, 1.4 | 1.0, 2.5, 0.6 | 15.0 | 6.0 | 0.4 | 10.0 | 85.3% | 9.7 | 11.2 | 2.9 | 6.7 | 6.5 | 0.3 |
| careless | 0.9, 1.6, 0.0 | 0.6, 0.6, 0.0 | 17.3 | 7.6 | 0.1 | 0.6 | 0.0% | 3.6 | 6.0 | 0.6 | 3.8 | 1.0 | 0.5 |

(Food and drink are what one life found, in days for one person. The means are low because half of the lives end within some days. In Levittown and Lalibela a careful life finds 18 days of food, goes out 11 times, 17 of 18 at least three times before the water fails, has 5 wounds, 1.4 of them bites, and runs from somebody twice.)

**What was turned**, and by which table. Nothing that a save has seen: no contents, no spread, no doors, no vehicles, no day on which something fails.

| Table | Number | Before | Now | Because |
|---|---|---|---|---|
| `HOLD` in `zombies.ts` | `weak`, strength without breath | 0.24 | 0.4 | the commonest death in the lives: held by two with no breath left, from full health to nothing in half a minute with no way out |
| | `bites`, `scratches` each half second | 0.085, 0.09 | 0.075, 0.085 | the same |
| | `overrun`, health a second for each of three | 0.03 | 0.004 | held by four somebody whole was dead in 17 s |
| `SEEN`, `LOOKS` there | crouched; how wide they look | 0.42; 93° to each side | 0.37; 78° | keeping low and going round behind them did not help enough in the street |
| `MIND` there | `knows`, `searches` | 3 s, 24 s | 2 s, 16 s | whoever got out of sight was found again |
| `HOLDS` in `holds.ts` | blows for a door between rooms, with glass, of a shop, that slides | 46, 34, 52, 95 | 80, 50, 90, 130 | a door shut behind one gave no time to do anything in |
| `WOUNDS` in `wounds.ts` | a bite: health at once, an hour | 0.05 to 0.11, 0.05 | 0.03 to 0.07, 0.04 | "frightening and not a sentence" |
| `TAKES_FROM` there | what a hurt arm and hand leave of blows | 0.62, 0.74 | 0.71, 0.82 | below |
| `BLOWS.hurt` in `weapons.ts` | how sure, hard and quick blows are with nothing left | 0.5, 0.6, 0.3 | 0.65, 0.7, 0.65 | with four wounds and a cleaver, 25 of 100 died against a single one and 69 had a new wound; now 0 to 2 and about 50 |
| `OPEN_HEALS`, `FESTER.takes`, `FEVER.pace` there | | 0.5, 0.0035, 0.72 | 0.7, 0.002, 0.8 | a fever that made somebody slower than those who follow ended lives on the way to water |
| `HEALTH.heals` in `body.ts` | an hour | 0.012 | 0.018 | nobody was well again before the next trip out |
| `STAMINA.gives` there | standing, walking | 2, 1.2 | 2.6, 1.7 | breath was gone for good after the first of two |

**What did not change**: fights of somebody unhurt (`node scripts/fights.ts`, 200 to 300 of each). The odds that the owner knows are the same; what is lost in them is less.

| With | Against | Won, before | now | Died, before | now | Has a wound, before | now | Health left, before | now |
|---|---|---|---|---|---|---|---|---|---|
| bare hands | 1 | 35% | 37% | 0% | 0% | 34% | 26% | 0.97 | 0.99 |
| bare hands | 2 | 0% | 0% | 0% | 0% | 97% | 96% | 0.73 | 0.88 |
| bare hands | 3 | 0% | 0% | 31% | 1% | 99% | 99% | 0.49 | 0.73 |
| cleaver | 1 | 99% | 100% | 0% | 0% | 13% | 13% | 0.99 | 0.99 |
| cleaver | 2 | 69% | 74% | 0% | 0% | 67% | 63% | 0.91 | 0.94 |
| cleaver | 3 | 15% | 21% | 7% | 0% | 94% | 92% | 0.72 | 0.85 |
| bat | 1 | 100% | 100% | 0% | 0% | 2% | 3% | 1.00 | 1.00 |
| bat | 2 | 82% | 85% | 0% | 0% | 52% | 50% | 0.94 | 0.96 |
| bat | 3 | 17% | 21% | 8% | 0% | 91% | 90% | 0.74 | 0.86 |

A wound heals in as many days as before (`node scripts/days.ts`).

**What the plan asked besides who lives:**

- **Food and water.** A home feeds one person for some days and never for two weeks: 6.9 days in Toa Payoh, 7.2 in Levittown, 4.8 in Shibuya, about half of it wanting a pot, with 1 to 2 days of drink. Shops hold plenty: a restaurant in Levittown 80 days of food and 17 l of water. Nobody starved in week one with a shop in reach.
- **A bite** brings a fever in 30 to 75 of 100 by how deep it is, in a fifth of that when it is cleaned within the hour, and never with medicine within a day. That was right and stayed.
- **A car** is heard by all within a hundred metres and a bicycle by hardly anybody: along the same 60 to 90 m, 24 to 75 come for a car, 28 to 52 for a scooter, 7 or 8 for a bicycle, one for somebody on foot (`node scripts/drives.ts street`). A car carries what nobody can.
- **A gun** (a pistol from 12 m, 60 fights): one of them is down in 7 s with no scratch; three in 23 s, and 28% have a wound; five are won by 18%. And the shot is heard over 250 m.

### The middle of a large city

**It kills careful people too, and nothing that was turned or tried mends that.** How many of them there are is the spread's, and saves have it. Around the pin of a new game, out of doors, on the sixth day at ten: none within 60 m in Levittown and Lalibela, 2 in Toa Payoh, 9 in Jurong East, 14 in Shibuya, 46 at Marina Bay; within 120 m 1, 1, 18, 94, 48 and 317 (420 is the most there can be).

Two cures were tried in a copy, ten lives a place and kind, against the ten of the table above:

| | Alive after 7 days | after 14 | Days lived, the middle one |
|---|---|---|---|
| Shibuya, careful: as it is | 0 of 10 | 0 | 2.6 |
| beginning in a home that is empty | 3 | 0 | 2.6 |
| as many in the streets as in Toa Payoh (0.4 of them) | 7 | 2 | 10.8 |
| Shibuya, plain: as it is, from a home, thinner streets | 0, 2, 3 | 0, 0, 1 | 2.2, 1.4, 2.5 |
| Marina Bay, careful: as it is, from a home, thinner streets (0.06 of them) | 1, 0, 2 | 1, 0, 1 | 1.0, 0.9, 2.4 |
| Marina Bay, plain: the same | 3, 2, 1 | 3, 1, 0 | 0.8, 1.2, 1.1 |
| Toa Payoh, careful: as it is, from a home | 6, 5 | 4, 5 | 8.8, 9.7 |

So **beginning at home changes nothing**, and thinner streets help only somebody careful in Shibuya. Those behind the doors of flats and shops are as much of it as those in the street. The owner chose the first of these on 30 Dec 2026:

1. **Say it before** (our pick): the screen that warns of a place with hardly any map also says 这里人太多 for one like this, and starts all the same. The place that is picked is then how hard the game is. Half a day's work, and no rule changes.
2. **A third spread rule** with fewer of them in such places, in the streets and behind doors both. That has to be tuned by `weeks.ts` first; thinning the streets alone is not enough. The second rule stays for games that have it.

### The warning before a crowded place

**The measure** is how many grown people the census has in the buildings within 150 m of the pin at half past nine, on each hectare (`src/sim/outbreak/crowding.ts`). From **350** on a place is crowded. The six landmarks that had no lives yet got theirs for it (`node scripts/weeks.ts`, the same player, seeds from 1 on, the tables of now); those are only here, not in `scripts/weeks-numbers.json`.

| Place | People a hectare (seeds 1 to 6) | Alive on day 14, careful | plain | Days lived, the middle one, careful | plain | Warned |
|---|---|---|---|---|---|---|
| Kansas crossroads | 0 | 4 of 5 | 2 of 5 | 14.0 | 11.2 | no |
| Lalibela | 1 | 9 of 10 | 9 of 10 | 14.0 | 14.0 | no |
| Levittown | 95 to 110 | 8 of 10 | 10 of 10 | 14.0 | 14.0 | no |
| Harvard Yard | 187 to 188 | 7 of 10 | 4 of 10 | 14.0 | 10.2 | no |
| Digbeth | 207 to 223 | 8 of 10 | 6 of 10 | 14.0 | 14.0 | no |
| Toa Payoh | 536 to 569 | 4 of 10 | 0 of 10 | 8.8 | 2.9 | yes |
| Shibuya | 911 to 943 | 0 of 10 | 0 of 10 | 2.6 | 2.2 | yes |
| Bowdoin Square | 1,051 to 1,058 | 0 of 5 | 0 of 5 | 6.6 | 1.2 | yes |
| Sapporo station | 1,200 to 1,222 | 0 of 5 | 0 of 5 | 1.4 | 1.5 | yes |
| Jurong East | 1,461 to 1,570 | 3 of 5 | 0 of 5 | 14.0 | 3.7 | yes |
| Marina Bay | 4,312 to 4,340 | 1 of 10 | 3 of 10 | 1.0 | 0.8 | yes |

- **The cut is clear**: 67 of 90 live where there is no warning, 11 of 90 where there is one, and no landmark lies between 223 and 536. What is not known is what happens between those two numbers.
- **There is one grade, not two.** Above the cut more people do not mean fewer who live: Jurong East has nearly three times as many as Toa Payoh and comes out no worse. So nothing measured here could say "very crowded" and be right.
- **Harvard Yard is the nearest to a warning** by its lives (11 of 20).
- **Why 150 m.** Landmarks were recorded with 300 to 800 m around them and a game has 800, so only what is near the pin can be compared. Within 200 m Harvard Yard and Toa Payoh have the same number (some 440), and at 150 m they are nearly three times apart.
- **Where to turn it:** `CROWDED_FROM` and `AROUND` in `src/content/crowding.ts`; the words are `crowded…` in `src/content/strings/zh.ts`. `crowding.test.ts` holds every landmark to its lives.
- Counting takes 0.1 s here for Marina Bay and 0.5 s for a place of 6,000 buildings, once, when the place is made. It was not measured on the iPad.

### What a frame costs

`node scripts/budget.ts` on all eleven landmarks, one level after the other and nothing else running: every street, the largest insides, the crowd, a fight among sixty dead, by torchlight, platforms and a car at speed. **All of it is inside, for the first time everywhere.** Four insides had been over the 75 calls of Medium: an office in Toa Payoh (83), the hall of the station in Sapporo (80) and the same with 500 piles lying (76), and a mall at Marina Bay (79). Every kind of thing in the street was one call as soon as one of it was near, also when all of them were beside or behind the picture. Now a kind that has nothing in the picture is left out (`look` in `src/render/city/props.ts`); at High what throws a shadow stays. Ninety views before and after are the same to the pixel.

| The most in any view | Triangles | Calls | Textures |
|---|---|---|---|
| High (400,000, 150, 64 MB) | 366,873 | 133 | 61 MB |
| Medium (200,000, 75) | 180,079 | 64 | 35 MB |

**Script** is what the machine here says least about: it paints in software, and a frame waits for the ones before it. `budget.ts` asks for the first six frames after the camera has jumped, in which shaders and new figures are made, and says 3.1 ms at Medium and 3.9 at High for the middle view, and up to 21 once. A hundred frames on end, in a fresh browser, `main` before this step and this one by turns (the middle one of a hundred, two runs each): a fight in Digbeth at High 2.9 and 2.7 before, 3.1 and 2.2 now; a street in Shibuya 2.3 and 1.8, now 2.2 and 2.2; Levittown 1.4 and 1.7, now 1.8 and 2.0; the office in Toa Payoh 3.7 and 2.5, now 2.8 and 2.8. So this step made no frame slower that can be told from noise, and an ordinary one is under the 4 ms. One in twenty takes 4 to 6 ms here. Only the iPad can say more.

### What step 8 left

- **Things in the street that give way to a car** (bins, cones, signs) were not made. A tree, a post and a parked car stopping it is right, a cone is not. How: what the squares beside each light thing were before anything was put there is kept, as it is for cars (`beside` in `walk.ts`); a square then is that, and the nearest of all that still stands. Which ones lie there is a new field of the save (version 17), and they are drawn turned on their side. A day's work with its tests; it was not worth the risk to the walk map at the end of a part.
- **Escalators that stand open in hotels and towers** were not begun: their walls are walls of the plan, and want a new kind of wall with a rule's version for floors that were visited.
- **Ladders under a roof over a door or an awning** still go through it: standing clear they would lean too flat to climb.
- **Climbing down a ladder may end in the side of a car** that was parked beside its foot, and at the low end of a platform a car that leaves may change up to six squares.
- **Which side a train's doors open to** is not in the save, and a vehicle in a hall right below rails would stop a train. Neither was ever seen.
- **A tap further off than 40 m always runs**, which is heard and costs breath. Whoever wants to be quiet has to tap nearer. The owner should say whether a far tap ought to walk.

## What the map holds (step 10)

`node scripts/layers.ts [landmark or lat,lon,radius] [layers] [values]` prints every layer and property of the tiles around a landmark. What the game reads since step 10, by landmark:

| | marina-bay-sands | shibuya-crossing | sapporo-station | levittown | bowdoin-square | harvard-yard | digbeth | lalibela | kansas-crossroads | toa-payoh | jurong-east |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Outlines (parts not counted) | 469 | 707 | 241 | 292 | 659 | 245 | 249 | 391 | 7 | 148 | 342 |
| of those by a machine, of no kind | 236 | 7 | 14 | 5 | 6 | 2 | 15 | 289 | 0 | 56 | 201 |
| roofs and shelters | 11 | 8 | 6 | 3 | 1 | 0 | 0 | 6 | 1 | 4 | 5 |
| with a kind of roof | 85 | 6 | 12 | 0 | 69 | 77 | 1 | 0 | 0 | 8 | 21 |
| Rail pieces on bridges, on the ground, in tunnels | 1, 0, 0 | 22, 27, 17 | 69, 0, 0 | 0, 0, 0 | 13, 0, 10 | 0, 0, 0 | 40, 30, 2 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 15, 0, 0 |
| Parking aisles, driveways | 199, 35 | 3, 2 | 6, 1 | 71, 7 | 13, 35 | 6, 19 | 38, 2 | 0, 2 | 0, 0 | 30, 54 | 91, 152 |
| One-way pieces | 369 | 188 | 38 | 37 | 148 | 103 | 76 | 0 | 0 | 87 | 330 |
| Areas of car parks | 7 | 2 | 11 | 16 | 20 | 15 | 24 | 0 | 0 | 10 | 6 |
| Ways into car parks | 16 | 6 | 5 | 0 | 11 | 3 | 0 | 0 | 0 | 10 | 12 |
| Platforms | 0 | 8 | 12 | 0 | 0 | 0 | 11 | 0 | 0 | 0 | 6 |
| Areas of bridges | 9 | 4 | 2 | 0 | 0 | 0 | 7 | 0 | 0 | 1 | 0 |
| Parks and gardens | 25 | 3 | 0 | 1 | 7 | 9 | 5 | 0 | 1 | 1 | 4 |
| Pitches, playgrounds | 4 | 2 | 0 | 1 | 6 | 0 | 0 | 0 | 0 | 1 | 19 |
| Bus stops | 26 | 43 | 24 | 4 | 6 | 12 | 29 | 0 | 0 | 13 | 34 |
| Benches, bins, lamps | 64 | 15 | 57 | 0 | 42 | 230 | 12 | 12 | 1 | 14 | 8 |
| Fences, walls, hedges | 4 | 3 | 1 | 1 | 26 | 37 | 46 | 9 | 2 | 0 | 0 |

**What was read wrongly before, and why.** Each was found at a public landmark; the older build shows them.

| What the owner saw | Where to see it | Why |
|---|---|---|
| Piers of a railway that are houses | Jurong East, along the viaduct: (-270, -339), (-235, -310), (-252, -325), (-199, -282) from its middle | Outlines drawn by a machine from pictures taken from the air (Google, Microsoft). They say nothing of what they are, and an outline with no kind was guessed to be a house or flats. In Singapore half of all outlines are of that sort, because people have drawn all real buildings already. |
| A footbridge that is a building | Shibuya, the deck at (20, 117) and the way at (199, 77); Marina Bay, on the road bridge at (87, -218) | The map has the deck as a building of no kind, and beside it, in another layer, the area of the bridge, which nobody read. |
| Two tracks that became one | Jurong East: both tracks of the East-West line were missing. Shibuya: 9 km of track lay on the street | A long track has up to ten marks (bridge from here to there, tunnel from there on). Where a tile's edge cut it, no mark held for most of it, so its height was not known: an underground line was then left out, and others were put on the ground. |
| Towers that are not there | Marina Bay Financial Centre, Jurong East station, Miyashita Park | They have a level below 0, which only means that something goes over a part of them. They were taken for cellars. |
| Towers that are low houses (nobody asked, but Singapore's blocks are drawn so) | Jurong East: a block of 38 floors had 2, J'Den 2 of 40; the HDB Hub in Toa Payoh 8 of 26 | The map gives their floors only on the parts of the building, and only the building itself was asked. |
| Bare parks, cars anywhere | every landmark | Playgrounds, pitches, benches, car parks with their lanes, ways into car parks and platforms were not read, or only as green and grey. |

**Which part of a long road a tile holds** is worked out now from the joints where other roads touch it: the map says how far along the road each is (`src/game/fetch/locate.ts`). Where there is no joint, the lines of bridges in another layer tell (`settle.ts`). In the recorded landmarks no road or track is left of which nobody knows the height.

**No second source.** The tiles have what matters. What they lack: the number of lanes, taxi stands, and the gates of parks. The game works those out by rule.

## Numbers from part 2, step 3

**People, and where the turned are** (`node scripts/outbreak-sheet.ts <landmark> 1 0,2,6,24,72`, seed 1):

| | People | Turned after 2 h | 24 h | 72 h | in streets | in homes | in other buildings | Homes that hold one | Gone | Dead |
|---|---|---|---|---|---|---|---|---|---|---|
| marina-bay-sands | 44,408 | 3,096 | 11,312 | 11,340 | 1,723 | 259 | 9,358 | 1 in 6.0 | 30,621 | 2,127 |
| shibuya-crossing | 30,533 | 1,077 | 4,615 | 4,668 | 850 | 466 | 3,352 | 1 in 6.4 | 24,487 | 801 |
| sapporo-station | 23,374 | 727 | 3,898 | 3,933 | 601 | 334 | 2,998 | 1 in 5.7 | 18,418 | 724 |
| levittown | 1,318 | 29 | 124 | 124 | 27 | 27 | 70 | 1 in 5.2 | 1,138 | 17 |
| bowdoin-square | 28,785 | 298 | 4,263 | 4,345 | 561 | 1,018 | 2,766 | 1 in 6.2 | 22,537 | 718 |
| harvard-yard | 15,245 | 172 | 908 | 912 | 169 | 91 | 652 | 1 in 8.6 | 14,009 | 158 |
| digbeth | 4,874 | 45 | 248 | 249 | 48 | 11 | 190 | 1 in 9.1 | 4,550 | 50 |
| jurong-east | 37,260 | 857 | 5,989 | 6,079 | 999 | 1,211 | 3,869 | 1 in 6.6 | 28,595 | 1,013 |
| toa-payoh | 12,298 | 165 | 1,636 | 1,715 | 210 | 899 | 606 | 1 in 7.0 | 9,120 | 202 |
| lalibela | 281 | 8 | 21 | 21 | 6 | 14 | 1 | 1 in 6.8 | 229 | 0 |

Working out three days takes 0.8 s at Marina Bay and under 0.5 s elsewhere, in steps, while the city is made.

**What drawing them costs** (`node scripts/budget.ts shibuya-crossing,marina-bay-sands high,medium,low http://localhost:4173 turned`; the budget is 150 calls and 400,000 triangles at High with 64 MB, half of the first two at Medium). The table is in `docs/look/outbreak.html`. The most in one view: at High 150 drawn at Marina Bay (78 calls, 173,603 triangles, 64 MB) and 139 in Shibuya (106 calls); at Medium 80 (67 calls, 88,411 triangles, 30 MB); at Low 40 (53 calls, 64,927 triangles, 29 MB). All of them are one mesh and their shades another, whatever their number. In a hall of a mall at Marina Bay it is 35 of them, 216,700 triangles, 101 calls and 65 MB, a megabyte over what the design allows. Measured again after step 1 was merged: the same.

**The rules' time a frame**, 420 bodies, a quiet machine here: 0.14 to 0.20 ms on average, under 1.8 ms in 99 of 100 frames, 7.7 ms at worst; with all of them drawn to one noise 0.26 to 0.37 ms, under 1.3 ms, 8.7 ms at worst.

**The save** (before the review; homes that one was in add some 50 bytes each): 292 of them remembered one by one, with doors, are 19 KB (4.6 KB packed); 364 are 26 KB (5.6 KB). At most it is the 420 near and 320 further off: some 50 KB (11 KB).

## What step 3 left

- **Joined with step 1**: whoever searches is heard (`'search'`, 5 m), what is carried and those who press around somebody both slow (`play.ts` multiplies them), E, B, I and Escape stand beside F and C, a tap finds a leaf, a thing or the floor, whichever is first along the line. The save is version 10: step 1's is 9 (`v8-levittown.json.gz` goes into it), this one after it (`v9-lalibela.json.gz`).
- **Step 2 joined these**: hurried time and sleep ask `isHunted()` and `wakes()`, panes that slide ask for power, and a torch or a lit window tells `light(at)`.
- **For step 5**: `noise('force', at)` for a door or a thing that is broken open. What lies about (`src/sim/outbreak/aftermath.ts`) is scenery in a list of its own beside a floor's things: bags and cases there could be searched once containers have a name for them. Furniture that is pushed before a door can add to what it holds (`HOLDS`, `DoorStates.hit`).

## What step 5 left

- **For part 3 (barricades)**: `DoorStates` knows for each door whether it is locked, broken, or only its lock is ruined (`isRuined`); such a door still shuts and holds less. `LOCKED_HOLDS` is what a lock adds.
- **Bows and crossbows** cannot be shot: one home in a thousand has one. They would be more rows in `GUNS` with a quiet noise, and arrows that can be picked up again.
- **Nobody shoots from a window or through one**: whoever is indoors and one in the street stand on two maps, and `isAtHand` knows only one at a time. The same holds from a platform down to the street.
- **How dark it is does not make a shot less sure**, and there is no light from the flash on the walls.
- **Rounds are not taken out of a gun again.** Whoever finds two pistols shoots the one empty and then the other.

## Numbers from part 2, step 4

Every number is on `docs/look/fight.html` with its table; `node scripts/fights.ts` and `node scripts/days.ts` make them again.

**Fights**, three hundred of each, by somebody rested who runs when it gets bad:

| With | One | Two at once | Three at once |
|---|---|---|---|
| bare hands | won 35%, away 65%; one in three has a wound | away 99%, nearly all with wounds | away 65%, dead 35% |
| something grabbed (a pan) | won 91%, a wound in 21%; the pan breaks in 62% | away, 92% with wounds | away 74%, dead 26% |
| something proper (a bat) | won 100% in 7 s, 98% with a bruise at most | won 82%, a wound in 52% | won 18%, away 74%, dead 8% |
| a kitchen knife | won 99%, a wound in 23% | won 61%, a wound in 76% | won 16%, away 77%, dead 7% |

Bare hands with nobody running: 66 of 100 win against one, half of them in more than a minute, and 34 die; against two nobody lives.

**Wounds**: a bite is gone after 6 days, a deep wound in the leg after 9 bound and after 5 sewn. A deep wound that nobody binds bleeds for most of a day and leaves 8% of all health. A bite brings a fever in 30 to 75 of 100 by how deep it is, in a fifth of that when it is cleaned within the hour, and with antibiotics within a day none comes, or one that has begun is over in six hours. A fever lasts three to five days: two thirds of the pace, a third of the blows.

**What there is**: of 258 homes in eleven landmarks 60% have something to hit with (a kitchen knife in 19%, a bat in 1%) and 89% something to bind with, of which a roll of bandage is in 2%; 32% something that cleans, 14% stitches, none antibiotics. These are in 87% of hospitals and 42% of pharmacies. Nothing of this was changed: saves have it.

**A frame**: triangles and calls are what they were, also with four of them holding the person and sixty dead about (154,014 and 92 in Shibuya at High from 14.5 m, 177,316 and 106 from 60 m). The figures of the turned have ten drawings in a row and not seven, and the person a sheet for fighting: 66 to 69 MB of textures at High where it was 64 to 66, so a little more over the 64 that part 1 aimed at. The rules of the crowd with a fight among 146 take 0.2 ms, 99 frames of 100 under 0.7.

**The save**: two hundred dead are 11 KB, and 4 KB in an exported file.

**After part B of the mending** the same table comes out within four points everywhere, and within two but for three of them at once: bare hands die 31% (35), a pan 22% (26) and an umbrella 24% (26), because whoever is cut runs a little sooner. Of scratches 3% are cuts by one with breath left, and 13% cuts and 3% deep wounds by several or without breath; a bottle that breaks cuts in 20%, anything else in 3%, and a blade that misses in a tired hand in 4.5%. A floor of stairs that is run up with less than a fifth of all breath ends in a fall in some 15%, down in 25%. One stride on glass at a run cuts a bare foot in 16%, in trainers in 7%, in boots in 2%; at a walk a third of it.

**People on trains** (new games): 21 in a car at nine, 10 at eleven. Five hours in, half of all trains hold nobody, the average is one or two of the turned, and the most in the landmarks is 8.

### The tables of the fight

Everything that the owner may want turned is a number in one of these:

| Table | What it turns |
|---|---|
| `WEAPONS_BY_ID`, `SHOVE`, `KICK` in `src/content/weapons.ts` | each thing: reach, seconds, harm, how often one staggers or falls, breath, how long it lasts, noise |
| `BLOWS`, `HITS`, `PRACTICE` there | how sure a blow is, what tiredness, wounds and a second one beside do to it, where it goes, what practice gives |
| `GOES` there | how the person goes after one: how near they wait, how long, where they stand |
| `LURCH`, `HOLD`, `STAGGERS`, `FALLS`, `TAKES_SO_MUCH`, `SPARE` in `src/content/zombies.ts` | theirs: how long a lurch is drawn back, how long being held lasts and how often it bites, how long they reel and lie, how much one takes, the shove that the person has to spare |
| `DEAD` there | how many lie there at most |
| `WOUNDS`, `TAKES_FROM`, `GRIP`, `HEALING`, `HEALS`, `BLEEDS`, `DEEP` in `src/content/wounds.ts` | what each wound costs, by kind and place, and how it heals and bleeds |
| `INFECTION`, `FEVER`, `FESTER`, `PAIN`, `BITTEN` there | how often a bite infects, what the fever does and for how long, pain, where they bite |
| `GLASS`, `FALLS_ON_STAIRS`, `GOES_BADLY` there | accidents, and what a fight that goes badly adds |
| `src/content/treating.ts` | what cleans, binds, sews and splints, how well, how often one of it does, and seconds |
| `src/content/guards.ts` | what clothes turn |
| `STAMINA` in `src/content/body.ts` | how breath comes back |

## Numbers from part 2, step 5

**What the first rule for things gives** (`node scripts/rare.ts [landmarks] [homes of each] [regions]`; each cupboard filled with the luck of many worlds, so that what is in one home of a thousand shows): the share of homes, shops and parked cars that have at least one.

| Homes in | Region | A gun | Rounds | Bow or crossbow | Picks | Tweezers, wire | To pry with | A key | Work gloves | Helmet | Boots |
|---|---|---|---|---|---|---|---|---|---|---|---|
| marina-bay-sands | singapore | 0 | 0 | 0 | 0 | 5% | 6% | 13% | 0.4% | 1% | 17% |
| shibuya-crossing | japan | 0 | 0 | 0.1% | 0 | 4% | 5% | 12% | 0.8% | 0.9% | 26% |
| sapporo-station | japan | 0 | 0 | 0 | 0 | 6% | 3% | 12% | 1% | 1% | 17% |
| levittown | north-america | 18% | 14% | 0.2% | 0 | 9% | 20% | 31% | 2% | 3% | 44% |
| bowdoin-square | north-america | 5% | 4% | 0.1% | 0 | 6% | 3% | 12% | 0.7% | 1% | 11% |
| harvard-yard | north-america | 7% | 6% | 0.1% | 0 | 4% | 7% | 15% | 1% | 2% | 40% |
| digbeth | europe | 0.7% | 1% | 1% | 0 | 9% | 8% | 23% | 1% | 2% | 33% |
| lalibela | africa | 0.3% | 0.3% | 0.1% | 0 | 2% | 4% | 6% | 0.7% | 0.6% | 12% |
| kansas-crossroads (one house) | north-america | 35% | 22% | 0 | 0 | 8% | 15% | 22% | 8% | 5% | 57% |
| toa-payoh | singapore | 0 | 0 | 0 | 0 | 4% | 4% | 12% | 0.7% | 1% | 23% |
| jurong-east | singapore | 0 | 0 | 0 | 0 | 4% | 5% | 14% | 1% | 1% | 30% |

Of shops none in a thousand has a gun anywhere, 0.3% a bow or a crossbow, 10 to 38% tweezers or wire, 0 to 16% work gloves and 0 to 14% a helmet. Of cars 1% have a pistol in North America and one in a thousand in Europe, one in a thousand picks, 7% something to pry with, 6% gloves. The police station of Bowdoin Square has 4 guns, 9 boxes of rounds, 1.6 sets of picks and 30 keys; what the police have they have in every country.

The same homes asked as if they stood elsewhere, guns in a hundred of them: North America 17, Latin America 2.5, Europe, Oceania, Africa, the Middle East, South and South-East Asia 1.4, Malaysia 0.1, Singapore, Japan, Korea, China, Hong Kong and Taiwan none.

**Decided from it: no second rule for things.** The first one goes from none to many as the design asks (a town of flats in Massachusetts 5 to 7%, a suburb 18%, a farm in Kansas 35%), and rounds are scarcer than guns. Europe has fewer than the real one, which is on the careful side. Picks are as good as only with the police, so what else opens a lock by hand is said by a table: wire, tweezers and needles do it badly. **Bows and crossbows are left out**: one home in five hundred has one, and no shop is likely to.

**How long it takes to get in** (`node scripts/locks.ts ways`), for somebody rested and unhurt:

|  | Lock picks, never done it | Lock picks, practised | A piece of wire | Crowbar | Bat | Bolt cutters | Shoulder |
|---|---|---|---|---|---|---|---|
| A bedroom or bathroom, bolted | 4 s | 3 s | 4 s | 2 s | 6 s | – | 8 s |
| An office or a store | 11 s | 6 s | 23 s | 2 s | 6 s | – | 8 s |
| A house | 33 s | 11 s | 59 s | 7 s | 15 s | – | 27 s |
| A flat | 33 s | 11 s | 59 s | 9 s | 22 s | – | 42 s |
| The door of a block | 29 s | 11 s | 54 s | 9 s | 19 s | – | 33 s |
| A shop with a glass door | 23 s | 9 s | 44 s | 4 s | 3 s | – | 6 s |
| A steel door | 34 s | 11 s | 61 s | 20 s | 55 s | – | – |
| A rolled-down shutter | 22 s | 9 s | 42 s | 22 s | 62 s | 5 s | – |
| A cell | 54 s | 15 s | 89 s | 31 s | – | – | – |
| A locker, a till | 8 s | 4 s | 17 s | 2 s | 6 s | 5 s | 11 s |
| A steel cabinet | 13 s | 6 s | 26 s | 4 s | 10 s | 5 s | 21 s |
| A glass case | 12 s | 6 s | 25 s | 2 s | 1 s | 5 s | 5 s |
| A vending machine | 35 s | 11 s | 62 s | 9 s | 11 s | 5 s | 24 s |
| A gun rack | 52 s | 15 s | 87 s | 24 s | 47 s | – | – |
| A safe | – | – | – | 1.6 min | – | – | – |

**What is locked** (`node scripts/locks.ts doors`), one hour and 26 hours after it began:

| Place | Hours | Houses, front door | Blocks of flats, street door | Flats, their own door | Shops | Offices and all else, street door | Rooms with a lock, inside those |
|---|---|---|---|---|---|---|---|
| levittown | 1 | 97% of 35 | – | – | 32% of 56 | 31% of 13 | 18% of 112 |
| levittown | 26 | 91% of 35 | – | – | 27% of 56 | 54% of 13 | 16% of 112 |
| harvard-yard | 1 | 100% of 4 | 31% of 55 | 95% of 204 | 34% of 88 | 26% of 143 | 21% of 421 |
| harvard-yard | 26 | 100% of 4 | 13% of 55 | 81% of 204 | 35% of 88 | 22% of 143 | 14% of 421 |
| digbeth | 1 | 100% of 3 | 33% of 3 | 100% of 12 | 28% of 39 | 31% of 166 | 24% of 287 |
| digbeth | 26 | 100% of 3 | 67% of 3 | 100% of 12 | 41% of 39 | 32% of 166 | 17% of 287 |
| shibuya-crossing | 1 | – | 32% of 41 | 95% of 57 | 27% of 148 | 30% of 196 | 26% of 301 |
| shibuya-crossing | 26 | – | 10% of 41 | 84% of 57 | 30% of 148 | 25% of 196 | 15% of 301 |
| toa-payoh | 1 | – | 0% of 3 | 95% of 196 | 35% of 84 | 21% of 109 | 24% of 316 |
| toa-payoh | 26 | – | 0% of 3 | 78% of 196 | 15% of 84 | 18% of 109 | 14% of 316 |

**Clothes** (`node scripts/fights.ts clothes 150`):

| With | Against | Won | Got away | Died | Has a wound | Has a bite | Half took less than | Health left |
|---|---|---|---|---|---|---|---|---|
| 空手, a T-shirt, shorts and trainers | 1 | 36% | 64% | 0% | 37% | 21% | 42 s | 0.96 |
| 空手, a T-shirt, shorts and trainers | 2 | 0% | 95% | 5% | 97% | 90% | 29 s | 0.71 |
| 空手, a jacket, jeans and trainers | 1 | 36% | 64% | 0% | 35% | 19% | 41 s | 0.97 |
| 空手, a jacket, jeans and trainers | 2 | 0% | 99% | 0% | 95% | 87% | 30 s | 0.74 |
| 空手, the same with work gloves | 1 | 36% | 64% | 0% | 25% | 13% | 42 s | 0.98 |
| 空手, the same with work gloves | 2 | 0% | 99% | 0% | 92% | 82% | 35 s | 0.78 |
| 空手, a leather jacket, jeans, work boots, gloves, motorcycle helmet, knee pads | 1 | 18% | 82% | 0% | 17% | 9% | 40 s | 0.98 |
| 空手, a leather jacket, jeans, work boots, gloves, motorcycle helmet, knee pads | 2 | 0% | 99% | 0% | 68% | 48% | 38 s | 0.88 |
| 棒球棍, a T-shirt, shorts and trainers | 1 | 100% | 0% | 0% | 2% | 1% | 7 s | 1.00 |
| 棒球棍, a T-shirt, shorts and trainers | 2 | 83% | 17% | 0% | 58% | 45% | 15 s | 0.94 |
| 棒球棍, a jacket, jeans and trainers | 1 | 100% | 0% | 0% | 2% | 1% | 7 s | 1.00 |
| 棒球棍, a jacket, jeans and trainers | 2 | 84% | 16% | 0% | 55% | 39% | 15 s | 0.94 |
| 棒球棍, the same with work gloves | 1 | 100% | 0% | 0% | 1% | 0% | 7 s | 1.00 |
| 棒球棍, the same with work gloves | 2 | 86% | 14% | 0% | 45% | 30% | 15 s | 0.95 |
| 棒球棍, a leather jacket, jeans, work boots, gloves, motorcycle helmet, knee pads | 1 | 100% | 0% | 0% | 1% | 0% | 7 s | 1.00 |
| 棒球棍, a leather jacket, jeans, work boots, gloves, motorcycle helmet, knee pads | 2 | 85% | 15% | 0% | 20% | 10% | 15 s | 0.98 |

So with a bat against two, gloves take 39% with a bite down to 30%, and everything together to 10%; the heavy set wins as often as before. With bare hands it halves the bites and also the fights that are won, because it costs breath and bare hands live by breath.

**Guns** (`node scripts/fights.ts guns 120`), full and with no time to load again:

| With | Against | Won | Got away | Died | Has a wound | Has a bite | Half took less than | Health left | Shots |
|---|---|---|---|---|---|---|---|---|---|
| bare hands 空手 | 1 | 36% | 64% | 0% | 35% | 19% | 41 s | 0.97 | 0.0 |
| bare hands 空手 | 2 | 0% | 99% | 0% | 95% | 87% | 30 s | 0.74 | 0.0 |
| bare hands 空手 | 3 | 0% | 66% | 33% | 99% | 98% | 22 s | 0.49 | 0.0 |
| 棒球棍 | 1 | 100% | 0% | 0% | 2% | 1% | 7 s | 1.00 | 0.0 |
| 棒球棍 | 2 | 84% | 16% | 0% | 55% | 39% | 15 s | 0.94 | 0.0 |
| 棒球棍 | 3 | 17% | 75% | 9% | 92% | 83% | 22 s | 0.73 | 0.0 |
| 手枪, 4 m off | 1 | 100% | 0% | 0% | 0% | 0% | 4 s | 1.00 | 3.5 |
| 手枪, 4 m off | 3 | 82% | 18% | 1% | 38% | 27% | 13 s | 0.93 | 7.7 |
| 手枪, 4 m off | 5 | 18% | 73% | 9% | 93% | 87% | 20 s | 0.68 | 7.5 |
| 手枪, 12 m off | 1 | 100% | 0% | 0% | 0% | 0% | 7 s | 1.00 | 5.6 |
| 手枪, 12 m off | 3 | 78% | 21% | 2% | 33% | 26% | 24 s | 0.92 | 11.2 |
| 手枪, 12 m off | 5 | 14% | 72% | 14% | 89% | 81% | 33 s | 0.66 | 12.0 |
| 手枪, 20 m off | 1 | 97% | 3% | 0% | 9% | 7% | 15 s | 0.99 | 9.3 |
| 手枪, 20 m off | 3 | 27% | 68% | 5% | 82% | 72% | 56 s | 0.78 | 12.0 |
| 手枪, 20 m off | 5 | 1% | 68% | 31% | 98% | 94% | 55 s | 0.51 | 12.0 |
| 手枪, 12 m off, practised | 1 | 100% | 0% | 0% | 0% | 0% | 3 s | 1.00 | 3.6 |
| 手枪, 12 m off, practised | 3 | 95% | 4% | 1% | 8% | 7% | 11 s | 0.98 | 9.3 |
| 手枪, 12 m off, practised | 5 | 49% | 45% | 6% | 59% | 51% | 30 s | 0.83 | 11.6 |
| 左轮手枪, 4 m off | 1 | 100% | 0% | 0% | 1% | 0% | 4 s | 1.00 | 3.1 |
| 左轮手枪, 4 m off | 3 | 57% | 43% | 1% | 57% | 48% | 20 s | 0.89 | 5.7 |
| 左轮手枪, 4 m off | 5 | 2% | 82% | 17% | 100% | 99% | 21 s | 0.57 | 5.3 |
| 左轮手枪, 12 m off | 1 | 100% | 0% | 0% | 3% | 2% | 8 s | 1.00 | 4.3 |
| 左轮手枪, 12 m off | 3 | 28% | 70% | 3% | 85% | 78% | 32 s | 0.79 | 6.0 |
| 左轮手枪, 12 m off | 5 | 0% | 69% | 31% | 100% | 99% | 30 s | 0.48 | 6.0 |
| 左轮手枪, 20 m off | 1 | 93% | 7% | 0% | 13% | 10% | 23 s | 0.99 | 5.3 |
| 左轮手枪, 20 m off | 3 | 13% | 81% | 6% | 92% | 82% | 47 s | 0.74 | 6.0 |
| 左轮手枪, 20 m off | 5 | 0% | 68% | 32% | 100% | 97% | 47 s | 0.47 | 6.0 |
| 左轮手枪, 12 m off, practised | 1 | 100% | 0% | 0% | 3% | 0% | 4 s | 1.00 | 3.1 |
| 左轮手枪, 12 m off, practised | 3 | 62% | 33% | 5% | 53% | 45% | 27 s | 0.85 | 5.8 |
| 左轮手枪, 12 m off, practised | 5 | 4% | 68% | 28% | 99% | 95% | 33 s | 0.49 | 6.0 |
| 霰弹枪, 4 m off | 1 | 100% | 0% | 0% | 0% | 0% | 3 s | 1.00 | 1.6 |
| 霰弹枪, 4 m off | 3 | 98% | 3% | 0% | 7% | 4% | 9 s | 0.99 | 4.4 |
| 霰弹枪, 4 m off | 5 | 35% | 59% | 4% | 65% | 57% | 23 s | 0.81 | 5.0 |
| 霰弹枪, 12 m off | 1 | 100% | 0% | 0% | 0% | 0% | 3 s | 1.00 | 2.3 |
| 霰弹枪, 12 m off | 3 | 85% | 15% | 0% | 22% | 15% | 18 s | 0.97 | 4.9 |
| 霰弹枪, 12 m off | 5 | 8% | 77% | 16% | 91% | 82% | 33 s | 0.64 | 5.0 |
| 霰弹枪, 20 m off | 1 | 97% | 3% | 0% | 10% | 6% | 9 s | 0.99 | 4.1 |
| 霰弹枪, 20 m off | 3 | 19% | 76% | 5% | 78% | 66% | 44 s | 0.80 | 5.0 |
| 霰弹枪, 20 m off | 5 | 0% | 72% | 28% | 91% | 86% | 45 s | 0.56 | 5.0 |
| 霰弹枪, 12 m off, practised | 1 | 100% | 0% | 0% | 0% | 0% | 2 s | 1.00 | 2.0 |
| 霰弹枪, 12 m off, practised | 3 | 88% | 13% | 0% | 14% | 13% | 7 s | 0.97 | 4.7 |
| 霰弹枪, 12 m off, practised | 5 | 18% | 70% | 13% | 80% | 72% | 31 s | 0.71 | 5.0 |
| 猎枪, 4 m off | 1 | 100% | 0% | 0% | 1% | 1% | 5 s | 1.00 | 1.9 |
| 猎枪, 4 m off | 3 | 43% | 57% | 1% | 76% | 55% | 22 s | 0.87 | 3.6 |
| 猎枪, 4 m off | 5 | 1% | 83% | 16% | 99% | 97% | 21 s | 0.55 | 2.9 |
| 猎枪, 12 m off | 1 | 100% | 0% | 0% | 0% | 0% | 5 s | 1.00 | 2.0 |
| 猎枪, 12 m off | 3 | 67% | 33% | 0% | 40% | 28% | 26 s | 0.94 | 4.0 |
| 猎枪, 12 m off | 5 | 2% | 71% | 28% | 98% | 93% | 34 s | 0.52 | 4.0 |
| 猎枪, 20 m off | 1 | 100% | 0% | 0% | 0% | 0% | 5 s | 1.00 | 2.0 |
| 猎枪, 20 m off | 3 | 75% | 25% | 0% | 35% | 21% | 35 s | 0.96 | 4.0 |
| 猎枪, 20 m off | 5 | 4% | 80% | 16% | 88% | 77% | 50 s | 0.68 | 4.0 |
| 猎枪, 12 m off, practised | 1 | 100% | 0% | 0% | 0% | 0% | 4 s | 1.00 | 1.7 |
| 猎枪, 12 m off, practised | 3 | 81% | 18% | 1% | 28% | 21% | 21 s | 0.96 | 3.9 |
| 猎枪, 12 m off, practised | 5 | 6% | 73% | 21% | 91% | 86% | 34 s | 0.61 | 4.0 |

One is no danger to whoever has a gun, three are one with a pistol or a shotgun and not with a revolver, and five are too many for any. At 20 m most rounds are wasted: it pays to let them come. A rifle is for far off, and slow close by.

**What a shot does to a street** (`node scripts/shots.ts`; 420 is as many bodies as there are at once):

| Place | Shots | Within 15 m, before and after 1, 3, 10 min | Within 40 m | Within 120 m | After them | Within 120 m each morning for a week, a volley every noon | Without |
|---|---|---|---|---|---|---|---|
| levittown | 1 | 0, 0, 0, 0 | 0, 0, 0, 0 | 0, 0, 0, 0 | 0 hunt, 0 come | 1, 4, 11, 16, 22, 27, 32 | 1, 1, 7, 6, 8, 11, 9 |
| levittown | 6 | 0, 0, 0, 0 | 0, 0, 0, 0 | 0, 0, 0, 0 | 0 hunt, 0 come | 1, 4, 11, 16, 22, 27, 33 | 1, 1, 7, 6, 8, 11, 9 |
| harvard-yard | 1 | 0, 2, 6, 7 | 2, 4, 7, 7 | 7, 8, 8, 8 | 2 hunt, 5 come | 9, 18, 35, 40, 61, 72, 83 | 9, 11, 21, 19, 34, 34, 31 |
| harvard-yard | 6 | 0, 2, 7, 8 | 2, 4, 8, 8 | 7, 8, 8, 8 | 2 hunt, 6 come | 9, 18, 35, 40, 61, 73, 87 | 9, 11, 21, 19, 34, 34, 31 |
| digbeth | 1 | 0, 0, 10, 14 | 0, 5, 14, 14 | 14, 15, 15, 15 | 0 hunt, 14 come | 11, 17, 35, 49, 58, 64, 71 | 11, 14, 27, 32, 33, 35, 37 |
| digbeth | 6 | 0, 1, 11, 15 | 0, 7, 15, 15 | 14, 15, 15, 15 | 0 hunt, 15 come | 11, 17, 36, 52, 61, 65, 74 | 11, 14, 27, 32, 33, 35, 37 |
| bowdoin-square | 1 | 3, 7, 36, 59 | 7, 14, 53, 59 | 59, 71, 70, 70 | 7 hunt, 52 come | 46, 93, 219, 291, 352, 406, 420 | 46, 69, 191, 208, 225, 231, 236 |
| bowdoin-square | 6 | 3, 7, 45, 71 | 7, 16, 64, 71 | 59, 71, 71, 71 | 7 hunt, 64 come | 46, 94, 219, 292, 351, 408, 420 | 46, 69, 191, 208, 225, 231, 236 |
| shibuya-crossing | 1 | 0, 8, 35, 45 | 7, 21, 44, 45 | 45, 50, 50, 50 | 4 hunt, 41 come | 49, 76, 206, 280, 345, 411, 420 | 49, 56, 181, 223, 232, 242, 238 |
| shibuya-crossing | 6 | 0, 10, 41, 50 | 7, 23, 49, 50 | 45, 50, 50, 50 | 8 hunt, 42 come | 49, 76, 204, 284, 346, 417, 420 | 49, 56, 181, 223, 232, 242, 238 |
| marina-bay-sands | 1 | 1, 86, 294, 341 | 78, 171, 355, 383 | 420, 420, 420, 420 | 61 hunt, 359 come | 420, 420, 420, 420, 420, 420, 420 | 420, 414, 420, 420, 420, 420, 420 |
| marina-bay-sands | 6 | 1, 96, 310, 341 | 78, 191, 363, 383 | 420, 420, 420, 420 | 75 hunt, 345 come | 420, 420, 420, 420, 420, 420, 420 | 420, 414, 420, 420, 420, 420, 420 |

**What was decided from it:** the reach stays at 250 m, as the design has it. Within three minutes everybody who stood in the streets around is at the spot, and hardly any of them saw who shot, so a shot is paid for unless one leaves at once. Shooting in one place every day for a week leaves two to three times as many there as without. In the first try each shot of a volley called those further off one street nearer, and six shots a day filled Harvard Yard with 258 in place of 31: nobody walks a street in two seconds, so another shot within 40 s (`CALLED_AGAIN`) now calls nobody further off again. Those who heard a shot find the way there from 130 m; from 70 m, as for other noises, the outer half only looked about.

**A frame** (`node scripts/budget.ts shibuya-crossing high,medium … turned`, with sound and part A merged): all inside the budget. A fight in Shibuya with sixty dead about takes 160,370 triangles and 93 calls at High from 14.5 m, 186,433 and 110 from 60 m, and 81,412 and 61 at Medium; 57 and 31 MB of textures.

### The tables of locks and guns

| Table | What it turns |
|---|---|
| `LOCKED`, `BOLTED`, `LOCKED_ROOMS`, `OPENS_AT`, `BACK_LOCKED` in `src/content/locks.ts` | how often a door is locked, by what happened there, by the room behind it and by the hour |
| `LOCKS`, `PICKS`, `PICKING` there | how long a try at each lock takes and how often it opens, what each thing is worth as a pick and how often it breaks, what practice gives |
| `DOOR_BREAKS`, `BOX_BREAKS`, `SHOVES`, `HEAVES`, `PRIES`, `CUTS`, `RUINS` there | how many shoves, blows and heaves each door and cupboard takes, and whether the door is gone or only its lock |
| `BOX_LOCKS` there | which cupboards, tills, cases and machines lock, and how often |
| `LOCKED_HOLDS` there, `SLEEP.locked` in `src/content/body.ts` | what a lock adds against those who beat on it, and to sleep |
| `POCKETS` in `src/content/loot/pockets.ts` | what those who were put down have on them |
| `src/content/guards.ts`, `COSTS` in `src/content/gear.ts` | what each thing worn turns, and what it costs in pace, breath and nimble hands |
| `GUNS`, `ROUNDS_IN`, `SHOTS`, `PRACTICE.shot` in `src/content/weapons.ts` | each gun: seconds, range, how sure, how often the head, harm, loading, how many it holds and has in it when found; what makes a shot less sure |
| `NOISES.shot`, `COMES`, `CALLED_AGAIN` in `src/content/zombies.ts` | how far a shot is heard, and what share of those further off comes nearer |

## Numbers from part 2, step 7

All from `node scripts/drives.ts [table|crash|found|street]` (a minute) and `node scripts/railways.ts`, with the rules of the game and no screen.

|  | Top km/h | s to 10 m/s | m to stop from its top | turning circle m | Tank l | km on a full tank at 30 km/h | minutes of play on it | puts all of them down from km/h |
|---|---|---|---|---|---|---|---|---|
| bicycle | 24 | 4.7 (to 5.9) | 5 | 3.0 | 0 | - | - | 106 |
| scooter | 47 | 4.5 | 16 | 3.8 | 6 | 8 | 16 | 106 |
| motorbike | 79 | 2.4 | 38 | 5.2 | 14 | 11 | 23 | 106 |
| saloon | 76 | 3.5 | 32 | 10.2 | 48 | 22 | 44 | 33 |
| hatchback | 72 | 3.6 | 29 | 9.4 | 40 | 20 | 41 | 40 |
| boxy | 61 | 4.5 | 21 | 8.6 | 30 | 17 | 34 | 49 |
| tall | 72 | 3.9 | 29 | 10.6 | 58 | 23 | 45 | 32 |
| van | 61 | 5.3 | 21 | 11.4 | 60 | 23 | 45 | 32 |
| estate | 76 | 3.6 | 32 | 10.4 | 50 | 23 | 46 | 32 |

An hour of the game is a hundred seconds of play, so a tank lasts for so many minutes of real driving, and 800 m from the pin to the edge of a place are two minutes at 24 km/h.

**Into a wall**, 2,000 of each:

|  | km/h | Engine left | Wrecked | Windscreen gone | A tyre flat | Not hurt | Health lost | Deep wound or bone | Dead at once |
|---|---|---|---|---|---|---|---|---|---|
| saloon | 15 | 100% | 0% | 1% | 0% | 100% | 0% | 0% | 0% |
| saloon | 25 | 89% | 0% | 22% | 6% | 72% | 1% | 0% | 0% |
| saloon | 35 | 71% | 0% | 41% | 12% | 0% | 6% | 0% | 0% |
| saloon | 50 | 34% | 0% | 70% | 20% | 0% | 20% | 17% | 0% |
| saloon | 65 | 0% | 100% | 98% | 29% | 0% | 43% | 81% | 0% |
| van | 15 | 100% | 0% | 1% | 0% | 100% | 0% | 0% | 0% |
| van | 25 | 89% | 0% | 22% | 6% | 72% | 1% | 0% | 0% |
| van | 35 | 71% | 0% | 40% | 11% | 0% | 6% | 0% | 0% |
| van | 50 | 34% | 0% | 68% | 19% | 0% | 20% | 17% | 0% |
| motorbike | 15 | 95% | 0% | - | 3% | 0% | 3% | 0% | 0% |
| motorbike | 25 | 80% | 0% | - | 9% | 0% | 11% | 0% | 0% |
| motorbike | 35 | 59% | 0% | - | 15% | 0% | 21% | 0% | 0% |
| motorbike | 50 | 18% | 0% | - | 22% | 0% | 38% | 77% | 0% |
| motorbike | 65 | 0% | 100% | - | 31% | 0% | 82% | 100% | 0% |
| bicycle | 15 | 100% | 0% | - | 6% | 0% | 3% | 0% | 0% |
| bicycle | 22 | 100% | 0% | - | 10% | 0% | 9% | 0% | 0% |

**Into one of the turned:**

|  | km/h | Harm (they take 78 to 128) | It | Pace kept | Engine lost each |
|---|---|---|---|---|---|
| saloon | 8 | 0 | staggers | 93% | 0% |
| saloon | 15 | 47 | falls | 93% | 1% |
| saloon | 30 | 114 | falls | 93% | 1% |
| saloon | 50 | 202 | falls | 93% | 2% |
| van | 8 | 0 | staggers | 93% | 0% |
| van | 15 | 50 | falls | 93% | 1% |
| van | 30 | 121 | falls | 93% | 1% |
| van | 50 | 214 | falls | 93% | 2% |
| motorbike | 8 | 0 | staggers | 57% | 0% |
| motorbike | 15 | 13 | falls | 57% | 1% |
| motorbike | 30 | 32 | falls | 57% | 1% |
| motorbike | 50 | 58 | falls | 57% | 2% |
| scooter | 8 | 0 | staggers | 54% | 0% |
| scooter | 15 | 13 | falls | 54% | 1% |
| scooter | 30 | 32 | falls | 54% | 1% |
| bicycle | 8 | 0 | staggers | 51% | 0% |
| bicycle | 15 | 13 | falls | 51% | 1% |

**How cars are found**, by what happened at the building they belong to:

| What happened there | Open | Key in it | Key beside it | Litres in the tank | As good as dry | Flat battery, day 1 | day 14 | A flat tyre |
|---|---|---|---|---|---|---|---|---|
| none | 3.1% | 0.9% | 0.0% | 16.4 | 8.5% | 6.4% | 22.8% | 4.3% |
| early | 4.8% | 1.3% | 0.9% | 16.4 | 8.5% | 6.4% | 22.8% | 4.3% |
| shut | 3.1% | 0.9% | 0.0% | 16.4 | 8.5% | 6.4% | 22.8% | 4.3% |
| hurry | 50.4% | 25.8% | 6.1% | 16.4 | 8.5% | 6.4% | 22.8% | 4.3% |
| turned | 22.5% | 10.0% | 7.6% | 16.4 | 8.5% | 6.4% | 22.8% | 4.3% |
| died | 34.3% | 18.0% | 8.9% | 16.4 | 8.5% | 6.4% | 22.8% | 4.3% |

**What stands in each landmark:**

|  | bicycle | scooter | motorbike | saloon | hatchback | boxy | tall | van | estate | all |
|---|---|---|---|---|---|---|---|---|---|---|
| marina-bay-sands | 46 | 7 | 20 | 26 | 23 | 19 | 18 | 26 | 26 | 211 |
| shibuya-crossing | 62 | 13 | 6 | 2 | 5 | 5 | 2 | 0 | 1 | 96 |
| sapporo-station | 62 | 13 | 6 | 9 | 11 | 4 | 9 | 7 | 5 | 126 |
| levittown | 14 | 2 | 3 | 109 | 104 | 95 | 112 | 96 | 107 | 642 |
| bowdoin-square | 17 | 2 | 3 | 19 | 29 | 31 | 31 | 30 | 36 | 198 |
| harvard-yard | 14 | 2 | 3 | 17 | 13 | 18 | 14 | 17 | 13 | 111 |
| digbeth | 28 | 8 | 6 | 47 | 59 | 61 | 40 | 55 | 47 | 351 |
| lalibela | 14 | 4 | 20 | 2 | 3 | 5 | 0 | 2 | 2 | 52 |
| kansas-crossroads | 6 | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 10 |
| toa-payoh | 13 | 2 | 6 | 17 | 19 | 13 | 22 | 22 | 12 | 126 |
| jurong-east | 38 | 6 | 17 | 5 | 3 | 4 | 2 | 4 | 2 | 81 |

**What the noise does**, 24 seconds along one road with two of the turned in every stretch of street:

|  |  | Near | Come or hunt at the most | Run down | Engine left |
|---|---|---|---|---|---|
| levittown | on foot | 86 | 1 | 0 | - |
| levittown | bicycle | 93 | 9 | 0 | 100% |
| levittown | scooter | 93 | 52 | 0 | 100% |
| levittown | saloon | 92 | 75 | 1 | 99% |
| digbeth | on foot | 63 | 1 | 0 | - |
| digbeth | bicycle | 63 | 7 | 0 | thrown off |
| digbeth | scooter | 62 | 29 | 0 | thrown off |
| digbeth | saloon | 66 | 43 | 2 | 98% |
| shibuya-crossing | on foot | 74 | 1 | 0 | - |
| shibuya-crossing | bicycle | 87 | 8 | 0 | thrown off |
| shibuya-crossing | scooter | 88 | 28 | 0 | thrown off |
| shibuya-crossing | saloon | 86 | 24 | 1 | 99% |

**Trains.** Each that stands in the open can go some way, but only two of 17 have another platform before them on the same rails; the others go to the edge of the place, to buffers, or to where their rails join others, because no junction is chosen.

|  | Trains in the open | Can go some way | To another platform | Metres, on average and at the most | What stops them, one way or the other |
|---|---|---|---|---|---|
| marina-bay-sands | 0 | 0 | 0 | - | no rails |
| shibuya-crossing | 3 | 3 | 1 | 212, 418 | 3 edge, 2 buffers, 1 platform |
| sapporo-station | 7 | 7 | 1 | 207, 264 | 5 edge, 7 joins, 1 platform |
| levittown | 0 | 0 | 0 | - | no rails |
| bowdoin-square | 0 | 0 | 0 | - | no rails |
| harvard-yard | 0 | 0 | 0 | - | no rails |
| digbeth | 4 | 4 | 0 | 187, 487 | 1 joins, 6 edge, 1 buffers |
| lalibela | 0 | 0 | 0 | - | no rails |
| kansas-crossroads | 0 | 0 | 0 | - | no rails |
| toa-payoh | 0 | 0 | 0 | - | no rails |
| jurong-east | 3 | 3 | 0 | 458, 678 | 5 edge, 1 joins |

- **A frame** (`node scripts/budget.ts shibuya-crossing,marina-bay-sands,levittown high http://localhost:4173 driving`): a car at up to 70 km/h through the street where the turned stand closest, four hours in, at High: at most 185,411 triangles and 99 calls, 57 MB of textures. Script on the machine here: 1.0 to 5.1 ms on average from the start of the drive, while the floors behind the doors along the way are made; one frame in a hundred takes 12 to 13 ms and the worst 17. Once those are there it is 1.1 to 1.3 ms.
- A train that goes puts its floor on the walk map anew in every frame: 1.8 ms for eight cars.
- After a car was put down somewhere, what hangs together on foot is worked out again in slices of 1.5 ms, about 100 ms in all in a recorded landmark and 520 ms, over some four seconds, in a place of 6,000 buildings; whoever is sent somewhere meanwhile sets out once it is done. The first car that is moved costs one frame there 23 ms, because the map is copied.

### The tables of driving

| Table | What it turns |
|---|---|
| `VEHICLES` in `src/content/vehicles.ts` | each kind: size, weight, how fast, how it gains, brakes and turns, tank, litres a kilometre and standing |
| `FOUND`, `LEFT_BY`, `twoWheels`, `TWO_WHEELS` there | how vehicles are found, and where bicycles, scooters and motorbikes stand and how many. Saves have seen these: other values mean a second `VEHICLES_RULE` for new games |
| `GETTING_IN`, `WIRES`, `CANS`, `CHAIN_CUTS` there | how long and how sure each way in is, wiring, filling, pumping |
| `CRASH`, `THROWN` there | what a crash does to the machine, and to whoever is in it or on it |
| `RUNS_DOWN`, `WINDOWS` there | what happens to one that is run into, and how many blows a window takes |
| `CHASE`, `HEADLAMPS`, `TRAIN`, `CAR_SEATS` there | the camera, the lamps, trains, and sleep on the seats |
| `NOISES` in `src/content/zombies.ts` (`bicycle` 4 m, `idles` 32, `scooter` 70, `motorbike` 110, `car` 100, `fast` 140, `wreck` 120, `horn` 150, `train` 170) | how far each is heard |

## Part 2 step 7, before anything was changed

What stands in the landmarks, and which streets can be driven with it (`node scripts/vehicles.ts`). A road counts when a car of the widest kind, with a hand's width beside it, gets from one end of it to the other.

| Landmark | Cars | in car parks | at kerbs | on drives | taxis | vans | Bicycles | cars with room to leave | Roads | driven end to end | metres of them |
|---|---|---|---|---|---|---|---|---|---|---|---|
| marina-bay-sands | 138 | 130 | 1 | 0 | 6 | 26 | 0 | 138 (100%) | 228 | 186 (82%) | 17924 (83%) |
| shibuya-crossing | 15 | 0 | 15 | 0 | 0 | 0 | 0 | 15 (100%) | 185 | 153 (83%) | 6703 (79%) |
| sapporo-station | 45 | 11 | 23 | 0 | 2 | 7 | 0 | 45 (100%) | 67 | 55 (82%) | 3776 (82%) |
| levittown | 623 | 525 | 49 | 49 | 0 | 96 | 0 | 623 (100%) | 152 | 125 (82%) | 7731 (77%) |
| bowdoin-square | 176 | 60 | 110 | 2 | 2 | 30 | 0 | 176 (100%) | 177 | 148 (84%) | 8685 (91%) |
| harvard-yard | 92 | 27 | 60 | 1 | 0 | 17 | 0 | 91 (99%) | 89 | 72 (81%) | 4353 (84%) |
| digbeth | 309 | 186 | 121 | 0 | 0 | 55 | 0 | 309 (100%) | 126 | 108 (86%) | 6554 (90%) |
| lalibela | 14 | 0 | 12 | 2 | 0 | 2 | 0 | 14 (100%) | 18 | 14 (78%) | 1158 (62%) |
| kansas-crossroads | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 (0%) | 13 | 11 (85%) | 2069 (62%) |
| toa-payoh | 105 | 83 | 16 | 4 | 1 | 22 | 0 | 105 (100%) | 111 | 78 (70%) | 4978 (74%) |
| jurong-east | 20 | 0 | 16 | 1 | 2 | 4 | 0 | 20 (100%) | 371 | 320 (86%) | 19187 (89%) |

- **There was not one bicycle in any landmark.** `props.ts` puts them at right angles to the kerb, where their front wheel is always over the road, and nothing may stand there. There was no motorbike at all. The street things of a place are held to prints that saves have seen, so none can be added there: bicycles, scooters and motorbikes are a list of their own (`src/sim/vehicle/`), which stands on no walk map and so changes nothing that any game has kept. Old games and new ones have them alike.
- Nearly every parked car has room to leave its place, and four roads in five can be driven from end to end. Those that cannot end at something the map puts there: a pier, rails, or the edge of the place.
- The table of vehicles is in `src/content/vehicles.ts`: bicycle, scooter, motorbike, and the six bodies of cars that are parked already, of which one is a van. A taxi is a saloon.

## Numbers from part 2, step 7b

**Before anything was built** (`node scripts/climbs.ts [landmarks] [so many buildings of each]`, under a minute for one landmark; these with 220 buildings of each). Windows are panes at least 0.5 by 0.55 m whose frame opens; whole fronts of glass, shops and halls only break.

| Place | Buildings with a window at street level that opens | with glass there that does not | Sill, the middle one | Reached by hand (1.75 m) | First floors with such a window: a ladder of 4 m reaches | 5 m | 6 m | Balconies on the first floor | Flat roofs: a ladder of 4 m reaches | 5 m | 6 m |
|---|---|---|---|---|---|---|---|---|---|---|---|
| marina-bay-sands | 41% | 23% | 0.69 | 100% | 26% | 63% | 100% | 3% | 48% | 75% | 76% |
| shibuya-crossing | 65% | 86% | 1.38 | 81% | 19% | 49% | 95% | 10% | 4% | 6% | 7% |
| sapporo-station | 63% | 69% | 0.88 | 100% | 26% | 63% | 100% | 19% | 12% | 28% | 29% |
| levittown | 91% | 11% | 0.94 | 100% | 93% | 98% | 100% | 6% | 45% | 73% | 77% |
| bowdoin-square | 70% | 22% | 0.88 | 95% | 83% | 91% | 98% | 35% | 4% | 5% | 5% |
| harvard-yard | 82% | 53% | 0.88 | 97% | 26% | 63% | 90% | 18% | 11% | 13% | 13% |
| digbeth | 34% | 59% | 0.88 | 100% | 12% | 74% | 100% | 2% | 6% | 23% | 32% |
| lalibela | 58% | 18% | 0.81 | 100% | 91% | 100% | 100% | 4% | 63% | 73% | 76% |
| kansas-crossroads | 67% | 50% | 1.38 | 100% | 100% | 100% | 100% | 17% | 20% | 60% | 80% |
| toa-payoh | 42% | 39% | 0.69 | 100% | 54% | 79% | 100% | 18% | 27% | 40% | 40% |
| jurong-east | 39% | 19% | 0.75 | 100% | 53% | 82% | 100% | 14% | 41% | 66% | 66% |

Low enough to be climbed over (railings, hedges, garden walls, in pieces of 2 m): 920 at Marina Bay, 659 in Lalibela, 574 in Digbeth, 394 at Harvard, 184 at Bowdoin Square, 86 in Levittown, under 30 in the others.

**A rope** is in 1 to 6% of homes, 0.4 to 15% of shops and 7 to 11% of parked cars. **A ladder** is in no home at all under the first rule for things, and in 0 to 2% of shops: it takes 40 litres and hardly fits into anything. But one stands or hangs as furniture in 11 to 53% of all buildings that are no homes (3% in Shibuya).

**Decided from it.** The ladder is **5 m** long: it reaches the first floor of two buildings in three, and not that over a high shop. Nothing changes in the rule for things: whoever comes to a piece of furniture that has a ladder among it (`LADDERS` in `src/content/climbing.ts`) may take one along, once, and the save knows from where. Ropes are looked for in the boots of cars.

**What is really climbed** (`node scripts/sills.ts [landmarks] [so many buildings]`, 24 buildings of each, half a minute): of the windows at street level that open, so many are climbed through by hand, and of those on the first floor, so many are reached by a ladder.

| Place | At street level: climbed through | bars | furniture in the way | no ground before it | On the first floor: by a ladder | too high | no ground | furniture |
|---|---|---|---|---|---|---|---|---|
| shibuya-crossing | 73% | 8% | 13% | 6% | 34% | 47% | 18% | 1% |
| sapporo-station | 87% | 0% | 7% | 6% | 44% | 50% | 3% | 3% |
| levittown | 92% | 0% | 6% | 2% | 78% | 5% | 12% | 4% |
| bowdoin-square | 84% | 0% | 8% | 8% | 30% | 60% | 8% | 2% |
| harvard-yard | 93% | 0% | 4% | 2% | 49% | 46% | 2% | 4% |
| digbeth | 93% | 0% | 3% | 5% | 43% | 46% | 5% | 5% |
| toa-payoh | 83% | 0% | 2% | 15% | 62% | 29% | 5% | 5% |

**What a climb takes** (`node scripts/climb-costs.ts`). Seconds, breath that is left at the end, and how many of 4000 fell on the way. A storey is about 3 m, a rope 10 m with a metre around what it is tied to; two tied together reach 18.4 m.

| Way | whole, 5 kg | whole, 12 kg | whole, 25 kg | half their breath, 12 kg | an arm badly hurt, 5 kg |
|---|---|---|---|---|---|
| ladder up 3 m | 6.0 s, 96% left, falls 0% | 7.3 s, 94% left, falls 0% | 10.1 s, 89% left, falls 0% | 7.3 s, 44% left, falls 0% | 7.8 s, 94% left, falls 1% |
| ladder up 5 m | 10.0 s, 93% left, falls 0% | 12.2 s, 90% left, falls 0% | 16.8 s, 81% left, falls 0% | 12.2 s, 40% left, falls 0% | 12.8 s, 90% left, falls 3% |
| ladder down 5 m | 7.9 s, 96% left, falls 0% | 9.6 s, 95% left, falls 0% | 13.2 s, 90% left, falls 0% | 9.6 s, 45% left, falls 0% | 10.1 s, 95% left, falls 2% |
| rope up 3 m | 11.8 s, 77% left, falls 0% | 14.4 s, 67% left, falls 0% | 19.8 s, 37% left, falls 0% | 14.4 s, 17% left, falls 0% | 17.8 s, 61% left, falls 12% |
| rope up 6 m | 23.6 s, 55% left, falls 0% | 28.7 s, 33% left, falls 0% | 37.4 s, 1% left, falls 36% | 26.1 s, 0% left, falls 45% | 33.3 s, 28% left, falls 23% |
| rope up 9 m | 35.4 s, 32% left, falls 0% | 43.0 s, 0% left, falls 4% | 44.7 s, 1% left, falls 78% | 30.4 s, 0% left, falls 83% | 44.3 s, 16% left, falls 65% |
| rope down 6 m | 7.8 s, 91% left, falls 0% | 9.5 s, 87% left, falls 0% | 13.0 s, 75% left, falls 0% | 9.5 s, 37% left, falls 0% | 11.0 s, 86% left, falls 23% |
| rope down 9 m | 11.7 s, 87% left, falls 0% | 14.2 s, 81% left, falls 0% | 19.5 s, 63% left, falls 0% | 14.2 s, 31% left, falls 0% | 15.6 s, 80% left, falls 32% |
| rope down 19 m | 24.6 s, 72% left, falls 0% | 30.0 s, 59% left, falls 0% | 41.3 s, 22% left, falls 0% | 29.6 s, 10% left, falls 15% | 27.3 s, 65% left, falls 55% |

**What a fall does.** By the height of the feet over the ground. Blood that is lost afterwards comes on top.

| From | Health it takes | Wounds | Something broken | Dead who were whole | Dead who had half |
|---|---|---|---|---|---|
| 2 m | 1% | 0.3 | 0% | 0% | 0% |
| 3 m | 7% | 1.1 | 0% | 0% | 0% |
| 4 m | 18% | 1.7 | 13% | 0% | 0% |
| 5 m | 30% | 2.2 | 41% | 0% | 0% |
| 6 m | 46% | 2.6 | 62% | 0% | 21% |
| 7 m | 62% | 3.0 | 77% | 0% | 100% |
| 8 m | 81% | 3.4 | 91% | 0% | 100% |
| 9.5 m | 110% | 4.0 | 94% | 80% | 100% |

A rope lets somebody down who has a third of their breath left, from two floors up. Up it, one storey is easy, two take nearly all, and three with a full bag end in a fall: that is meant, and the way by itself never leads up one that their breath does not last for.

**What it costs to draw** (`node scripts/budget.ts shibuya-crossing high <preview> turned`, this build and the one before it, twice each): one call and 54 triangles more, and script the same within its noise (3.7 and 3.8 ms on average over the seven views, 3.6 and 4.2 before). All views of Shibuya at Medium and High are inside the budget in triangles, calls and textures.

### The tables of climbing

All in `src/content/climbing.ts`.

| Table | What it turns |
|---|---|
| `CLIMBING` | pace up and down a sill, a ladder, a rope and a fence, and the breath a metre takes |
| `LADEN`, `HURT_ARMS`, `SLIPS` | what a load and hurt arms add, and how often somebody slips without breath |
| `FALLS_FROM`, `FALL_HURTS`, `BREAKS` | what a fall does, by its height |
| `LADDER`, `ROPE`, `ANCHORS`, `LADDERS` | how long a ladder and a rope are, seconds to set and tie them, what a rope is tied to, and which furniture has a ladder among it |
| `LATCHED`, `AJAR`, `BARRED`, `FIXED`, `PANE` | which windows open, are latched, stand open or have bars. Panes nobody touched follow these, so a change shows in games that run |
| `EDGES`, `PADS` | how often splinters cut, and what is laid over them |
| `DETOUR`, `AROUND` | how much longer the way around must be before somebody who is sent climbs |
| `LOW` | which walls, hedges and railings are low enough |
| `TURNED_CLIMB` | seconds that one of the turned takes through a window; what a pane holds is `pane` in `src/content/holds.ts` |

## Part 2 step 4, before anything was changed

`npm run check` passed; `npm test`: 3,532 tests in 201 files passed, 6 min 48 s here (commit 5d4aba8). Fourteen days of eight routines are recorded in `tests/unit/sim/body/fixtures/days-without-a-fight.json`: whoever is in no fight must still come out so.

**What there is to fight and to treat with** (`node scripts/arms.ts`): the share of homes, shops, pharmacies and floors of hospitals that hold at least one thing with such a tag. Thirty homes of each landmark (or as many as there are), at most two of one building.

| | Of | to hit with | to cut with | bandage | cleans | stitches | antibiotics | against pain | protects |
|---|---|---|---|---|---|---|---|---|---|
| home, marina-bay-sands | 12 | 50% | 33% | 92% | 33% | 17% | 0% | 25% | 17% |
| home, shibuya-crossing | 30 | 57% | 57% | 83% | 13% | 10% | 0% | 0% | 7% |
| home, sapporo-station | 30 | 53% | 53% | 90% | 20% | 10% | 0% | 17% | 30% |
| home, levittown | 30 | 77% | 87% | 100% | 57% | 47% | 0% | 17% | 30% |
| home, bowdoin-square | 30 | 60% | 40% | 100% | 33% | 3% | 0% | 17% | 10% |
| home, harvard-yard | 30 | 70% | 67% | 87% | 30% | 17% | 0% | 7% | 37% |
| home, digbeth | 5 | 60% | 60% | 100% | 40% | 20% | 0% | 20% | 40% |
| home, lalibela | 30 | 43% | 47% | 73% | 23% | 10% | 0% | 17% | 20% |
| home, kansas-crossroads | 1 | 100% | 0% | 100% | 0% | 100% | 0% | 0% | 0% |
| home, toa-payoh | 30 | 67% | 53% | 83% | 37% | 3% | 0% | 20% | 7% |
| home, jurong-east | 30 | 53% | 53% | 93% | 40% | 7% | 0% | 10% | 17% |
| **home, all** | 258 | 60% | 56% | 89% | 32% | 14% | 0% | 14% | 20% |
| **shop, all** | 267 | 69% | 58% | 61% | 35% | 10% | 1% | 13% | 18% |
| **pharmacy, all** | 26 | 69% | 77% | 100% | 100% | 31% | 42% | 96% | 8% |
| **hospital, all** | 63 | 87% | 87% | 98% | 95% | 83% | 87% | 90% | 73% |

| Thing | Tags | home (258) | shop (267) | pharmacy (26) | hospital (63) |
|---|---|---|---|---|---|
| vinegar 醋 | cook clean | 9% | 9% | 0% | 14% |
| beer-bottle 瓶装啤酒 | drink trade hit | 4% | 14% | 0% | 14% |
| wine-bottle 红酒 | drink trade hit | 9% | 19% | 4% | 41% |
| spirits-bottle 烈酒 | drink trade clean burn | 4% | 19% | 0% | 35% |
| bandage-roll 绷带 | bandage | 2% | 1% | 96% | 87% |
| plaster-box 创可贴 | bandage | 7% | 2% | 96% | 89% |
| gauze-pack 无菌纱布 | bandage clean | 3% | 2% | 100% | 89% |
| medical-tape 医用胶布 | bandage | 5% | 2% | 100% | 86% |
| disinfectant 消毒水 | clean | 5% | 1% | 96% | 87% |
| rubbing-alcohol 医用酒精 | clean burn | 3% | 2% | 96% | 90% |
| cotton-wool 棉花球 | bandage | 9% | 13% | 96% | 94% |
| painkillers 止痛药 | pain fever medicine | 14% | 13% | 96% | 90% |
| antibiotics 抗生素 | infection medicine | 0% | 1% | 42% | 87% |
| ointment 药膏 | clean medicine | 7% | 1% | 92% | 86% |
| medical-scissors 绷带剪 | cut | 1% | 1% | 38% | 86% |
| suture-kit 缝合包 | stitch | 0% | 1% | 31% | 83% |
| first-aid-kit 急救箱 | bandage clean | 0% | 5% | 0% | 5% |
| crutch 拐杖 | hit | 0% | 1% | 19% | 84% |
| sanitary-pads 卫生巾 | bandage | 12% | 13% | 92% | 67% |
| towel 毛巾 | wash bandage | 57% | 42% | 77% | 87% |
| bleach 漂白水 | clean water | 7% | 11% | 65% | 65% |
| hammer 羊角锤 | hit fix build | 0% | 7% | 0% | 0% |
| wrench 扳手 | fix hit | 0% | 6% | 0% | 0% |
| adjustable-spanner 活动扳手 | fix hit | 0% | 6% | 0% | 0% |
| wire-cutters 剪线钳 | fix cut | 0% | 6% | 0% | 0% |
| crowbar 撬棍 | pry hit | 0% | 6% | 0% | 0% |
| axe 斧头 | hit cut saw | 0% | 4% | 0% | 0% |
| hatchet 短斧 | hit cut saw | 0% | 3% | 0% | 0% |
| sledgehammer 大锤 | hit pry | 0% | 5% | 0% | 0% |
| shovel 铁锹 | dig hit | 1% | 2% | 0% | 0% |
| pickaxe 十字镐 | dig hit | 0% | 0% | 0% | 0% |
| garden-fork 园艺叉 | dig hit | 0% | 0% | 0% | 0% |
| hoe 锄头 | dig hit | 0% | 1% | 0% | 0% |
| garden-shears 园艺剪 | cut | 1% | 1% | 0% | 0% |
| broom 扫帚 | hit | 2% | 3% | 0% | 0% |
| mop 拖把 | hit | 1% | 2% | 0% | 0% |
| plank 木板 | build burn hit | 0% | 3% | 0% | 0% |
| sewing-kit 针线包 | fix stitch | 14% | 10% | 0% | 22% |
| scissors 剪刀 | cut | 38% | 38% | 69% | 68% |
| kitchen-knife 菜刀 | cut cooking | 19% | 22% | 12% | 35% |
| cleaver 砍骨刀 | cut hit cooking | 11% | 16% | 8% | 25% |
| frying-pan 平底锅 | cooking hit | 6% | 18% | 0% | 3% |
| baseball-bat 棒球棍 | hit | 1% | 1% | 0% | 29% |
| nail-bat 钉棍 | hit | 0% | 1% | 0% | 0% |
| cricket-bat 板球拍 | hit | 0% | 0% | 0% | 17% |
| golf-club 高尔夫球杆 | hit | 0% | 1% | 0% | 24% |
| hockey-stick 曲棍球棍 | hit | 0% | 1% | 0% | 33% |
| metal-pipe 铁管 | hit build | 0% | 1% | 0% | 0% |
| table-leg 桌腿 | hit burn | 0% | 1% | 0% | 0% |
| machete 砍刀 | cut hit | 0% | 1% | 0% | 0% |
| hunting-knife 猎刀 | cut | 0% | 1% | 0% | 8% |
| pocket-knife 折叠刀 | cut | 0% | 3% | 0% | 22% |
| homemade-spear 自制长矛 | cut | 0% | 0% | 0% | 0% |
| police-baton 警棍 | hit | 0% | 0% | 0% | 0% |
| leather-jacket 皮夹克 | wear warm protect | 10% | 6% | 0% | 11% |
| socks 袜子 | bandage | 62% | 12% | 0% | 78% |
| work-boots 劳保鞋 | wear protect | 9% | 16% | 8% | 60% |
| scarf 围巾 | warm bandage | 47% | 37% | 12% | 59% |
| work-gloves 工作手套 | protect | 1% | 6% | 0% | 2% |
| bike-helmet 自行车头盔 | protect | 0% | 1% | 0% | 37% |
| motorcycle-helmet 摩托车头盔 | protect | 2% | 0% | 0% | 0% |
| hard-hat 安全帽 | protect | 0% | 4% | 0% | 0% |
| police-vest 防护背心 | wear protect | 0% | 0% | 0% | 0% |
| firefighter-jacket 消防服 | protect | 0% | 0% | 0% | 0% |
| knee-pads 护膝 | protect | 0% | 5% | 0% | 32% |
| gas-mask 防毒面具 | protect | 0% | 0% | 0% | 0% |
| umbrella 雨伞 | rain hit | 40% | 46% | 65% | 79% |

So one flat in two has something to cut with, but that is mostly scissors: a kitchen knife lies in one in five, a cleaver in one in nine, a frying pan in one in sixteen, and an umbrella in two of five. Bats are in one home of a hundred. A real bandage is in one home of fifty; towels, socks and scarves, which can be torn, are in nine of ten. Needle and thread are in one of seven, painkillers in one of seven, and antibiotics in none: those are in pharmacies (two of five) and on nearly every floor of a hospital. Hammers, crowbars and axes are in one shop of fifteen, which are the hardware shops. What lies where is fixed (`thingsRule` 1), so step 4 takes it as it is.

**What the turned cost to draw** (`node scripts/budget.ts shibuya-crossing,marina-bay-sands high,medium,low http://localhost:4173 turned`), at High and Medium:

| Where | View | Quality | Triangles | Calls | Script | Textures |
|---|---|---|---|---|---|---|
| marina-bay-sands, a street, 15 of the turned | 14.5 m | medium | 84,639 | 45 | 2.9 ms | 29 MB |
| marina-bay-sands, a street, 62 of the turned | level | medium | 87,130 | 50 | 4.0 ms | 29 MB |
| marina-bay-sands, a street, 80 of the turned | 60 m | medium | 89,425 | 45 | 2.1 ms | 29 MB |
| marina-bay-sands, a hall (building 4, floor 0), 24 of the turned | 14.5 m | medium | 115,077 | 58 | 3.7 ms | 31 MB |
| marina-bay-sands, a hall (building 4, floor 0), 35 of the turned | 30 m | medium | 128,929 | 66 | 2.8 ms | 31 MB |
| marina-bay-sands, a street, 15 of the turned | 14.5 m | high | 154,120 | 67 | 6.9 ms | 64 MB |
| marina-bay-sands, a street, 62 of the turned | level | high | 156,750 | 77 | 5.1 ms | 64 MB |
| marina-bay-sands, a street, 150 of the turned | 60 m | high | 175,605 | 79 | 4.0 ms | 64 MB |
| marina-bay-sands, a hall (building 4, floor 0), 24 of the turned | 14.5 m | high | 197,345 | 88 | 3.1 ms | 66 MB |
| marina-bay-sands, a hall (building 4, floor 0), 35 of the turned | 30 m | high | 216,700 | 101 | 2.8 ms | 66 MB |
| shibuya-crossing, a street, 9 of the turned | 14.5 m | high | 154,162 | 92 | 4.7 ms | 64 MB |
| shibuya-crossing, a street, 116 of the turned | level | high | 168,909 | 104 | 2.5 ms | 64 MB |
| shibuya-crossing, a street, 139 of the turned | 60 m | high | 177,672 | 106 | 2.4 ms | 64 MB |
| shibuya-crossing, a hall (building 115, floor 0), 20 of the turned | 14.5 m | high | 160,171 | 93 | 2.7 ms | 65 MB |
| shibuya-crossing, a hall (building 115, floor 0), 40 of the turned | 30 m | high | 172,427 | 99 | 6.5 ms | 65 MB |
| shibuya-crossing, a street, 9 of the turned | 14.5 m | medium | 78,179 | 60 | 6.8 ms | 29 MB |
| shibuya-crossing, a street, 80 of the turned | level | medium | 86,810 | 67 | 1.9 ms | 29 MB |
| shibuya-crossing, a street, 80 of the turned | 60 m | medium | 88,089 | 66 | 1.7 ms | 29 MB |
| shibuya-crossing, a hall (building 115, floor 0), 20 of the turned | 14.5 m | medium | 91,057 | 59 | 2.1 ms | 30 MB |
| shibuya-crossing, a hall (building 115, floor 0), 40 of the turned | 30 m | medium | 101,304 | 62 | 2.1 ms | 30 MB |

## Part 2 step 3, before anything was changed

**What the plans already say about the people of each landmark.** Made with seed 1 from the plans of the ground floor, the first floor and the middle floor of every building (homes are reckoned for all floors from these; shops, firms and rooms are those of the floors looked at). Only `household.ts` says who somebody is: of 3,740 flats 49% are of one person, 22% of a couple, 18% of old people, 10% of a family, 2% shared; of 312 houses 46% are of a family. `shop.ts`, `firm.ts` and `wing.ts` say trades, types of firm and what rooms are for, and nothing of how many work there.

| | marina-bay-sands | shibuya-crossing | sapporo-station | levittown | bowdoin-square | harvard-yard | digbeth | jurong-east | toa-payoh | lalibela |
|---|---|---|---|---|---|---|---|---|---|---|
| Homes | 1,141 | 2,014 | 1,000 | 119 | 3,885 | 602 | 63 | 6,000 | 4,595 | 75 |
| flats: how many, m² of all floors | 4, 98k | 97, 184k | 29, 101k |  | 267, 377k | 25, 53k | 1, 7k | 33, 491k | 16, 388k |  |
| house: how many, m² of all floors | 4, 590 |  | 1, 26 | 119, 25k | 17, 3k | 2, 800 | 3, 708 | 3, 428 |  | 75, 4k |
| shop: how many, m² of all floors | 12, 17k | 190, 380k | 41, 238k | 12, 20k | 8, 89k | 25, 45k | 53, 64k | 18, 457k | 9, 59k | 5, 437 |
| food: how many, m² of all floors | 6, 8k | 93, 46k | 7, 2k | 1, 400 | 6, 5k | 4, 5k | 13, 19k |  | 1, 497 | 1, 98 |
| supermarket: how many, m² of all floors |  |  |  | 1, 5k |  |  |  |  |  |  |
| mall: how many, m² of all floors | 8, 1318k | 9, 598k | 4, 230k | 1, 9k |  |  |  | 3, 278k | 3, 54k |  |
| office: how many, m² of all floors | 6, 74k | 34, 43k | 33, 277k | 2, 5k | 24, 536k | 1, 5k | 9, 20k | 3, 134k | 5, 92k |  |
| hotel: how many, m² of all floors | 6, 467k | 2, 2k | 1, 11k |  | 1, 18k |  | 2, 4k | 1, 20k |  |  |
| school: how many, m² of all floors | 1, 3k |  | 2, 15k |  | 2, 12k | 42, 230k | 5, 25k | 1, 13k |  | 1, 342 |
| hospital: how many, m² of all floors |  | 3, 835 |  |  | 6, 81k |  |  | 5, 149k |  |  |
| police_fire: how many, m² of all floors | 1, 384 |  |  |  | 2, 4k | 1, 3k |  |  |  |  |
| station: how many, m² of all floors | 1, 482 | 4, 37k | 1, 40k |  | 1, 27 | 1, 77 |  | 2, 33k | 1, 114 |  |
| industrial: how many, m² of all floors | 1, 28k |  |  |  |  | 1, 1k | 66, 79k | 1, 485 |  |  |
| public: how many, m² of all floors | 46, 54k | 2, 138 | 1, 99 |  | 9, 11k | 7, 14k | 4, 1k | 6, 22k | 6, 4k | 14, 3k |
| parking: how many, m² of all floors | 1, 21k | 1, 4k |  |  |  |  | 1, 58k | 2, 23k | 3, 56k |  |
| misc: how many, m² of all floors | 135, 20k | 15, 1k | 14, 1k | 5, 270 | 12, 795 | 10, 481 | 8, 483 | 113, 6k | 23, 1k | 16, 300 |
| Shops that sell | 14 | 360 | 66 | 14 | 12 | 25 | 49 | 17 | 77 | 4 |
| Places to eat | 39 | 852 | 103 | 7 | 42 | 44 | 31 | 21 | 76 | 1 |
| Salons, banks, gyms and the like | 3 | 92 | 34 | 3 | 13 | 8 | 16 | 10 | 21 |  |
| Practices and pharmacies | 1 | 43 | 8 |  | 7 | 1 |  | 4 | 10 | 1 |
| Small offices among shops | 50 | 424 | 161 | 5 | 123 | 137 | 155 | 78 | 100 | 1 |
| Firms, and m² of each | 34, 206 | 55, 138 | 174, 264 | 4, 352 | 171, 258 | 6, 298 | 27, 248 | 8, 254 | 33, 269 |  |
| Wards |  |  |  |  | 70 |  |  | 38 |  |  |
| Classrooms | 9 |  | 27 |  | 35 | 482 | 40 |  |  | 2 |
| Hotel rooms | 123 | 8 | 6 |  | 31 |  | 16 | 27 |  |  |

**What drawing people costs today** (`createPerson`, one mesh, one shade and one sheet of 1 MB each): 150 of them in a street of Shibuya at High take 3.8 s to make, 254 calls more and about 145 MB of textures; 40 in the hall of a mall 80 calls more. The budget is 150 calls and 64 MB, and the largest views are at 128 calls and 64 MB already. So the crowd has to be a call or two and a few megabytes.

`npm test` before the step: 2,848 tests in 162 files, 7 min 47 s here while other work ran beside it.

## The side step of stations, before anything was changed

`node scripts/stairs.ts [landmarks] [plans]` checks stairs and lifts, and the table of stations is from the recordings in `tests/places/full/`.

**Stations.** Nobody could board anywhere: today's platforms are drawn beside raised tracks where the map has an area for one and no roof is over it, and none is on the walk map.

| Landmark | Stations | What the map gives | Drawn platforms before | One can stand on |
|---|---|---|---|---|
| jurong-east | 1 | a hall of three floors, four tracks 10.4 m up through it, six areas that are the halves of three platforms | 0 (all under its roof) | 0 |
| sapporo-station | 1 | a hall of two floors, some ten tracks 5 m up through it, twelve areas | 4 pieces | 0 |
| shibuya-crossing | 4 | one hall with six tracks that rise from the street to 5 m, one with two tracks 10.4 m up, one with tracks on the ground, one over a line below ground; eight areas | 0 | 0 |
| digbeth | 2 | no hall at all; one of five platforms on a bank that rises from 1.5 to 5 m, one of two on the ground; eleven areas, five of them small pieces | 9 pieces | 0 |
| bowdoin-square | 1 | a way down of 27 m², a tunnel 16 m beside it | 0 | 0 |
| marina-bay-sands, harvard-yard, toa-payoh | 1 each | a way down of 77 to 482 m², and no track at all | 0 | 0 |
| levittown, lalibela, kansas-crossroads | 0 | no railway | | |

**What was decided.** The map's areas of platforms are off by up to three metres from their tracks, which is too much for a door that one steps through. So platforms are laid along the tracks by the city (`src/sim/city/`), from what a place file already has, and only in places of a fourth way of making them. The place file itself changes in one thing, which has no new field: a station that tracks run through is made as what it is, a hall below them, and gives up the floors that were in the way of the trains. That has to be done when the place is made, because everything that asks about a building asks the place.

**Stairs and lifts**, in all eleven landmarks, 1,972 buildings with 8,452 floors:

| | Found |
|---|---|
| Floors that no stair goes to | 0 |
| Pieces of a floor over 25 m² that nobody gets to | 2, both in one mall (marina-bay-sands 35, ground floor and first) |
| Buildings where no stair goes all the way | 0 |
| Lifts in buildings of fewer than four floors | 0 |
| No lift in buildings of more than six floors | 7: six slim blocks of flats and one house of restaurants (shibuya-crossing 32, 69, 228, 328, 417 and 428, toa-payoh 66) |
| Floors that could only be made as one open room, of 6,138 planned | 1 (a shop, sapporo-station 58, first floor) |

**After.** `node scripts/station-numbers.ts` counts what there is, and a test walks from the street onto every platform and back.

| Landmark | Platforms, one can stand on all | Edges | Ways onto them | Trains, cars | Below ground | Escalators: flights, buildings |
|---|---|---|---|---|---|---|
| jurong-east | 3 | 6 | 12 | 3, 17 | | 28, 5 |
| sapporo-station | 7 | 12 | 24 | 7, 42 | | 32, 11 |
| shibuya-crossing | 4 | 8 | 7 | 3, 9 | 1, with a train | 64, 9 |
| digbeth | 4 | 6 | 7 | 3, 15 | | |
| bowdoin-square | | | | | 1, with a train | 7, 7 |
| marina-bay-sands | | | | | 1, with a train | 65, 12 |
| harvard-yard | | | | | 1, with a train | |
| toa-payoh | | | | | 1, with a train | 11, 5 |

**Stairs and lifts after** are what they were: the same seven buildings without a lift, the same half of a mall, the same shop. One thing is new and meant: in the five stations of trains below ground no stair goes all the way, because one changes at the gates. The check found one fault of this step, a block of a station with rails on all of its sides and no door; it is not made any more.

**What it costs to draw.** A car is 520 triangles and each of its 8 doors 12, all cars of a place are one call and all doors another, and one more for shadows at High. A flight of an escalator is 498. `node scripts/budget.ts "" "" "" stations` stands on platforms between trains: the worst at High is 255,424 triangles and 124 calls (of 400,000 and 150), at Medium 152,771 and 69 (of 200,000 and 75), and textures up to 62 MB of 64.

**What the step that lets things drive finds ready.** `runsOf(place)` (`src/sim/city/runs.ts`) has every line that a train can go along without choosing: its points with height, how far each is along it, its two ends (the edge of the place, a tunnel, buffers, another run) and where others join. A `Train` (`src/sim/city/trains.ts`) knows its `run`, and `from` and `to` along it; `aheadOf(runs, train, way)` says how many metres of rail lie before it, how they end, and what joins on the way. `spotOn(run, metres)` gives place, height and direction, which is all a car needs. The model has a cab at each end with a desk, wheels, and doors by name. What is not there: a train is stamped on the walk map where it stands, so one that moves has to be taken off it (`stampTrain` is the only place), whoever is in it is on level 1 and has to be carried along (`Walk` has `carried` for escalators), nothing is known of switches but that a run joins another, and trains below ground have no run.

## Numbers from step 10

How often each fault was there before and now, in places made from the same recordings. `node scripts/map-gallery.ts` shows one of each.

| | bowdoin-square | digbeth | harvard-yard | jurong-east | levittown | marina-bay-sands | sapporo-station | shibuya-crossing | toa-payoh | together |
|---|---|---|---|---|---|---|---|---|---|---|
| “Buildings” that were none (homes among them) | 2 (0) | 4 (3) | 1 (0) | 26 (12) | 3 (0) | 33 (22) | 3 (0) | 8 (1) | 7 (7) | 87 (45) |
| Towers that stood as low houses | 0 | 0 | 0 | 11, 0 | 0 | 0 | 0 | 2, 0 | 7, 0 | 20, 0 |
| Stretches of track | 2, 2 | 44, 50 | 1, 0 | 10, 14 | none | none | 59, 59 | 35, 53 | none | 151, 178 |
| Metres of track | 1,076, 1,076 | 4,365, 4,279 | 165, 0 | 3,979, 5,986 | | | 7,093, 7,093 | 4,091, 4,397 | | 20,769, 22,831 |
| Things in parks | 73, 283 | 24, 174 | 133, 436 | 111, 246 | 219, 395 | 988, 2,857 | no park | 108, 56 | 59, 205 | 1,715, 4,652 |
| Cars outside any bay, of all | 141 of 183, 0 of 176 | 376 of 440, 0 of 309 | 78 of 107, 0 of 92 | 369 of 372, 0 of 20 | 313 of 327, 0 of 623 | 416 of 422, 0 of 138 | 254 of 319, 0 of 45 | 170 of 191, 0 of 15 | 155 of 161, 0 of 105 | 2,272 of 2,522, 0 of 1,523 |
| Drop-offs (none before) | 5 | 3 | 7 | 10 | 1 | 15 | 19 | 6 | 4 | 70 |
| Ramps to car parks below (none before) | 7 | 0 | 1 | 1 | 0 | 8 | 3 | 2 | 1 | 23 |
| Balconies | 704, 1,909 | 4, 73 | 104, 502 | 697, 3,405 | 0, 10 | 375, 919 | 210, 789 | 397, 1,106 | 1,102, 3,147 | 3,593, 11,860 |
| Buildings with a roof over a door (none before) | 74 | 15 | 57 | 31 | 62 | 63 | 57 | 83 | 15 | 457 |

The track under Harvard Square and some at Digbeth run in tunnels, and are no longer drawn on the ground. In Shibuya's two parks trees made way: one of them is a mall with a garden on its roof.

**What the picture costs** (`node scripts/budget.ts`): the most triangles and the most calls of any view, against 400,000 and 150 at High and 200,000 and 75 at Medium. The largest is an office of 12,900 m² in Jurong East, from 60 m. Three things pay for what is new: shadows are drawn only of things that the sun's light reaches, balconies more than 45 m away throw none, and a long viaduct is a few pieces.

| | Street at High | Street at Medium | Largest insides at High | at Medium |
|---|---|---|---|---|
| bowdoin-square | 187,098, 112 | 91,038, 67 | 247,257, 120 | 127,378, 69 |
| digbeth | 115,155, 85 | 53,410, 51 | 250,174, 124 | 132,639, 72 |
| harvard-yard | 161,824, 116 | 79,003, 69 | 256,638, 114 | 155,438, 70 |
| jurong-east | 206,470, 77 | 93,655, 48 | 379,587, 119 | 197,583, 68 |
| levittown | 147,901, 85 | 62,588, 51 | 244,052, 110 | 130,448, 62 |
| marina-bay-sands | 179,288, 102 | 102,274, 61 | 290,958, 128 | 163,781, 70 |
| sapporo-station | 145,319, 91 | 73,180, 55 | 217,456, 130 | 107,428, 71 |
| shibuya-crossing | 199,544, 89 | 91,037, 48 | 274,273, 129 | 133,099, 69 |
| toa-payoh | 171,991, 92 | 88,046, 58 | 254,834, 123 | 131,183, 70 |
| lalibela | 113,691, 68 | 46,778, 36 | 136,759, 69 | 54,794, 44 |

## Numbers from step 9

**How to read them.** `node scripts/sameness.ts` holds every two flats of a block on one floor and the next, every two shops of one trade in a place, and hotel rooms, classrooms, offices and wards against each other: for each thing three questions, is there such a one, does it stand there as seen from the door, has it that colour. 1 is the same room, 0 shares nothing. No two should be over 0.6. `node scripts/budget.ts` stands where a place is fullest and in the largest floor of each kind of building.

### After

| Role | Pairs | Over 0.6 | Worst | Half under | The worst two (building/floor/room) |
|---|---|---|---|---|---|
| classroom | 569 | 0 | 0.59 (was 0.71) | 0.26 | harvard-yard 2/1/7 and 2/1/13 |
| hotel room-twin | 42 | 0 | 0.56 (0.72) | 0.42 | marina-bay-sands 86/2/19 and 86/3/20 |
| partner | 313 | 0 | 0.55 (0.69) | 0.24 | toa-payoh 1/3/21 and 1/3/30 |
| hotel room-double | 93 | 0 | 0.54 (0.70) | 0.42 | marina-bay-sands 86/2/24 and 86/3/22 |
| in a flat: bath | 10,311 | 0 | 0.54 (0.72) | 0.22 | toa-payoh 0/2/107 and 0/2/141 |
| class-small | 67 | 0 | 0.53 (0.59) | 0.26 | bowdoin-square 152/1/16 and 152/2/9 |
| in a flat: kitchen | 387 | 0 | 0.53 (0.60) | 0.27 | toa-payoh 0/2/4 and 0/2/139 |
| shops, by trade | 7,268 | 0 | 0.50 (0.54) | 0.21 | shop office: toa-payoh 29/1/2 and 65/1/12 |
| cell | 251 | 0 | 0.48 (0.69) | 0.25 | bowdoin-square 50/2/5 and 50/2/10 |
| in a flat: bedroom | 2,360 | 0 | 0.48 (0.48) | 0.15 | sapporo-station 12/2/14 and 12/2/19 |
| in a flat: studio | 4,080 | 0 | 0.46 (0.47) | 0.23 | toa-payoh 32/1/0 and 32/2/0 |
| manager | 121 | 0 | 0.44 (0.54) | 0.18 | marina-bay-sands 34/2/2 and 34/2/25 |
| flat | 9,936 | 0 | 0.44 (0.47) | 0.10 | toa-payoh 32/1/0 and 32/2/0 |
| ward | 120 | 0 | 0.43 (0.52) | 0.20 | bowdoin-square 163/2/18 and 163/2/26 |
| consult | 84 | 0 | 0.43 (0.65) | 0.33 | bowdoin-square 103/1/15 and 103/2/14 |

Living rooms, bedsits and children's rooms are under 0.4. No two rooms of a kind share more than 0.6 anywhere, and the sweep holds every pair on floors beside each other to that.

| Quality | Most triangles | Most calls | Most textures |
|---|---|---|---|
| High (400,000 and 150) | 331,996 (Marina Bay Sands, mall 174, from 60 m) | 123 (the same mall) | 64 MB (was 104) |
| Medium (200,000 and 75) | 155,652 (Harvard, school 12, from 60 m) | 70 (Harvard, office 43, from 60 m) | 31 MB (was 70) |
| Low | 107,522 (the same school) | 58 (the same office) | 31 MB |

Nothing is over the budget in any of the ten places (before, three views were), with more trees, roofs, traces and wear to draw. The shade under the furniture is one mesh in place of one for each patch, and the scene behind the title gives back its shadow map (33 MB).

**The plan of a large mall** with the new entrances took 8 s until the look ahead from each door was made only as deep as it has to be; it takes under 2 s now, and 573 ground floors came out the same.

**The long walk** goes in and out of twenty buildings of each of nine landmarks, 13 to 37 minutes of play each, 210 in all, with 301 floors: nothing stops anybody. A frame takes 0.2 to 0.9 ms to work out on average, and the worst one 62 ms (it was 146).

`npm test` takes 5 min 25 s on 4 processors (2,518 tests), `npm run pictures` 9 min 20 s (161).

**A file of a save.** Shibuya with its place and some floors is 516 KB as text and 130 KB as a file.

### Before

| Role | Pairs | Over 0.6 | Worst | Half under | The worst two (building/floor/room) |
|---|---|---|---|---|---|
| in a flat: bath | 14,363 | 89 | 0.72 | 0.36 | sapporo-station 28/1/35 and 28/1/47 |
| hotel room-twin | 43 | 11 | 0.72 | 0.55 | marina-bay-sands 87/2/0 and 87/3/0 |
| classroom | 584 | 15 | 0.71 | 0.39 | harvard-yard 5/1/12 and 5/2/7 |
| hotel room-double | 92 | 13 | 0.70 | 0.55 | marina-bay-sands 87/2/18 and 87/3/19 |
| cell | 308 | 4 | 0.69 | 0.34 | bowdoin-square 50/2/5 and 50/2/10 |
| partner | 346 | 11 | 0.69 | 0.37 | toa-payoh 2/3/21 and 2/3/31 |
| consult | 84 | 1 | 0.65 | 0.41 | bowdoin-square 103/1/9 and 103/2/14 |
| in a flat: kitchen | 632 | 0 | 0.60 | 0.29 | harvard-yard 13/1/36 and 13/2/36 |
| class-small | 75 | 0 | 0.59 | 0.36 | digbeth 137/1/0 and 137/2/0 |
| manager | 153 | 0 | 0.54 | 0.24 | levittown 123/2/1 and 123/3/12 |
| shops, by trade | 5,858 | 0 | 0.54 | 0.22 | shop restaurant: levittown 8/0/8 and 114/0/0 |
| ward | 91 | 0 | 0.52 | 0.22 | bowdoin-square 163/2/16 and 163/2/28 |
| in a flat: open | 491 | 0 | 0.51 | 0.24 | marina-bay-sands 73/1/49 and 73/2/49 |
| in a flat: bedroom | 2,953 | 0 | 0.48 | 0.16 | sapporo-station 18/0/58 and 18/1/21 |
| in a flat: studio | 5,921 | 0 | 0.47 | 0.25 | digbeth 51/1/23 and 51/2/23 |
| flat | 14,299 | 0 | 0.47 | 0.14 | toa-payoh 0/0/28 and 0/0/19 |
| in a flat: child | 147 | 0 | 0.44 | 0.19 | marina-bay-sands 73/1/1 and 73/2/1 |
| in a flat: bedsit | 48 | 0 | 0.42 | 0.22 | toa-payoh 0/0/62 and 0/0/3 |
| in a flat: living | 446 | 0 | 0.41 | 0.22 | toa-payoh 21/1/32 and 21/2/32 |
| in a flat: dining | 2 | 0 | 0.26 | 0.26 | sapporo-station 28/0/52 and 28/1/33 |

Whole flats and shops are under the bar already; bathrooms, hotel rooms, classrooms and small offices are not.

| Quality | Most triangles | Most calls | Most textures |
|---|---|---|---|
| High (400,000 and 150) | 276,992 (Marina Bay Sands, mall 144, from 60 m) | 152 (Marina Bay Sands, warehouse 181, from 60 m) | 104 MB |
| Medium (200,000 and 75) | 170,239 (the same mall) | 77 (Harvard, office 43, from 60 m) | 70 MB |
| Low | 141,952 (the same mall) | 62 (the same office) | 70 MB |

Triangles are inside the budget everywhere. **Three views are one or two calls over it** (the third is flats 18 in Sapporo at Medium, 76), **and textures are over the 64 MB** that earlier steps only reckoned: they are counted now, as the browser is asked for them. Script was 4 to 5 ms a frame on average with nine pages open at once, which says nothing; alone on the machine Shibuya takes 1.0 ms at Low.

**The long walk** (`tests/walk`, part of `npm run pictures`) goes in and out of twenty buildings of each of nine landmarks by the real way, 13 to 30 minutes of play each: nothing stops anybody. A frame takes 0.2 to 0.9 ms to work out on average, and the worst one 146 ms (Marina Bay Sands).

**Thin places as they were.** Lalibela (122 buildings within 300 m, one with a height): 87 houses, 16 sheds, 14 churches, two shops and no school. The crossing by the monument in the middle of the United States (7 buildings): the game refuses it.

## Numbers from step 8c

In the cloud, three landmarks at a time, all seven of them. Floors up to the third and the highest of every building of these kinds, the ground floors of stations, and every floor below ground of all kinds.

| | Works | Stations | Car parks | Public | Small | Below ground |
|---|---|---|---|---|---|---|
| Floors, and bare or fallen back | 61, 0 | 8, 0 | 14, 0 | 27, 0 | 145, 0 | 160, 0 |
| A floor on average, the largest | 1,624, 32,829 m² | 4,319, 19,819 m² | 3,942, 7,277 m² | 1,234, 6,856 m² | 206, 4,108 m² | 1,684, 27,607 m² |
| Things in a room | 41 | 29 | 215 | 35 | 31 | 38 |
| Rooms that lack what they are for | 0 of 585 | 0 of 250 | 0 of 45 | 2 of 389 | 5 of 186 | 2 of 3,183 |
| Plan: half under (by landmark), worst | 10 to 367 ms, 0.4 s | 1 to 1,292 ms, 1.3 s | 2 to 89 ms, 0.2 s | 4 to 98 ms, 1.0 s | 1 to 4 ms, 0.04 s | 11 to 71 ms, 4.3 s |
| Furniture: half under, worst | 36 to 1,424 ms, 1.4 s | 7 to 1,595 ms, 1.6 s | 2 to 258 ms, 0.4 s | 9 to 229 ms, 0.7 s | 2 to 40 ms, 0.3 s | 25 to 253 ms, 4.3 s |

The worst below ground is a mall's floor of 27,607 m². It is spread over frames; the longest single step on any of these floors was 51 ms. On none of them does furniture shut off a room.

| Inside | High: triangles / calls / script | Medium: triangles / calls / script |
|---|---|---|
| The largest warehouse (32,829 m²) | 134,602 / 96 / 1.0 ms | 58,180 / 54 / 0.9 ms |
| A warehouse of 3,114 m² | 130,799 / 96 / 1.0 ms | 44,155 / 56 / 0.6 ms |
| The hall of Sapporo station | 157,446 / 86 / 1.0 ms | 62,533 / 56 / 0.8 ms |
| The same from 60 m | 206,127 / 134 / 1.1 ms | 76,440 / 68 / 0.8 ms |
| A parking deck of 7,277 m² | 81,982 / 83 / 1.1 ms | 31,276 / 54 / 0.8 ms |
| A church | 102,659 / 74 / 0.9 ms | 47,592 / 53 / 0.5 ms |
| A theatre | 198,455 / 100 / 1.0 ms | 96,247 / 60 / 0.6 ms |
| Cages under a block | 14,565 / 25 / 0.4 ms | 13,338 / 22 / 0.4 ms |

`npm test` takes 5 min 26 s on 4 processors (2,189 tests).

## Numbers from step 8b

In the cloud, two landmarks at a time. Floors up to the third and the highest, of every building of these kinds.

| | Offices | Schools | Hotels | Malls |
|---|---|---|---|---|
| Floors, and fallen back | 307, 0 | 145, 1 | 37, 0 | 98, 0 |
| A floor on average, the largest | 224 to 4,217 m², 28,320 m² | 768 to 1,691 m², 7,591 m² | 775 to 2,522 m², 3,083 m² | 3,727 to 13,213 m², 27,607 m² |
| Things in a room | 19 to 36 | 25 to 43 | 22 to 32 | 24 to 28 |
| Rooms that lack what they are for | 83 of 10,464 | 11 of 4,613 | 11 of 1,439 | 18 of 13,272 |
| Plan: half under, worst (where that is slowest) | 115 ms, 5.8 s | 56 ms, 0.6 s | 163 ms, 0.5 s | 1,375 ms, 6.0 s |
| Furniture: half under, worst | 222 ms, 4.4 s | 118 ms, 0.9 s | 185 ms, 0.4 s | 1,755 ms, 4.7 s |

All 146 mall floors of the landmarks were planned as well: 4,829 shops. **An ordinary floor of these kinds is over the 50 ms asked for**, because it is ten times as large as a floor of flats: about 0.1 ms for a square metre to plan and as much to furnish. It is spread over frames. The longest single step was 300 ms and is about 35 ms now, in rooms of nearly 1,000 m²; nearly all are under 16. Cutting any floor became faster on the way (the same results in half the time where shops are).

| Inside | High: triangles / calls / script | Medium: triangles / calls / script |
|---|---|---|
| An open office floor | 117,540 / 90 / 1.4 ms | 72,466 / 61 / 1.4 ms |
| A hotel corridor | 153,127 / 93 / 2.3 ms | 73,179 / 57 / 2.3 ms |
| The hall of a school | 177,546 / 82 / 1.3 ms | 89,773 / 53 / 1.7 ms |
| A concourse | 153,529 / 96 / 2.1 ms | 66,733 / 64 / 1.8 ms |
| The largest mall floor (27,607 m²), from 60 m | 266,857 / 121 / 3.0 ms | 170,769 / 73 / 2.7 ms |
| A mall floor of 22,963 m², from 60 m | 265,806 / 143 / 2.9 ms | 135,747 / 73 / 2.8 ms |

To stay in the budget no more than 34 patches of furniture are drawn at High and 12 at Medium, the nearest first.

`npm test` takes 4 min 43 s to 5 min 19 s on 4 processors (2,033 tests); the 1,782 tests from before the step take 4 min 24 s on the same day. To stay near that, a landmark's floors over 2,500 m² are looked at on the ground, in the middle and at the top only, and those over 10,000 m² on two floors.

## Numbers from the fixes after 8a

In the cloud, one thing at a time on a quiet machine. The older tables below were made before this. Every plan and the furniture of every fourth building were compared before and after on all five landmarks (6,868 lines), and the houses of Marina Bay Sands with two more seeds: all the same.

| All house floors, plan and furniture | Before: half under, 90% under, worst | After |
|---|---|---|
| Levittown, 175 | 397, 883, 1,434 ms | 114, 205, 304 ms |
| Marina Bay Sands, 159 | 196, 825, 7,407 ms | 38, 198, 665 ms |
| Sapporo, 9 | 85, 966, 966 ms | 43, 133, 133 ms |
| Boston, 51 | 88, 551, 1,316 ms | 27, 167, 256 ms |

| The longest step while a place opens | Before | After |
|---|---|---|
| Shibuya | 47 ms | 5 ms |
| Marina Bay Sands | 211 ms | 6 ms |
| 6,000 made-up buildings | 519 ms | 7 ms |

The shortest of three runs of each step counts there: a busy machine holds up any step now and then. The largest hall (10,301 m² in Levittown) takes 4.7 s to furnish in place of 7.9 s, the one of 5,908 m² in Sapporo 4.6 s in place of 8.0 s. Keeping a game with 200 visited floors takes about 1 ms of a frame, whatever the size of the place. `npm test` takes about 4 minutes on 4 processors, where it was 549 s.

## Numbers from step 8a

In the cloud, on one core of a busy machine, which is slower than the iPad. All floors up to the third and the highest, of buildings with shops, hospitals and stations.

| | Shibuya | Sapporo | Levittown | Marina Bay Sands | Boston |
|---|---|---|---|---|---|
| Floors by rule (shops, hospital, station), and fallen back | 1,051, 9, 0; 1 | 120, 0, 0; 1 | 13, 0, 0; 0 | 19, 0, 0; 0 | 43, 29, 7; 1 |
| Shops, practices and offices, and things in each | 2,091, 88 | 369, 166 | 30, 521 | 39, 291 | 159, 203 |
| Points of those buildings with no floor | 50 of 1,555 | 12 of 163 | 0 of 27 | 0 of 14 | 0 of 49 |
| Plan: half under, mean, worst | 23, 43, 573 ms | 35, 71, 512 ms | 19, 66, 198 ms | 38, 61, 237 ms | 87, 106, 415 ms |
| Furniture: half under, mean, worst | 23, 89, 1,520 ms | 106, 305, 7,338 ms | 284, 1,056, 7,300 ms | 199, 441, 2,269 ms | 147, 305, 2,622 ms |

The worst are halls of 2,700 to 10,300 m². The work is spread over frames, 4 ms of each and 8 for somebody at a door, and nearly every step is under 30 ms here: 35 of 715 floors have a longer one while they are planned and 12 while they are furnished, the longest about 120 ms. A hall of 10,000 m² may need some five seconds after one comes to its door (it was ten). About one room in a hundred lacks what it is for. A floor of flats of 11,600 m² takes 8 s to plan (the largest there is; it was 17 until its search was made quicker).

| Inside | High: triangles / calls | Medium: triangles / calls |
|---|---|---|
| A supermarket of 4,851 m² | 140,991 / 76 | 60,316 / 50 |
| A ward corridor | 107,099 / 81 | 49,918 / 54 |
| The largest hospital floor, from 60 m | 174,389 / 96 | 97,168 / 71 |
| A police station | 96,722 / 84 | 46,933 / 61 |
| A mall floor of 4,156 m² | 75,649 / 60 | 30,785 / 37 |
| A street in Shibuya | 167,646 / 70 | 69,689 / 46 |
| The largest block of Sapporo, from 60 m | 159,308 / 97 | 86,528 / 71 |

All are inside the budget, the last one too, which was 9 calls over it at Medium: furniture is drawn in patches of 14 m now. Script is about 1 ms a frame.

## Numbers from step 7

In the cloud with one processor for each landmark, which is slower than the iPad. A sample of floors of flats and houses.

| | Marina Bay Sands | Shibuya | Sapporo | Levittown |
|---|---|---|---|---|
| Floors looked at, and fallen back | 148, 0 | 316, 0 | 189, 0 | 60, 0 |
| By rule: flats, house, bare | 100, 48, 0 | 314, 0, 2 | 175, 9, 5 | 0, 60, 0 |
| Homes, and things in each | 187, 61 | 639, 74 | 824, 75 | 60, 119 |
| Plan: half under, mean, worst | 21, 135, 2,398 ms | 6, 61, 1,522 ms | 12, 114, 1,401 ms | 406, 456, 1,429 ms |
| Furniture: half under, mean, worst | 12, 33, 939 ms | 14, 31, 374 ms | 21, 65, 509 ms | 14, 20, 113 ms |
| Plan, furniture and mesh: half under | 41 ms | 34 ms | 70 ms | 431 ms |

An ordinary floor of a block is under the 50 ms that the plan asked for, except the first floor of each outline, where the flats are cut: later floors use the same cut. **Houses were not**: finding a good cut took about 0.4 s, and takes about 0.1 s since the fixes after 8a. All of it is spread over frames, 4 ms of each, and the longest single step of furnishing is 24 ms.

Of twenty flats side by side in the largest block of Shibuya, Sapporo and Marina Bay Sands, all twenty differ in plan and patterns, and no two have the same things in the same colours. About one room in a hundred has no space for its bed, toilet or cooker, all in crooked outlines.

| Inside | High: triangles / calls / script | Medium: triangles / calls / script |
|---|---|---|
| A corridor in Shibuya | 132,276 / 87 / 3.8 ms | 67,976 / 60 / 1.7 ms |
| The largest block of Sapporo | 137,463 / 84 / 2.1 ms | 69,663 / 60 / 1.6 ms |
| The same from 60 m | 160,811 / 111 / 2.9 ms | 85,133 / 84 / 2.3 ms |
| A flat at Marina Bay Sands | 130,765 / 76 / 2.2 ms | 89,879 / 52 / 2.2 ms |
| A block among 6,000 buildings | 268,408 / 93 / 2.6 ms | 156,843 / 65 / 1.9 ms |

## Numbers from step 6

In the cloud, which is slower than the iPad. Every number is for the recorded landmarks.

| | Marina Bay Sands | Shibuya | Sapporo | Levittown |
|---|---|---|---|---|
| Buildings with an inside | 275 of 275 | 457 of 458 | 139 of 139 | 144 of 144 |
| Pieces shut because no stair fits or no door is on them | 4 buildings | 1 | 0 | 0 |
| Floors planned, and fell back to one open room | 1,083, 1 | 1,964, 0 | 598, 1 | 207, 0 |
| A floor's plan and walk map: mean, worst | 18 ms, 0.6 s | 6 ms, 0.12 s | 15 ms, 0.34 s | 7 ms, 0.09 s |

The worst are single floors of 8,000 to 28,000 m². A frame takes 23 to 42 ms on average, 1.2 s at worst (a tower of 26 parts), and 15 ms in the made-up place of 6,000 buildings. All of it is spread over play, 4 ms a frame; nearly every step of it is under 16 ms here. The longest one, 88 ms, is in the plan of one floor of 28,000 m².

With the player inside, High / Medium: a mall floor of 4,156 m² in Shibuya 167,000 triangles and 72 calls / 69,000 and 43; from 60 m 190,000 and 84 / 72,000 and 47; the largest mall 146,000 and 58 / 95,000 and 36; an office among 6,000 buildings 357,000 and 77 / 199,000 and 43. Script is 1 to 2 ms a frame. The last one is right at the budget of Medium (200,000).

200 visited floors add about 200 KB to a save.

## Numbers from step 5

Way-finding, in the cloud with one processor: the worst of 1,000 ways between chance spots is 36 to 46 ms at Marina Bay Sands (800 m), 7 to 13 ms at the other three landmarks (300 m); the mean is 10 ms and 2 to 3 ms. In the made-up place of 6,000 buildings the worst of 150 was 42 to 58 ms. In play the search is spread over frames, 3 ms of each and a little more.

Triangles and draw calls with doors, High / Medium: Shibuya from 60 m 176,000 / 77 and 65,000 / 39. The 6,000 made-up buildings, default view 362,000 / 62 and 204,000 / 30; from 60 m 397,000 / 78 and 179,000 / 32. The budget is 400,000 / 150, and half of the first at Medium. To stay in it, small trim is now drawn on blocks within 60 m at Medium (it was 80).

Opening takes longer: finding doors, two levels and the net for way-finding. Before the city's mesh, about 3.5 s for Marina Bay Sands in the cloud, and 7 to 8 s for the made-up place, where buildings stand in each other and 4,660 doors need a way opened (a real place has up to a few dozen).

## Numbers from step 4

Measured in the cloud's Chromium at 1194 by 834, at noon in clear weather, with shadows counted. The budget at High is 400,000 triangles, 150 draw calls and 4 ms of script a frame, and half of the first two at Medium. `far out` is 800 m, `above` 280 m. The place of 6,000 buildings is made up, as full as a real one gets.

| Place | View | High: triangles / calls / script | Medium: triangles / calls / script |
|---|---|---|---|
| Shibuya, 458 buildings | default | 170,108 / 63 / 0.9 ms | 67,694 / 39 / 0.5 ms |
| | above | 77,303 / 39 / 0.7 ms | 64,848 / 26 / 0.9 ms |
| | far out | 77,570 / 42 / 0.7 ms | 60,647 / 29 / 0.9 ms |
| 6,000 buildings | default | 300,865 / 68 / 1.9 ms | 160,629 / 36 / 0.9 ms |
| | 60 m | 356,676 / 81 / 1.4 ms | 184,137 / 45 / 1.0 ms |
| | above | 287,538 / 66 / 1.5 ms | 170,324 / 34 / 0.5 ms |
| | far out | 336,636 / 94 / 0.9 ms | 198,773 / 50 / 0.6 ms |

Texture memory, reckoned and not measured: 12 MB of tiles, 4 MB of names, 16 MB of shadows; about 32 MB of the 64 allowed. A place of 6,000 buildings opens in about 6 s here, up from 2.5 s; placing things and checking that none shuts anybody in is a good part of it.

## For the owner to try on the iPad, the most important first

### Part 2 as a whole: ten things to try first

One new game, in this order. Look at `docs/look/part2.html` first. It is about two hours of play; the first five take forty minutes. After each stands what to say when it feels wrong, and which table turns it. The long lists below stay for whoever wants more of one thing.

1. **The first half hour.** The game begins at eight, and it breaks out at half past nine. Find a home, get in, shut and lock the door (关门, 上锁), look through the kitchen, take a bag. *Say: too little time, too much, no home to be had.* (`LOCKS`, `SHOVES` in `src/content/locks.ts`)
2. **Go out for food on the second or third day**, crouched past those who stand about. A tap further off than 40 m always runs, which costs breath and is heard: for a quiet way tap nearer or use the thumb. *Say: they see me too early, they follow too long; or, that a far tap should walk.* (`SIGHT`, `SEEN`, `LOOKS`, `MIND` in `src/content/zombies.ts`; `FAR` in `src/game/walker.ts`)
3. **Fight one with a kitchen knife or better.** Then get away from two: turn, and keep walking. They are slower than a walk. *Say: too easy, too hard, too slow.* (`WEAPONS_BY_ID` in `src/content/weapons.ts`, `LURCH` and `HOLD` in `zombies.ts`)
4. **Be grabbed on purpose, by one, with full breath**, and once out of breath. *Say: I could do nothing, it was over too fast, it cost nothing.* (`HOLD`)
5. **Treat a bite** within the hour (清洗, 包扎), and in another game do not. *Say: a bite does not frighten me, or a bite is the end.* (`INFECTION`, `FEVER`, `WOUNDS` in `src/content/wounds.ts`)
6. **Sleep, and hurry time** while nothing is near. *Say: the days are too long, too short, I eat too often.* (`FOOD`, `WATER`, `REST` in `src/content/body.ts`)
7. **Ride a bicycle to a shop 200 m off, then drive a car there.** The car carries more and brings the street with it. *Say: the wheel turns too fast, too slow; the car is not worth it; the bicycle does everything.* (`src/content/vehicles.ts`)
8. **Take the other way in and out:** a window, a ladder to a first floor, a rope down from a second. *Say: too slow, I fell for no reason, the menu offers the wrong thing.* (`src/content/climbing.ts`)
9. **The week without power and water.** Fill what holds water before day 7. The boiler and the cistern hold more once the taps are dry. *Say: I died of thirst and did not see it coming.* (`WATER` in `body.ts`; the days of failing are fixed for kept games)
10. **Listen with the sound on**, through one evening: steps, groans behind a wall, a door that is beaten on, a car. *Say: too loud, too quiet, that is not what it sounds like.* (`src/content/sounds.ts`)

### Driving (part 2, step 7)

Look at `docs/look/driving.html` first. All of it is in the game you have.

1. **Drive a car.** Tap one: you walk up to it and a menu opens. Most are locked; where people ran, one in two is open and one in four has its key in it. The left thumb steers wherever you put it down (left and right only), 油门 and 刹车 are under the right one, and 刹车 goes backwards once it stands. Does it turn too fast, too slow? Is the camera behind it right?
2. **Start one without its key** (接线打火). It takes many tries the first time. Too many?
3. **Drive into something at speed**, and into one of the turned.
4. **Drive through a full street, stop, and look who comes.** Then stay in the car. Then try to get out.
5. **A bicycle.** Is it worth it against a car?
6. **Fuel:** a can and a hose fill one car from another. A full tank is 44 minutes of play.
7. **Down a ramp** into a car park, and out again backwards or turned round.
8. **At night:** the lamps, and who sees them.
9. **A train**, where there is one: through a door, to the cab at either end, and 推上操纵杆. Best at Shibuya or a station of yours with two platforms on one track.
10. **Listen:** engine, tyres, crash, horn, train. All made by code and heard by nobody yet.
### Windows, ladders and ropes (part 2, step 7b)

Look at `docs/look/climbing.html` first. All of it is in every game.

1. **Get into a locked house by a window.** Stand at one on the ground floor and press 窗户 at the lower right. Is it clear what 弄开它 leads to, and is it better than the door?
2. **Go down a rope.** Ropes are in the boots of cars more than anywhere. Upstairs, at a window: 推开, 放下绳子, 顺着绳子下去. Does it look right, and is it too fast or too slow? Steer while on it: the thumb up and down.
3. **Climb it again with a full bag.** Three storeys drop you. Too hard?
4. **A ladder** stands among the things of works, sheds, shops and stores: 拿走一把梯子. Set it against a house and go up to a bedroom, then 收起梯子 from above. Do they still get at you?
5. **Break a window on the ground floor and wait inside.** They come in by it, one after the other. Is seven seconds each right?
6. **Sleep with a window open downstairs, then upstairs.** Only the first counts as open.
7. **Tap past a low wall or a fence.** Do they climb it when you want them to, and not when you do not?

### Locks, clothes and guns (part 2, step 5)

Look at `docs/look/locks.html` first. All of it is in every game once the outbreak has begun; in buildings that you had been in before nothing is locked until you lock it.

1. **Go into a house after it has begun.** Nearly every front door is locked. Is it clear from the menu what you can do, and does it take the right time? A shoulder needs about half a minute and all your breath, and everybody within 40 m hears it; a crowbar seven seconds.
2. **Is too much locked, or too little?** Nearly every home, one shop in three, one office in three.
3. **Search somebody you put down.** If they have a key, it says where the home is: go there and open it.
4. **Lock yourself in and sleep** (锁门 beside 关门).
5. **Wear gloves and a helmet from the bag.** Do they look right, also in a fight?
6. **A gun.** Found in homes in North America and at police stations, hardly anywhere in Asia. Take it in hand, 装弹 at the lower right, tap one of them from ten metres. Then wait three minutes and see who comes. Is a shot worth it?
7. **One tap shoots until it lies.** Would you rather have one tap for each shot?
8. **Listen to it:** a shot, a door that is levered open, a pick. All made by code; say what sounds wrong.


### Sound, and what else is new with it

In any save.

1. **Does it begin at all?** Open the game and tap 继续: from then on there is sound. The iPad must not be on silent. Go to another app, come back and touch the screen: is it there again?
2. **The turned, with headphones or the iPad held level.** Stand still in a street and turn the camera: do groans move from one ear to the other? Go in and shut the door: are they half as loud?
3. **Walk from road to lawn, to a wooden floor, carpet, tiles, and crouch.** Can you tell them apart, and does the step fall with the foot?
4. **A fight, and somebody beating on your door** until it gives; the glass door of a shop and of a train rattles and breaks in its own way.
5. **Rain, then indoors.** Is it too loud over all else? Then the hum of a room with a fridge, and the hour in which the power goes.
6. **What is too loud, too soft, or silly?** 声音 beside 画质 has the volume. Say the name of the thing, and it is one number.
7. **Look:** let yourself be bitten and bind it: blood, then a bandage, on that arm, also while you run. Strike one of them: does one see that it was hit? Take a bat, then a hatchet: two hands, then one.
8. **Sit down in a train** (坐 near a bench), and look what people left there.

### Stations, trains and escalators (side step)

Start a **new game** at a place with a station, best your own. Look at `docs/look/stations.html` first.

1. **Your own station.** Are its platforms where they are in life, and as many? Is there one that you cannot get to?
2. **From the street onto a platform by taps alone**, and by the thumb. Is it clear where the stairs up are? Tap the stairs in the hall, and the platform from the street.
3. **Into a train and through it.** Tap a shut door: it takes about a second to push apart. Does it feel right? Walk through all cars and out at the other end.
4. **Under a roof.** On a platform the roof over you opens, and in a train the side toward you is cut. Is anything in your way?
5. **An escalator in a mall:** stand on it, then walk on it. Is it too slow?
6. **The person who is made** (外貌, or a new game): turn them with a finger. Do they turn too fast for it? Give them a backpack.

### What was mended after the fight and the stations

The first three also in an older game, the others in a **new** one.

1. **Lead one up to a platform.** Let one see you in the hall of a station and go up the stairs. It comes after you, slowly: is a platform still a good place to be, or too good?
2. **Shut yourself into a train** with one outside. It sees you through the glass and beats on the door, which holds two or four minutes. Is that right?
3. **Run until you have no breath, up some stairs.** Now and then you fall and sprain a foot. Too often, or never seen? The same for the glass before a shop whose door gave: do you see it, and is it fair that a tap leads you over it?
4. **A train some hours in.** Look through the doors before you open one: some hold a few who turned there. Too many, or too few?
5. **The lift to a platform** in a large station, while there is power, and back down.

### The fight (part 2, step 4)

Nothing of this has been felt by a finger: the numbers are right by the table and nobody knows whether they are right in the hand. Look at `docs/look/fight.html` first. Take a new game some hours in, near houses, with 中 or 高. In this order, each a few times:

1. **One against one with bare hands.** Find one that stands alone and tap it. Is it easy to hit with a finger, also when it walks, and when it stands low on the left where your thumb steers? Is it clear what the person does by themselves? It should be long and frightening, and mostly end with walking away: is it, or is it only slow?
2. **The same with a bat**, a hammer or a kitchen knife (背包, tap it, 拿在手里). Does it feel like something in the hand? Do you see when a blow lands, when it staggers, when it is down, and when it will not get up?
3. **Two at once.** Do you see the second one come? When you tap the other one, does the person turn to it soon enough?
4. **Getting away.** Steer off in the middle of a fight. Then let one hold you: is the bar and the pull clear, and does it last too long or too short? You can do nothing in it but wait: is that right, or do you want a button?
5. **Behind a door.** Run into a house with one after you and push the door shut (关门).
6. **After it.** Tap the small figure at the upper right: is it clear what to do first? Clean and bind a wound with what a home has (soap and water, a towel, a shirt). Is six seconds for a bandage right with somebody at the door?
7. **Walk on hurt**: with a bitten arm, and with a deep wound in the leg. Is it a burden, or only a nuisance?
8. **Does the iPad stay smooth** with ten of them around you and as many on the ground?
9. **What only you can say:** is there too much blood, or too little? Are the lines about wounds good Chinese? Do the dead in the street stay too long?

A keyboard: Q goes at the nearest, and lets go again.

### The outbreak (part 2, step 3)

In a new game; look at `docs/look/outbreak.html` first.

- **Sneak past a crowd by touch.** Go out, find some of them, and tap 蹲下 at the lower right while your left thumb steers. Go round them, near walls and cars. Do both thumbs work at once, and does the left one still steer finely? Does the row of bars that says how loud you are tell you enough? Then run once and see who comes.
- **Close a door behind you with them after you.** Tap the leaf of the door, or 关门. Is the button there when you need it, is the leaf easy to hit with a finger, and is it clear that the door holds, or gives?
- **Is it smooth at 画质 高 with a hundred of them in view?** Stand in the main street of a busy place some hours in and turn the view round; then the hall of a mall. Does the iPad get warm? If it stutters: is 中 smooth?
- **The first morning.** It begins between 8:30 and 10:30, one to four minutes of play after the start. Did you notice when it did, and from where? Is there too little to notice, or too much?
- **Do they look right?** Slow, ordinary, each somebody. Any two alike side by side? Is anything too much, or too little?
- **A home whose family has turned.** Listen at the door as it were: is it clear from outside, once you look in, that somebody is there? Is it a shock you want?
- **Search a cupboard with one of them in the next room.** Searching is heard five metres off: is that fair?
- **Leave the game with some of them after you, and come back.** Are they where they were?

### The days (part 2, step 2)

A new game shows most; an old save works too. Look at `docs/look/days.html` first. **Play two whole days, about an hour and a half**, without hurrying more than you like; the rest can be tried in a few minutes each.

1. **Forty minutes a day.** Does a day feel long enough, or too long? How much of it did you spend at 6×, 20× and 60×, and was there ever nothing to do? This is the one thing only an hour of play tells.
2. **Are the needs light?** Did hunger, thirst and tiredness send you somewhere, or did they nag? Did a warning ever come too late?
3. **The clock and its buttons**, by touch: is the button that stops everything easy to hit, and do the speeds stop at the right moment when one of the turned comes?
4. **Tap a bed, a chair, a sink, a stove, a switch beside a door.** Does the person go there, and do the choices come up where your thumbs are? Are taps ever taken by a chair that you did not mean?
5. **Eat and drink** out of the bag: hold or tap a thing, 吃 or 喝. Is it clear when food is going off?
6. **Sleep** with the door shut and with it open, and once with some of them in the street. Is nine seconds of night right?
7. **The first night without power** (it comes between day 4 and day 9; hurry there on a sofa). Is it dark enough, or too dark to play on the iPad's screen in a bright room? Is the torch good to steer with? Does the iPad stay cool?
8. **Die of thirst once**, on purpose, without drinking for three and a half days: is it clear what happened, and how long does going back take on the iPad?
9. **A save out and in again** after a night: does 身体 still say the moment that one can go back to?

### Things (part 2, step 1)

Nothing of this has been tried in Safari or on a real iPad. Any game will do, old saves too; look at `docs/look/things.html` first.

1. **Search by touch.** Go into a home and tap the fridge: does the person walk there and does the ring fill? Tap cupboards on the wall, drawers, a shelf behind a chair: is it always the piece you meant? Which are hard to hit?
2. **The panel.** Tap a thing: it goes over. Tap it on the right: it goes back. **Hold** a pile of several for half a second: does the slider for how many come, and does the iPad show no menu or magnifier of its own? Does a long list scroll under the finger without taking anything?
3. **The bag screen (背包).** Put a rucksack on, take it off with everything in it, put on another coat, lay things down, close it, and pick one up from the floor with a tap. Hold a finger on what lies there: does its name come?
4. **Weight.** Fill a rucksack in a supermarket: does going slowly and not being able to run come at the right weight?
5. **A parked car.** Tap one in the street: boot and glovebox are two tabs. Does a tap meant for the ground beside a car walk there?
6. **Coming back.** Take something, lay something down, throw the app away and open it again: is all of it as you left it?
7. **A keyboard:** E searches the nearest thing, B or I opens the bag, Escape closes.
8. **What only you can say:** is there too much or too little in homes and shops? Is searching too slow or too quick? Are the lines about things good Chinese?

### Part 1

None of this can be tried in Safari from the cloud. **Start a new game for it** (old saves keep their doors, streets and ground floors), and look at `docs/look/map.html` and `docs/look/part1.html` first.

0. **Your own neighbourhood again, in a new game (step 10).** Are the pillars of the railway and the footbridges right now, and are both tracks there? Is any real building missing? Does the park read as a park? Are there car parks where they really are, and a drop-off and a ramp at the mall you know? Do the balconies suit the blocks? Walk down a ramp: does it feel like one?

1. **Take a save out and put it back.** Title, 存档, 导出, then 存到文件…: does the iPad's share sheet open, and does 存储到"文件" keep a file that ends in `.moshi`? Delete that save (or open the game on the PC), 导入存档, choose the file: are you the same person in the same room? Do it from the home screen too, not only in Safari. After two hours of play the game asks by itself: does 导出存档 there work as well?
2. **Your own neighbourhood in a new game.** Do the blocks stand on void decks where they really do, and are the lobbies elsewhere believable? Can you walk under a block from every side and into its lift?
3. **Smooth and cool at 画质 高**, in a large mall, in a street with many trees, and from far above. If not: is 中 smooth, and what do you miss in it?
4. **The person.** Do the side and the half-side views read well while you turn the camera and walk? Is anything still wrong with the profile? 外貌 has eyes and faces now.
5. **A keyboard on the iPad or the PC:** W and D together, or two arrows, go diagonally; let go of one and it goes on in the other's way. With the thumb: is every direction reached easily?
6. **Malls and stations:** do the sliding doors open as you come near, are they where you expect them, and is every shop still found from the inside?
7. **Ten flats in one block, and five shops of one street:** do any two feel like the same room? Is there too much mess anywhere, or in the wrong home?
8. **A place with hardly any map** (a village, a road in the country): does it still read as a place, and is the warning before it clear?
9. **Small things that are new:** rain beyond the window and none inside, the sun on the floor in the morning, the lift's sign and its ride, shutters after midnight, cars with their lights on, roofs from above.
10. **Coming back:** swipe up with a finger on the game, return and tap: does the person walk? Throw the app away and open it again: are you where you were? Open it twice side by side: does the second offer to go on there?
11. **What only you can say about the steps before:** is walking by tap what you expect, on the stairs, into a building by a second tap, and through swinging doors? Is there too much furniture or too little in homes, shops, wards, offices, concourses? Is any place of worship shown in a way you would not want?

## To know

- **What looks weakest in part 2, step 7, in order.** Nothing in the street gives way: a lamp post, a bin and a parked car stop a car like a wall, and nothing is knocked over or pushed. A crashed car looks whole; only the board over the pedals and the menu say how it is. Doors of cars do not open when one gets in, and nobody is seen in the seat. Those who ride have one posture. A train makes no choice at a junction, so most of them end at the edge of the place or where their rails join others, and those below ground cannot be driven at all. A tap while a train goes only leads in a straight line. Its doors do not open by themselves when it arrives.
- Cars that stand in a car park below ground from the start are furniture and cannot be driven; one that was driven down there can. Whoever walks there goes through that one, and does not go around it.
- Only petrol: the can for diesel fills nothing. No home is sure to have the key of the car before it; a key that is found fits one car, and says which.
- Glass from a car's window lies in the street for as long as the game is open, and is gone after loading.
- A train between two platforms cannot be left. It can always be driven on or back: without power its battery takes it to a platform.
- **What looks weakest in part 2, step 7b, in order.** Climbing is two drawings, and going through a window has none of its own. A ladder and a rope are drawn straight through what stands out from the wall below them (a balcony's edge, a roof over a door): only the ground is looked at. Every balcony counts as equally deep. Nobody can shoot, strike or open the bag on a rope or a ladder, and nobody shoots down from a roof. Splinters are turned by gloves alone (0.75 and more on both hands), arms and legs or not. The turned beat on no window to break it: they come by one that is open or broken already. Which windows stand open upstairs is seen only near the person. What stands in a street as a barrier is not climbed. Nobody jumps; only from the edge of a roof with no ladder or rope at it somebody can let themselves down (攀着边沿跳下去), which spares them 1.9 m of the fall (`HANGS`).

- **What looks weakest in what was mended (part B), in order.** One platform in Shibuya still has one way only, whose single gap to the street is the planks at its low end, and one there is left out: it lies in a yard between raised tracks, and only a footbridge would lead to it, which the walk map could hold and nobody has drawn. (The other one that was counted as left out, in Sapporo, is the end of its longest platform beyond 230 m.) The lift on a platform is a frame of steel with no doors that move, and one gets no picture of the ride. Three slim blocks of seven to twelve floors have no lift because they are 3.4 m wide with their walls and a stair fills them, and one of 10 m² is a shaft. A fall is a crouch for a second and a half, with no drawing of its own. Glass does not crunch: whoever walks on it is not heard more. Windows cannot be climbed yet, so only a doorway whose pane broke has edges that cut; the same table (`GLASS.pane`) is for windows when step 5 lets them be climbed. Nothing breaks a bone. The turned do not use lifts and are not cut by glass. The hall under a platform is there for as long as somebody is on it, with the stairs nearest to them; it is drawn only within 12 m of its stairs (`seenFrom` in `insides.ts`), which keeps platforms inside the budget: at most 233,274 triangles and 127 calls at High, 132,804 and 70 at Medium, in Jurong East, Sapporo and Shibuya; one on a platform who is after somebody down in the street comes only through a hall that is there, and otherwise by an open stair or a slope, or gives up. One that sees somebody across the tracks, where the way around is over a hundred metres, stands and looks at them. One that came down from a train on a viaduct and stands right under it when the person goes far away is in the train again when they come back.
- **What looks weakest in the side step of stations, in order.** Nothing can be searched in a train; its benches are sat on by the button near them, not by a tap. In hotels and office towers the escalators stand behind plain walls in place of in the open lobby. From the platform an escalator's head looks like a stair's. Trains wear flat colours, so two of a line look alike.
- **Platforms end where a bridge or a road crosses them**, because the walk map knows one deck over a spot. Some are shorter than in life.
- **Which edges have a train follows from the place alone**, not from the seed: the same station has the same trains in every game.
- **Left as they are:** four buildings of more than six floors have no lift (shibuya-crossing 32, 228 and 328, toa-payoh 66). Older games have none in 69, 417 and 428 either, and no door for the second half of the mall at Marina Bay (35).
- **What looks weakest in part 2, step 4, in order.** A blow is three drawings, and one does not see the arm of the turned that is hit; nothing splashes. Things that want both hands are often drawn in one. The person has one face in all of it. A wound is not seen on the person, only on the small figure, and neither is a bandage. The dead lie flat as they were drawn, all in two postures, also half on a kerb or with an arm through a wall. A bag in the hand is not drawn during a blow that is seen from in front. A fight has no sound (step 6), so being struck from behind is seen only by the edge of the screen and a line.
- **A street that was cleared fills again.** Those put down never come back, but the counts beyond move on as if they still stood there, because the rule of the outbreak takes no notice of the player: of the six fullest stretches in Shibuya, cleared four hours in, half are in the counts of streets around a day later. Buildings hardly change. Whoever wants a street to stay empty needs a rule for it.
- A shut door of glass is one to them now: they see through it, beat on it, and neither side reaches through. Before this step they stood behind it and looked.
- Fighting is learned so slowly that a week of it shows: after two hundred blows somebody puts one down in a third less time. Nothing says how practised one is.
- Whoever is held while time is hurried is back at 1× at once. A fight itself cannot be hurried.
- **What looks weakest in part 2, step 2, in order.** Somebody who sits is the drawing of one who crouches, half sunk into the sofa, and one who sleeps has their eyes open: there are no drawings for either. A lamp that the player switched lights the room and draws the turned, but its window is not lit when one looks at the house from the street: the city's panes follow their own rule. Light goes through walls a little: a torch lights the next room to a third. Rooms by day without power are as light as with it wherever they have a window. A stove in a kitchen always has a pan and a pot of its own, and a gas stove never runs out; only the small stove needs a pot and gas. Rice, pasta and flour all become one of two things that were there already (a box of rice, a box of leftovers). What is eaten or drunk does not show in the hands. Taps in parks are not used; ponds, rivers and fountains are.
- The body of the person knows no weather: neither cold nor wet.
- Which day the power and the water fail follows from the seed, so one who dies and goes back finds the same days.
- **What looks weakest in part 2, step 3, in order.** The living are counted and not drawn, as planned, so the first morning is a quiet street and then one with the turned in it: nobody is seen to run. Without sound (step 6) one learns of a crowd behind a wall only by looking. Those that beat on a door stand and reach at it while its leaf shakes with each blow; no hand is seen to hit it, and a door does not show how much it has taken. A crowd is made of some thirty figures at High and eighteen at Low, so two in it may share hair and the cut of their clothes in other colours. They climb stairs one behind the other, so a stair holds a crowd up for longer than it would in life. Glass that gives does so without splinters.
- The outbreak is the same for one seed and hour however it was got there, and takes no notice of what the player does; what the player changed is held beside it.
- **An older save begins the first morning again** (day 1, eight o'clock) with everything else as it was. Doors that were passed are as the story of the building says.
- **What looks weakest in part 2, step 1, in order.** What is behind furniture or a wall that is not cut down cannot be tapped: turn the camera or walk into the room. The picture of a garment has the one colour it was drawn in, and the dot in its corner says the real one. Five pictures are a little off their brief (the round tin of fish, the short metal pipe, the T-shirt that is only a folded cloth, the key on the tin of meat, the pocket knife that is wide open); a new `<id>.png` on `art/things` and the packer put any of them right. Cupboards look the same open, shut and empty. Shirt, trousers and shoes can be changed but not taken off. Old saves get a full place too, also in rooms their player has been in.
- Whatever moves a piece of furniture changes which container it is, because one is known by its piece and its spot: in saves that had it open it would be full again. `tests/unit/sim/things/rule1.test.ts` notices.

- **What looks weakest in step 10, in order.** What the map calls a square is paved, also Harvard Yard, which is a lawn with old trees. A garden on the roof of a mall (Miyashita Park in Shibuya) is a bare roof. Streets in Japan and Singapore look emptier, because nobody may park there: Shibuya has 15 cars on its streets where it had 191. Platforms on viaducts cannot be climbed, and trains are nowhere. Graveyards have no trees and grounds for baseball no lines. Balconies of hotels and houses, and the terraces over the doors of malls, are looks only: no door leads onto them. Along a long front all awnings have one colour. Where a deck for people on foot is one large area, thin lines of railing show the ways that the map draws over it.
- A building without room for a ramp has no car park below since step 10: 12 of 35 that would have had one.
- Cars stand as they stood at eight in the morning, when a new game begins, and do not come and go with the hour. `fullness` in `src/content/parking.ts` knows every hour, for whoever wants them to.
- One shop door in nine places (a gym in Jurong East) is at the tip of an outline that ends in a point, and opens nowhere. The map knows some toilets, vending machines, lamps and bicycle stands that the game reads and does not use yet.
- The map does not say how many lanes a road has: that is worked out from its width.
- What a machine drew from pictures taken from the air and nobody has named is a hut when it is under 420 m² in a town that people have mapped. A small real house that nobody drew would be one too.

- **What looks weakest in part 1 now, in order.** A tall hall is whatever the map calls it with strips of glass: the domes of glass at Marina Bay are halls of stone. The largest station halls are benches and boards for a hundred metres. Fields around a crossroads in open country are flat and empty. Columns of void decks that are cut down for the camera leave stumps.
- The pipes under the slab of a void deck are not drawn, because the camera never sees a ceiling.
- Shutters come down for a whole house at once, half of them half way; the door stays open, because every building can be entered.

- **What looks weakest in works, stations, public buildings and basements, in order.** Very large roofs with nothing under them on the map (a canopy of 4,000 m²) are a few benches on a wide floor. A theatre with an awkward outline has a small stage at one end of a wide hall, and its floor is flat. A swimming hall has one basin of 9 m however large it is. Where the map puts a building inside a car park (Marina Bay Sands 70) its walls lie across the bays. The largest station halls are benches and boards for a hundred metres. A long narrow station is parted across, so its gates are few. Prayer rugs face the wall across from the door: which way Mecca is nobody asks.
- What is beyond the gates of a station ends at its wall: platforms and trains are outside and not made. The way down to a metro is drawn and closed.
- **Small faults the review of step 8c left:** a car park of one storey has the end of a ramp to nowhere. About one small basement in twenty (64 to 140 m²) has no room for a boiler. What a warehouse stores comes from the seed, not from who rents it. In small town halls the council sits at a table for eight with one chair.
- A block of flats in Digbeth (62 in the list, 1,982 m²) has no flat on any floor, only rooms for all. It was so before step 8c; `rules/flats.ts` finds no cut for its outline.
- No landmark has a mosque, a synagogue, a sports hall, a farm or a bus station: they are tested on made-up buildings and were looked at once, but have no kept picture.
- **What looks weakest in offices, schools, hotels and malls, in order.** In a mall that is a bent ring or two streets long (four at Marina Bay Sands, 9 of 146 floors) straight concourses do not reach every stair: one goes through a shop. In one school (Harvard 74, an arm that narrows to a point) the second stair is reached through a classroom, and on some ground floors through the gym or by the street. Where the map draws a mall over a hotel (Marina Bay Sands 1 and 109) a patch of the mall's floor lies in the hotel's lobby, and where it runs a railway through an office (Sapporo 102) the rails are seen through the floor. The deep middle of a large hotel floor is function rooms, treatment rooms and gyms, which is more of them than a hotel has. Large open offices have many sofas. Large fitness rooms have their machines along the walls and an empty middle. A department store is one room in one colour from end to end. Lecture halls are flat.
- The map's finer words (law firm, preschool) are not in a place file, so which firm or school a building has comes from its size, its shops and the seed.
- **What looks weakest in shops, hospitals and stations, in order.** Very large hospitals have meeting rooms far from any window, one beside the other. Where a stair stands in the middle of a small floor the shop goes around it and is crooked. In some narrow blocks the stairs are reached only through a shop (95 of 277 in Shibuya), because there is one door. One place to eat in sixteen, of an awkward shape, has no kitchen behind its counter. Large halls are only lit evenly.
- **What looks weakest in homes:** Some large rooms in very large houses are half empty. Curtains hang on one side where the wall is short. `docs/look/homes.html` was made before inner doors had leaves.
- The cells of a police station stand open; they are furniture, so that one sees through the bars.
- The things in a room that `holds` something say what (`goods`): medicine in pharmacies, clinics and hospitals, weapons in the armoury, food, tools, clothes.
- The lens is 40 degrees (`LENS` in `src/render/stage.ts`), so that the person, who is drawn leaning back to face the camera, fills a sixth of the screen's height at the default view.
- A new version of the app waits until the game is fully closed and opened again.

- In a place file, a building's `parts`, when there are any, are the whole solid, and `rings` is only the main outline. Both heights of a part are above ground.
- The map's marks for shops are on points, and each point says what need it `gives` (food, medicine, tools).

## Known and left for later

- **From sound and part A of the mending.** A doorway that stands open between two rooms counts as a wall for sound. While time is hurried nothing of the turned is heard. On a bed no wound is drawn. A wound on the further arm does not show from the side.

- **From part 2, step 2.** The torch is drawn without shadows. Lamps of parked cars that were left on go out with the power of the town. A pile of food takes the mean age of what is put on it when the two are within six hours. A morning on which somebody is close to death of thirst or hunger is not kept, and the last good one stays: they are told so. While somebody sleeps or hurries, play that lasts longer than a slow device can work out in 9 ms a frame only goes by more slowly. A floor of a house further up than the first cannot see whether the door to the street is shut, and counts its stair as open. On a machine that is busy for more than four seconds the first write of a new game can be told as failed (进度没有保存成功); the next one keeps it.
- **From part 2, step 3.** Past 320 remembered ones the oldest are back where they came from. Three pictures of things have had the same name twice since part 1 (`switches`, `rungs`, `bread-top`): the later one is drawn for both; a test holds that there are no more. A crowd drawn to a noise far off sets out up to 0.6 s late, while its way is worked out; while somebody runs from others at the same time their way comes first, and two in five of the crowd wait longer. Doors to the street of a building nobody is near are beaten and do not give.
  - Those who chase stop once one is two floors away, because only the floor one is on and those beside it are there.
  - A door that moves in the very largest malls (30,000 m²) costs one frame some 20 ms more, because its whole floor is looked at again (`shutOn`, `cover.ts`).
  - A door that nobody touched is found again as the story of the building says at that hour: one that was seen shut may stand open days later. Doors that were touched and homes that one was in stay.
  - After some weeks the turned have left most homes through doors that are shut (`RATES.flats` in `src/content/outbreak.ts`): in Toa Payoh one home in seven holds somebody on the third day, and about one in forty after two months.
  - A double tap on a leaf that one stands beside shuts it and opens it again. The leaf of a door to the street cannot be tapped shut, because a tap there leads out: 关门 does it.
- **From step 9.** If one drags the small map in the moment after 改到… (the better pin that a thin place offers) and before it has loaded, the pin may land beside where it should. 导入存档 reads the whole of a file before it looks at what it is, so a film of gigabytes picked by mistake may close the page (no save is lost). A door's width is any number now, so the compiler no longer catches a wrong one (`Door` in `doors.ts`).
- A way across a block with cars under it goes by another gap where a car stands behind the nearest; it tries six pairs of gaps and then says that it cannot get there.

- **From step 6, what looks weakest, in order.** Rooms on deep floors are long and narrow: the bare rule only cuts blocks into strips.
- The map says nothing about basements. Half of the flat blocks, offices and malls of 600 m² and more have one level by rule; since step 8c a new place also gives one to some houses, shops, hotels, schools, hospitals and others that have a stair (`CELLARS` in `src/sim/place/make.ts`).
- A building that says it has one floor but is over 9 m tall, and is no hall, gets the floors that its windows show.
- In saves from before step 8a one wing of a mall at Marina Bay Sands (2,629 m²) has no door of its own, and cannot be entered. The same for three of four small houses in one outline. New games have doors there.
- Where a building is too small or narrow for a stair 1.2 m wide, the stair is narrower and steeper, down to 0.7 m, and some have no lift though they have five floors.
- The reach check asks that the largest part of each room can be walked to. Corners cut off by a stair or a sharp angle are about 0.1% of the floor (0.5% in Shibuya).
- Where the map puts one building inside another, the inner one stands in the rooms of the outer one.
- On a cut-down building near the person the rooms are seen, on one further off still the bare floor.

- **From step 5.** A building nobody could reach has a way opened to its door. Where the map puts one building inside another, or at the rim of the place, that way leads through walls or water: 18 at Marina Bay Sands, 15 at Shibuya, 1 at Sapporo.
- In saves from before step 9 a mall or station has a door for each shop the map lists in it, so long fronts are rows of doors 3 m apart.
- A door on a building whose every part begins above the ground (none in the landmarks) has a place but is not drawn. The same for outlines under 1 square metre.
- Under a bridge lower than 1.9 m nobody passes, except where a street runs there: then the person's head goes through the deck.
- Car parks have a way in for cars since step 8a, in new games.
- A new game that starts in a closed courtyard is moved to the nearest open ground.
- Railway land is walkable; only the tracks block. A street drawn over water can be walked on even if the map did not call it a bridge.
- No bridge ramp is steeper than 1 in 8, so a bridge shorter than 80 m stays below 5 m.
- If making the person failed after the city was built, the city would stay behind the title (`openWorld` in `src/game/play.ts`). Never seen.
- Storeys are drawn as if every floor above the first were equally high, which is so in all data today.

- **What looks weakest in step 4, in order.** Large squares are plain when seen from above. The green or brown board between a shop's front and the floor above is empty where the map has no name for the building. Cars are always parked.
- The map's rails at ground level are drawn even where they really run in a cutting or under a street, as at Shibuya.
- Open land in a dense town is drawn as bare concrete, and among houses as lawn; the line between them is a guess from the buildings around.
- In places from before step 10, cars are parked wherever a street has room.
- Signs use the device's own font, so they differ a little between devices. So do the kept pictures with a name in them (`city-long-wall`, `city-night`).

- In places from before step 10, buildings with no data are mostly guessed to be 住宅楼 near towers, so pavilions in a park can come out as tall flats.
- A save written before the fixes after 8a is read whole for the list of saves until it is played again: its place is put into a store of its own then.
- An older build of the app cannot open storage that a newer one has opened (database version 3). It says so, and loses nothing.
- If a save is deleted in one tab while it is played in another, the next write there brings it back.
- Without storage a new game cannot be started, because the place cannot be kept.
- Turning back during a download stops waiting for it, but the download goes on, and the place is still made from it before it is dropped.
- If the device's clock moves back, search says 太频繁 until it catches up or the page is opened again.

- After importing an old file beside its save, 继续 points at the imported one, and the two rows share a name.
- If the last write fails when leaving the game, the player still returns to the title, with a notice. That costs only played time today; it must be stricter once position and changes are saved.
- Check on the iPad: a pinch on the title may zoom the page.
- The app asks Safari to keep its storage after the first save. Whether Safari agrees cannot be seen from the cloud.
- The purity guard does not catch `import 'three'` without a name, `localStorage`, `crypto` or `self`.
