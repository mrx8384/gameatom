# Phase 12 — code & security review, accessibility

## Security review (all game code, phases 1–11)

Checked: no `dangerouslySetInnerHTML`, `innerHTML` or `eval` anywhere; all text from the site, the
online friend or the visitor is rendered as React text or drawn on canvas; outside links are `https:`
only and open with `rel="noopener noreferrer"`; site links are built from validated slugs.

| # | Finding | Risk | Fix |
|---|---|---|---|
| 1 | Test hooks (`?debug=1&machinesUrl=…`, `eventsUrl`, `bookingUrl`) accepted any same-site path. After the merge a crafted link could load an uploaded file (`/media/…`) and show fake tariffs, a fake phone number in the booking panel, fake events — or send a booking request elsewhere. | High (phishing after merge) | Only `/mock-…/…` paths are accepted (`isTestPath`), nothing else. |
| 2 | Room create / join had no per-visitor limit: the 300-room pool could be filled, codes could be guessed quickly. | Medium | Per-IP limits: 10 rooms and 20 joins a minute (`allow()`); a clear message for the visitor. |
| 3 | Request bodies were read fully before the size check. | Low | `Content-Length` checked first (64 KB). |
| 4 | Messages from the friend's phone were used without checks; a malformed foot-pool message could throw. | Low (crash of the round) | `validBalls`, `validEnd`, `validSnapshot`: finite numbers, right lengths; anything else is ignored. |

Kept as is (by design): room tokens travel in the events URL (needed by `EventSource`; short-lived, per
room); scores, achievements and a friend's results come from the browser and can be faked — prizes are
only confirmed by staff (`docs/SCORES.md`); a 5-digit code can still be guessed with patience — the host
sees the friend's name before pressing «شروع».

Unit tests: `tests/unit/security.test.ts`.

## World editor (phase 14)

- Writes need the manager login (constant-time password check, HMAC-signed HttpOnly SameSite=Strict cookie,
  5 login tries a minute per address) **and** the same origin; reads of the config are public by design.
- Every config is validated on save and again on load (`world/config.ts`): ids, positions inside the
  environment, clamped numbers, text limits, image sources (built-in paths or this server's hashed uploads).
- Uploads: type from the first bytes (PNG / JPEG / WebP only), ≤ 4 MB, stored by content hash, served with
  `nosniff` and `default-src 'none'`. Version restore and media names are pattern-checked (no path traversal).
- The offline worker no longer caches pages under `/atom-world/…` other than the world itself (the editor page
  is never served stale).

## Accessibility

- **«کاهش حرکت»** (menu → دسترس‌پذیری): follows the device's «reduce motion» setting by default; turns off
  the camera tilt on the stairs, the camera swoop towards a machine, bobbing / spinning markers, the
  hologram flicker and all CSS animations and transitions (the loading spinner stays).
- **«اندازهٔ متن»**: normal / large (115 %) / extra large (130 %); remembered; no sideways scrolling at 360 px.
- **Keyboard only**: every dialog takes focus when it opens, Tab / Shift+Tab stay inside, Esc closes and
  focus returns to what opened it. New keys: `,` `.` turn the camera, `-` `=` zoom, `M` big map
  (also listed in the controls guide).
- **Screen readers**: a polite live region says what machine is near («… نزدیک شماست؛ کلید E») and which
  floor the player is on.
- axe (no serious / critical issues) on: selector (also with the largest text), menu, games list, scores,
  events, opening hours & booking, big map, info panel, mini-game intro — `tests/e2e/a11y.mjs` (30 checks).
