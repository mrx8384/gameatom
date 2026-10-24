# Environments — modular architecture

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
  gaming-center/      🎮 the basement gaming center (گیم‌نت)                      (load: on-demand)
```

## What an environment declares (`world/types.ts → EnvironmentDef`)

- `bounds` — its own rectangle of world space (environments never overlap; checked by tests)
- `colliders()`, `interactables`, `spawns` (named entry points, `default` required)
- `levels` (floor heights) and `items` — the movable furniture / machines (`world/items.ts`), which the
  manager can move, turn, hide or add in the world editor (`docs/ADMIN_WORLD.md`); their colliders and
  interaction points are generated, so `colliders()` / `interactables` hold only the fixed building
- `portals` — doors / stairs / corridors / paths to other environments:
  - `door` / `stairs`: interact (E) or walk through (`walkThrough: true`) → `travelTo` the target spawn;
    `promptRadius` shows the prompt before the player reaches a walk-through door
  - `corridor` / `path`: the two environments' geometry meet; the player just walks on, the next
    scene is loaded in time by `preloadDistance`
  - `menu`: no real connection known yet (the RC club today)
- `areaAt` + `areaLabels` (HUD floor label, map), `surfaceAt` (footsteps)
- `scene` — a lazy import: **each environment's models and textures are a separate download**,
  fetched only when needed (`load`: `initial` / `after-initial` / `on-demand` + `preloadDistance`, measured to
  the environment's rectangle **or** to any doorway of another environment that leads into it)
- `mapPlan` — its mini-map as data (rectangles and labels in world coordinates)
- `menuTravel` (optional) — appears in the menu by itself
- `assets` — its files; new environments keep theirs under `public/atom-world/envs/<id>/`
  (included in the offline copy automatically by `scripts/build-offline.mjs`)

Travelling only moves the player (`systems/runtime.ts → travelTo`): the selected character, its
animation, scores, settings and open session stay the same. Tests: `tests/unit/environments.test.ts`
(registry checks, travel, and a test-only third environment that plugs in without core changes).

## The gaming center (`environments/gaming-center/`)

Built from the owner's 15 photos (`public/atom-world/references/gaming-center/README.md`) and answers:
station 1 is a PS5, stations 2–13 are PS4 (13 is in the train-mural room, which belongs to the gaming center),
coming down the stairs the counter is on your right. There is no floor
plan, so **the layout is approximate** — the order of walls, murals, doors and station signs follows the
photos; sizes are estimated.

- `layout.ts` — every number (rooms, doors, stairs, counter, stations, seats). Change it to correct the layout;
  scene, colliders, interactions and map follow.
- `index.ts` — the `EnvironmentDef`: walls, colliders, interactables (`gc-station-N`, `gc-counter`,
  `gc-chalkboard`), spawns `default` (inside the stair door) and `from-street` (top of the stairs), the
  `gc-street-exit` doorway, areas `gc-hall` / `gc-london` / `gc-train` / `gc-stairs`, map plan.
- `Scene.tsx`, `props.tsx`, `textures.ts` — the 3D scene (batched), furniture, drawn small items.
- Wall art: `scripts/make-gaming-center-textures.sh` rectifies the murals from the photos into
  `public/atom-world/envs/gaming-center/` (and resized info-panel photos into `photos/`).
- The real path: `gc-street-door` on the amusement sidewalk (the open door under the orange sign, `STAIR_DOOR` in
  `data/exterior.ts`) → 14 steps down → the stair door in the counter's wall (counter on the right) → the hall; walking back into the street door returns to the sidewalk.
- Machines `gc-ps5`, `gc-ps4`, `gc-counter` (tariffs only from the admin panel), `gc-tournament-board` (the
  «برگزاری تورنومنت» chalkboard opens the events panel).
- Not seen in the photos, so not drawn: number signs for stations 1 and 13, and **station 7** (13 systems in all,
  but no 7 in any photo — not placed until its spot is known).
- Tests: `tests/unit/environments.test.ts`, `tests/e2e/gaming-center.mjs` (the whole walk, on demand loading).

## Adding another environment — checklist

1. `src/atom-world/environments/<id>/` with `index.ts` (`EnvironmentDef`) and `Scene.tsx` (default export,
   `EnvSceneProps`); its files under `public/atom-world/envs/<id>/` (in the offline copy automatically).
2. Its own `bounds` (not overlapping), spawns, colliders, interactables, a `mapPlan`.
3. A real connection: a `door` / `stairs` / `corridor` / `path` portal in both environments (or `menuTravel`
   until the doorway is known).
4. One line in `ENVIRONMENTS` (`world/registry.ts`), machines in `data/machines.ts`.
5. `pnpm test` — the registry checks catch overlapping bounds, missing spawns, bad portal targets.
