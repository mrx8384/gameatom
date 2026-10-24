# Tournaments and events board (phase 11)

- **In the hall**: a floating hologram board in front of the counter (`EVENTS_BOARD` in
  `data/environment.ts`). It is a *virtual* object of the game — the club has no such board in the
  photos — drawn as a glowing panel with a light beam so it does not read as part of the building.
  It shows up to three tournaments; walking up to it («📣 تورنومنت‌ها و رویدادها») opens the full list.
- **Menu** → «📣 تورنومنت‌ها و رویدادها» opens the same list.
- **Notice**: when a tournament has open registration, a short message appears once per visit.
- Every tournament links to its page on the site (`/tournaments/<slug>`: sign-up, bracket, results);
  news items link to `/news/<slug>`. Sign-up itself stays on the site (it needs the visitor's account).
- Nothing is invented: with no data the board says no tournament has been announced and links to
  the site's `/tournaments` page.

## Contract (GET, `NEXT_PUBLIC_ATOM_EVENTS_URL`)

Same fields as the site's `getPublicTournaments()` (`TournamentCard`) and published news:

```json
{
  "version": 1,
  "tournaments": [
    { "slug": "fc-cup", "name": "جام FC", "game": "EA FC 25", "platform": "PS5", "format": "SINGLE_ELIMINATION",
      "status": "REGISTRATION", "startsAt": "2026-11-01T15:00:00.000Z", "participantCount": 6, "maxParticipants": 16,
      "organizerName": "آتم گیم کلاب", "prize": "…" }
  ],
  "news": [{ "slug": "…", "title": "…", "excerpt": "…", "publishedAt": "…" }]
}
```

Statuses shown: `REGISTRATION` (first), `IN_PROGRESS`, `COMPLETED` within 30 days; `CANCELLED` and
drafts never. Labels are the site's own (`STATUS_LABELS`, `FORMAT_LABELS`). Times are shown in
Tehran time with the Persian calendar. Validated in the browser (`parseEvents`).

## Site side — plan (not applied)

`src/app/api/atom-world/events/route.ts`: `GET` → `{ version: 1, tournaments: await getPublicTournaments(), news }`
(news: the latest 5 published `NewsPost` rows: slug, title, excerpt, publishedAt), `Cache-Control: public, max-age=60`.
Both queries already exist and are cached in the site (`cacheTag(CACHE_TAGS.tournaments)`).
