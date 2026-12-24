# Drawn portraits: how to make the parts with an image model

For the owner, working with an image model on their own side. Written 24 Dec 2026. This is the pilot: about 25 pictures to prove the method before making 30 of everything.

## The idea

An image model cannot draw 30 loose pairs of eyes that all fit the same face. It can do something close that works: **take one finished face and change one thing on it.** So:

1. Make one **master picture** for a kind of person (start with one): a bald adult with a plain face and a plain vest, on a flat magenta background.
2. For every part, give the model the master and ask it to change **only that part**: only the eyes, only the mouth, only add hair, only add a jacket.
3. Because every picture starts from the same master, every part is already in the right place and at the right size. Code then cuts the part out and the game stacks the parts.

Code does the rest, so do not ask the model for it:

- **Skin colour, hair colour and eye colour** are changed by code. That is why the master has mid-tone skin, hair is always made light grey, and eyes are always made bright blue: they are colours the code can find and repaint.
- **Cutting out** and transparent backgrounds are done by code. Never ask the model for a transparent background; ask for flat magenta.

## Women first, three to one (owner, 24 Dec 2026)

The owner wants far more female portraits than male: about three women for every man.

- **In the game**: of the characters who get a drawn portrait, about three in four are women. The game's rules pick this from the seed.
- **In the art**: the woman master gets the full lists first (about 30 of each part), and more hair and clothes than that if any part gets extra. The man master gets about 10 of each part.
- **Order of work**: after the pilot holds together, the next picture is the woman master (`master-f.png`), then her full lists, then the man's shorter lists.
- The women are drawn attractive, in the same grim modern-day style, and every one is clearly an adult. Portraits are head and shoulders in ordinary survivor clothes.

## What you need

An image model that takes a picture in and gives an edited picture back, and that leaves the rest of the picture alone when asked. The chat-style ones that edit an uploaded image are the right kind. One that only makes new pictures from words will not work for steps 3 onward.

## Rules for every picture

- **Always start from the master picture.** Never edit an edit: each change of a change drifts further.
- **One change per picture.**
- **Same size as the master**, square, not cropped, not upscaled. Save as PNG.
- **Start a new chat every five or six pictures**, uploading the master again. Long chats drift.
- **Check each one by flipping** between it and the master. Only the part you asked for should move. If the head moves, the face changes shape, or the background changes, throw it away and ask again.
- **Adults only.** Every prompt says so. Anime styles drift young; reject any picture that does not read as an adult.
- **No names of artists, studios, games or shows** in any prompt. The style is described in plain words.

## Step 1: choose the style (4 pictures, keep 1)

This picture is only to settle the look. Ask four times, or for four versions, and keep the one you like.

```
A bust portrait of an adult survivor, head and shoulders, facing the viewer, head upright, neutral calm expression, mouth closed.

Style: clean modern anime illustration as used for character portraits in a visual novel. Crisp dark line art of even weight, cel shading with two tones and a little soft gradient, semi-realistic adult proportions, natural-sized eyes, defined nose and jaw. Muted, slightly desaturated colours that suit a grim modern-day setting. Even, soft light from the front, no strong shadows, no rim light.

The person is clearly an adult aged about 30, with short dark hair, wearing a plain worn jacket over a t-shirt.

Background: one perfectly flat solid magenta colour, #FF00FF, with no gradient, no texture, no shadow and no vignette.

Square image. The head is centred, the top of the hair is a little below the top edge, and the shoulders reach both side edges at the bottom. No text, no watermark, no border.
```

Change "adult aged about 30" and the hair or clothes if you want to see the style on different people. Save the one you like as `style.png`.

## Step 2: the master picture (the most important one)

Upload `style.png` and ask:

```
Using exactly the art style, line weight, shading, lighting, framing and background of this image, draw a new bust portrait to be used as a base for a character creator.

An adult {man / woman} aged about 30, average build, facing the viewer, head upright and level, perfectly neutral expression, mouth closed, eyes open looking straight at the viewer.

Completely bald: no hair at all, a smooth scalp, ears fully visible. Thin simple neutral eyebrows. Plain medium-sized eyes with bright saturated blue irises. A simple small nose and a simple neutral mouth. No beard, no stubble, no glasses, no jewellery, no scars, no make-up.

Skin: an even medium beige skin tone, the same everywhere.

Clothes: only a plain light grey sleeveless vest with a round neck. Bare shoulders and neck fully visible. Nothing else.

Background: one perfectly flat solid magenta colour, #FF00FF, no gradient, no texture, no shadow.

Square image, same framing as the reference: head centred, clear magenta space above the scalp and beside both ears, shoulders reaching both side edges at the bottom. No text, no watermark, no border.
```

Pick `{man / woman}`. Start with the one you will play.

Check before going on, because everything is built on this:

- Head straight and centred, both ears visible, not tilted.
- Truly bald, with magenta space above and beside the head (hair will need that room).
- Background flat magenta right to the edges.
- Reads as an adult.

Save it as `master.png`. Send it to the main session before making more, so the part areas can be marked on it.

