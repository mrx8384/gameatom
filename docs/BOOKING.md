# Opening hours and booking (phase 10)

Menu → «📅 ساعت کاری و رزرو», or «📅 رزرو و ساعت کاری» in a game's info panel.

## What is shown — only what the club entered

The site already has these fields in its admin panel (تنظیمات → تماس و شبکه‌های اجتماعی): phone, mobile,
WhatsApp, Telegram, opening hours (free text), address, map link. They travel to the game in the same
JSON as the machine info (`docs/ADMIN_MACHINES.md`):

```json
{ "version": 1, "machines": { … }, "club": { "phone": "021…", "mobile": "0912…", "whatsapp": "https://wa.me/…", "telegram": "https://t.me/…", "hours": "شنبه تا پنجشنبه، ۱۰ تا ۲۲", "address": "…", "mapUrl": "https://…" } }
```

Validated in the browser (`parseClub`): phone numbers 4–20 digits, links `https:` only, text length
limits. Empty fields are simply not shown; with no hours: «ساعت کاری هنوز در سایت ثبت نشده است.»
The «صفحهٔ تماس سایت» button (the site's `/contact`) is always there.

## Booking request form (when `NEXT_PUBLIC_ATOM_BOOKING_URL` is set)

Game, day (next 7 days, Persian calendar labels), time, number of people, name, mobile (Persian digits
and +98 accepted, sent as `09xxxxxxxxx`), optional note. The visitor is told the request is **not a
confirmed booking** — the club calls back to confirm.

`POST {url}`:

```json
{ "version": 1, "game": "air-hockey", "day": "2026-10-24", "time": "18:30", "people": 3, "name": "مریم", "phone": "09121234567", "note": "" }
```

## Site side — plan (not applied; the owner asked not to merge yet)

The site has no booking system, but it has contact messages (`ContactMessage`, admin «پیام‌ها»).
Simplest: `src/app/api/atom-world/booking/route.ts` validates with zod, rate-limits by IP, and stores
the request as a contact message with subject «درخواست رزرو: ایرهاکی — شنبه ۳ آبان ۱۸:۳۰ — ۳ نفر», so staff
see it in the existing admin inbox. A real booking calendar (slots, capacity, confirmations by SMS)
would be a separate project.
