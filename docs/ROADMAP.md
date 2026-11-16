# ATOM World — development plan

Route: `/atom-world` (client-only, three.js + React Three Fiber, no runtime CDN).

## Phase 1 — playable prototype ✅ (this delivery)
- Character selection (both characters in 3D, drag to rotate, idle animation, «شروع ماجراجویی», choice remembered)
- Controllable character (temporary model): walk / run / jump / turn / interact, procedural animation
- Third-person camera: smooth follow, free orbit (mouse drag / right-half touch), zoom (wheel / pinch), wall collision
- Ground floor from the photos: cladding + branding strip + dark walls, murals, ceiling & lights, pilasters, air hockey ×3,
  lounge, counter, shelves, fridge, kids' corner, stairs (blocked), mezzanine shell, glass façade
- Wall/furniture collisions with step-up (stairs already climbable in code, barrier on until phase 2)
- Mobile: joystick, run / jump / interact / menu buttons, lighter default quality
- Shared interaction system + data-driven info panel (air hockey); no invented prices
- HUD (logo, character, floor, map, menu, back to site), mini-map + big map (marked temporary), Low/Medium/High quality
- Tests: unit (collision, stairs, quality, data) + browser smoke test (desktop & mobile)

## Phase 2 — environment ✅ partly (done with the photos available)
Done:
- Stairs open: real step-by-step climbing (no teleport), stair camera tilt, soft vertical camera follow
- Walkable upper floor (`environments/UpperFloor`, `data/upperFloor.ts`): graffiti walls rectified from the two photos
  (billiard balls, dice, cards, red/black/white), floor-pool field with six orange-lit pockets, two FOOTBALLS cage tables
  with red seats, flip scoreboard, grey sofa, wood-clad column, AC, ceiling + lights, safety net keeps the player on the floor
- Interactions: «⚽ مشاهده زمین فوت‌پول», «🥅 مشاهده میز FOOTBALLS» (no prices)
- 🚜 Construction-machines zone as a stand-alone module (`environments/ConstructionZone`, `data/constructionZone.ts`):
  stone walls, wood side wall, excavator mural (rectified), light/dark soil, ridge with curbs, tyre ring, wooden bridge,
  shovel, RC excavators ×2, trucks, counters + sand bucket; info panel «🚜 معرفی بازی ماشین‌آلات راه‌سازی»;
  reached from the menu, exit door back to the hall. **Not placed in the building** (location unconfirmed):
  set `ZONE_ORIGIN` and add a doorway once confirmed. `MachineInfo.miniGame = "construction-excavator"` is the mini-game hook
- Mini-map per area (ground / upper / zone), HUD floor label, only the current area is drawn

- Street entrance from entrance/exterior-facade-night.jpg: the game starts on the sidewalk; stone façade, four steps up
  to the open doorway (on the right of the shop window), «شهربازی اتم» window lettering, lit «اتم گیم کلاب» sign over
  the slatted building door, white shutters, lantern lamps, wire cage, street; second white sofa inside on the right

Still blocked on information:
- Measured layout of both floors — no floor plan exists (owner, 2026-10-23): sizes stay estimated
- Real position of the construction zone — needs the owner's confirmation
- Original artwork files instead of photo rectifications; texture atlas for props

## Phase 3 — final characters (pipeline ✅, waiting for the GLB files)
Done:
- `GltfCharacter`: height normalisation, facing fix (`forward`), clip cross-fades with fallbacks, one-shot jump/interact,
  walk/run playback speed follows the real ground speed (`clipSpeed`), skinned-mesh culling fix
- Self-hosted Draco (`/atom-world/decoders/draco/`) + Meshopt decoders; CSP allows `'wasm-unsafe-eval'` for them
- Missing/broken GLB → automatic fallback to the temporary model (HEAD check + error boundary)
- Debug override to try any GLB without code changes (`?debug=1&testModel=…`)
- Browser test with a real rigged, animated GLB (`tests/e2e/model.mjs`, three.js Xbot sample as fixture)
- Delivery spec for the 3D artist: `docs/CHARACTER_MODEL_BRIEF.md`
- v1 character models made in-house (owner request, 2026-10-23): closer to the sheets (messy layered hair, big eyes,
  longer arms, cargo pockets & straps, rounded backpack), converted to a real skeleton + skinning, clips baked
  (Idle, Walk, Run, Turn, Jump, Fall, Stairs, Interact), exported to `public/atom-world/models/atom-{boy,girl}.glb`
  by `scripts/export-characters.mjs` (runs the exporter at `/atom-world/model-lab`, a dev-only page with a
  front/side/back turnaround). The game and the selector load these GLBs.
