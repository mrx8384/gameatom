# ATOM World — ATOM GAME CLUB 3D experience

Playable third-person 3D walk-through of the real ATOM GAME CLUB, at **`/atom-world`**.
Built as a stand-alone module with the same stack as the main site (`mrx8384/gamenetsite`) so it can be
merged without touching existing pages — see [`docs/INTEGRATION.md`](docs/INTEGRATION.md).

- Stack: Next.js 16.4, React 19.3, three.js 0.186 + React Three Fiber 9, TypeScript, CSS modules. No runtime CDN.
- Persian, right-to-left UI; ATOM colours (black, neon green, pink, white).
- Status: **phase 1 (playable prototype)**. Characters and several props are **temporary models**;
  the hall layout is **estimated from photos**. Details: [`docs/ASSETS.md`](docs/ASSETS.md), plan: [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Run

```bash
pnpm install
pnpm dev            # http://localhost:3000  → «🎮 ورود به دنیای سه‌بعدی اتم»
pnpm check          # typecheck + lint + unit tests
pnpm build && pnpm start
BASE_URL=http://localhost:3000 pnpm test:e2e          # desktop smoke test (Chromium)
MOBILE=1 BASE_URL=http://localhost:3000 pnpm test:e2e # mobile / touch
```

`/` is only a stand-in for the main site's homepage (with the entry button).

Online preview (no server): `node scripts/build-preview.mjs` → `dist/preview/` (one page with the game inline,
models embedded, textures/photos beside it; links to the main site are disabled there).

Character models: `pnpm dev`, then `BASE_URL=http://localhost:3000 node scripts/export-characters.mjs` rebuilds
`public/atom-world/models/atom-{boy,girl}.glb`; `/atom-world/model-lab` (dev only) shows a front/side/back turnaround.

## Controls

| | Desktop | Mobile |
|---|---|---|
| Move | W A S D / arrows | joystick (left side) |
| Run | Shift | «دویدن» |
| Jump | Space | «پرش» |
| Interact | E | «تعامل» |
| Camera | mouse drag, wheel = zoom | drag on the right side, pinch = zoom |
| Menu | Esc | «منو» |

## Code map (`src/atom-world/`)

```
AtomWorldApp.tsx        selection → game session, keyboard, WebGL check
components/             CharacterSelector, GameCanvas, GameHUD, InteractionPanel, MobileControls, MiniMap, GameMenu
characters/             CharacterController, CharacterModel (+ GltfCharacter for final GLBs), Boy/GirlCharacter,
                        buildToonCharacter (TEMPORARY model), CharacterAnimations (procedural poses)
environments/           GroundFloor, Staircase, Entrance, props/ (AirHockeyTable, Furniture)
interactions/           InteractionSystem (nearest machine → UI), InteractiveMachine (marker)
systems/                CameraController, CollisionSystem, AssetLoader, QualityManager, StaticBatch, textures, input, runtime
data/                   machines.ts (info panel data, no invented prices), environment.ts (layout + colliders), characters.ts
```
