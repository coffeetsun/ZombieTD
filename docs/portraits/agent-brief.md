# Brief for the agent that makes the portrait pilot pictures

You are an agent with an image model that can **edit an image it is given** (for example Nano Banana in Google Antigravity). Your whole job is to make the pilot pictures described in `docs/portraits/guide.md`. Read that file fully first: it has the method, the rules and every prompt.

## Limits

- Make pictures only. Do not write or change code, do not change any file outside `art/portraits/raw/pilot/`, and do not touch `CLAUDE.md` or anything under `docs/`.
- Work on a new branch named `portraits/pilot`, made from the branch you were told to check out. Commit only the PNG files. Push that branch. Do not open a pull request and do not merge.
- Every person drawn is an adult. No artist, studio, game or show names in any prompt.
- Use the prompts in the guide word for word, changing only the part in braces.

## First, check you can do it

Before anything else, confirm you can pass an existing image file to the image model as the thing to edit, and get back an edited image of the same size. If you can only make new images from words, stop and tell the owner: this method will not work with you.

## Stage 1, then stop

1. Guide step 1: make four style pictures. Save them as `art/portraits/raw/pilot/style-a.png` to `style-d.png`.
2. Show the owner the four and ask which one they want. Wait for the answer. Copy the chosen one to `style.png`.
3. Guide step 2: make the master from `style.png`. Ask the owner whether it is a man or a woman. Check it against the guide's list (head straight and centred, truly bald, flat magenta to the edges, reads as an adult). Make it again if any check fails, up to five tries.
4. Save it as `master.png`, commit, push, and **stop**. Tell the owner: "Master is pushed. Show it to the main Claude session before I continue."

## Stage 2, only when the owner says to go on

For each prompt in guide steps 3, 4 and 5:

1. Give the image model `master.png` and the prompt. Always the original `master.png`, never an earlier result.
2. Compare the result with `master.png`. Only the asked part may differ. Reject and try again (up to four tries) if the head moved or changed size, another feature changed, the background is not flat magenta, the size differs, hair is not grey, or the eyes are not blue.
3. Save it under the name the guide gives (`eyes-01.png`, `hair-03.png`, and so on).

If a part still fails after four tries, skip it and note it.

## Stage 3, after stage 2: the woman master, then stop

Women in the game get about three times as many looks as men, so the woman base picture matters most.

1. Give the image model `style.png` and the guide's step 2 prompt with `woman` chosen, changing "aged about 30" to "aged about 25 to 30" and adding one sentence at the end of the second paragraph: "An attractive face with soft, well-balanced features." Everything else in the prompt stays word for word: bald, plain features, blue eyes, beige skin, grey vest, magenta background.
2. Check it as in stage 1: head straight and centred at the same size and place as `master.png`, truly bald, flat magenta to the edges, clearly an adult woman. Up to five tries.
3. Save it as `art/portraits/raw/pilot/master-f.png`, commit, push, and **stop**. Tell the owner: "Woman master is pushed. Show it to the main Claude session."

Make no female parts yet: the lists for them come after the master is approved.

## Finish

Commit and push the pictures. Report to the owner in a short list: which files were made, which were skipped and why, and anything about the model's behaviour that made the job hard (for example "it redraws the mouth whenever the nose changes").