Optional later: a sculpted artist model following `docs/CHARACTER_MODEL_BRIEF.md` replaces the files 1:1

## Phase 4 — interactions ✅
- Info panels for every machine/service from `data/machines.ts` (air hockey, foot-pool, FOOTBALLS, RC club,
  shop counter); panel action links to main-site pages (counter → `/shop`); tariffs stay empty until registered
- Menu: «بازی‌ها و خدمات مجموعه» list (floor, number of machines, info, «نمایش روی نقشه» → big map on that floor with a
  pulsing highlight; RC club → «رفتن به این بخش»), sound on/off + volume (remembered)
- Sound effects synthesised with Web Audio (`systems/AudioManager.ts`, no audio files): footsteps per surface
  (tiles, metal stairs, carpet, sidewalk), jump/land, UI clicks, panel chime, soft hall ambience, air-hockey puck
  clacks that get louder near the tables; audio starts only after a user gesture

## Phase 5 — optimisation & release ✅ (except merging — owner: do not merge yet)
- Download −75 % at the selector (8.1 → 2.0 MB) and −43 % entering the game; Meshopt + WebP GLBs (−86 %), WebP
  textures/photos, deferred RC-club load, loading bar
- Auto quality drop on low fps, pause in background tabs, lost-context recovery, memory released on exit
- Device-matrix + accessibility tests (`tests/e2e/devices.mjs`), fixes from them — see `docs/QA.md`
- Remaining: real-phone checks (`docs/DEVICE_TEST_CHECKLIST.fa.md`), then merging into the main site (`docs/INTEGRATION.md`)

## Phase 6 — mini-games & admin-panel data ✅ (game side; site side planned, not merged)
- Mini-game layer (`src/atom-world/minigames/`): opened from the info panel («🎮 مینی‌گیم …») or the games list;
  intro with how-to (touch / desktop), 3-2-1 countdown, pause (Esc, button, background tab), result card, best
  score kept in the browser. The 3D world stops rendering and the hall ambience stops while a mini-game is open.
  Each game is a separate lazy chunk and draws on a 2D canvas (no second WebGL context on phones).
- 🏒 Air hockey vs the computer (easy / normal / hard), first to 5 goals; mouse, keys or finger; portrait = player at
  the bottom, landscape = player on the right; white table with green / pink LED rails like the club's tables.
- 🚜 RC excavator (side view of the sand area): tracks, cab swing, boom, stick and bucket like a real machine (ISO
  two-joystick layout on phones, keys on desktop); the bucket carves a soil height field, carries a load and pours
  where its mouth faces down; soil in the truck scores, a full truck gives a bonus and is replaced; 2 minutes.
  Models are temporary simplified toys (marked on the intro card).
- Machine info from the site's admin panel: validated JSON contract merged over the built-in data, live-updating UI,
  never invents a tariff — see `docs/ADMIN_MACHINES.md` (site-side steps are a plan; not applied per the owner).
- Tests: engine unit tests (physics, AI, digging, soil conservation, truck delivery), admin data validation, and
  `tests/e2e/minigames.mjs` (both games on desktop + phone portrait / landscape, accessibility, mocked admin data).

## Phase 7 — more games, scores, a livelier hall ✅ (game side; shared scores planned, not merged)
- ⚽ Foot-pool mini-game on the upper floor's field (navy carpet, grey rails, six orange-lit pockets): drag back
  anywhere and let go to kick (a tap does nothing), aiming guide to the first contact, power ring, keyboard option.
  Solo challenge (pocket 8 balls with the fewest kicks); no official rules assumed; ball colours are illustrative.
- The FOOTBALLS cage tables have no mini-game: their rules are not confirmed by the club yet.
- Score tables per mini-game (top 10 on the device, shared through the site when configured) and 9 achievements;
  prize texts only from the club's admin data — `docs/SCORES.md`.
- Hall: decorative visitors (two playing air hockey, one strolling — stops for the player, one or two watching the
  foot-pool), in plain clothes so they never look like the ATOM characters; fewer on lighter settings; one shared
  vertex-coloured material per figure joint (draw calls: low 155, medium 223 at the entrance view).
