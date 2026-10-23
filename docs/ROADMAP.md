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

## Phase 2 — environment (needs: floor plan, street photos, upper-floor photos, zone location)
- Start in front of the entrance (street, steps, sign, pots); walk up the steps and in
- Measured ground-floor layout; remove the stair barrier (`Box.tag = "barrier"`), walkable mezzanine
- Upper floor: floor-pool field with lit pockets, billiard/dice/cards murals, cage tables / basketball machines, grey sofas
- Construction-machines zone as a separate connectable module (`environments/ConstructionZone`), placed once confirmed
- Original artwork textures instead of photo rectifications; texture atlas for props

## Phase 3 — final characters
- Import the rigged GLBs (boy, girl), map clips, tune capsule size/speeds, foot IK on stairs (optional)

## Phase 4 — interactions
- Info for every machine/service (from the site's data/API when available), camera focus polish, sounds, menu extras
- Mini-game hook: `MachineInfo.miniGame` (e.g. `construction-excavator`)

## Phase 5 — optimisation & release
- Real-device tests (low/mid Android, iPhone, desktop), GLB compression (Meshopt/Draco, self-hosted decoders), KTX2 textures,
  lazy loading per zone, performance budget (< 150 draw calls on Low), merge into the main site
