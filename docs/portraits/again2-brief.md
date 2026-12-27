# Brief for the image agent: the last portrait parts to draw again

The second batch and the parts drawn again are cut (`docs/look/portraits.html`). Nearly all came out well. Eleven do not, and this brief asks for those once more. Read `docs/portraits/guide.md` first: its rules hold here too. Every person is clearly an adult. No names of artists, studios, games or real people. Every picture 1024 by 1024, PNG.

Work on the branch `portraits/full`. Do not overwrite or change anything there: save into the two new folders `art/portraits/raw/f-again2/` and `art/portraits/raw/m-again2/`. Commit only PNG files. Push once at the end. Nobody checks between pictures and you wait for nobody.

Always edit the master, `art/portraits/raw/f/master.png` for the woman and `art/portraits/raw/m/master.png` for the man, never an earlier result.

## 1. Things added (5 pictures)

```
Edit this image. Add ONLY this: {description}.
Do not change anything else: the eyes, eyebrows, nose, mouth, face shape, ears, bald head, skin tone, vest, shoulders, pose, framing, lighting, line weight, art style, magenta background and image size stay exactly as they are. The head does not move or change size.
It must be clear to see when the picture is made as small as a thumbnail.
The person is an adult.
```

Woman, into `f-again2/`:

- makeup-03: `bold black eyeliner: a thick black line along each upper lid that goes on past the outer corner of the eye as a long wing, pointing up towards the end of the eyebrow`
- mark-01: `freckles: about forty separate small brown dots across the nose and both cheeks, each with a clear edge, clearly darker than the skin`
- mark-07: `a healed scar that runs from under the nose down through the upper lip on one side, as wide as a drawn line of the mouth, paler than the skin, with a thin brown edge`

Man, into `m-again2/`:

- mark-01: `freckles: about forty separate small brown dots across the nose and both cheeks, each with a clear edge, clearly darker than the skin`
- dead-wound-04: `a bite wound on the right shoulder, on bare skin beside the strap of the vest: two curved rows of tooth marks, dark red, with dark dried blood around them. No purple, no stitches, no white, and the vest is not torn`

## 2. Eyes of the dead (3 pictures)

```
Edit this image. Change ONLY the eyes: {description}.
The eyes keep exactly the size, the shape, the lids, the lashes and the place that they have now. Only what is between the lids changes.
Do not change anything else: the eyebrows, nose, mouth, face shape, ears, bald head, skin tone, vest, shoulders, pose, framing, lighting, line weight, art style, magenta background and image size stay exactly as they are.
The person is an adult.
```

- woman, dead-eyes-04: `the whites are a dull pale yellow like old paper, with no green in them, and the irises are a dark dull brown with wide black pupils`
- man, dead-eyes-04: the same words
- man, dead-eyes-03: `the eye on the left of the picture is clouded and milky white. The eye on the right of the picture has a normal white, with a very dark brown iris, a black pupil and one small light in it. It is an eye, not an empty hole`

## 3. Mouths (2 pictures)

```
Edit this image. Change ONLY the mouth: {description}.
Do not change anything else: the eyes, eyebrows, nose, face shape, ears, bald head, skin tone, vest, shoulders, pose, framing, lighting, line weight, art style, magenta background and image size stay exactly as they are.
The person is an adult.
```

- woman, mouth-23: `a closed mouth with an old healed scar through one corner of the lips: a thin pale line, no red, no blood`
- man, dead-mouth-05: `a slightly open mouth smeared with old, dried, very dark brown-red blood that runs down over the chin in uneven streaks. Not bright red, and not in the shape of painted lips`

## 4. Nose (1 picture)

- woman, nose-12, with the guide's own prompt for the nose: `a nose that was once broken: the bridge is bent to one side, and one unbroken dark line runs from beside the eye down the bent bridge into the wing of the nose, without a gap`

## Check each picture

Lay it beside its master. Only the asked thing may differ, and it must be there: look at the picture 100 pixels wide, and if you cannot see it, make it again. Up to four tries, then skip it and say so in `art/portraits/raw/notes.txt`.

## At the end

Tell the owner: "The last portrait parts to draw again are pushed on portraits/full, in f-again2 and m-again2. Tell the main Claude session."

For the main session: `scripts/portraits-cut.ts` must look in the `-again2` folders before `-again`. The man's `dead-wound-04` then needs no box in `ONLY` of `added.ts`. What is mended comes off `poor.ts`. Left as they are, because they are looks and not faults: the woman's eyebrows 03 and the man's 02 (angry), and the woman's eyes 22 (crying).
