# Spike: the place (throwaway)

Pick a real place, fetch its map, walk it in 3D. Built to be judged on the owner's iPad, then deleted.

## Run it

`npm install`, then `npm run dev` (or `npm run build && npm run preview`).

- `/?fixture=1`: an invented town, about 1,000 buildings, no network needed.
- `/?fixture=dense`: the same idea at 1,000 m radius, about 4,000 buildings.

Vercel: root directory `spike/place`, framework Vite, build command `npm run build`, output folder `dist`. No environment variables.

## Where the map comes from

Overture Maps' public PMTiles on Amazon S3, read straight from the browser by ranged requests. The three public Overpass servers all failed on the owner's iPad, so that code is gone. Search is still Nominatim, once per submit.

- The newest release is found by listing the bucket. The listing is readable from a browser (`Access-Control-Allow-Origin: *`). If it fails, two known release names are tried. If a release is half published, the one before is used.
- **Releases are deleted after about 60 days**, so a fixed address would die.
- The place goes only to Nominatim (search) and Amazon (which map squares). The last area is kept in the browser's IndexedDB, never in the page address or the console.

## Real places (600 m radius, 24 Dec 2026)

| Place | Buildings | Real height | From floors | Guessed | Downloaded | Requests | Tap to picture | Triangles |
|---|---|---|---|---|---|---|---|---|
| Shibuya Crossing | 1,979 | 969 (49%) | 84 (4%) | 926 (47%) | 15.7 MB | 23 | 4.6 s | 82,000 to 88,000 |
| Marina Bay Sands | 164 | 43 (26%) | 0 | 121 (74%) | 6.3 MB | 16 | 2.8 to 3.5 s | 26,000 to 30,000 |
| 札幌駅 | 690 | 11 (2%) | 268 (39%) | 411 (60%) | 9.4 MB | 27 | 3.6 s | 72,000 |
| Levittown, New York (low-rise) | 1,045 | 870 (83%) | 0 | 175 (17%) | 0.8 to 2.5 MB | 13 or more | 2.2 s | 25,000 |

Draw calls stayed between 8 and 14. Shibuya at 1,000 m: 6,055 buildings, only 24% real heights, 213,000 triangles, 21 draw calls, the same 15.7 MB.

Times are from a cloud machine with a fast line. They will be longer on home Wi-Fi. Levittown was fetched at two slightly different points, hence the range.

**Do they read as themselves?** (my eyes, from the screenshots)

- **Marina Bay Sands: yes.** Three towers over the water, stepped mall roofs. The SkyPark is there too (193 m up, 319 m long).
- **札幌駅: yes.** The south plaza, its curved canopies, the tower and the street grid are there, although almost no building has a real height.
- **Levittown: yes.** Curving streets of small houses. Flat roofs look wrong on houses.
- **Shibuya: the crossing yes, the skyline half.** The zebra stripes make it. Around it, guessed heights sit beside real ones and look the same.

Searching 北海道 lands on empty mountains. The app now marks such results as very large, and says plainly when fewer than 30 buildings are in range.

## Is this source good enough?

Good:

- Heights, floors, kinds, stacked tower parts, sea, rails, crossings and trees all arrive in one format, in seconds.
- The saved copy of an area is small: 0.4 to 1.5 MB as text.

Found wanting:

- **Outlines are rounded to about half a metre** (0.44 to 0.60 m) at the deepest zoom. Fine for looks. Narrow gaps between buildings close or overlap.
- **Buildings on a square's edge are cut**, with about 30 m of overlap. The app uses a whole copy if any square has one, else joins the pieces.
- **Marks on part of a road do not survive cutting.** "Tunnel from 10% to 30%" refers to the full road, and a square holds only a piece. Short roads are exact. Long rail lines are guessed: if more than a quarter is hidden, the line is left out.
- **No lane counts**, so all main roads of a class have the same width. Real widths are rare (about 20 to 30 roads per square).
- **More than half of a city download is shops** (8.7 of 15.7 MB at Shibuya), most of it phone numbers and links we do not use.
- **Shop kinds are noisy.** Most "hospitals" in Japan and Singapore are one-doctor clinics, so the name decides here. Entries below 75% confidence are dropped. A bus stop was filed as a school.
- Overture calls these tiles inspection files, not a product.

