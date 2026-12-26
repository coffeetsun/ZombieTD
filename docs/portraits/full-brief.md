# Brief for the agent that makes the full portrait parts

You are an agent with an image model that can **edit an image it is given**. Your job is to make the full sets of portrait parts for the game, by the method the pilot proved. Read `docs/portraits/guide.md` fully first: it has the method, the rules, the exact prompt for each kind of part, and what to reject. This file adds only the order of work and the lists.

The pilot is on the branch `portraits/pilot`, in `art/portraits/raw/pilot/`: `style.png`, `master.png` (the man base) and 20 parts. Look at them before you start, so you know what a good result is.

## Limits

- Pictures only. Change no code and no file outside `art/portraits/raw/`. Do not touch `CLAUDE.md`, `docs/` or `vercel.json`.
- Work on a branch named **`portraits/full`**, made from `portraits/pilot` (if it is already on the remote, check it out and go on from it). Commit only PNG files, and one text file `art/portraits/raw/notes.txt`. **Never push to `main`**, open no pull request, merge nothing, deploy nothing.
- **Push seldom**: once at the end of each set (the woman's eyes, her eyebrows, and so on), and once more if you must stop early.
- **Every person drawn is clearly an adult.** Anime styles drift young: reject any picture that could be read as under 20.
- No names of artists, studios, games, shows or real people in any prompt. No real brand, logo, badge, flag or readable text on any clothing.
- Ordinary clothes of ordinary people and of survivors. Nothing revealing, nothing sexual.
- Use the guide's prompts word for word, changing only what is in braces. Always edit the **master**, never an earlier result. One change a picture. Same size as the master (1024 by 1024), PNG.
- A new conversation with the image model every five or six pictures, with the master given again.

## Nobody checks between runs

The owner does not look at the pictures while you work, and you do not wait for anybody. You are the only check, so be strict: a picture that fails the checks is made again, never kept because it is nearly right.

## Going on where a run stopped

Muse has no limit on pictures (the owner, 26 Dec 2026), so aim to finish in one run. A run can still end early, so:

- Before making a picture, look whether its file is already in `art/portraits/raw/f/` or `art/portraits/raw/m/`, or is noted as skipped in `notes.txt`. If so, skip it. This is how a later run goes on where an earlier one stopped.
- If a run must stop before the end, for any reason: commit what there is, push, and **schedule yourself to run this brief again**, with no need to ask the owner. Go on so until every file is made or noted as skipped.
- Each run ends with one line for the owner: how many of the 250 files there are, and which comes next.

## First, check you can do it

Confirm you can hand an existing image file to the image model as the thing to edit, and get back an edited image of the same size. If you can only make new images from words, stop and tell the owner. This is the only reason to stop.

## Order of work

### 1. The two masters

Copy the pilot's `art/portraits/raw/pilot/master.png` to `art/portraits/raw/m/master.png`: that is the man.

For the woman, give the image model `art/portraits/raw/pilot/style.png` and the guide's step 2 prompt with `woman` chosen, changing "aged about 30" to "aged about 25 to 30" and adding one sentence at the end of its second paragraph: "An attractive face with soft, well-balanced features." Everything else stays word for word: bald, plain features, blue eyes, beige skin, grey vest, magenta background.

Check it yourself, strictly, because everything of hers is drawn onto it: head straight, level and centred, at the same size and in the same place as the man's master (lay one over the other); truly bald, with magenta above and beside the head; both ears seen; flat magenta to every edge; clearly an adult woman, and attractive. Make it up to eight times and keep the best that passes every check. Save it as `art/portraits/raw/f/master.png`, commit, push, and go straight on.

### 2. The woman's parts (178)

Edit `art/portraits/raw/f/master.png`. Save into `art/portraits/raw/f/` as `eyes-01.png`, `brows-01.png`, `nose-01.png`, `mouth-01.png`, `hair-01.png`, `clothes-01.png`, and so on, numbered as in the lists below, in that order.

For each: give the image model the master and the prompt, then compare the result with the master. Reject and try again, up to four tries, if anything but the asked part changed, the head moved or changed size, the background is not flat magenta, the size differs, the irises are not blue, hair is not light grey, or the face no longer reads as an adult. A part that still fails after four tries is skipped and written into `notes.txt` with the reason.

### 3. The man's parts (70)

Edit `art/portraits/raw/m/master.png`. Save into `art/portraits/raw/m/` the same way, with `beard-01.png` and so on for beards. The pilot's 20 parts are not copied: the lists below begin again, and include them.

### 4. Finish

When every file is made or noted: complete `art/portraits/raw/notes.txt` (the files skipped and why, and anything in the model's behaviour that made the work hard, for example "it redraws the mouth whenever the nose changes"), commit, push, schedule nothing more, and tell the owner: "All portrait parts are pushed on portraits/full. Tell the main Claude session."

## The prompt for beards (men only)

The guide has none, so use this:

```
Edit this image. Add facial hair. Facial hair: {description}.
The facial hair colour is a plain light grey, the same light grey for every strand, shaded only with slightly darker grey. No other colour.
Do not change anything else: the eyes, eyebrows, nose, lips, face shape, ears, bald head, skin tone, vest, shoulders, pose, framing, lighting, line weight, art style, magenta background and image size stay exactly as they are.
The person is an adult.
```

## Lists for the woman (178 pictures)

**Eyes (30)**

1. `narrow, sharp, slightly upturned eyes with a cool steady gaze`
2. `large round eyes with long lashes and a gentle look`
3. `tired half-lidded eyes with dark circles underneath`
4. `downturned eyes with heavy upper lids and a sad, kind look`
5. `almond-shaped eyes with a calm, level look`
6. `wide-set bright eyes with a curious look`
7. `long narrow eyes with a single eyelid and thin lashes`
8. `upturned cat-like eyes with a thin dark line along the upper lid`
9. `soft round eyes with a double eyelid and short lashes`
10. `deep-set eyes under a strong brow bone, with a serious look`
11. `sleepy eyes with lowered lids and a faint smile in them`
12. `big eyes with thick upper lashes and a small highlight`
13. `narrow eyes that crease at the outer corners, a warm look`
14. `hooded eyes with a heavy fold and a watchful look`
15. `close-set sharp eyes with a hard, suspicious look`
16. `round eyes with slightly raised lower lids, as if about to laugh`
17. `long eyes with outer corners that droop a little, a gentle tired look`
18. `clear wide-open eyes with a startled, alert look`
19. `slanted eyes with a proud, cold look`
20. `eyes with soft dark smudges of make-up around them, a little worn`
21. `small bright eyes with fine lines at the corners, a woman in her forties`
22. `large eyes with reddened rims, as if she has been crying`
23. `half-closed eyes with long lower lashes and a bored look`
24. `even, medium eyes with a steady, fearless look`
25. `soft eyes with a slight squint, as if looking into the sun`
26. `eyes with a neat winged line of dark eyeliner`
27. `gentle eyes with deeper creases and small bags beneath, a woman in her fifties`
28. `sharp eyes with one lid a little lower than the other`
29. `round eyes set slightly far apart, with a dreamy look`
30. `narrow eyes with thick straight lashes and a fierce look`

**Eyebrows (24)**

1. `thick straight eyebrows`
2. `thin high arched eyebrows`
3. `heavy eyebrows angled down toward the nose, a stern look`
4. `soft, slightly curved natural eyebrows`
5. `thin straight eyebrows`
6. `full eyebrows with a gentle arch`
7. `short eyebrows that end early at the outer side`
8. `long thin eyebrows that sweep up at the ends`
9. `eyebrows raised at the inner ends, a worried look`
10. `neatly shaped eyebrows with a sharp angle at the peak`
11. `faint, sparse eyebrows`
12. `bushy untidy eyebrows`
13. `flat low eyebrows close above the eyes`
14. `rounded eyebrows in a soft half-circle`
15. `eyebrows that slope down toward the outer ends, a mild sad look`
16. `thick eyebrows with a small gap cut through one of them`
17. `fine eyebrows drawn a little longer toward the temples`
18. `straight eyebrows that thicken toward the nose`
19. `high thin eyebrows far above the eyes, a surprised look`
20. `strong dark eyebrows with squared inner ends`
21. `one eyebrow slightly higher than the other, a doubtful look`
22. `tapered eyebrows, thick inside and very thin outside`
23. `soft feathered eyebrows with visible short hairs`
24. `low arched eyebrows that follow the eye closely`

**Nose (24)**

1. `a longer straight nose with a clear bridge line`
2. `a short slightly upturned nose`
3. `a broad nose with wider nostrils`
4. `a small button nose`
5. `a narrow nose with a fine pointed tip`
6. `a nose with a slight bump on the bridge`
7. `a low flat bridge with a rounded tip`
8. `a long nose with a rounded tip`
9. `a short straight nose with small nostrils`
10. `a nose with a high sharp bridge`
11. `a soft wide nose with a low bridge`
12. `a slightly crooked nose, as if once broken`
13. `a delicate nose shown with only a small shadow under the tip`
14. `a nose with flared nostrils`
15. `a snub nose with a visible crease across the tip`
16. `a strong aquiline nose that curves down`
17. `a thin nose with a long narrow bridge`
18. `a rounded nose with full sides`
19. `a small nose with a tip that turns down a little`
20. `a medium nose with a dimple at the tip`
21. `a nose with a wide bridge between the eyes`
22. `a short nose with a faint line of freckles across it`
23. `a straight nose with a squared tip`
24. `a small nose with a tiny stud on one side`

**Mouth (30)**

1. `a wide mouth with full lips`
2. `a thin straight mouth pressed tight`
3. `a small mouth with a slight crooked smile on one side`
4. `soft medium lips with a calm, closed line`
5. `a small mouth with a full lower lip`
6. `a wide mouth with thin lips and a faint smile`
7. `a heart-shaped mouth with a clear bow in the upper lip`
8. `full lips with the corners turned down`
9. `a narrow mouth with thin lips and a firm set`
10. `a gentle closed smile with raised corners`
11. `a mouth with a fuller upper lip`
12. `a flat mouth with pale, dry, cracked lips`
13. `a mouth with dark red lipstick`
14. `a mouth with soft pink lipstick`
15. `a small tight mouth, lips bitten in`
16. `a wide mouth with a confident closed grin`
17. `a mouth with one corner pulled back, a sceptical look`
18. `a soft mouth with a small mole just beside it`
19. `thin lips with fine lines around them, a woman in her fifties`
20. `a pouting mouth with a round lower lip`
21. `a long mouth with even lips and deep corners`
22. `a small mouth set low, with a short upper lip`
23. `a mouth with a small healed cut through the lower lip`
24. `relaxed lips that almost part in the middle, still closed`
25. `a straight mouth with strong lines from the nose to its corners`
26. `a mouth with a slight overbite, the upper lip forward`
27. `a neat mouth with glossy lips`
28. `a broad mouth with a tired downward set`
29. `a tiny smile that only lifts one side`
30. `a firm mouth with a square lower lip and a stubborn look`

**Hair (40)**

1. `short messy hair with an uneven fringe over the forehead`
2. `a neat short crop with shaved sides`
3. `shoulder-length straight hair tucked behind one ear`
4. `long hair tied in a low ponytail that falls over one shoulder, with loose strands at the temples`
5. `long straight hair parted in the middle, falling behind the shoulders`
6. `a chin-length bob with a straight fringe`
7. `a chin-length bob parted at the side, one side behind the ear`
8. `a high ponytail with a few loose strands at the forehead`
9. `a messy bun on top of the head with strands hanging at the neck`
10. `a low neat bun at the back, hair pulled smooth`
11. `two low braids that fall in front of the shoulders`
12. `a single long braid over one shoulder`
13. `long wavy hair with a side parting, falling over both shoulders`
14. `shoulder-length curly hair with volume at the sides`
15. `a short pixie cut with a soft fringe swept to one side`
16. `very short cropped hair, a few millimetres long`
17. `medium layered hair with the ends flicking outward`
18. `long hair with a straight heavy fringe that reaches the eyebrows`
19. `hair pulled back under a wide cloth headband`
20. `a half-up style, the top tied back and the rest loose to the shoulders`
21. `a long side-swept fringe that covers one eyebrow, with hair to the collar`
22. `tight curls cut close and round`
23. `long hair, tangled and unwashed, pushed back from the face`
24. `a short bob with the back shorter than the front`
25. `shoulder-length hair with loose curls at the ends`
26. `hair in a short ponytail at the nape, with a middle parting`
27. `two small buns low behind the ears`
28. `an undercut: long on top and swept to one side, shaved at the other side`
29. `long thick hair worn loose over one shoulder only`
30. `a wolf cut: choppy layers, short at the crown and long at the neck`
31. `thin straight hair to the jaw with a centre parting, a woman in her fifties`
32. `permed short hair with small tight waves`
33. `a long ponytail pulled through the back of a plain cap`
34. `hair hidden under a plain knitted hat, with strands at the temples`
35. `hair tied up in a plain kerchief knotted at the back`
36. `a neat braid wound around the head like a crown`
37. `jaw-length hair hacked short unevenly, as if cut with a knife`
38. `long hair with a thin braid at one temple`
39. `a sleek high bun with a straight fringe`
40. `medium hair with curtain bangs falling to both sides of the face`

**Clothes (30)**

1. `a worn olive-green field jacket, open, over a dark t-shirt`
2. `a grey hooded sweatshirt with the hood down`
3. `a white button-up office shirt with the top button open and the sleeves out of view`
4. `a plain black t-shirt`
5. `a cream knitted sweater with a round neck`
6. `a dark turtleneck sweater`
7. `a blue denim jacket over a white t-shirt`
8. `a black leather jacket, zipped halfway, over a grey top`
9. `a beige trench coat with the collar up`
10. `a red plaid flannel shirt, open over a white vest`
11. `a navy blazer over a pale blouse`
12. `a pale blue nurse's tunic with a V neck and no badge`
13. `a white doctor's coat over a dark top`
14. `a plain dark blue uniform shirt with shoulder straps and no badge`
15. `a yellow rain jacket with the hood down`
16. `a thick dark green parka with a fur-trimmed hood down`
17. `a striped long-sleeved top with a wide neck`
18. `a loose light cardigan over a dark top`
19. `a sports jacket with a high zipped collar, plain, no logo`
20. `a simple summer dress with wide straps and a square neck`
21. `a grey work overall with a zip, over a white t-shirt`
22. `a plain apron with a bib over a rolled-sleeve shirt`
23. `a dark coat with a thick scarf wound around the neck`
24. `a padded sleeveless vest over a long-sleeved top`
25. `a torn and dirty t-shirt with a stretched neck`
26. `a military-style camouflage jacket with no insignia`
27. `a heavy canvas jacket with a strap of a rucksack over each shoulder`
28. `a motorcycle jacket with padded shoulders, zipped to the neck`
29. `a neat school-teacher's blouse with a small collar and a thin cardigan`
30. `a plain dark hooded cloak-like poncho, hood down`

## Lists for the man (70 pictures)

**Eyes (10)**

1. `narrow, sharp, slightly upturned eyes with a cool steady gaze`
2. `tired half-lidded eyes with dark circles underneath`
3. `downturned eyes with heavy upper lids and a sad, kind look`
4. `deep-set eyes under a strong brow bone, with a serious look`
5. `small bright eyes with lines at the corners, a man in his fifties`
6. `long narrow eyes with a single eyelid`
7. `round open eyes with a friendly look`
8. `hooded eyes with a heavy fold and a watchful look`
9. `close-set hard eyes with a suspicious look`
10. `sleepy eyes with lowered lids and a faint smile in them`

**Eyebrows (8)**

1. `thick straight eyebrows`
2. `heavy eyebrows angled down toward the nose, a stern look`
3. `thin flat eyebrows`
4. `bushy untidy eyebrows`
5. `eyebrows raised at the inner ends, a worried look`
6. `short thick eyebrows`
7. `thick eyebrows with a small gap cut through one of them`
8. `one eyebrow slightly higher than the other, a doubtful look`

**Nose (8)**

1. `a longer straight nose with a clear bridge line`
2. `a broad nose with wider nostrils`
3. `a short nose with a rounded tip`
4. `a slightly crooked nose, as if once broken`
5. `a strong aquiline nose that curves down`
6. `a narrow nose with a high sharp bridge`
7. `a low flat bridge with a wide tip`
8. `a large nose with a heavy rounded tip`

**Mouth (10)**

1. `a thin straight mouth pressed tight`
2. `a wide mouth with full lips`
3. `a small mouth with a slight crooked smile on one side`
4. `a flat mouth with pale, dry, cracked lips`
5. `a mouth with the corners turned down`
6. `a wide mouth with a confident closed grin`
7. `a mouth with a small healed cut through the upper lip`
8. `a straight mouth with strong lines from the nose to its corners`
9. `a firm mouth with a square lower lip and a stubborn look`
10. `a relaxed mouth with a gentle closed smile`

**Hair (14)**

1. `short messy hair with an uneven fringe over the forehead`
2. `a neat short crop with shaved sides`
3. `shoulder-length straight hair tucked behind one ear`
4. `long hair tied in a low ponytail that falls over one shoulder, with loose strands at the temples`
5. `very short cropped hair, a few millimetres long`
6. `a tidy side parting, short at the sides, an office haircut`
7. `medium hair swept back from the forehead`
8. `short curly hair`
9. `a receding hairline with short hair at the sides and back`
10. `hair only around the sides and back, bald on top, a man in his fifties`
11. `a short spiky cut standing up at the front`
12. `shaggy hair over the ears and collar, unwashed`
13. `a top knot with shaved sides`
14. `hair hidden under a plain knitted hat`

**Beards (8)**

1. `short stubble over the jaw, chin and upper lip`
2. `a full short beard, neatly trimmed`
3. `a long untidy beard that covers the neck`
4. `a moustache only`
5. `a goatee with a moustache, cheeks bare`
6. `long sideburns with a bare chin`
7. `a thick full beard and moustache`
8. `patchy uneven stubble of several days`

**Clothes (12)**

1. `a worn olive-green field jacket, open, over a dark t-shirt`
2. `a grey hooded sweatshirt with the hood down`
3. `a white button-up office shirt with the top button open and the sleeves out of view`
4. `a plain black t-shirt`
5. `a dark suit jacket over a white shirt with a loosened plain tie`
6. `a red plaid flannel shirt, open over a white vest`
7. `a black leather jacket, zipped halfway`
8. `a plain dark blue uniform shirt with shoulder straps and no badge`
9. `an orange high-visibility work vest over a grey t-shirt, no text`
10. `a blue work overall with a zip`
11. `a thick dark parka with the hood down`
12. `a torn and dirty t-shirt with a stretched neck`
