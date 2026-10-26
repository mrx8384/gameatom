# World editor — the manager changes the 3D world (`/atom-world/admin`)

The club's manager edits ATOM World without code. Everything is saved as one **world config** that
the game loads before it builds the world (`src/atom-world/world/config.ts`).

## What can be changed

| Tab | What |
|---|---|
| 🧭 چیدمان (layout) | Every movable item on every floor's plan: **drag** to move (5 cm steps), turn (15° / 90°), hide / show, back to its place in the photos. **Add** new items: air-hockey tables, FOOTBALLS tables, sofas, armchairs, tables, plants (hall), stations, sofas, armchairs, plants (gaming center). A new station gets the first free number (today **7**). Warns when an item overlaps a wall or another item. |
| 🎮 بازی‌ها و خدمات | Per machine / service: name, emoji, prompt, description, tariff (empty = «not registered», never invented), shown in the list or not, photos (upload / remove). |
| 🖼 نقاشی‌ها | Every wall painting and printed panel (19 slots: hall, upper floor, RC zone, gaming center, street door view): upload a replacement or go back to the photo. |
| 🔤 نوشته‌ها | Lettering in the world (window lettering, building sign, chalkboard, WELCOME paddle) and place names (HUD, map, menu). |
| ☎️ مجموعه و جوایز | Opening hours, phone, WhatsApp, Telegram, address, map link; prize text of each achievement. |
| 🕘 نسخه‌ها | The last 20 saved versions; restore one with a tap. |

Fixed (part of the building, not in the editor): walls, stairs, counters and shelves fixed to walls,
the foot-pool field, the RC sand pit. Changing those means changing the building model (code).

How it works in the game:
- Movable things are **items** (`world/items.ts`: kind, place, turn). Collisions, interaction points,
  3D scenes (`world/ItemsLayer.tsx`), the mini-map, visitors and light halos are generated from the
  item list, so a moved table is solid, interactive and on the map at its new place.
- Wall art and texts are **slots** (`world/slots.ts`); scenes load textures through `resolveArt`.
- Machine / club / prize changes are merged over the site's data (`data/remoteMachines.ts`; the
  editor wins).
- The game keeps the last good config on the device, so it looks the same offline; uploaded images
  are cached by the offline worker once seen.

## Switching it on (server)

| Variable | |
|---|---|
| `ATOM_WORLD_ADMIN_PASSWORD` | Manager password, **at least 10 characters**. Unset = the editor says it is switched off. |
| `ATOM_WORLD_ADMIN_SECRET` | Optional cookie-signing key (default: derived from the password — changing the password signs everybody out). |
| `ATOM_WORLD_DATA_DIR` | Where the config, versions and uploads are kept. Default `.data/atom-world` in the project (git-ignored). **Must survive deploys** — use a persistent volume. |
| `NEXT_PUBLIC_ATOM_WORLD_URL` | Where the game reads the config. Default `/api/atom-world/world`. |
| `NEXT_PUBLIC_ATOM_WORLD_ADMIN` | `server` (default), `local` (stand-alone preview: saved on the device), `off`. |

## API

| Route | |
|---|---|
| `GET /api/atom-world/world` | Public config (validated), `cache-control: no-cache`. |
| `GET/POST/DELETE /api/atom-world/admin/session` | State / login `{password}` (5 tries a minute per address) / logout. |
| `PUT /api/atom-world/admin/world` | Save (login + same origin, ≤ 400 KB). Validated again, stamped, previous kept as a version. |
| `GET/POST /api/atom-world/admin/versions` | List / restore `{id}`. |
| `POST /api/atom-world/admin/upload` | Image bytes (PNG / JPEG / WebP by their first bytes, ≤ 4 MB; the editor shrinks photos to 2048 px WebP first) → `{url}`. |
| `GET /api/atom-world/media/<sha256>.<ext>` | Uploaded image, immutable, `nosniff`, `default-src 'none'`. |

## Safety

- Login: one password, constant-time check, HMAC-signed HttpOnly `SameSite=Strict` cookie (12 h,
  `Secure` on https), rate-limited; every write also needs the same origin.
- Every saved and every downloaded config goes through `parseWorldConfig`: unknown ids dropped,
  positions must be inside their environment, numbers and lengths clamped, texts stripped of control
  characters and length-limited, images only built-in paths or this server's uploads (`data:` images
  only in the device-only preview), machine data through the same parser as the site's data.
- Uploads are stored under their content hash; the file type is sniffed, never taken from the
  request; anything else (SVG, HTML) is refused.

## Preview (no server)

`dist/preview` has no server: open the preview with `#admin` at the end of its address. Changes are
saved **on that device only** (localStorage, images as small data URLs) and shown in the world on
that device — enough to try the editor; publishing for everybody needs the server.

## On the main site (merged 2026-10-26)

On gamenetsite the editor uses the site's own ADMIN accounts: its `server/adminAuth.ts` (the only
file that differs) checks the site session, and the session route returns `loginUrl`, so the editor
shows «ورود با حساب مدیر سایت» instead of the password form (and no «خروج»). The data folder there is
`atom-world` beside the site's `UPLOAD_DIR` (backed up by the site's `scripts/backup.sh`). The config
format is the same in both places. Details: `docs/INTEGRATION.md`.

Tests: `tests/unit/worldConfig.test.ts`, `adminServer.test.ts`, `adminDraft.test.ts`;
`tests/e2e/admin.mjs` (desktop and `MOBILE=1`).
