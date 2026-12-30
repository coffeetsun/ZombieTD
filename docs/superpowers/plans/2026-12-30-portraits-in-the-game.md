# Drawn portraits in the game

Design and plan in one. The whole-game design, section 6a, asks for drawn portraits; the parts are drawn, cut and judged (`scripts/portraits/`, `docs/look/portraits.html`, 740 files of 640 by 640 in `art/portraits/cut/`, 8 MB). Nothing of it is in the game. This step puts it in.

## What the owner decided (30 Dec 2026)

1. **Who has one now: the player, and the dead.** The player's portrait is on the screens of the body and the bag. Each of the turned that was put down and is searched shows their own face, in its dead version. Survivors, when they come, use all of it.
2. **Portrait and pixel person are linked in the basics**: skin, hair colour and roughly how long the hair is are one choice for both. All else of the face is free.
3. **The portrait changes with what happens**: what is worn on the head and face shows on it, and so do wounds of the head and what covers them.
4. **Built now, before part 3.**

Said before and still so: the player builds the face **part by part**, with a button for a face by chance; **that exact combination is given to nobody else**, each part alone still is; women have about three times as many looks as men, and the split of people stays even; every portrait is clearly a grown person.

## What I decided, and why

- **One description, two drawings** (design 6a). A person's face is a `Face` (which part of each kind, and the tones). It is kept in the save for the player only. For everybody else it follows from who they are, by seed, like their pixel look: never kept.
- **The portrait leads in the linked basics.** Choosing skin or hair colour on the portrait sets them on the pixel person. Hair has classes (none, short, middle, long, tied, covered): choosing drawn hair sets the pixel hair to one of the same class, and the pixel hair can then be changed within that class only. The two lists of tones (8 skins and 10 hairs drawn, against those of `src/content/looks.ts`) are joined by a table, nearest colour to nearest.
- **Clothes on the portrait follow what is worn**, by a table from the garment's style to the nearest drawn clothes, repainted in the garment's colour where the paint of the part allows it. Nothing is chosen for it when the person is made.
- **Worn things and wounds are tables too**: which thing of `src/content/gear.ts` and which garment for the head is which drawn `wear` part; which wound of the head (kind, how deep, treated or not) is which drawn mark, wound or plaster. Where no drawn part fits, the portrait shows nothing for it, and the thing is written into a brief for the image agent (see task 7). No part is drawn by code to fill a gap.
- **The parts that `poor.ts` lists are left out**, for the player and for everybody.
- **In play, 外貌 edits the portrait as it edits face and hair today.** Nothing new is forbidden or allowed.
- **Whoever dies sees their own face dead** on the screen of death. Easy to take out if the owner does not want it.
- **Old saves get a face** by seed from the look they have, so that the linked basics already agree. The player can change it under 外貌.
- **All parts are in the offline app.** About 8 MB more to download once. Only the parts of a face that is shown are decoded; a made portrait is kept as one small picture, a few at a time.

## What must hold

- `face.ts` is pure and already seeded. Its rule part moves to `src/sim/person/`, its tables to `src/content/`, compositing to `src/art/`; the scripts then use the game's code, not a copy. The gallery `docs/look/portraits.html` must come out the same as before to the pixel, or the difference is looked at and named.
- **Nobody else gets the player's face**: whoever would come out with the same parts and tones is drawn again with the next luck. A test makes ten thousand and finds none.
- **A list is only added to at its end**, and no part's number changes: saves will have them.
- No child is ever drawn: children never turn, so none is among the dead, and no part looks younger than grown.
- No rule that saves have seen changes: the pixel look of everybody, the contents of the dead's pockets, the outbreak. A face is one more thing that follows from the same seed, with luck of its own, so nothing else comes out otherwise.
- The save becomes **version 17**: the player's `face`. A migration from 16, a fixture of 16.
- Touch first, on an iPad, in the look of the screens that are there. Restyle nothing else.
- Budgets hold (`scripts/budget.ts`): textures at Medium and High with a portrait on screen, and the time of the frame in which one is made (spread the making over frames, as other long work is).

## Tasks

### 1. Measure
What the parts weigh as they are and at 512 and 384, how long one face takes to make in Chromium, how much memory a decoded part and a made portrait take. How large a portrait is shown on an iPad on each screen. Decide the shipped size by that (640 unless it costs too much) and write the numbers into `docs/NEXT.md`.

### 2. The face as a rule of the game
Move and split `scripts/portraits/face.ts` as said above. `Face` with a schema. `faceOf(who, seed)` for anybody; the tables that join tones and hair classes to the pixel look, both ways; `lookWithFace` and `faceWithLook` keep the two in step. The parts go into the build (`src/art/portraits/` or `public/`, whichever the offline app caches rightly) at the size of task 1.

### 3. Making one in the browser
`src/art/person/portrait.ts`: layers in the order of `layersOf`, repainted by the tones, on a canvas, in steps. A small store of made portraits. A sheet script `scripts/portrait-sheet.ts` with forty by chance, living and dead, made by the game's own code.

### 4. The person is made with a face
`src/ui/makePerson.ts`: the portrait beside the pixel person; a row of kinds (eyes, brows, nose, mouth, hair, beard, marks, make-up, ornaments), each a grid of small pictures to tap; tones; 随机. The linked basics move both. The same screen behind 外貌 in play. The save has the face; the migration gives old saves one.

### 5. The portrait in play
On the screens of the body and the bag. It wears what the person wears on head and face, and their clothes; wounds of the head and their plasters and bandages show. It is made again only when one of those changes.

### 6. The dead have faces
Whoever is put down and searched (`pockets.ts`, place `dead`) shows their portrait on the panel, dead, with wounds that fit how they fell where the tables can tell. Never the player's face. The player's own on the screen of death.

### 7. What is missing, for the image agent
A brief `docs/portraits/worn-brief.md` in the manner of `again2-brief.md`: every thing worn on head or face and every wound of the head for which no drawn part fits, with what to draw and on which master. No real brands, no readable words, every face a grown person. The main session hands it to the owner for Muse.

### 8. Finish
A page `docs/look/faces.html` by a script: the screen of making, the portrait in play with and without things worn and wounds, six of the dead, the same person as pixels and as a portrait. Tests: the rule (same seed, same face; nobody has the player's; lists only grow), the migration, one played test of making a person by touch and one of searching the dead. Kept pictures. `CLAUDE.md` and `docs/NEXT.md` current, with a short list for the owner to try.

## At the end

`npm run check`, the whole of `npm test`, `npm run pictures`; every kept picture that changed is looked at. Report to the main session: what was built, the numbers of task 1, what the tables could not join, which checks ran on which commit, what was not tested, decisions the owner may want changed, and what to look at first. No deploy, no pull request.
