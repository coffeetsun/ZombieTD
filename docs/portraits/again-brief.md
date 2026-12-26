# Brief for the image agent: portrait parts to draw again

The trial of cutting the parts worked (`docs/look/portraits.html`). 178 of the woman's and 70 of the man's parts were cut; a few must be drawn again. Read `docs/portraits/guide.md` first: its rules hold here too. Every person is clearly an adult. No names of artists, studios, games or real people. Every picture 1024 by 1024, PNG, edited from the picture named here and never from an earlier result.

Work on the branch `portraits/full`. Do not overwrite anything there: save into the new folders named below. Commit only PNG files. Push once at the end.

## 1. Long hair, on a green vest (11 pictures and 2 bases)

**Why.** Hair is drawn light grey and the vest is light grey. Where hair falls over the vest, code cannot see where one ends, and the edge comes out ragged. On a bright green vest it can.

First make two bases. Edit `art/portraits/raw/f/master.png` and save as `art/portraits/raw/f-green/master.png`; edit `art/portraits/raw/m/master.png` and save as `art/portraits/raw/m-green/master.png`:

```
Edit this image. Change ONLY the colour of the vest: make it one flat, even, very saturated green, #00B43C, with no shading, no folds, no seams and no texture inside it. Keep its dark outline exactly where it is.
Everything else must stay exactly as it is, pixel for pixel where possible: the face, bald head, ears, neck, shoulders, skin tone, pose, framing, line weight, art style, magenta background and image size.
The person is an adult.
```

Check: only the vest changed, and it is flat green everywhere.

Then edit those two bases, with this prompt:

```
Edit this image. Add hair to the bald head. Hairstyle: {description}.
The hair is a plain light grey, the same light grey for every strand, shaded only with slightly darker grey, with a clear dark outline all around it, also where it lies over the vest and the shoulders. No green light or reflection on the hair. No loose single strands over the vest.
Do not change anything else: the face, eyes, eyebrows, nose, mouth, ears, skin tone, the flat green vest, shoulders, pose, framing, lighting, line weight, art style, magenta background and image size stay exactly as they are.
The person is an adult.
```

From `f-green/master.png`, saved as `art/portraits/raw/f-green/hair-NN.png`:

- 04: `long hair tied in a low ponytail that falls over one shoulder, with loose strands at the temples`
- 05: `long straight hair parted in the middle, with one smooth thick lock in front of each shoulder and the rest behind`
- 11: `two low braids that fall in front of the shoulders`
- 12: `a single long braid over one shoulder`
- 13: `long wavy hair with a side parting, falling over both shoulders`
- 18: `long hair with a straight heavy fringe that reaches the eyebrows`
- 23: `long hair, tangled and unwashed, pushed back from the face, in thick matted locks`
- 25: `shoulder-length hair with loose curls at the ends`
- 29: `long thick hair worn loose over one shoulder only`
- 38: `long hair with a thin braid at one temple`

From `m-green/master.png`, saved as `art/portraits/raw/m-green/hair-04.png`:

- 04: `long hair tied in a low ponytail that falls over one shoulder, with loose strands at the temples`

## 2. Face parts (13 pictures)

Edit `art/portraits/raw/f/master.png` (or `m/master.png` for the man) with the guide's own prompt for that part. Save into `art/portraits/raw/f-again/` and `art/portraits/raw/m-again/` under the number given. The six noses after the first three replace ones that all came out alike, so each must be **clearly different at the size of a thumbnail**; add this sentence to the nose prompt: `Make the difference clear and easy to see: change the width, the length and the outline of the nose, drawn with dark lines like the rest of the face.`

Woman:

- nose-06: `a strong nose with a high bridge that curves outward in the middle, seen from the front as a wider middle, drawn with one clean line down one side`
- nose-15: `a small wide upturned nose with both nostrils clearly seen, one clean line under the tip`
- nose-20: `a medium nose with a broad square tip`, and nothing between the nose and the lip
- nose-02: `a very short, clearly upturned nose with round nostrils`
- nose-07: `a flat wide nose with a low bridge and wide round wings`
- nose-09: `a very small narrow nose, only two small nostrils and a short shadow`
- nose-12: `a nose that is clearly bent to one side, as if once broken, its bridge line in a slight S`
- nose-22: `a broad short nose with clear dark freckles across it and across both cheeks`
- nose-24: `a long thin nose with a small silver ring in one nostril`
- brows-07: `short thick eyebrows, each one single stroke that ends above the middle of the eye, with bare skin beyond`

Man:

- nose-08: `a slightly large nose with a rounded tip, still natural for the face`
- mouth-04: `a flat mouth with pale dry lips and two or three fine cracks, not more`
- mouth-07: `a mouth with a small old scar through the upper lip, a thin pale line with no red`

## At the end

Tell the owner: "The portrait parts to draw again are pushed on portraits/full, in f-green, m-green, f-again and m-again. Tell the main Claude session."

The cutting code needs a few lines for the green bases: compare with that base, and take what is not green for hair. The face parts need nothing: put them in place of the old ones.
