# What is done, what is next

## Done

- **Part 1, step 1: foundations.** Branch `claude/part1-step1-foundations`. The app opens, installs, works with no internet, and keeps versioned saves with export and import. Behind the title is a grey scene with a 1.75 m marker and boxes 3, 9 and 30 m tall.

- **Part 1, step 2: the place file.** Branch `claude/part1-step2-place-file`. 新游戏 searches for a place, moves a pin, downloads it once, and shows it flat with every building's kind, height and floors. The place is kept in the save (version 2). 地图 in the game opens the area map with tags.

- **Part 1, step 3: the city as shapes.** Branch `claude/part1-step3-city-shapes`. After 开始 the player stands in their own place in 3D, in plain colours. A thumb in the lower left walks and, pushed far, runs; anywhere else one finger turns, a pinch zooms, two fingers tilt. On a PC: WASD or arrows, Shift, drag, right drag, wheel. 画质 changes the quality. Saves are version 3 (the person's look).

- **Part 1, step 4: the look outside.** Branch `claude/part1-step4-the-look`. Pixel surfaces on every wall, roof, road and lawn; pitched roofs on houses; kerbs, road lines and crossings; street lamps, trees, parked cars, bus stops, vending machines, signs with the buildings' own names; day and night on the game's clock with lit windows; clear, overcast, rain and fog. 外观 in play shows any hour and weather.

## Next

- **The owner approved the look of step 4 on 24 Dec 2026** ("Looks really nice... can proceed for now"). Build on it; do not restyle.
- **Part 1, step 5: walking, doors and your own person.** Its plan is `docs/superpowers/plans/2026-12-24-part1-step5-walking.md`.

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

## For the owner, whenever they like

- On the iPad, in Safari: 新游戏, search for your own neighbourhood, and see whether the kinds and heights look right. Then try it from the home screen and in flight mode. None of that can be checked from the cloud.
- **Step 4, on the iPad: is it smooth at 画质 高, and does it stay cool?** Frame rate cannot be judged from the cloud. Every spot of ground is painted several times over, which is the first thing to look at if it is not.
- Step 3, on the iPad: whether walking with the thumb feels right, whether it is smooth at 画质 高, and whether 高 was chosen by itself the first time (Safari may not say how strong the device is).

## To know

- The lens is 40 degrees (`LENS` in `src/render/stage.ts`), so that the person, who is drawn leaning back to face the camera, fills a sixth of the screen's height at the default view.
- Buildings are solid, bridges are walked under, and walking is in straight lines: doors, decks and path-finding are step 5.
- A new version of the app waits until the game is fully closed and opened again.

- In a place file, a building's `parts`, when there are any, are the whole solid, and `rings` is only the main outline. Both heights of a part are above ground.
- The map's marks for shops are on points, and each point says what need it `gives` (food, medicine, tools).

## Known and left for later

- A new game that starts in a closed courtyard is moved to the nearest open ground, because there are no doors yet.
- Railway land is walkable; only the tracks block. A street drawn over water can be walked on even if the map did not call it a bridge.
- No bridge ramp is steeper than 1 in 8, so a bridge shorter than 80 m stays below 5 m. Step 5, which puts people on decks, must read its height (`deckLines` in `src/sim/city/bridges.ts`).
- If making the person failed after the city was built, the city would stay behind the title (`openWorld` in `src/game/play.ts`). Never seen.
- Storeys are drawn as if every floor above the first were equally high, which is so in all data today. A hall of one room higher than 6 m shows rows of windows as if it had floors.

- **What looks weakest in step 4, in order.** A cut-down building is a bare floor with a rim, and with a flat camera it can fill the bottom of the picture: insides (step 6) will fill it. Large flat roofs and squares are plain when seen from above. The green or brown board between a shop's front and the floor above is empty where the map has no name for the building. Trees have three shapes. Cars are always parked and none is ever lit.
- Doors are drawn where the wall's rule puts them, one in eight bays of a street front. Step 6 decides where doors are, and the walls must then draw them there (`door` in `buildings.ts`).
- The map's rails at ground level are drawn even where they really run in a cutting or under a street, as at Shibuya.
- Open land in a dense town is drawn as bare concrete, and among houses as lawn; the line between them is a guess from the buildings around.
- Cars are parked wherever a street has room, also where parking is forbidden.
- Signs use the device's own font, so they differ a little between devices. So do the kept pictures with a name in them (`city-long-wall`, `city-night`).

- A few very large buildings are cut by a tile's edge. Their pieces are kept as `parts` that meet at the cut, not joined into one outline. Step 6 needs one outline.
- By the design's rule, a station, hall, factory or supermarket with a real height and no floor count is one room of its full height, however tall. A station under a tower could become one very tall room. Worth a limit before step 6.
- A floor count from the map always wins, even when it is plainly wrong (a 41 m building said to have one floor).
- Buildings with no data are mostly guessed to be 住宅楼 near towers, so pavilions in a park can come out as tall flats.
- The list of saves reads every save whole, and leaving the game writes the whole save again. A place is about 1 MB as text. Fine for a few saves.
- Without storage a new game cannot be started, because the place cannot be kept.
- Turning back during a download stops waiting for it, but the download goes on, and the place is still made from it before it is dropped.
- If the device's clock moves back, search says 太频繁 until it catches up or the page is opened again.

- 复制 puts a save on the clipboard, but 导入存档 takes only a file. A paste box would close the loop.
- After importing an old backup, 继续 points at the backup, and the two rows can share a name.
- If the last write fails when leaving the game, the player still returns to the title, with a notice. That costs only played time today; it must be stricter once position and changes are saved.
- Check on the iPad: a pinch on the title may zoom the page, and a touch the system takes over may leave a finger "down" in `src/render/orbit.ts`.
- The app does not ask Safari to keep its storage (`navigator.storage.persist()`).
- The purity guard does not catch `import 'three'` without a name, `localStorage`, `crypto` or `self`.
