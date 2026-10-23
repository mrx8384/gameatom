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

Still blocked on information:
- Start in front of the entrance (street, steps, sign, pots) — needs photos of the building from the street
- Measured layout of both floors — needs a floor plan
- Real position of the construction zone — needs the owner's confirmation
- Original artwork files instead of photo rectifications; texture atlas for props

## Phase 3 — final characters
- Import the rigged GLBs (boy, girl), map clips, tune capsule size/speeds, foot IK on stairs (optional)

## Phase 4 — interactions
- Info for every machine/service (from the site's data/API when available), camera focus polish, sounds, menu extras
- Mini-game hook: `MachineInfo.miniGame` (e.g. `construction-excavator`)

## Phase 5 — optimisation & release
- Real-device tests (low/mid Android, iPhone, desktop), GLB compression (Meshopt/Draco, self-hosted decoders), KTX2 textures,
  lazy loading per zone, performance budget (< 150 draw calls on Low), merge into the main site
