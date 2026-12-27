# Mending after step 4 and the stations. Implementation Plan

What steps 4 and the side step left rough (the owner asked for all of it to be mended, 27 Dec 2026). Two parts, by how hard they are. Read `CLAUDE.md` and `docs/NEXT.md` first; `docs/NEXT.md` "To know" describes several of these mends.

**Rules for both parts:** from `main`, on the branch named below. Commit and push after every task. Never push to `main`, never deploy, no pull request. Everything in `CLAUDE.md` holds. **Do not change the save's shape** (version 12), `SPREAD_RULE`, `thingsRule`, the doors rule, or how a place is made, unless a task says so. The look is approved: match what is there. `npm run check`, `npm test` and `npm run pictures` pass at the end; look at every kept picture that changes. Timing tests in `tests/unit/sim/city` can fail under load and pass alone: say so, and loosen no limit.

## Part A: the easy ones (the owner's Antigravity, branch `antigravity/mending-a`)

1. **A hit shows.** One of the turned that is struck flinches for a moment and gets a mark (`HURTS` in `src/art/person/turned.ts`, a palette of its own costs 512 bytes). A test that a struck body's colours differ after the blow.
2. **Wounds and bandages show on the person.** Marks on the pixel person by the wound's place (`src/art/person/sheet.ts`), a bandage where one is bound, drawn as overlays so that no sheet is made again for each change. Look with `scripts/people-sheet.ts`.
3. **Two-handed things in two hands.** Those in `src/content/weapons.ts` that are long or heavy are held with both (`src/art/person/weapon.ts`, `fight.ts`). Look with `scripts/fight-sheet.ts`.
4. **Trains are not empty.** Seats that can be sat on (`useOf` in `src/content/uses.ts`), and what people left: bags and cases as scenery by `src/sim/outbreak/aftermath.ts` (never kept, on no walk map). Nobody turned in them yet: that needs the census and is part B.
5. **Texture memory back under 64 MB** at High (`node scripts/budget.ts shibuya-crossing high turned`): find what grew in steps 3 and 4 (the figures' stack, the fight drawings) and make it smaller without changing the look. State before and after.
6. **Escalators in hotels and towers stand open**, not behind plain walls: glass or a low balustrade at their sides where the plan allows (`seenOn` in `src/sim/building/escalators.ts`); kept buildings untouched.

Report: `docs/handoff/mending-a-report.md`, with branch, commit, the three results with exact counts, what was done and what was left.

## Part B: the hard ones (a session of the main chat, branch `claude/mending-b`, after the owner's yes)

1. **The turned climb from a hall to a platform** and back (`src/sim/zombie/crowd.ts`, `betweenFloors`, `heldFloor`; the mend is described in `docs/NEXT.md`). A test: one that hunts follows up the stairs of a station on a viaduct and of one below ground.
2. **Shut train doors hold them in the open** as other doors do (`shutOn` for the upper level of the walk map).
3. **People on trains**: the census counts who was in a train at the hour it began, and they are bodies there. This is a new `SPREAD_RULE` for new games; the old one stays for saves.
4. **Platforms**: a second way onto the three that have one, a lift in large stations, and ways to the two that were left out. This changes how a place is made or where stairs stand: a fifth way for new games if it must be.
5. **Seven buildings over six floors without a lift, and the two pieces of a mall nobody gets to**: a fifth doors rule, new games only.
6. **Cuts, deep wounds and sprains have causes**: broken glass underfoot and in a window that is climbed, a fall on stairs when exhausted or pushed, a fight that goes badly against a blade-like hurt (nails, teeth are bites already). Tables in `src/content/wounds.ts`; tune with `scripts/fights.ts` and `scripts/days.ts` so that the table of fights stays as it is within a few points.

## Decided by the owner, 27 Dec 2026

Those put down stay dead. Others come in from the streets around, so a street that is not defended fills again. Defences (barricades, traps, walls), each with a durability that runs down, keep them out while they hold: that belongs to the part with the base, and nothing changes for it now. What was looted never comes back.
