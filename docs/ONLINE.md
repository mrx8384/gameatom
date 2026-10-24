# Online play with a friend (phase 10)

Two phones play air hockey or foot-pool together. One player creates a room and sends the
5-digit code (or the invite link `/atom-world?room=12345&game=foot-pool`); the friend joins with it.

## How it works

- **Relay** in this app: `src/atom-world/server/rooms.ts` + route handlers under
  `src/app/api/atom-world/rooms/` (create, join, events, send). Messages go down as Server-Sent Events
  and up as small POST batches (every 50 ms at most). Standard web APIs only — no WebSocket server,
  no external service, works behind nginx (`X-Accel-Buffering: no` is sent).
- **Air hockey**: the room creator's phone runs the physics and sends positions 20× a second; the
  friend's phone shows the table turned around (own mallet at the bottom) and sends its finger
  position; its own mallet is drawn at the finger immediately. Expect a little lag on slow internet.
- **Foot-pool**: turn-based — the player whose turn it is kicks and simulates on their own phone and
  streams the balls (15×/s); at the end the exact final table is sent, so both phones always agree.
- Online rounds are not entered in the score tables or achievements.

## Limits and safety

- Rooms live in the server's memory (one Node process, as `next start` runs). Up to 300 rooms, removed
  after 15 idle minutes. Several processes / servers would need a shared store (e.g. Redis) instead.
- Per seat: a random secret token; ≤ 30 messages per request, ≤ 4 KB per message, ≤ 80 messages/s.
- Writes only from same-origin pages. Only a display name (≤ 20 characters) is kept, in memory.
- Not available in the stand-alone preview (no server there); the option is hidden when
  `/api/atom-world/rooms` does not answer.

## Merging into the main site

Copy `src/atom-world/server/` and `src/app/api/atom-world/rooms/`. The routes are plain Route Handlers
(no segment config), so they work with the site's `cacheComponents`. Nginx: keep proxy buffering off
for `/api/atom-world/rooms/*/events` (the header above does this) and allow long-lived responses.
