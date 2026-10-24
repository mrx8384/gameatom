# Editing machine info from the site's admin panel

Status: **the game side is done** (in this repo). The site side is **planned, not applied**: per the
owner's instruction, nothing is merged into `mrx8384/gamenetsite` yet. This file is the contract and
the step-by-step plan for when the merge is approved.

## What the club can edit

Per machine (air hockey, RC construction machines, foot-pool, FOOTBALLS tables, counter / shop):

| Field | Notes |
| --- | --- |
| `name` | Optional. Up to 80 characters. |
| `description` | Optional. Up to 1500 characters. |
| `price` | Free text (for example «هر دست …»). Empty means **not registered**: the game then says the tariff is not on the site yet. The game never makes a price up. |
| `photos` | Up to 8 `{ src, alt }`. `src` must be a same-site path (`/media/…`) or an `https://` URL. |
| `listed` | `false` hides the machine from the «بازی‌ها و خدمات» list. |

Positions in the 3D hall and mini-games are not editable: they follow the real photos.

The same JSON may also carry `rewards` (prize text per achievement, ≤ 120 characters) — see
`docs/SCORES.md`.

## Contract (GET, JSON)

```json
{
  "version": 1,
  "machines": {
    "air-hockey": { "price": "…", "description": "…", "photos": [{ "src": "/media/ab/cd.webp", "alt": "…" }] },
    "foot-pool": { "listed": false }
  }
}
```

- Machine ids: `air-hockey`, `construction-machines`, `foot-pool`, `footballs-table`, `shop-counter`;
  gaming center: `gc-ps5` (station 1), `gc-ps4` (stations 2–12), `gc-counter`
  (see `src/atom-world/data/machines.ts`). Unknown ids and fields are ignored.
- Everything is validated again in the browser (`src/atom-world/data/remoteMachines.ts`, tests in
  `tests/unit/remoteMachines.test.ts`): wrong version, junk, unsafe photo URLs (`javascript:`,
  `data:`, `//host`, `http:`) are dropped, text is length-limited, and on any network error the
  built-in data stays.
- The game reads the endpoint from `NEXT_PUBLIC_ATOM_MACHINES_URL`. Unset = built-in data only
  (current state). After the merge set it to `/api/atom-world/machines` (same origin, so the site's
  CSP `connect-src 'self'` already allows it).
- Testing without the site: `/atom-world?debug=1&machinesUrl=/some/path.json` (same-site paths only).

## Site side (gamenetsite) — plan

Follows the site's existing patterns: `SiteSetting` key/value JSON (like `site.home`, commerce
settings), zod validation, `assertRole(["ADMIN"])`, audit log, cache tags, Persian admin UI.

1. **Storage** — no migration needed: one `SiteSetting` row, key `atom-world.machines`, value = the
   `machines` object above.
2. **Schema** — `src/features/atom-world/machines-schema.ts`: zod schema with the same limits as the
   table above and the fixed list of machine ids (with Persian labels for the form).
3. **Read** — `src/features/atom-world/machines.ts`: `getAtomMachines()` with `"use cache"`,
   `cacheTag(CACHE_TAGS.settings)`; photos stored as `Media` ids and turned into `mediaUrl(storageKey)`.
4. **Public API** — `src/app/api/atom-world/machines/route.ts`: `GET` returns
   `{ version: 1, machines }`, `Cache-Control: public, max-age=60`. No personal data, read-only.
5. **Save action** — `saveAtomMachines(input)` in `src/features/atom-world/actions.ts`:
   `assertRole(["ADMIN"])` → zod → `siteSetting.upsert` → `audit({ action: "settings.atom_world_updated" })`
   → `updateTag(CACHE_TAGS.settings)`.
6. **Admin page** — `src/app/admin/settings/atom-world/page.tsx` + a tab «دنیای سه‌بعدی اتم» in
   `src/components/admin/settings/settings-tabs.tsx`. One card per machine: name, description,
   tariff (with the hint «خالی بگذارید تا نوشته شود تعرفه ثبت نشده»), photo picker from the media
   library, «نمایش در فهرست» switch. Reuses the form components of `site-settings-form.tsx`.
7. **Tests** — schema unit tests, action authorisation test (non-admin rejected), route returns the
   saved values.
8. **Env** — `NEXT_PUBLIC_ATOM_MACHINES_URL=/api/atom-world/machines` in the site's env example.

Estimated size: ~6 new files, 1 edited file (settings tabs), no database migration.
