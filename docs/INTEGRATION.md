# Merging ATOM World into the main site (mrx8384/gamenetsite)

The module was built in this repo (`mrx8384/gameatom`) with the **same stack** as the main site
(Next.js 16.4 App Router, React 19.3, TypeScript strict, Vazirmatn, RTL, same CSP rules) so it can be
copied without changing existing pages. Nothing in the main site was modified.

## Steps

1. Copy into the site:
   - `src/atom-world/` → `src/atom-world/` (self-contained module; CSS modules only, no Tailwind dependency)
   - `src/app/atom-world/page.tsx` → `src/app/(public)/atom-world/page.tsx` **or** `src/app/atom-world/page.tsx`
     (outside `(public)` is recommended: full-screen page without the site header/footer)
   - `public/atom-world/` → `public/atom-world/`
2. Add dependencies (reason: 3D rendering):
   `pnpm add three@0.186.1 @react-three/fiber@9.8.2 && pnpm add -D @types/three@0.186`
3. Add the entry button on the homepage hero: `integration/gamenetsite-hero-button.patch`
   (`git apply` in the site repo) — adds «🎮 ورود به دنیای سه‌بعدی اتم» next to the two existing buttons,
   using the site's own `<Button variant="outline">`.
4. CSP: add `'wasm-unsafe-eval'` to `script-src` (lets the self-hosted Draco/Meshopt decoders compile WebAssembly; it
   does not allow JS `eval`), and `blob:` to `connect-src` (textures embedded in the character GLBs are decoded from
   in-page blob URLs). `worker-src 'self' blob:` is already allowed. Nothing loads from other origins.
5. `NEXT_PUBLIC_ATOM_SITE_URL` is optional (defaults to `/`).
   `NEXT_PUBLIC_ATOM_MACHINES_URL=/api/atom-world/machines` turns on machine info edited in the admin panel
   (site-side route, action and admin page: `docs/ADMIN_MACHINES.md`).
   `NEXT_PUBLIC_ATOM_SCORES_URL=/api/atom-world/scores` turns on the shared score table (`docs/SCORES.md`).
6. Offline / install (phase 8):
   - run `node scripts/build-offline.mjs` before `next build` (regenerates `public/atom-world/sw.js` and
     `offline-manifest.json`; copy `scripts/build-offline.mjs` and `scripts/sw-template.js`);
   - headers for `/atom-world/sw.js`: `Service-Worker-Allowed: /atom-world` and `Cache-Control: no-cache`
     (and `no-cache` for `/atom-world/offline-manifest.json`) — see `next.config.ts` here;
   - the site's CSP already has `worker-src 'self' blob:` and `manifest-src 'self'`; the site has no worker of its own,
     so nothing conflicts. The worker only answers requests from `/atom-world` pages.
7. Online play (phase 10): copy `src/atom-world/server/` and `src/app/api/atom-world/rooms/` (`docs/ONLINE.md`);
   add `server-only` (the site already has it). Booking: `NEXT_PUBLIC_ATOM_BOOKING_URL` + the site route in
   `docs/BOOKING.md`; the club's contact settings go into the machines JSON as `club`.
8. Events (phase 11): `NEXT_PUBLIC_ATOM_EVENTS_URL=/api/atom-world/events` + the small site route in `docs/EVENTS.md`
   (it reuses the site's existing `getPublicTournaments()`).
9. Optional: copy `tests/unit/*.test.ts` and `tests/e2e/*.mjs`.

`cacheComponents` (site) is compatible: the page is a static server component that loads the game
on the client only (`next/dynamic` with `ssr: false`).
