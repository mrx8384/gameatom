# ATOM World — reference files & 3D asset inventory

Everything here is served from this origin (`/public/atom-world`), no CDN.

## 1. Reference photos in the project

| Path (under `public/atom-world/references/`) | Shows | Used for |
|---|---|---|
| `characters/boy/boy-character-sheet.png` | Official boy character sheet (front/side/back, expressions, details) | Colours & features of the temporary boy model; selector card |
| `characters/girl/girl-character-sheet.png` | Official girl character sheet | Colours & features of the temporary girl model; selector card |
| `entrance/exterior-facade-night.jpg` | Building from the street at night: stone façade, glass shop window with «شهربازی اتم», open doorway + 4 steps, shutters, lit «...گیم کلاب» sign, slatted building door, lanterns | Façade, steps, street, start point |
| `entrance/entrance-glass-white-sofas.jpg` | Glass door from inside, white & gold sofas, lamppost-man and Batman/Joker murals | Lounge, façade, mural textures |
| `ground-floor/hall-overview.jpg` | Whole ground-floor hall towards the back: Joker, air hockey, mezzanine with net, stairs, ATOM counter | Overall layout, counter, mezzanine, info-panel photo |
| `ground-floor/air-hockey-left-wall.jpg` | Air-hockey row along the painted left wall, glass façade | Air-hockey model, side graphics texture, woman-lamp mural, info-panel photo |
| `ground-floor/staircase.jpg` | Black open-riser stairs, rods & handrail, cladding + ATOM strip, kids' carpet, desk under the stairs | Staircase, kids' corner |
| `upper-floor/foot-pool-field-and-mural.jpg` | Upper floor: big floor-pool field with orange-lit pockets, billiard/dice/cards mural | Phase 2 |
| `upper-floor/footballs-tables-gray-sofa.jpg` | Upper floor: two "FOOTBALLS" cage tables with red seats & scoreboard, grey sofa | Phase 2 |
| `construction-zone/construction-zone.jpg` | Construction-machines sand pit, excavator mural, RC excavators & trucks | Phase 2 (location in the building still unknown) |

The sign is only partly visible in the photo («...یم کلاب»); it is rendered as «اتم گیم کلاب». No floor plan exists.

## 2. Textures derived from the photos (TEMPORARY)

Rectified with `scripts/extract-textures.sh` (perspective correction of a quad in the photo). They keep
the real artwork, position and colours, but have photo noise, reflections and limited resolution.
**Replace with the original print/artwork files** when the club can provide them.

| `public/atom-world/textures/` | From |
|---|---|
| `mural-lamppost-man.jpg` | entrance-glass-white-sofas.jpg |
| `mural-batman-joker.jpg` | entrance-glass-white-sofas.jpg |
| `mural-woman-lamp.jpg` | air-hockey-left-wall.jpg |
| `air-hockey-side-panel.jpg` | air-hockey-left-wall.jpg |
| `mural-upper-back.jpg` | foot-pool-field-and-mural.jpg (foreshortened; shown stretched 1.5× vertically) |
| `mural-upper-dice.jpg`, `mural-upper-cards.jpg` | footballs-tables-gray-sofa.jpg (also reused on side walls that have no photo) |
| `mural-excavator.jpg` | construction-zone.jpg |

Gaming center (`scripts/make-gaming-center-textures.sh` → `public/atom-world/envs/gaming-center/`, from
`references/gaming-center/`): `mural-castle` (04), `mural-london` (06), `mural-paris` (07), `wall-portraits` (08),
`mural-train` (02), `counter-shelves` and `controllers-wall` (03), `stone-wall` (11), `painting-paris` (06),
`poster-deer` (07), `street-door-view` (14, the view through the street door). Murals are cropped above the
furniture, which is modelled. Drawn in code (`environments/gaming-center/textures.ts`): station number signs,
the «برگزاری تورنومنت» chalkboard, the coffee-cup logo, the WELCOME paddle, white wall panels.

Drawn in code (`src/atom-world/systems/textures.ts`): floor tiles, ceiling panels, marble-look
cladding, wood panelling, **ATOM GAME CLUB branding strip (re-drawing — replace with the print file)**,
counter "ATOM" lettering, clock, kids' carpet (generic pattern — the real one has licensed cartoon
characters, which we do not copy), safety net. The round badge uses the official `/brand/atom-logo-256.png`.