- Soft halos (one instanced draw call) around lights that exist in the photos: the air-hockey LED strips and the
  foot-pool pockets.
- Excavator mini-game: fixed swing (bucket no longer gets stuck in the soil; the boom lifts by itself before
  turning), more detailed excavator and truck drawings (treads, hydraulic rams, bucket teeth, cab, outlines).

## Phase 8 — faster loading & offline ✅
- The first download no longer contains three.js: the character-selection page, its cards and «شروع ماجراجویی»
  appear first (faces shown until the 3D preview arrives); the 3D world downloads in parallel. On a 1 Mbit/s
  connection the start button shows after 2.9 s instead of 6.2 s.
- Upper-floor wall art loads just after the hall (like the RC club); «low» quality uses half-size wall art
  (`textures/sm/`, `scripts/make-small-textures.py`): entering the hall on «low» downloads 132 KB instead of 465 KB.
- Site icon 84 KB → 8 KB.
- Installable (web app manifest, icons, iOS home-screen tags) and works offline: menu → «ذخیره برای اجرا بدون
  اینترنت» saves every file of the 3D world (≈ 1.3 MB of files + code); afterwards the selector, hall, RC club and
  mini-games open without internet. The saved copy refreshes itself after an update. Service worker scope is
  `/atom-world` only (`public/atom-world/sw.js`, generated by `scripts/build-offline.mjs` before `next build`).

## Phase 9 — two players on one device ✅
- Start card of air hockey and foot-pool: «🤖 با کامپیوتر / 🎯 تک‌نفره» or «👥 دونفره روی یک گوشی».
- Air hockey: the device lies flat between the players; each finger drives the mallet of the half it touched
  (multi-touch, both at once); each player's score is printed on their own end, facing them. Desktop: mouse or
  arrows = player 1 (green), W A S D = player 2 (pink).
- Foot-pool: turns — pocket a ball and kick again; a miss or a dropped white ball passes the turn; more balls wins
  (a tie is possible). The bar shows whose turn it is and the aiming line takes that player's colour.
- Two-player rounds are not entered in the score table or achievements (the points are not one person's).
- Tests: engine unit tests for both modes; e2e with two simultaneous touch pointers and a turn change.

## Phase 10 — online play with friends, opening hours & booking ✅ (game side; site side planned for booking)
- 🌐 «آنلاین با دوست» for air hockey and foot-pool: create a room → 5-digit code / invite link → the friend joins
  on their own phone; the host starts both phones together. Relay in this app (`src/atom-world/server/rooms.ts`,
  `src/app/api/atom-world/rooms/`): Server-Sent Events + POST, in memory, limits and tokens — `docs/ONLINE.md`.
  Air hockey: host-run physics, the friend sees the table turned around. Foot-pool: the kicker simulates, the final
  table is sent so both phones agree. Hidden where there is no server (the stand-alone preview).
- 📅 «ساعت کاری و رزرو»: opening hours, address, call / WhatsApp / Telegram / contact page — only what the club
  entered in the site's contact settings; booking request form when the site endpoint is set (a request, not a
  confirmed booking) — `docs/BOOKING.md`.

## Phase 11 — tournaments & events ✅ (game side; site route planned)
- 📣 Virtual hologram board in the hall (in front of the counter; clearly a game object, not part of the building)
  with up to three tournaments; walking up to it or menu → «📣 تورنومنت‌ها و رویدادها» opens the full list.
- Data in the site's own shape (`getPublicTournaments()` + published news), the site's status/format labels,
  Tehran-time Persian dates, «۳ روز دیگر»; sign-up / bracket / news links go to the site's pages — `docs/EVENTS.md`.
- One notice per visit when a registration is open. Nothing invented: with no data the board says so.