**My view:** good enough for part 1 if the fetched area is kept in the save for good. The full GeoParquet files would fix the cut roads and rounding, but I have not tried reading them on an iPad.

## Checked, and not checked

Checked in Chromium: the four places through the real search box; tap, turn, pinch, tilt, wheel and W by real touch events; 613 random 200 m walks (invented town, Marina Bay, Shibuya at 1,000 m), none ending inside a building; unreadable listing, half-published release, dead network, and reopening the saved copy with no requests.

**Not checked:** Safari, an iPad, or any real graphics chip. The build machine draws in software (about 1 frame a second at iPad size), so smoothness is still the owner's to judge. Read 帧率 and 最慢一帧 in the 数据 panel.

## How big should the person be?

**Decided by the owner, 24 Dec 2026: 1×, true scale** ("go 1x, I don't want narrow alleys"). It is the default. The camera now starts 14.5 m away, so the person still fills a sixth of the screen's height. The comparison below was made before that, at 21.5 m.

The owner's note on the first build: too small, no detail. That person was already 2.3 m tall, not true scale. They looked tiny because the camera stood 55 m away and the drawing was only 14 by 18 pixels.

Now the person is drawn at 48 by 72 pixels in 22 colours (front, back, side; 2 idle and 6 walking pictures), and the camera starts much closer. The 数据 panel has 人物大小, which changes the person, shadow and collision only. Compare `screenshots/levittown-wall-*.png`:

| Size | Height | Share of the screen | Beside a real house (5.7 m, two floors) |
|---|---|---|---|
| 1× | 1.75 m | 1/9 | Right against the windows. Readable, but the face is small. |
| 1.5× | 2.6 m | 1/6 | Head level with the top of the ground-floor windows. Reads as a sturdy hero, not as a mistake. Taller than a real 2.1 m door. |
| 2× | 3.5 m | nearly 1/4 | Taller than the ground floor, as tall as a kiosk at Shibuya. A giant. |

My pick had been 1.5×, if doors, cars and furniture are later drawn to match the person and not the real world. If those must be true size, 1.25× (2.2 m).

**Does a wider body get stuck?** Hardly. Collision radius is 0.3 m times the size. Share of mapped street length where the person does not fit:

| | 1× | 1.25× | 1.5× | 2× |
|---|---|---|---|---|
| Shibuya | 2.59% | 2.61% | 2.64% | 2.72% |
| Levittown | 0.24% | 0.25% | 0.25% | 0.27% |

Nearly all of that is paths that run through buildings, blocked at any size. No random walk ended inside a building at any size (113 at Shibuya, 165 at Levittown, per size). Gaps under a metre are closed to the bigger sizes.

Zoomed far out the person never gets smaller than about 34 points, so all four sizes look the same there.

## What felt wrong

- Fixed: the camera can now look up. Keep dragging two fingers upwards past the lowest angle. The SkyPark on Marina Bay Sands shows (`screenshots/marina-lookup.png`).
- Fixed: a building the person stood right in front of used to turn see-through.
- Fixed: with the close camera, a building just beside the line of sight filled half the screen. Buildings right by the camera now fade too (`screenshots/shibuya-alley.png`, a real alley 2.25 m wide).
- The price: in some alleys both walls fade and only their feet are left, so it stops feeling like an alley. Part 1's cutaway design should keep more of the wall, for example the lowest metre.
- Up close the ground is bare: wide plain asphalt and grass. The nearer camera needs street detail (kerbs, signs, cars, doors) that the far one did not.
- Tags crowd badly in a city centre. Shibuya has over 170.
- The person can walk on water. Bridges and railways lie flat on the ground, and there are no hills.
- Walking straight stops at the first building.

## What part 1 should decide differently

1. **Use Overture, fetched once and kept in the save.** Do not count on fetching the same release again.
2. **Heights need a better guess.** From 17% to 74% are guessed. Learn from neighbours with known heights, and let the owner correct their own block.
3. **Everything is true size**: person, doors, rooms, cars and furniture. The close camera and the drawing carry readability.
4. **Path-finding and water edges belong in part 1.**
5. **Tags need rules**: nearest few, or only on request.
6. **Bridges, railways above ground and slopes** need a decision after the owner sees their own place.
7. **Fetch shops last**, after the first picture, since they are the largest part.