## Step 3: face parts (each: upload `master.png`, change one thing)

Use this prompt and put one description from the lists into the braces.

**Eyes**

```
Edit this image. Change ONLY the eyes. New eyes: {description}.
Keep the irises bright saturated blue. Keep the eyes in exactly the same place and at the same overall size, level with each other.
Everything else must stay exactly as it is, pixel for pixel where possible: the eyebrows, nose, mouth, face shape, ears, bald head, skin tone, vest, pose, framing, lighting, line weight, art style, magenta background and image size.
The person is an adult.
```

Pilot descriptions:

1. `narrow, sharp, slightly upturned eyes with a cool steady gaze`
2. `large round eyes with long lashes and a gentle look`
3. `tired half-lidded eyes with dark circles underneath`
4. `downturned eyes with heavy upper lids and a sad, kind look`

**Eyebrows**

```
Edit this image. Change ONLY the eyebrows. New eyebrows: {description}.
Keep them dark grey. Everything else must stay exactly as it is: the eyes, nose, mouth, face shape, ears, bald head, skin tone, vest, pose, framing, lighting, line weight, art style, magenta background and image size.
The person is an adult.
```

1. `thick straight eyebrows`
2. `thin high arched eyebrows`
3. `heavy eyebrows angled down toward the nose, a stern look`

**Nose**

```
Edit this image. Change ONLY the nose. New nose: {description}.
Everything else must stay exactly as it is: the eyes, eyebrows, mouth, face shape, ears, bald head, skin tone, vest, pose, framing, lighting, line weight, art style, magenta background and image size.
The person is an adult.
```

1. `a longer straight nose with a clear bridge line`
2. `a short slightly upturned nose`
3. `a broad nose with wider nostrils`

**Mouth**

```
Edit this image. Change ONLY the mouth. New mouth: {description}. The mouth stays closed.
Everything else must stay exactly as it is: the eyes, eyebrows, nose, face shape, jaw, ears, bald head, skin tone, vest, pose, framing, lighting, line weight, art style, magenta background and image size.
The person is an adult.
```

1. `a wide mouth with full lips`
2. `a thin straight mouth pressed tight`
3. `a small mouth with a slight crooked smile on one side`

## Step 4: hair (upload `master.png`)

```
Edit this image. Add hair to the bald head. Hairstyle: {description}.
The hair colour is a plain light grey, the same light grey for every strand, shaded only with slightly darker grey. No other hair colour.
Do not change anything else: the face, eyes, eyebrows, nose, mouth, ears where the hair does not cover them, skin tone, vest, shoulders, pose, framing, lighting, line weight, art style and image size stay exactly as they are. The head does not move or change size.
The background stays perfectly flat solid magenta #FF00FF everywhere the hair is not.
The person is an adult.
```

1. `short messy hair with an uneven fringe over the forehead`
2. `a neat short crop with shaved sides`
3. `shoulder-length straight hair tucked behind one ear`
4. `long hair tied in a low ponytail that falls over one shoulder, with loose strands at the temples`

## Step 5: clothes (upload `master.png`)

```
Edit this image. Change ONLY the clothing. Replace the grey vest with: {description}.
Do not change anything above the collar: the head, face, ears, bald scalp, neck and skin tone stay exactly as they are. The shoulders stay in the same place and at the same width. Pose, framing, lighting, line weight, art style and image size stay exactly as they are.
The background stays perfectly flat solid magenta #FF00FF.
The person is an adult.
```

1. `a worn olive-green field jacket, open, over a dark t-shirt`
2. `a grey hooded sweatshirt with the hood down`
3. `a white button-up office shirt with the top button open and the sleeves out of view`

## Step 6: send them back

Name the files like this and send them to the main session, or add them to the repository under `art/portraits/raw/pilot/`:

```
style.png
master.png
eyes-01.png … eyes-04.png
brows-01.png … brows-03.png
nose-01.png … nose-03.png
mouth-01.png … mouth-03.png
hair-01.png … hair-04.png
clothes-01.png … clothes-03.png
```

That is 22 pictures. From them the main session has a small tool built that cuts the parts, stacks them, repaints skin, hair and eyes, and shows you a page of random faces. You judge that page. If the faces hold together, the full lists (about 30 of each part, written out ready to paste) come next, then the second master.

## If it goes wrong

- **The whole face changes when you ask for one part.** Say it again more firmly at the start: "This is an edit, not a new drawing. Copy the image exactly and change only the eyes." If the tool still redraws everything, it is the wrong kind of tool for this method; tell the main session which tool it is.
- **The head shifts a few pixels.** Small shifts are corrected by code. A visibly different head size or tilt is a reject.
- **The background is not flat** (a glow, a gradient, a shadow behind the head). Reject: the cut-out depends on it.
- **Hair comes out coloured.** Ask again; grey is what lets code tint it any colour.
- **The model refuses or softens the bald head.** Ask for "a smooth shaved head".
- **The look drifts between pictures.** Start a new chat and upload `master.png` again.