## Phase 12 — review & accessibility ✅
- Security review with four fixes (test hooks limited to `/mock-` paths, per-IP room limits, body size check before
  reading, validation of the friend's messages) — `docs/REVIEW.md`.
- «کاهش حرکت» (follows the device setting), «اندازهٔ متن» (3 sizes), full keyboard play (focus kept in dialogs,
  focus returned on close, camera and map keys), screen-reader announcements; axe on every panel.

## Phase 13 — modular environments and the gaming center ✅
- Environments are modules on one shared core (character, camera, input, collisions, interactions, menus,
  mini-games): `world/types.ts`, `world/registry.ts`, `environments/amusement/`, `environments/construction-zone/`.
- Each environment: own world rectangle, colliders, spawns, doorways (door / stairs / corridor / path / menu,
  optional walk-through), areas and a lazily loaded scene (separate download). Travel keeps the character.
- The menu, the games list, the HUD labels and the map read places from the registry; registry checks in tests,
  including a test-only third environment that plugs in without core changes.
- 🎮 Gaming center (گیم‌نت) built from the owner's 15 photos once they arrived: `environments/gaming-center/`.
  Reached by its real path — the street door under the orange sign, 14 steps down (walk in, walk out). Main hall
  with the counter (purple shelves, prize wheel, fridge, controllers wall), the tournament chalkboard (opens the
  events panel), castle / Paris / portrait-café murals, the closed arch and the train-mural room (the owner removed the
  London room: stations 5–6 stand opposite the counter);
  stations 1 (PS5) and 2–6, 8–13 (PS4) with their wall signs; the stairs come in beside the counter (owner).
  Station 7 is not in any photo and not placed yet. Wall art is rectified from the photos.
  **Approximate layout**: the owner has no floor plan; sizes are estimated from the photos (`layout.ts`).
- Loads on demand (only when walking up to its door), own map plan as data, offline copy included.
- Core additions, all generic: preload near a doorway that leads into an environment, a wider prompt radius for
  walk-through doors, data-driven map plans (`EnvironmentDef.mapPlan`).
- Also: air-hockey friendly-tournament bracket logic (4 / 8 players), UI not wired yet.

## Phase 14 — the manager edits the world ✅
- World editor at `/atom-world/admin` (password on the server) — `docs/ADMIN_WORLD.md`: move / turn / hide / add
  every movable item on each floor's plan (e.g. station 7), machine info and photos, wall-art uploads, sign texts
  and place names, club info and prizes, the last 20 versions.
- Movable furniture and machines are now **items** in every environment (`world/items.ts`); collisions,
  interactions, scenes, map, visitors and halos are generated from them. Wall art and texts are slots
  (`world/slots.ts`). The game applies the published config before building the world, offline copy included.
- Server: file store (`ATOM_WORLD_DATA_DIR`), signed cookie login with rate limit, hashed image uploads.
  After the merge: the site's admin login and database replace both.

## Phase 15 — mini-game of the gaming center ✅
- Owner: there is no London room — the arch is a closed decoration; stations 5 and 6 stand opposite the counter.
- «چالش دستهٔ گیم‌نت» (`minigames/controller/`): at any station's info panel. A symbol appears on the station's TV
  (△ ○ ✕ □, then the D-pad); press the same button on the on-screen controller — white DualSense at the PS5
  station, black DualShock at the PS4 ones — before its time runs out. 45 s, lives, streak multiplier, 3 levels,
  keys I/L/K/J + arrows, 2 achievements («استاد دسته», «انگشت برق‌آسا»).
- The result card introduces the gaming center from live data (layout + machine info, so editor changes show):
  this station, all PS5 / PS4 stations, the tariff (never invented), and the way down from the street.

## Phase 16 — console home & «شهر اتم» ✅
- Every station now opens a console home screen (`minigames/console/ConsoleHome.tsx`, id `gc-console`): blue PS4
  or dark PS5 style, user + station number + clock, game tiles (tap selects, tap again or ✕ / Enter opens, ◀ ▶).
- Inside a console game, «🏠» in the title bar (and «🏠 بازی دیگر» on the result card) returns to the home
  screen, so players switch between games like on a PS4.
- «شهر اتم» (`minigames/city/`, id `gc-city`): an open city in the GTA spirit but without violence —
  walk, get into parked cars or the green ATOM taxi, deliver passengers (every third trip goes to the club),
  collect coins, avoid crashes. Traffic and pedestrians, minimap, 3 levels, touch stick + buttons or
  WASD / arrows, E, Space. Achievements «راننده تاکسی» and «رانندهٔ بی‌خطر».
- «فوتبال اتم» (`minigames/football/`, id `gc-football`): the third console game — a top-down 3-on-3 futsal
  match (keeper + two field players a side, boards, no throw-ins) against the computer, 2 minutes. The user
  steers the field player nearest the ball (white ring); with the ball «شوت» / «پاس», without it «تکل» (dash)
  / «تعویض». Keys: arrows / WASD, Space or K, E or J. 3 levels (computer speed, saves, tackles, aim);
  achievements «قهرمان زمین اتم» (win) and «هت‌تریک» (3 goals). Teams are fictional.
- «شهر اتم» is drawn in 3D (`city/CityScene.tsx`, `city/city3d.ts`; the rules in `engine.ts` are unchanged):
  a chase camera behind the player or the car (pulls in when a building would hide them; lamps and trees in
  between are hidden), buildings with heights, windows and name signs, the club with glowing «ATOM GAME CLUB»
  signs, streets with lanes and zebra crossings, trees and lamps. Cars, people and coins are instanced (a few
  draw calls in all), no real-time shadows (soft blob shadows instead) — light enough for phones. The taxi job
  is a beam of light with the waiting passenger, an arrow over the player points the way, and the round
  mini-map turns with the camera. On foot, up on the stick walks the way the camera looks.

## Phase 17 — merged into the main site ✅
- Owner (2026-10-26): «ادغام کن با سایت اصلی فقط یه دکمه بزار بنویس ورود به دنیای سه بعدی اتم گیم». The world is
  on mrx8384/gamenetsite `main` at `/atom-world` (+ editor `/atom-world/admin`); the site's homepage hero has one new
  button «ورود به دنیای سه‌بعدی اتم گیم». Steps, settings and checks: `docs/INTEGRATION.md`.
- Shared code changes for it: the editor's login is one swappable file (`server/adminAuth.ts`: `isAdmin` +
  `session*` handlers; the session may name a `loginUrl`), the data folder follows the site's `UPLOAD_DIR`, the world
  config route is explicitly request-time, links between site and world are plain `<a>` (full page load).
