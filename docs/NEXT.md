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
