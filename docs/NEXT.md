# What is done, what is next

## Done

- **Part 1, step 1: foundations.** Branch `claude/part1-step1-foundations`. The app opens, installs, works with no internet, and keeps versioned saves with export and import. Behind the title is a grey scene with a 1.75 m marker and boxes 3, 9 and 30 m tall.

- **Part 1, step 2: the place file.** Branch `claude/part1-step2-place-file`. 新游戏 searches for a place, moves a pin, downloads it once, and shows it flat with every building's kind, height and floors. The place is kept in the save (version 2). 地图 in the game opens the area map with tags.

- **Part 1, step 3: the city as shapes.** Branch `claude/part1-step3-city-shapes`. After 开始 the player stands in their own place in 3D, in plain colours. A thumb in the lower left walks and, pushed far, runs; anywhere else one finger turns, a pinch zooms, two fingers tilt. On a PC: WASD or arrows, Shift, drag, right drag, wheel. 画质 changes the quality. Saves are version 3 (the person's look).

## Next

- **Part 1, step 4: the look outside** (part 1 design, sections 7 and 12): pixel surfaces, roofs, street detail, light, day and night, weather. It is the owner's checkpoint: they approve the look before more is built on it. Its plan is `docs/superpowers/plans/2026-12-24-part1-step4-the-look.md`.

## Numbers from step 3

Measured in the cloud's Chromium at 1194 by 834. The budget at High is 400,000 triangles, 150 draw calls and 4 ms of script a frame, and half of the first two at Medium. Shadows are counted. The recorded Shibuya is only 300 m around, so there is also a made-up place of 6,000 buildings, as full as a real one gets.

| Place | View | High: triangles / calls / script | Medium: triangles / calls / script |
|---|---|---|---|
| Shibuya, 458 buildings | default | 23,141 / 15 / 1.4 ms | 16,427 / 9 / 0.6 ms |
| | far out | 28,710 / 30 / 1.4 ms | 19,387 / 17 / 0.6 ms |
| 6,000 buildings | default | 112,824 / 18 / 1.5 ms | 75,529 / 9 / 0.9 ms |
| | far out | 241,451 / 86 / 1.6 ms | 144,775 / 44 / 1.8 ms |

The 6,000 buildings opened in 2.5 s. Frames a second say nothing there: the cloud has no graphics chip.

## For the owner, whenever they like

- On the iPad, in Safari: 新游戏, search for your own neighbourhood, and see whether the kinds and heights look right. Then try it from the home screen and in flight mode. None of that can be checked from the cloud.
- Step 3, on the iPad: whether walking with the thumb feels right, whether it is smooth at 画质 高, and whether 高 was chosen by itself the first time (Safari may not say how strong the device is).

## To know

- The lens is 40 degrees (`LENS` in `src/render/stage.ts`), so that the person, who is drawn leaning back to face the camera, fills a sixth of the screen's height at the default view.
- Buildings are solid, bridges are walked under, and walking is in straight lines: doors, decks and path-finding are step 5.
- A new version of the app waits until the game is fully closed and opened again.

- In a place file, a building's `parts`, when there are any, are the whole solid, and `rings` is only the main outline. Both heights of a part are above ground.
- The map's marks for shops are on points, and each point says what need it `gives` (food, medicine, tools).

## Known and left for later

- A building between a far-away camera and the person is cut down too, so from high above there can be a gap in the city beside the person.
- A new game that starts in a closed courtyard is moved to the nearest open ground, because there are no doors yet.
- Railway land is walkable; only the tracks block. A street drawn over water can be walked on even if the map did not call it a bridge.
- Trees from the map are not drawn yet (step 4).
- No bridge ramp is steeper than 1 in 8, so a bridge shorter than 80 m stays below 5 m. Step 5, which puts people on decks, must read its height (`deckLines` in `src/sim/city/bridges.ts`).
- Zoomed out 60 m or more with a flat camera, now and then a building near the camera is sliced open: it is nearer than the near plane, and only those within 2 m are cut down.
- If making the person failed after the city was built, the city would stay behind the title (`openWorld` in `src/game/play.ts`). Never seen.
- The storey bands take every floor above the first to be equally high, which is so in all data today.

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
