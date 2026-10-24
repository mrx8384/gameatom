# Environments — modular architecture (and how to add the gaming center)

ATOM World is a set of **environment modules** on one shared core.

```
core (shared by every environment, never changes when one is added)
  characters/   CharacterController, models, animations      → one selected character everywhere
  systems/      CameraController, CollisionSystem, input, audio, runtime (travelTo), offline
  interactions/ InteractionSystem, markers                    → info panels, prompts, mini-games
  components/   HUD, menu, map, panels                        → read places from the registry
  world/        types.ts (EnvironmentDef, PortalDef), registry.ts (ENVIRONMENTS, checks)

environments (one folder each)
  amusement/          🎡 the hall: street & entrance, ground floor, upper floor   (load: initial)
  construction-zone/  🚜 the RC club                                             (load: after-initial)
  gaming-center/      🎮 NOT CREATED YET — waits for the real plan (see below)
```

## What an environment declares (`world/types.ts → EnvironmentDef`)

- `bounds` — its own rectangle of world space (environments never overlap; checked by tests)
- `colliders()`, `interactables`, `spawns` (named entry points, `default` required)
- `portals` — doors / stairs / corridors / paths to other environments:
  - `door` / `stairs`: interact (E) or walk through (`walkThrough: true`) → `travelTo` the target spawn
  - `corridor` / `path`: the two environments' geometry meet; the player just walks on, the next
    scene is loaded in time by `preloadDistance`
  - `menu`: no real connection known yet (the RC club today)
- `areaAt` + `areaLabels` (HUD floor label, map), `surfaceAt` (footsteps)
- `scene` — a lazy import: **each environment's models and textures are a separate download**,
  fetched only when needed (`load`: `initial` / `after-initial` / `on-demand` + `preloadDistance`)
- `menuTravel` (optional) — appears in the menu by itself
- `assets` — its files; new environments keep theirs under `public/atom-world/envs/<id>/`
  (included in the offline copy automatically by `scripts/build-offline.mjs`)

Travelling only moves the player (`systems/runtime.ts → travelTo`): the selected character, its
animation, scores, settings and open session stay the same. Tests: `tests/unit/environments.test.ts`
(registry checks, travel, and a test-only third environment that plugs in without core changes).

## Adding the gaming center later — checklist

Only after the real plan / measurements are in (`public/atom-world/references/gaming-center/README.md`).

1. `src/atom-world/environments/gaming-center/data.ts` — measured room, stations 1–12, counter,
   murals (positions from the plan, nothing guessed).
2. `…/gaming-center/Scene.tsx` (default export, `EnvSceneProps`) and `…/gaming-center/index.ts`
   (`EnvironmentDef` with bounds e.g. x 70…110, its spawns `default` and `from-street`).
3. Wall art: rectify the murals from the photos (`scripts/rectify-reference.py`) into
   `public/atom-world/envs/gaming-center/`.
4. The real connection: in the photos the gaming center is reached from the **street door right of
   the hall's glass front** (`BUILDING_DOOR` in `data/exterior.ts`, under the orange sign) and
   **stairs down**. So: a `stairs` portal on the amusement sidewalk at the door → `gaming-center:from-street`,
   and back. If the stair hall is modelled too, it can be a `corridor` instead.
5. Add `gamingCenter` to `ENVIRONMENTS` in `world/registry.ts` (one line), machines in
   `data/machines.ts` (tariffs only from the admin panel), a map plan in `components/MiniMap.tsx`.
6. `pnpm test` — the registry checks catch overlapping bounds, missing spawns, bad portal targets.