- Future updates: `scripts/sync-to-site.sh /path/to/gamenetsite`, then `pnpm check && pnpm build` there.

## Phase 18 — achievements, points and discount cards ✅
- Owner (2026-10-27): several achievements per game, one hidden; points that buy discount cards (e.g. 1000 → 10 %);
  the manager edits everything. 26 achievements (`minigames/achievementList.ts`): at least three per game plus one
  hidden («دستاورد مخفی» until earned), two for the whole world; each has default `points`. The tests stay pure: the
  main site checks them again on the server against the round's stats.
- On the main site (logged-in accounts): points per finished round (capped per day) and once per achievement, the
  «⭐ امتیاز و جایزه» tab (balance, the club's cards, «کارت‌های من» with codes), points on the result card
  (`minigames/rewards.ts`, `RewardsPanel.tsx`). The manager's rules and cards, the counter's code check and the online
  checkout live on the site (gamenetsite `docs/GAME_REWARDS.md`). Without the site (`/api/game-rewards` missing) it all
  stays off.

## Phase 19 — the rival walks in; visitors with different builds ✅
- Owner (2026-10-27): when you play a mini-game against the computer, an NPC comes to play with you, the opposite
  ATOM character (boy → girl, girl → boy); and the NPCs should have different body types (heavy, slim, …), also
  out on the street.
- `minigames/OpponentIntro.tsx`: after «شروع بازی» against the computer (games with `opponent: true` in the registry:
  ایرهاکی, فوتبال اتم), the rival walks in from the side, turns to the player and gives a short gesture with
  «👋 {name} آمد با شما بازی کند!» (about 3 s, real-time clock; «رد کردن» skips; still picture for 1.6 s with reduced
  motion). Shown once per opening of the game, not in two-player or online mode. New host phase `opponent` before
  the countdown.
- `buildToonCharacter(look, castShadow, build)`: body builds `average | heavy | slim | tall | short` (torso and leg
  width, belly, height; the head keeps its size). Visitors in the hall use them, and four passers-by on the sidewalk
  (heavy and slim on every graphics level, tall and short from «متوسط»); heavier people walk a little slower. Each
  visitor is named `visitor-<id>` in the scene (for tests).
- The «🌐 آنلاین با دوست» button is always shown in two-player games (it used to be hidden when the room server did
  not answer within 5 s, e.g. in the stand-alone preview or on a slow connection). Without a server it explains why and
  offers «دوباره امتحان»; the check now waits up to 10 s.

## Phase 20 — owner's bug report (2026-10-28) ✅
- **Online rooms and editor saves were refused on the live site** («اتصال برقرار نشد» / «ذخیره انجام نشد»): behind
  ArvanCloud → nginx the app sees `http://127.0.0.1` and `X-Forwarded-Proto: http`, so the same-site check
  (`server/http.ts` `sameOrigin`) rejected the browser's `https://www…` Origin with 403. It now compares host names
  only, against the Host / X-Forwarded-Host headers, the request URL and `APP_URL` (other sites are still refused).
- **Thrown out of the building on the foot-pool field**: a jump there puts the head into the ceiling slab, and the
  collision step "left the box through the nearest face" — out of the hall (reproduced: z −33). Ceilings and floors
  (`slab`) no longer push sideways; a jump stops at the ceiling (`CollisionWorld.ceilingAbove`). Same for the low
  machines room.
- **Safety net**: environments may declare `walkable(x, z)` (hall + sidewalk/road; the machines room). A move that
  would leave it is undone, and a player found outside goes back to the start — no more walking around the
  building and looking inside from the side.
- **Machines room door**: the wooden door at the back of the ground floor (🚜 sign) is a walk-through doorway to the
  machines room; the room's door brings you back in front of it (still also in the menu).
- Tests: `tests/e2e/bounds.mjs` (fails on the old code), unit tests for `sameOrigin`, ceilings, `walkable`, doors.

## Phase 21 — «گریم صورت» (face painting) ✅
- Owner (2026-10-28, screenshot of the kids' carpet): add a face-painting mini-game there. New item `face-paint`
  (white vanity, round mirror with bulbs, paint palette, brush cup, pink stool) on the kids' carpet; the manager can
  move / hide it or add more in the editor. Prompt «🎨 گریم صورت» → info panel → mini-game `face-paint`.
- Game (`minigames/facePaint/`): three children in a row ask for a design on a card (ستاره، قلب، پروانه، گربه،
  رنگین‌کمان، ببر، گل — generic motifs). Paint it on the face with 9 colours, 3 brush sizes, eraser and «از نو»,
  then «✓ تمام شد». The likeness (0–100 %) is the right colour in the right place on a 48×48 grid of the face
  (missing paint, extra paint and wrong colours count against it); points = likeness × 10 + a time bonus from 60 %.
  Easy: faint picture + outline on the face; normal: outline only; hard: nothing. The child reacts (😍 / 😊 / 🙂 / 😕).
- Achievements: «اولین گریم» (40 %), «هنرمند گریم» (85 %), «بچه‌های خوشحال» (all three ≥ 65 %), hidden «استاد
  گریم» (hard, all three ≥ 85 %). The game counts for «جهانگرد اتم» and earns points on the site like the others.
- Tests: `tests/unit/facePaint.test.ts` (designs, likeness, round, achievements), mini-games e2e `ONLY=face`
  (table, brush, «از نو», three faces, result). No rival walks in (the children are customers, not opponents).
- 2026-10-29 (owner, with photos): the face-painting table stands **under the stairs**, in place of the small wooden
  desk (removed, with its collider); mirror against the right wall, the child's stool facing the kids' carpet. The two
  grey poufs moved onto the carpet in front of it.

## Phase 22 — the machines room behind the hall (no door) ✅
- Owner (2026-10-29, screenshot of the back door): «این در هم وردار که به صورت مستقیم بشه رفت داخل بخش ماشین آلات».
  The construction-machines room now stands right behind the hall's back wall (`ZONE_ORIGIN` −1.8 / −17.5: its
  front wall is the hall's back wall) and the door is an open doorway (`BACK_OPENING`, 1.4 × 2.3 m, sign above on both
  sides). No portal or travel: you walk in and out; the environment changes by position.
- `EnvironmentDef.neighbours`: environments joined by an open doorway are drawn together (each is visible from the
  other). The hall's bounds end at the outer face of its back wall; `walkable` lets the doorway through, and a move
  is checked against the walkable area of the environment it ends in.
- Tests: unit (doorway walkable, no zone portals, bounds), `tests/e2e/bounds.mjs` (walk in, HUD, jump, walk out).

## Phase 23 — gaming-center stairs next to station 5 ✅
- Owner (2026-10-29, on the map): move the stair corridor from the street to the bottom right, next to station 5.
  The stairs keep their shape (14 steps, WELCOME paddle, street door, open stair door) but are built in their own
  frame and turned into place (`STAIR_FRAME`, `fromStairFrame` in `gaming-center/layout.ts`): the stair door is now
  in the east wall by station 5 and the corridor runs east, up to the street door. The north wall by the counter is
  closed. Spawns, the street-door portal, area «راه‌پلهٔ گیم‌نت», colliders and the map all follow the frame.
- Tests: unit (area, door next to station 5), gaming-center e2e (down the stairs into the hall by station 5, back out).

## Phase 24 — rewards against cheating ✅
- Owner (2026-11-01): visitors without an account must not be able to abuse the rewards; play each game once.
  `minigames/rewards.ts`: `guestRoundsPerGame` from the site (default 1, set by the manager), counted per game on the
  device; the intro / result card then shows «ورود / ثبت‌نام». Logged-in rounds get a one-time token from the site
  when play begins (`startRound`) and are reported with it; the site times the round and checks the numbers
  (gamenetsite `docs/GAME_REWARDS.md`). Without the site (preview) nothing changes.
- `scripts/sync-to-site.sh` no longer overwrites the site's own `/atom-world` page (it has the site's SEO metadata and
  show/hide switch).
