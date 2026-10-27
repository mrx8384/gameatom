# ATOM World on the main site (mrx8384/gamenetsite)

**Status: merged on 2026-10-26** (site `main`, commit `cf0a0f2`). Owner request: «ادغام کن با سایت اصلی فقط یه دکمه
بزار بنویس ورود به دنیای سه بعدی اتم گیم». The only visible change to the existing site is one outline button in the
homepage hero, «ورود به دنیای سه‌بعدی اتم گیم» → `/atom-world`. The site's own record: `docs/ATOM_WORLD.md` there.

This repo stays the place where the world is developed; the site gets a copy.

## Updating the site

```bash
./scripts/sync-to-site.sh /path/to/gamenetsite     # copies everything except the site's login file
cd /path/to/gamenetsite && pnpm check && pnpm build
```

What it copies: `src/atom-world/` (keeping the site's `server/adminAuth.ts`), `src/app/atom-world/{page,admin/page}.tsx`,
`src/app/api/atom-world/`, `public/atom-world/`, `scripts/build-offline.mjs`, `scripts/sw-template.js`, and
`tests/unit/*.ts` → `tests/unit/atom-world/` (imports one folder deeper; the password-login tests are dropped). Not
copied: the stand-alone preview (`src/preview`), the model lab page, the e2e suites (run them from here with
`BASE_URL=<site>`), asset scripts.

## What was set up on the site (once)

| Where (site) | What | Why |
|---|---|---|
| `src/atom-world/server/adminAuth.ts` | `isAdmin` = the site session's role is `ADMIN`; session GET adds `loginUrl` (`/login?next=/atom-world/admin`); no password POST | the editor uses the site's admin accounts, every editor route checks it on the server |
| `src/components/home/hero.tsx` | the button, a plain `<a href="/atom-world">` | a client-side `<Link>` keeps the homepage's CSP and the WebAssembly decoders are refused |
| `next.config.ts` | CSP for `/atom-world` and `/atom-world/*` only: `'wasm-unsafe-eval'` in script-src, `blob:` in connect-src | self-hosted Draco/Meshopt decoders; textures in the character GLBs (blob URLs). The rest of the site keeps its policy |
| `next.config.ts` | `Cache-Control: no-cache` for `/atom-world/sw.js` and `offline-manifest.json`; `Service-Worker-Allowed: /atom-world` | offline play; the worker controls only the world's page |
| `next.config.ts` turbopack rule | `*.css` Tailwind rule excludes `*.module.css` | with `as: "*.css"` the CSS modules became global CSS and all class names were `undefined` |
| `package.json` | `three@0.186.1`, `@react-three/fiber@9.8.2`, dev `@types/three`; build runs `scripts/build-offline.mjs` before `next build` | 3D rendering; offline file list |
| `eslint.config.mjs` | ignore `public/atom-world/**` | minified third-party decoders, generated worker |
| `vitest.config.mts` | `server-only` → `tests/unit/atom-world/server-only-stub.ts` | unit tests of the world's server modules |
| `scripts/backup.sh` | also archives the editor folder (`atom-world-<stamp>.tar.gz`) | the manager's edits are not in the database |

The editor's data folder on the site: `ATOM_WORLD_DATA_DIR`, else `atom-world` beside `UPLOAD_DIR` (on the server
`/srv/atom/atom-world`) — outside the app folder, so updates keep it. Nothing new is needed in the site's `.env`.

Compatibility notes: the site builds with Cache Components; every world API route is request-time (they read files
or the request; `world` also calls `connection()`), and `/atom-world` is a static shell that loads the game on the
client only. Online rooms live in the app's memory (one process); their event stream sets `X-Accel-Buffering: no`
and pings every 20 s (nginx default read timeout is 60 s).

## Site-only parts the world talks to

- `/api/game-rewards` (status), `/round`, `/redeem` — points and discount cards on site accounts (gamenetsite
  `src/features/game-rewards`, `docs/GAME_REWARDS.md`). Not in this repo: the world sees a 404 here and hides points.
  The sync script does not touch them (`src/app/api/game-rewards` is outside `api/atom-world`).

## Optional site routes (not built yet; off by default)

Each is switched on with an env variable at build time; the world works without them.

- `NEXT_PUBLIC_ATOM_MACHINES_URL=/api/atom-world/machines` — machine info (tariff, description, photos) from the
  site's admin panel (`docs/ADMIN_MACHINES.md`). Without it no price is shown (never invented).
- `NEXT_PUBLIC_ATOM_SCORES_URL=/api/atom-world/scores` — shared score table (`docs/SCORES.md`).
- `NEXT_PUBLIC_ATOM_BOOKING_URL` — booking requests (`docs/BOOKING.md`).
- `NEXT_PUBLIC_ATOM_EVENTS_URL=/api/atom-world/events` — tournaments and news on the in-game board
  (`docs/EVENTS.md`; can reuse the site's `getPublicTournaments()`).
- `NEXT_PUBLIC_ATOM_SITE_URL` — where «بازگشت به سایت» goes (default `/`).

## Verified on the merged site (local production build, 2026-10-26)

Site `pnpm check` (typecheck, lint, 354 unit tests) ✓ · `pnpm build` ✓ · site smoke 84/84 ✓ · this repo's suites
with `BASE_URL` = the site: gaming center 39/39, mini-games 46/46, accessibility 30/30 ✓ · homepage button on desktop
and phone → world with no console errors / CSP violations ✓ · editor: logged out → site login → back in the editor →
save → public config updated; save without login → 401 ✓ · clean-build cost about +6 % peak memory, +11 s.