## 3. What is a temporary model right now

| Item | Status |
|---|---|
| Boy & girl characters | **v1 rigged GLBs** `public/atom-world/models/atom-{boy,girl}.glb` (22 bones, skinned, 8 baked clips, ~1 MB each), built from the sheets by the ATOM character builder (stylised primitives, not sculpted). An artist-made GLB can replace them 1:1 (`CHARACTER_MODEL_BRIEF.md`). Fallback if the file is missing: the same character built in code. |
| Air-hockey tables (×3) | Primitive model after the photos + rectified side graphic. Count/position estimated. |
| Lounge (white & gold sofas, round table) | Primitive model after the photo. |
| Counter, toy shelves, fridge, folding table, plants | Primitive models, positions estimated. |
| Staircase | Built after the photo with real step colliders; open since phase 2. |
| Upper floor | Built from 2 photos. Field, FOOTBALLS tables, sofa, column are primitive models; side-wall graffiti placement is approximate (reuses the photographed sections). |
| Construction zone | Primitive models of the toys and the pit; room size estimated; separate module (location unknown). |
| Gaming center | Built from 15 photos: grey tufted sofas, metal armchairs, TVs on cabinets, counter, fridge, column are primitive models; **layout and sizes estimated** (`environments/gaming-center/layout.ts`), map marked «طرح موقت». |
| Hall dimensions & layout | **Estimated from photos** (`src/atom-world/data/environment.ts`), mini-map marked «طرح موقت». |

## 4. 3D files still needed (full spec for the artist: [`CHARACTER_MODEL_BRIEF.md`](CHARACTER_MODEL_BRIEF.md))

Format: **GLB** (glTF 2.0 binary), Y-up, metres, model facing +Z, ≤ ~25k triangles per character,
≤ 2048² textures (1024² preferred for mobile). Draco/Meshopt compression is fine (decoders will be self-hosted).

| File (put in `public/atom-world/models/`) | Needs |
|---|---|
| `atom-boy.glb` | Rigged (humanoid skeleton), skinned, clips: `Idle`, `Walk`, `Run`, `Turn`, `Jump`, `Fall`, `Stairs` (up/down), `Interact` |
| `atom-girl.glb` | Same rig and clip names as the boy |
| `air-hockey.glb` | Optional: detailed table (the current one is primitive) |
| `baroque-sofa.glb`, `baroque-armchair.glb` | Optional: white & gold sofas |
| `basketball-machine.glb` / `footballs-table.glb` | Upper floor machines (phase 2) |
| `excavator-rc.glb`, `dump-truck-rc.glb` | Construction zone (phase 2) |

Then set `model` in `src/atom-world/data/characters.ts`:

```ts
model: { url: "/atom-world/models/atom-boy.glb", height: 1.55, clips: { idle: "Idle", walk: "Walk", run: "Run", turn: "Turn", jump: "Jump", fall: "Fall", stairs: "Stairs", interact: "Interact" } }
```

## 5. Information still needed for an accurate rebuild

1. Floor plan: none exists (owner) — measurements of a few key lengths (hall width/length, ceiling) would still help.
2. ~~Street photos~~ — received (`entrance/exterior-facade-night.jpg`).
3. **Where the construction-machines zone (RC club) is** in the building (the back of the ground floor under the
   mezzanine shows an excavator logo on a wood wall in `hall-overview.jpg`, but this is not confirmed — not placed).
4. **Upper floor**: wide photos of every wall and of the stair landing; the photos show "FOOTBALLS" cage tables,
   not basketball machines — if basketball machines exist, a photo of them is needed. Name/rules of the floor-pool
   game and of the FOOTBALLS tables as the club calls them.
5. **Construction zone**: room size, and what is outside the frame of the photo (walls left/front, entrance to it).
6. The **number of air-hockey tables** (3 are visible across the photos) and their exact spots.
7. Original **artwork files**: murals, ATOM branding strip, air-hockey graphics.
8. **Tariffs / descriptions** of each game as registered on the site (none are shown until then).
9. **Gaming center**: the number of the train room's station (probably 7), and where the stair door opens into
   the hall. A few measurements (hall length/width) would make it exact.