- Tests: `tests/unit/guestRounds.test.ts`, `tests/e2e/rewards-anticheat.mjs` (against the site; LOGIN / PASSWORD).

## Phase 25 — «فوتبال اتم» in 3D ✅
- Owner (2026-11-02): «بازی فوتبال اتم رو کیفیت ببریم بالا تر یعنی بازی از دو بعدی به سه بعدی تبدیل کنیم». The rules
  (`football/engine.ts`, its tests and the achievements) are unchanged; only the picture is new
  (`football/FootballScene.tsx`, `football/football3d.ts`), like Atom City.
- A floodlit futsal court: striped grass with the old lines and «ATOM» in the centre circle, boards with the club's
  adverts (open in front of the goal mouths, where the rules let the ball through), goals with white posts and nets,
  a stand with supporters (not on «کم»), a score screen with the time, floodlight towers.
- The six players are the club's toon figures in football kits (`CharacterLook.kit`: short sleeves, shorts, socks;
  ATOM green / black, rival pink / white, keepers yellow and blue), shirt numbers on the back, colours baked for few
  draw calls (`characters/bakeColors.ts`, shared with the visitors). Animated from the rules' state: run / jog /
  idle, a right-foot kick on every kick, the keeper's stance and the ball held at the chest, arms up after a goal.
