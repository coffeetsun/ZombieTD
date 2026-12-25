# Brief for the reviewing agent

You review this game's code for bugs and for things that make it slow. **You do not change the game.** Another agent is building on it at the same time; it will do the fixing from your report. Your only product is one report file.

## Limits

- Start from the newest `main`. Work on the branch `review/gemini` and push only there. No pull request, no merge, and never push to `main` or to a branch that begins with `claude/` or `portraits/`.
- Write only inside `docs/review/`. Change nothing in `src/`, `tests/`, `scripts/`, `public/`, `vercel.json`, `package.json` or `CLAUDE.md`. If you change something to try an idea, undo it before you commit.
- Never deploy, and do not touch Vercel. Pushing deploys nothing; leave that so.
- This repository is public. Put no address, place name from a person's life, e-mail or key in the report. For tests use the recorded landmarks only.
- Do not run `npm run pictures:update` or `npm run record`.
- Do not suggest a new look, new features, a different framework or a rewrite. The design is settled.

## Before you start

1. Read `CLAUDE.md`, then `docs/NEXT.md`. The lists "To know" and "Known and left for later" there are known already: do not report them again, unless you found the cause or a fix.
2. Node 22. `npm install`, then `npm run check` and `npm test`. Say in the report if either fails for you.
3. `npm run dev` and play it. `CLAUDE.md` lists the addresses for looking (`?shot=1&place=...`) and `?debug=1`, whose `window.__debug.stats()` and `measure()` give triangles, draw calls and script time.
4. Write down the commit you review (`git rev-parse --short HEAD`).

## What matters, in this order

The game is played on an iPad Pro (M5) in Safari and from the home screen, by touch. The building agent works in a cloud machine and can test neither Safari nor real speed, so what you can see there is worth the most.

1. **Safari and iPad.** If you are on a Mac, run it in Safari as well as Chrome. Touch: a tap taken for a drag, a stuck thumb stick, two fingers at once, the page zooming or scrolling, a call or a swipe that interrupts a touch. Turning the iPad. Leaving the app and coming back. WebGL context loss. Limits on memory and textures.
2. **Losing a save.** `src/game/saves.ts`, `src/game/play.ts`, `src/sim/save/`: closing in the middle of a write, two tabs, full storage, a broken or newer save, migrations, export and import, the service worker swapping versions.
3. **Leaks.** Walk far, go in and out of many buildings, climb a tower, leave to the title and come back, start a second game. Geometry, textures, listeners, timers and arrays that are never let go. Measure before and after.
4. **Speed.** Long frames while the city opens, when coming near many doors, on entering large buildings and houses. Work done each frame that could be done once, rubbish made each frame, searches over everything where a grid would do, draw calls that could be joined. Measure, then name the function.
5. **Wrong results.** Rules in `src/core/` and `src/sim/`: edge cases in the geometry, results that depend on the order of things or on what was visited before, `Math.random` or clocks where they must not be, a person who can get stuck or walk through walls.
6. **Downloading a place.** `src/game/fetch/`: slow or cut connections, half an answer, a place with almost nothing in it, a place over the 180th meridian or far north.
7. **Dead or doubled code**, last, and only where removing it clearly helps.

## What counts as a finding

Only what you can show: steps that make it happen, a small script, or a measurement. Read the code around it, and look for the test that covers it, before you call it a bug. If you are only suspicious, put it under "Suspicions", one line each. Ten real findings are worth more than fifty guesses. At most 25.

The building agent is changing `src/sim/building/`, `src/content/` and `src/art/furniture/` right now. Findings there are welcome, but give the function's name, not only the line.

## The report

`docs/review/report.md`, in English, plain and short:

```markdown
# Review of <commit>, <date>

What I ran it on: <machine, browsers, whether Safari>. `npm run check`: <result>. `npm test`: <result>.

## The five that matter most
One line each, with the finding's number.

## Findings

### 1. <what goes wrong, in one sentence>
- **Kind:** bug | leak | slow | save | Safari
- **How bad:** high (loses a save, crashes, cannot go on) | middle (seen in play) | low
- **Where:** `path/file.ts`, function `name`
- **How to see it:** steps, script or numbers
- **Why:** the cause
- **Fix:** what to change, in a few lines. A short piece of code if it helps
- **Sure:** seen happening | sure from the code

## Suspicions
## Looked at and found sound
```

The last part matters too: say which areas you went through and found nothing in.

## Finishing

Commit after each of the seven areas, so nothing is lost if you reach a limit; the next run goes on from the report. When all are done, push `review/gemini` and tell the owner: how many findings, the five that matter most, and what you could not test.
