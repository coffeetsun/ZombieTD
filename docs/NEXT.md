# What is done, what is next

## Done

- **Part 1, step 1: foundations.** Branch `claude/part1-step1-foundations`. The app opens, installs, works with no internet, and keeps versioned saves with export and import. Behind the title is a grey scene with a 1.75 m marker and boxes 3, 9 and 30 m tall.

- **Part 1, step 2: the place file.** Branch `claude/part1-step2-place-file`. 新游戏 searches for a place, moves a pin, downloads it once, and shows it flat with every building's kind, height and floors. The place is kept in the save (version 2). 地图 in the game opens the area map with tags.

## Next

- **Part 1, step 3: the city as shapes** (part 1 design, sections 7, 8 and 12). Its plan is `docs/superpowers/plans/2026-12-24-part1-step3-city-shapes.md`. It reads only the place file.

## For the owner, whenever they like

- On the iPad, in Safari: 新游戏, search for your own neighbourhood, and see whether the kinds and heights look right. Then try it from the home screen and in flight mode. None of that can be checked from the cloud.

## To know

- The lens is 34 degrees, set so the upright marker fills a sixth of the screen's height at the default view. The throwaway test used 40 degrees with a person drawn facing the camera. Step 3 sets it again with the real person (`LENS` in `src/render/stage.ts`).
- A new version of the app waits until the game is fully closed and opened again.

- In a place file, a building's `parts`, when there are any, are the whole solid, and `rings` is only the main outline. Both heights of a part are above ground.
- The map's marks for shops are on points, and each point says what need it `gives` (food, medicine, tools).

## Known and left for later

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