- The ball rolls at the carrier's feet and spins with its speed. The user's player has a ring, a direction wedge
  and a green marker; an overlay keeps the messages and a small map.
- Camera: from the side like TV on wide screens (it slides along the touchline and tilts with the ball); on tall
  phone screens from behind ATOM's attack, and the joystick turns with it (up = towards the rival goal).
- Tests: `tests/unit/bodyBuilds.test.ts` (kits), gaming-center e2e (drawn in WebGL, dribble, goal).
- 2026-11-02 (owner, phone screenshots of the stair doorway): the framed Paris painting hung over the new stair door
  (its spot from photo 04, on the dark wall). It now hangs on the wood planks right of the counter, where the old
  stair door was (`PAINTING` in `gaming-center/layout.ts`); the doorway is clear from both sides.

## Phase 26 — «فوتبال نشسته» on the FOOTBALLS table ✅
- Owner (2026-11-15, screenshot of the FOOTBALLS info panel): «برای این هم یه مینی گیم اوکی کن، بازی فوتبال نشسته است».
  The FOOTBALLS tables (upper floor) now open the mini-game `seated-football` (`minigames/seatedFootball/`).
- Seen from above: the red caged lane, you seated at the near end and the rival ATOM character at the far end
  (walks in first, like the other games against the computer). Slide your foot under the ball (mouse / finger /
  ← →) and kick (click / tap / Space); first to 5 goals. A ball that gets past a foot rolls on into that goal; the
  lane is slightly domed so the ball never stops out of reach; every hit in a rally makes the ball a little faster,
  so a match takes about a minute. Three levels (the computer's foot speed, aim and timing).
- Achievements: «اولین برد فوتبال نشسته», «پای سخت‌کوش» (hard), «قفس بسته» (no goal conceded), hidden «پای طلایی».
- Tests: `tests/unit/seatedFootball.test.ts` (matches always end, no stuck ball, missed ball = goal, levels ordered,
  kick), mini-games e2e `ONLY=seated`.
