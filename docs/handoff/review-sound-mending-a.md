# Review of sound and of part A of the mending

Both branches of the owner's Antigravity are in: `antigravity/part2-step6-sound` whole, `antigravity/mending-a` with its tasks 1 to 5. What was found on the way in, and what became of it.

## Sound

| Found | Now |
|---|---|
| Sound was let begin by `pointerdown`, `touchstart` and keys. Safari counts none of a finger's but its end: an iPad would have stayed silent | `touchend`, `pointerup` and `click` too, on their way down |
| Safari's state `interrupted` (a call, another app) was not known: no sound came back | every state but running is woken by the next touch or by coming back |
| A bed that found no free voice was never begun, and one that came back could be the 25th | 7 of the 24 are the beds' |
| A crowd could take every voice, so that a blow was not heard | steps and groans leave 6 free |
| The whole crowd was looked at every 0.45 s, so all stepped at the same moment | each has their own pace |
| Walking from a lit room into a dark one clicked like a switch | the click comes from the switch |
| The heart went on beating in a pause and after death, and was a hum with a tremble | silence while time stands still; two knocks and a rest |
| A tap ran as long as somebody stood at it | only while they drink, fill or clean |
| The floor was guessed from the name of a room, and a path over a lawn was lawn | by the floor that is drawn, by paths and slabs |
| Steps kept their own time beside the drawing | the drawing's |
| One object and several more for each frame | none |
| Measured with no speaker: the hum had nothing that a tablet can give, groans were softer than one's own steps, rain drowned all | set right in the tables |
| Part B had no sounds | a fall, cuts by glass, steps on glass, panes and doors of trains that are beaten and break, the side of a train as a wall |

## Part A

| Found | Now |
|---|---|
| Wounds and bandages stood at fixed spots of the one standing drawing: they would float beside arms and legs that move, and went away in a fight | they go with each arm and leg in every drawing, and lie only on the body |
| A bruise and a sprain were blood | they do not show until they are held by something |
| Two hands were a matter of shape: a baton and a hatchet were held in both, a sledgehammer in one | of the thing (`both` in `weapons.ts`) |
| Texture memory was brought down by drawing 12 figures of the turned in place of 32: a crowd would have looked more alike | 32 again; the shadow map has 16 bits a spot in place of 24, which saves 8 MB |
| One that was struck went nearly white, and all the dead were brighter red than the look that is approved | it reels and is marked; the dead keep their colours, with sleeves stained too |
| One that lies and is struck stood up for a moment | it stays down |
| Every train had bags in it from the first minute, also where nothing had happened | by the story that its doors have; stains where people were hurt |
| Words and lists were made for each frame | none |

Made and mended on the way: the smaller shadow map at first took the whole city out of a game that opened at dusk or at night. The kept pictures showed it. It is drawn once at any hour now (`needsUpdate` in `src/render/city/build.ts`).

## Numbers

Textures at High (`node scripts/budget.ts shibuya-crossing high <preview> turned`): 66 to 68 MB before, 57 to 58 MB now, and 57 to 59 MB at Marina Bay Sands; 30 to 32 MB at Medium. Up to 110 calls of 150 in Shibuya, one more than before.

`npm run check` passes. `npm test`: 3,873 tests in 230 files; the run on the last code had one timing test over its limit (`tests/unit/sim/city/ways.test.ts`, 8.8 ms of 8), which passes alone and passed in the full run before. `npm run pictures`: 225 tests; four kept pictures were made again: `fight-blow` (marked at the first blow), `fight-dead` (sleeves stained too), `stations-car-fled` (a shoe that somebody lost), `city-roofs` (edges of shadows, some 200 pixels). All others are as they were.

Not done: task 6 of part A. Why is in `docs/NEXT.md` under "Next".
