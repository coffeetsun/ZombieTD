# 末日 (working title)

A lone-survivor sandbox in the browser: the end of the world comes to a real place the player picks, and they 苟 through it with a 系统 on their side. A 3D city built from real map data, pixel people, every building enterable. The owner plays on an iPad. The repository is named `ZombieTD` from before the idea moved away from tower defence.

Nothing is built yet. The whole-game design is approved; part 1 (the place) is being designed. Start here:

- `docs/superpowers/specs/2026-12-24-game-design.md`: the whole game. Read it before any work.
- `docs/mockups/camera-views.html`: the three camera views the owner chose from (they chose C).
- Designs go in `docs/superpowers/specs/`, plans in `docs/superpowers/plans/`.

## Rules that do not bend

- **Original work only.** Project Zomboid and the 末日 web novels say what kind of game this is. Copy nothing of theirs: names, characters, story, maps, art, music, interface layouts, exact rules.
- **The player controls one person, always.** Defences, gadgets and recruits are placed, bought or given orders.
- **Every building can be entered.** No painted doors.
- **Rules apart from drawing.** What decides what happens runs with no screen and no browser APIs, from a seed, with no `Math.random()`.
- **Content is data, words are in string tables.** The game is in 简体 Chinese; code and docs are in English.
- **iPad first** (the owner's has an M5 chip). Touch works for everything.
- **The player's chosen place stays on their device.** Never in this repository, which is public.
- **Dark topics are part of the world and are not avoided**, within the lines in section 10 of the design: the player cannot rape; sexual violence is told, never shown, and only involves adults.
- **Pacing is slow** (section 9 of the design). Do not bring powers or monsters forward.
- **Saves are versioned**, with a migration for every change of shape.

## Working with the owner

- Plain, short wording. They write English with Chinese for the world's own terms.
- They are the "lazy decision maker": work out the logic yourself, show it briefly, and ask only for decisions. Offer choices with your pick.
- They judge by looking. Show pictures or a link, not descriptions.
- Ask about what they want, decide how to build it yourself and say what you decided.
- The game is for the owner alone. There is no public release.

## Sessions and models

- **The main session is the command centre.** It designs, plans, keeps these documents current, and starts other sessions. It does not build steps.
- **Every other session runs on Opus 5.6 (the owner asked, 24 Dec 2026).**
- **Never start a session without the owner's yes.** Say what it is for and ask, each time.
- One session per step of a plan. At the end, say what is finished and what the next session is for.
- Keep this file and the docs current, so a fresh session needs no retelling.
