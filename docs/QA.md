# ATOM World — phase 5 QA & performance report (2026-10-23)

Not merged into the main site (owner decision). Everything below runs in this repo.

## Download size (production build, first visit, measured with `tests/e2e` tooling)

| Step | Before phase 5 | After |
|---|---|---|
| Character selection (`/atom-world`) | 8.1 MB | **2.0 MB** (of which ~0.9 MB is the three.js bundle) |
| Entering the game (hall, murals, photos) | 0.80 MB | **0.46 MB** |

What changed:
- Selector cards used the full 2 MB character-sheet PNGs as 44 px thumbnails → 3 KB WebP face crops.
- Character GLBs: Meshopt geometry compression + quantisation + WebP textures (gltf-transform):
  963 KB → 132 KB (boy), 1.02 MB → 138 KB (girl). Decoder bundled locally (no CDN).
- Wall-art textures and the in-game logo: JPG/PNG → WebP (−40 % on average).
- Info-panel photos: 960 px WebP copies in `public/atom-world/photos/` (references stay the design sources).
- The RC club module loads only after the hall is ready.
- The main site's homepage never loads three.js (the game is a separate dynamic chunk).

## Rendering cost (spawn view, 1280×720)

| Preset | Draw calls | Triangles | Shadows | Max pixel ratio |
|---|---|---|---|---|
| Low (phone default for weak devices) | 143 | 31 k | blob shadow | 1 |
| Medium (phone default) | 167 | 48 k | 1024² | 1.5 |
| High (desktop default) | 167 | 48 k | 2048² | 2 |

## Robustness added
- **Automatic quality drop**: if the frame rate stays under 24 fps for ~6 s, the preset goes down one step
  (High → Medium → Low), is remembered, and a message tells the player. It never raises itself.
- **Background tab**: rendering and sound pause when the tab is hidden (battery / heat).
- **Lost GPU context** (memory pressure): a message with «بارگذاری دوباره» on the Low preset.
- **Leaving the 3D world** frees cached models and textures.
- Loading progress bar; missing/broken character GLB falls back to the code-built character.

## Automated tests (all passing)
- Unit (Vitest, 19): collisions, step-by-step stairs, street steps, net, zones, quality detection, data integrity
  (every interactable → machine → photo file exists), footstep surfaces.
- `tests/e2e/smoke.mjs` desktop + mobile: start on the sidewalk → steps → doorway, walking, wall collision, jump,
  joystick, interactions, no invented prices, sound after a gesture, games list → map focus, shop link, stairs to the
  upper floor, RC club and back, back to site, no page errors.
- `tests/e2e/model.mjs`: real rigged GLB through the pipeline; missing GLB fallback.
- `tests/e2e/devices.mjs` (90 checks): 360×740, 390×844, 844×390 landscape, 1024×768 tablet, 1280×720, 1920×1080 —
  no horizontal scroll, every button on screen, touch targets ≥ 40 px, RTL, axe accessibility (no serious/critical
  issues) on selector, menu and info panel.

- Phase 6: unit tests for the mini-game engines and admin data (35 unit tests in total) and `tests/e2e/minigames.mjs`
  (26 checks: both games on desktop, 390×844 and 844×390; mouse / keys / joysticks; pause; results; record; axe on
  the intro; admin data shown in the info panel and list).

- `tests/e2e/preview.mjs` (`pnpm test:preview`): the stand-alone preview on a phone inside a sandboxed frame —
  standards mode, mobile viewport, selector → game → mini-game, no page errors. Added after the preview showed a black
  screen on phones (an env var missing from the preview build; the build now fails if one is left) and broken layout
  (no doctype → quirks mode, where minified class names like `ne` / `Ne` clash).

- Phase 7: 53 unit tests (foot-pool physics, score table, achievements, prize parsing, excavator swing and a full
  round with the controls only); `tests/e2e/minigames.mjs` now 37 checks (adds foot-pool by mouse and touch, a tap
  not kicking, score submit, scores panel + axe). Draw calls with the hall visitors: low 155, medium 223, high 283
  (entrance view, 1280×720).

- Phase 8: `tests/e2e/offline.mjs` (12 checks: manifest link, worker scope and header, save for offline, reload with
  no network → selector, hall, mini-game; RC zone and upper-floor art saved; other site pages untouched) and
  `tests/e2e/weight.mjs` (download weight per step). First visit on a phone, «low»: selector 740 KB (was 903 KB),
  entering the hall 132 KB (was 465 KB); start button at 1 Mbit/s after 2.9 s (was 6.2 s).

- Phase 9: 65 unit tests; `tests/e2e/minigames.mjs` adds 9 two-player checks (two fingers at once in air hockey,
  turn change and winner in foot-pool, no score-table form after a two-player round).

- Phase 10: 75 unit tests (room relay: codes, seats, tokens, limits, offline notice; booking validation, Persian
  dates, club info); `tests/e2e/online.mjs` (21 checks: two separate phones in a foot-pool and an air-hockey room,
  invite link, out-of-turn kick blocked, both phones agree after a kick, winner on both; booking panel with mocked
  site data and request).

- Phase 11: 79 unit tests (events parsing, board order, Tehran-time dates); `tests/e2e/online.mjs` adds 7 events checks
  (notice, board interaction, list, cancelled hidden, sign-up link, news, panel stays open).

- Phase 12: 84 unit tests (adds security guards); `tests/e2e/a11y.mjs` (30 checks: reduced motion from the device
  and the menu, keyboard camera / map, focus trap and return, screen-reader text, text size at 360 px, axe on 9 panels).

Fixes found by these tests: mini-map / jump button accessible names, info panel unreachable button on short screens
(now two columns in landscape), prompt position in landscape, PCFSoft shadow warning, GLB textures blocked by CSP.

## Not possible here — needs real devices
The test environment has no GPU (software rendering, ~3 fps), so real frame rates, heat and touch feel must be
checked on phones: see [`DEVICE_TEST_CHECKLIST.fa.md`](DEVICE_TEST_CHECKLIST.fa.md).
