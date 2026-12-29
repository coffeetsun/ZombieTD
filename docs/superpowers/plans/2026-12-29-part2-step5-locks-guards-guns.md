# Part 2, step 5: locks, clothes that protect, guns. Implementation Plan

**Goal:** The owner can break into anywhere. Doors are locked by the story of their building; they are picked, forced or opened with a key. What somebody wears on hands, feet and head protects. Guns are as rare as in the real place, kill at a distance and call everything.

**Spec:** `docs/superpowers/specs/2026-12-26-part2-survival-design.md`, sections 4 (guns, being grabbed), 7 (doors and locks), 12 and 13. Read `CLAUDE.md` first, then `docs/NEXT.md`, above all "What step 5 finds", which names every hook that is ready.

**Branch:** `claude/part2-step5-locks`, from `main`. Another session is bringing sound and small mends into `main` at the same time (`claude/bring-in-sound-mending-a`): merge `main` in before the last task and give the new things their sounds in `src/content/sounds.ts` if that table is there by then.

## Constraints

- Everything in `CLAUDE.md` holds. Rules are pure and seeded, in `sim`; every number in a table in `src/content/`; words in the string tables.
- **`thingsRule` 1 is fixed.** Guns, ammunition, keys, picks, gloves, boots and helmets are things already (see `src/content/things/`), and saves have what lies where. Build on what the rule gives. Measure first (`node scripts/arms.ts`, `loot-sheet.ts`) how many guns, rounds and keys each region has. Only if the design's "as rare as in the real place" cannot be met with rule 1 is there a `thingsRule` 2 for new games, with the first held by its test; say so plainly.
- **No door of a save may move, and doors rule stays.** Whether a door is locked is a new rule of its own with a version, worked out from the story (`story.ts`) like open and shut, never kept until somebody changes it.
- **The save becomes version 13** only for what must be kept: doors unlocked, locked or forced by the player; what is worn on hands, feet and head; rounds in a gun; practice with picks and guns. A migration and a fixture of version 12.
- `SPREAD_RULE` is not touched. A shot moves counts through `shifts` as loud noise does already.
- The look is approved: match what is there. No child is ever struck or shot. Original work only: no real makes of guns, no brands.
- Budgets of section 14 hold; the rules for bodies stay inside 3 ms.

## Tasks

1. **Measure and decide.** What rule 1 gives of guns, rounds, keys, picks and protective clothes, by landmark and region; write the table into `docs/NEXT.md`. Decide from it whether rule 2 is needed.
2. **Locks as a rule.** `locked` beside shut and open in `DoorStates`: which doors are locked on the first morning by story, kind and hour (a home whose people are out or in is locked, one left in a hurry is not; shops by the hour; offices, stores, cells, staff rooms). A table in `src/content/locks.ts`: how hard each kind of lock is. A locked door is a wall to the person too, until it is opened. The turned are held as by any shut door. A sweep over the landmarks: no building and no floor may be out of reach for somebody with nothing but time and their hands (every place has some way: a door left open, glass that breaks, a door that can be forced).
3. **Three ways in.** *A key*: which door a key is for follows from where it was found (the home's hook or bag, the one who lived there among the dead, a shop's office), by rule, with the key saying so in its name on the screen; a key-ring opens the doors of its building's shared ways. *Picking*: quiet, slow, with picks or a hairpin, a ring over the head, chance by the lock and by practice that grows with use; a pick may break. *Forcing*: a crowbar, a blow with what is held, or the shoulder, loud (`noise('force')`), by the door's strength in `holds.ts`; the door may be broken for good, and a shoulder may bruise. Glass in a door or beside it can be broken and stepped through, with the cuts that `Accidents` gives. Tapping a locked door offers what is possible with what is carried.
4. **Locking behind oneself.** A door can be locked from inside where it has a bolt, and from either side with its key. "Closed" for sleep counts a locked door as stronger.
5. **Harder things.** Shutters, cells, safes and gun cabinets as locks of higher grades: tools and time, or their key. A safe or cabinet is a container that is locked; what is in it follows from rule 1 as before.
6. **Searching the dead.** Those put down have pockets: a container by who they were (`dead.lying`), by rule, with a key to their home where they had one.
7. **Clothes that protect.** Places in `carry.worn` for hands, feet and head; gloves, boots and helmets worn from the bag screen and drawn on the pixel person; `guards.ts` extended so that the table of fights shows the difference (`node scripts/fights.ts` with and without: say the numbers). Heavy things cost pace and breath a little.
8. **Guns.** A `rank` of their own in `src/content/weapons.ts`: pistol, shotgun, hunting rifle (and bow and crossbow if rule 1 gives them enough to matter). Loading takes rounds from the bag and time; a tap on one of the turned in sight and range shoots; aim by distance, practice, breath, wounds and whether they move; a hit to the head puts down, elsewhere staggers. A shot is `noise('shot')`: look at what it does to a street over days, not hours, and tune the reach so that a shot is a real decision. A gun with no rounds is a poor club. Drawings: two or three columns more in `src/art/person/fight.ts`, the gun in the hand by its `shape`. `scripts/fights.ts` gets rows for each gun, with rounds counted.
9. **Screen.** What a tap on a locked door, a safe, one of the dead offers; rounds beside the thing held; `?debug=1` and the `?shot=1` addresses get what the gallery needs (`lock`, `pick`, `force`, `aims`, `shoots`, `worn`).
10. **Finish.** `docs/look/locks.html` by a gallery script like the others, with its tables. Merge `main`; `npm run check`, `npm test`, `npm run pictures` in full; budgets measured; `CLAUDE.md` and `docs/NEXT.md` current, with what the owner should try first and which tables to tune.

## Left out

Barring and barricading (part 3), ropes and windows climbed from outside (step 7b), making and mending weapons, trading, other survivors with guns.
