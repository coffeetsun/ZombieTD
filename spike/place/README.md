# Spike: the place (throwaway)

Pick a real place, fetch its map, walk it in 3D. Built to be judged on the owner's iPad, then deleted.

## Run it

`npm install`, then `npm run dev` (or `npm run build && npm run preview`).

- `/?fixture=1`: an invented town, about 1,000 buildings, no network needed.
- `/?fixture=dense`: the same idea at 1,000 m radius, about 4,000 buildings.

Vercel: root directory `spike/place`, framework Vite, build command `npm run build`, output folder `dist`. No environment variables.

The chosen place goes only to Nominatim (search) and Overpass (map). The last area is kept in the browser's IndexedDB. It is never in the page address or the console.

## What was checked, and what was not

Checked in Chromium, on the invented town:

- Real touch events: tap to walk, one-finger turn, pinch, two-finger tilt. Also mouse wheel and W.
- About 300 random 200 m walks: none ended inside a building.
- Search against the live Nominatim: one request on submit, none while typing.
- Fetching, with **faked** servers: a dead server and a half-finished answer both move on to the next; all failing gives a clear message; reopening uses the saved copy without a request.

**Not checked:**

- **A real Overpass answer has never been through this app.** `overpass-api.de` reset both attempts from the build machine. The query text itself has not been run on a real server either.
- Safari, an iPad, or any real graphics chip.

## What this taught us

### Data quality: no numbers yet

No landmark could be fetched, so there is no count of real heights for any real place. The percentages in the screenshots belong to the invented town and mean nothing. The 数据 panel shows real / from floors / guessed for each place opened. Fill these in from the iPad:

| Place | Buildings | Real height | From floors | Guessed | Size, time |
|---|---|---|---|---|---|
| Times Square (high-rise) | | | | | |
| A low-rise area | | | | | |

Things to look for, known from how OpenStreetMap is drawn, not measured here:

- Shops and clinics are often a point inside a building, not the building. The spike attaches the point to the building around it.
- Schools and hospitals are often a plot with several plain buildings on it. The spike tints what stands on the plot.
- Detailed towers are drawn as stacked `building:part` pieces. The spike ignores them, so stepped towers look like plain blocks.
- The sea is a coastline, not an area, so it shows as ground. Marina Bay may be partly wrong for this reason.
- Bridges and flyovers lie flat, hills do not exist, and passages through buildings are blocked.

### Performance

| Invented town | Buildings | Draw calls | Triangles | Script time per frame |
|---|---|---|---|---|
| 600 m | 1,012 | 10 to 14 | about 20,000 | about 1 ms |
| 1,000 m | 3,954 | 10 to 18 | 39,000 to 51,000 | about 1 ms |

The build machine draws in software, so its frame rate says nothing about the iPad (about 1 a second at iPad size on 高, 60 in a tiny window on 低). Real footprints have more corners than invented ones, so expect more triangles. Safari may cap the rate at 60, so also read 最慢一帧 (slowest frame).

What keeps it light: buildings merged into 400 m tiles; windows drawn by the shader, not geometry; all flat ground in one mesh; shadows redrawn only after 12 m of walking.

### What felt wrong (from screenshots and scripted input, not from hands)

- A person at true size is too small. It is drawn 2.3 m tall and never under about 34 points on screen, so it looks oversized when zoomed far out.
- Among towers, a building beside the line of sight still fills a lot of the screen. Only what hides the person fades.
- Fading by dots shows a visible dot pattern, coarser on 低.
- Walking is 5 m a second, a run. Crossing 600 m still takes two minutes.
- Walking straight stops at the first building. Tapping past a corner does not work.
- Tags show through buildings: good for finding things, crowded in a dense area.

### What part 1 should decide differently

1. **Do not depend on live Overpass alone.** It is a shared free service that can refuse. Compare it with ready-made map tiles or extracts, and keep the fetched area in the save.
2. **Count data quality per place before promising recognisable streets**, using the table above.
3. **Path-finding belongs in part 1**, not later.
4. **Fade and cutaway need a real design**, together with how floors fade indoors.
5. **Decide about `building:part`, coastline, bridges and slopes** after looking at the owner's own place.
6. **Merged geometry with a per-building number works**: one building can change without rebuilding the rest. Entering buildings can use the same trick.
