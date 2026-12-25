# Part 1: fixes from the review. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put right the 12 findings of `docs/review/report.md`, and make the test suite quick enough to run on an ordinary machine. No new features, nothing looks different.

**When:** after step 8a is merged into `main`. The review read commit 73dddb9, so look each finding up again by its function's name first.

**This is one session, on Opus 5.6 at high effort.** Branch from `main`, commit and push after every task. No pull request, no other sessions, no deploys. Leave `docs/portraits/` and the top-level `art/` alone.

## What the main session found when it checked the report

- All 12 are real. Findings 1, 7, 8 and 10 were run; the others were read in the code.
- The order here is by what it costs the player, which is not the report's order.
- 7: over 159 house floors at Marina Bay Sands the work is 163 ms at the median, 707 ms at 90%, 6,159 ms at worst (building 243, floor 1); the longest single step is 4, 11 and 47 ms. The work is done in slices of 4 ms a frame, so **the total is what the player waits for at a door**, not only the longest step.
- 8: Shibuya opens in 1,020 ms with 16 steps over 16 ms, the longest 93 ms.
- 10 can only happen with a pin beside a pole. A clamp is enough.

## Global Constraints

- `CLAUDE.md` holds. Every fix begins with a test that fails without it, where a test can show it.
- **The same seed gives the same city, doors, plans and furniture as before**, except where a faster search for house plans changes them: then raise that rule's version, so that floors kept in saves stay as they are. Prove it on every landmark by comparing before and after.
- No test is removed or weakened to save time, unless another one shows the same thing. Say which.

### Task 1: Never lose play (findings 4, 2, 3)

- [ ] Save while playing: every 60 s of play, after stepping onto a floor for the first time (at most once every 10 s), and on `pagehide` as well as when hidden. One write at a time; a newer one waits and replaces any that waits already. Writing must not make a frame long: measure it with 200 visited floors, and spread or trim the work if it does.
- [ ] Two tabs: a save that is open in one tab says so in the other, which can take it over; the first then stops writing and says so. Use `navigator.locks` with a check of `savedAt` inside the write as the safety net. A tab that crashed must never leave a save locked.
- [ ] Slow or failed storage at the start: the title says it could not read the saves and offers to try again; it never shows an empty list as if there were none. One connection at a time, none left open.
- [ ] Ask Safari to keep the storage (`navigator.storage.persist()`), once, after the first save.
- [ ] Exporting: put the link into the page before clicking it and let the address go later, as Safari may need. Say in the report that this was not tested there.

### Task 2: Touch that recovers (finding 1)

- [ ] One small shared helper that tracks fingers and forgets them on `pointerup`, `pointercancel`, `lostpointercapture`, `blur` and when the page is hidden. `tap.ts`, `orbit.ts`, `flatMap.ts` and `stick.ts` all use it. A new first touch also clears fingers that are no longer there.
- [ ] Tests: a finger lost in each of these ways, then a tap, a one-finger drag and a pinch all work.

### Task 3: Faster houses and a smoother opening (findings 7, 8, 9)

- [ ] House plans: work out what does not change once (`plot.halls(...start)`), keep the sums of halls that come back, and stop the search sooner when it is good enough. Aim: 90% of house floors on the landmarks under 250 ms in all, none over 1 s, no step over 8 ms.
- [ ] When the person stands at a door whose floor is not ready, more of each frame goes to that floor.
- [ ] Opening a city: no step over 16 ms on the landmarks and none over 50 ms in `full-size`. Grids where a list is searched for each car or door.
- [ ] A grid for `toCut` and `pick`.

### Task 4: Maps and leftovers (findings 5, 6, 10, 11, 12)

- [ ] The map's observer and the 外貌 screen's painting stop when they close.
- [ ] Latitudes are held to what web maps cover, longitudes wrap, tiles are never counted twice.
- [ ] A range that cannot be read is forgotten, one that is shorter than asked for is not kept (mind the end of the file), and what is kept has a limit of 32 MB.
- [ ] A search result across the 180th meridian is measured the short way round. A box round the whole earth stays too large.

### Task 5: A quicker test suite, and finishing

- [ ] Find what takes the time in `npm test` and share it: make each landmark once a worker, sample where every case shows the same, split files that hold up the rest. Aim: half of today's time or less on 4 processors, with no test near its time limit. Give the times before and after.
- [ ] In `docs/review/report.md` add one line under each finding: fixed in which commit, or why not. Update `docs/NEXT.md` (take out what is fixed) and `CLAUDE.md` where a rule changed.
- [ ] `npm run check`, `npm test` and `npm run pictures`, all passing. Push. End with a short report: each finding and what became of it, numbers before and after, what could not be tested (Safari, a real iPad), the final commit. Then stop.
