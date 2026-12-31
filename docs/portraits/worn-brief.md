# Brief for the image agent: what is worn on the head, and wounds of the living

**Done 31 Dec 2026.** 32 of the 37 pictures came and are in the game. Not drawn: the woman's motorcycle helmet, the man's cap and head bandage, and the scab for both.

The portraits are in the game (`docs/look/faces.html`). A portrait shows what the person wears and where they are hurt, but only where a part is drawn. For the things below there is none, so the portrait shows nothing, or clothes that only come near. This brief asks for them: 37 pictures. Read `docs/portraits/guide.md` first: its rules hold here too. Every person is clearly a grown adult. No names of artists, studios, games or real people. No real brands, no logos, no badges, no words, letters or numbers on anything. Every picture 1024 by 1024, PNG.

Work on the branch `portraits/full`. Do not overwrite or change anything there: save into the two new folders `art/portraits/raw/f-worn/` and `art/portraits/raw/m-worn/`. Commit only PNG files. Push once at the end. Nobody checks between pictures and you wait for nobody. Skip a file that is there already.

Always edit the master, `art/portraits/raw/f/master.png` for the woman and `art/portraits/raw/m/master.png` for the man, never an earlier result.

## 1. Worn on the head and face (6 for the woman, 6 for the man)

```
Edit this image. Add ONLY this: {description}.
Do not change anything else: the eyes, eyebrows, nose, mouth, face shape, ears, bald head, skin tone, vest, shoulders, pose, framing, lighting, line weight, art style, magenta background and image size stay exactly as they are. The head does not move or change size.
It sits on the bald head as it would on somebody with short hair, with the size it has in life.
It must be clear to see when the picture is made as small as a thumbnail. No logo and no words.
The person is an adult.
```

The same six for both, into `f-worn/` and `m-worn/`:

- wear-cap: `a plain light grey baseball cap worn straight, its curved brim over the forehead, all of the forehead's lower half and both eyebrows still seen`
- wear-bike: `a plain light grey bicycle helmet with a few long air slits, and its thin black strap closed under the chin`
- wear-hardhat: `a plain light grey builder's hard hat with a short brim, worn straight, no strap`
- wear-motorcycle: `a full motorcycle helmet, dark grey, that covers the whole head, cheeks and chin, with its visor open, so that both eyes, the eyebrows and the bridge of the nose are seen in the opening`
- wear-gasmask: `a black rubber gas mask over the whole face, with two large round clear lenses through which both eyes are seen, one round filter at the mouth, and straps that go back over the head`
- wear-sunglasses: `plain dark sunglasses worn over the eyes, the lenses nearly black, no eyes seen through them`

The cap, the bicycle helmet and the hard hat are light grey because code gives them their colour.

## 2. Wounds of the head of somebody alive (5 for the woman, 5 for the man)

The prompt of section 1, without its two lines on how the thing sits and on logos. These are living people who go on: calm, no gore beyond what is said.

- hurt-bite: `a fresh human bite wound on the left cheekbone, near the ear: two short curved rows of small red tooth marks that make an oval, the skin between them bruised, with a little blood`
- hurt-stitches: `a closed cut on the left side of the forehead, held by six short dark stitches, the skin around it a little red, no blood running`
- hurt-bandage: `a clean white bandage wound twice around the head over the forehead, above the eyebrows, and over the tops of both ears`
- hurt-rag: `a strip torn from a plain beige cloth, tied around the head over the forehead as a bandage, its edges frayed, one small dark stain of dried blood on the left side`
- hurt-scab: `a healing cut on the left cheek: a thin dark brown scab as long as the mouth is wide, the skin around it pink, no fresh blood`

## 3. Clothes (7 for the woman, 8 for the man)

```
Edit this image. Change ONLY the clothing. Replace the grey vest with: {description}.
Do not change anything above the collar: the head, face, ears, bald scalp, neck and skin tone stay exactly as they are. The shoulders stay in the same place and at the same width. Pose, framing, lighting, line weight, art style and image size stay exactly as they are.
The background stays perfectly flat solid magenta #FF00FF.
The person is an adult.
```

One cloth and one colour, very light grey, wherever it says so: code dyes the whole garment in one of twelve colours. White and black do not dye as well as light grey.

Woman, into `f-worn/`:

- clothes-tee: `a plain t-shirt with a round neck, all of it very light grey, clean and whole`
- clothes-vest: `a buttoned waistcoat over a shirt with a small collar, both of the same very light grey cloth`
- clothes-overall: `work dungarees with a bib and two straps over a long-sleeved shirt, all of the same very light grey cloth`
- clothes-hooded-raincoat: `a thin rain coat with a hood down and press buttons, all of it very light grey`
- clothes-winter: `a thick padded winter coat closed to the neck, no fur, all of it very light grey`
- clothes-guard: `a heavy black protective vest with plain pouches over a dark blue shirt, no badge and no words`
- clothes-fire: `a firefighter's heavy sand-brown coat with a high collar and two plain bright bands, no badge and no words`

Man, into `m-worn/`: the same seven, and

- clothes-sweater: `a knitted sweater with a round neck, all of it very light grey`

## Check each picture

Lay it beside its master. Only the asked thing may differ, and it must be there: look at the picture 100 pixels wide, and if you cannot see it, make it again. Nothing on it may be readable. Up to four tries, then skip it and say so in `art/portraits/raw/notes.txt`.

## At the end

Tell the owner: "The worn things and wounds for the portraits are pushed on portraits/full, in f-worn and m-worn. Tell the main Claude session."

For the main session: these become new numbers at the end of `wear`, `clothes` and a new kind for wounds of the living in `src/content/faces.ts`; `WORN_PARTS`, `HEAD_WOUNDS`, `CUTS` and `CUT_OF` in `src/content/faceJoins.ts` then name them. A hat is drawn on a bald head, so hair that stands higher than the hat has to be taken away over its brim, the way `.hole` takes a piece out of the head: that is a small addition to `scripts/portraits/cut.ts`. The layers for the helmet and the gas mask go over the hair.
