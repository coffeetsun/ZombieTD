# What is done, what is next

## Done

- **Part 1, step 1: foundations.** Branch `claude/part1-step1-foundations`. The app opens, installs, works with no internet, and keeps versioned saves with export and import. Behind the title is a grey scene with a 1.75 m marker and boxes 3, 9 and 30 m tall.

## Next

- **Part 1, step 2: the place file** (part 1 design, sections 5, 6 and 12). It needs a plan from the main session. It gives `place` in the save a shape, so it raises `SAVE_VERSION` and adds a migration.

## For the main session

- Make `main` from this branch, and point Vercel at the repository root and at `main`. `vercel.json` is ready.
- Look at it on the owner's iPad: Safari, added to the home screen, and in flight mode. None of that can be checked from the cloud.

## To know

- The lens is 34 degrees, set so the upright marker fills a sixth of the screen's height at the default view. The throwaway test used 40 degrees with a person drawn facing the camera. Step 3 sets it again with the real person (`LENS` in `src/render/stage.ts`).
- A new version of the app waits until the game is fully closed and opened again.

## Known and left for later

- 复制 puts a save on the clipboard, but 导入存档 takes only a file. A paste box would close the loop.
- After importing an old backup, 继续 points at the backup, and the two rows can share a name.
- If the last write fails when leaving the game, the player still returns to the title, with a notice. That costs only played time today; it must be stricter once position and changes are saved.
- Check on the iPad: a pinch on the title may zoom the page, and a touch the system takes over may leave a finger "down" in `src/render/orbit.ts`.
- The app does not ask Safari to keep its storage (`navigator.storage.persist()`).
- The purity guard does not catch `import 'three'` without a name, `localStorage`, `crypto` or `self`.
