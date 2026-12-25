# Review of 73dddb9, 25 Dec 2026

What I ran it on: Linux 6.18.65 x86_64 (4 vCPUs, Node v22.23.5), headless Google Chrome 158.0.8127.36 (SwiftShader WebGL2, iPad 1194×834 touch viewport); **no Safari / no macOS / no physical iPad**. `npm run check`: passed (types, content, 3 guard suites / 9 tests). `npm test`: `quick` suite had 7 timeout failures under 4-core CPU contention (including `marina-bay-sands: its houses are houses, cut in many ways` at 147.5 s), and the combined run hit the 10-minute command limit during `everyFloor` tests.

## The five that matter most

*(To be ranked once all seven areas are finished.)*

## Findings

### 1. An interrupted touch permanently disables tap-to-walk/enter and turns 1-finger camera drags into pinch-zoom
- **Kind:** Safari
- **How bad:** high
- **Where:** `src/ui/tap.ts`, functions `attachTaps` and `createTaps`; `src/render/orbit.ts`, function `attachOrbit`
- **How to see it:** In Chromium (1194×834, `hasTouch: true`) on a live Levittown save:
  1. Tap `#stage` (`pointerdown` + `pointerup`, id 10) -> `window.__debug.path()` is non-null (tap works).
  2. Dispatch `pointerdown` (id 20) on `#stage`, then `window.dispatchEvent(new Event('blur'))` and `document.dispatchEvent(new Event('visibilitychange'))` with no `pointerup`/`pointercancel` (as happens on iPadOS when a system swipe, Control Center, notification, or app switch steals the touch).
  3. Tap `#stage` cleanly (id 22): `window.__debug.path()` stays `null` — every future tap is ignored for the rest of the session.
  4. Drag one finger (id 23, `dx=+100, dy=-100`): `yaw` changes by `0`, while `pitch` changes by `-0.30 rad` and `distance` jumps by `+6.01 m` (2-finger pinch/tilt branch).
- **Why:** Unlike `attachStick` (`src/ui/stick.ts`, which listens to `lostpointercapture`, `window.blur`, and `document.visibilitychange`), neither `attachTaps` nor `attachOrbit` clears active pointers on those events. In `createTaps`, the stale id stays in `held` forever so `held.size === 1` is never true again (`one` stays `null`). In `attachOrbit`, the stale id stays in `down` forever so every single-finger drag hits `down.size === 2`. (`docs/NEXT.md` notes a possible stuck finger in `orbit.ts`, without the cause; `tap.ts` has the same omission with worse fallout.)
- **Fix:** Add `clear()` to `Taps` (`held.clear(); one = null; last = null;`) and in both `attachTaps` and `attachOrbit` listen for `lostpointercapture` (removing `e.pointerId`), `window` `blur`, and `document` `visibilitychange` (clearing all tracked pointers). Also add `blur`/`visibilitychange` clearing to `attachPanZoom` in `src/ui/flatMap.ts`.
- **Sure:** seen happening

## Suspicions

- `src/ui/title.ts`, function `download`: calls `link.click()` on a detached `<a>` element not appended to `document.body`; iPadOS Safari (especially standalone PWA mode) can ignore clicks on detached download links. Could not test in Safari here.
- `src/render/stage.ts`, function `createStage`: `orientationchange` calls `resize()` immediately, whereas iOS/iPadOS Safari sometimes updates `canvas.clientWidth`/`clientHeight` a frame later (mitigated if `resize` fires afterward). Could not test on an iPad.

## Looked at and found sound

- **Area 1 — WebGL context loss (`src/render/stage.ts`):** Tested with `WEBGL_lose_context` (`loseContext()` -> `restoreContext()`) in Chrome on Levittown; Three.js `WebGLRenderer` calls `preventDefault()` on `webglcontextlost`, restores the context cleanly (`errors: []`), and resumes rendering (63 draw calls, 137,136 triangles).
- **Area 1 — Thumb stick (`src/ui/stick.ts`):** `attachStick` properly clears `thumb`, `drag`, and `keys` on `pointerup`, `pointercancel`, `lostpointercapture`, `window.blur`, and `document.visibilitychange`, and cleanly aborts listeners on `remove()`.
