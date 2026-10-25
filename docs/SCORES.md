# Score tables, achievements and prizes

Status: **the game side is done**. Scores and achievements are kept on the visitor's device today.
A shared table for everyone needs the site (`mrx8384/gamenetsite`); that part is **planned, not
applied** (the owner asked not to merge yet).

## What the player sees

- After each mini-game round: points, a «ثبت امتیاز» form (name, max 20 characters) and the top 10.
- Menu → «امتیازها و دستاوردها»: top 10 per mini-game and the 9 achievements (earned / how to earn).
- Points:
  - Air hockey: 40 per goal, + 200 × level (easy 1, normal 2, hard 3) for a win, − 20 per goal conceded.
  - RC excavator: 100 per bucket-area of soil delivered + 50 per full truck, in 2 minutes.
  - Foot-pool: 100 per pocketed ball, − 10 per kick, − 50 when the white ball drops, + 200 for a cleared table.

## Shared table — contract (when `NEXT_PUBLIC_ATOM_SCORES_URL` is set)

`GET {url}?game=air-hockey` →

```json
{ "version": 1, "scores": [{ "name": "علی", "score": 860, "detail": "۵ – ۲ (سخت)", "at": 1792790000000 }] }
```

`POST {url}` with

```json
{ "version": 1, "game": "foot-pool", "name": "علی", "score": 680, "detail": "۱۲ ضربه", "stats": { "cleared": true, "kicks": 12, "scratches": 0, "seconds": 140 } }
```

Games: `air-hockey`, `construction-excavator`, `foot-pool`, `gc-controller`, `gc-city`, `gc-football`. The browser cleans names and validates
the reply again (`src/atom-world/minigames/scores.ts`).

**Scores come from the browser and can be faked.** The site must:
- rate-limit per IP (the site already has `RateLimitBucket`), cap name length, filter bad words;
- sanity-check against `stats` (e.g. foot-pool score ≤ 8 × 100 + 200 − 10 × kicks; hockey goals ≤ 5);
- never give a prize on a score alone — see prizes below.

## Prizes for achievements

The club can attach a prize text to an achievement in the admin panel. It travels in the same JSON as
the machine info (`docs/ADMIN_MACHINES.md`):

```json
{ "version": 1, "machines": { … }, "rewards": { "hockey-hard-win": "یک دست ایرهاکی رایگان" } }
```

When set, the result card shows «🎁 … — این صفحه را به پیشخوان مجموعه نشان دهید.» The game invents
no prize; with no `rewards` nothing is shown. Achievements live in the visitor's browser, so a prize
should be confirmed by staff at the counter (for example by watching the player do it, or a one-time
code issued by the site in a later phase).

Achievement ids: `hockey-first-win`, `hockey-hard-win`, `hockey-clean`, `dig-first-truck`,
`dig-three-trucks`, `pool-clear`, `pool-efficient`, `pool-no-scratch`, `explorer`.

## Site side (gamenetsite) — plan

1. Prisma model `AtomScore { id, game, name, score, detail, stats Json, ipHash, createdAt }` + index on
   `(game, score desc)` — one migration.
2. `src/app/api/atom-world/scores/route.ts`: `GET` top 10 (cached 30 s), `POST` with zod validation,
   rate limit, sanity checks, bad-word filter.
3. Admin: «دنیای سه‌بعدی اتم → جدول امتیاز» to hide a row or clear a table; prize texts next to the
   machine info form.
4. Env: `NEXT_PUBLIC_ATOM_SCORES_URL=/api/atom-world/scores`.
