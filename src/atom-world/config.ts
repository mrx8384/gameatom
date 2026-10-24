/** Where «بازگشت به سایت» goes. Same origin by default (the game lives at /atom-world of the site). */
export const SITE_URL = process.env.NEXT_PUBLIC_ATOM_SITE_URL || "/";

/**
 * JSON endpoint with the machine info edited in the site's admin panel (tariff, description,
 * photos). Unset = only the built-in data is used. After the merge: "/api/atom-world/machines".
 * Contract: docs/ADMIN_MACHINES.md.
 */
export const MACHINES_URL = process.env.NEXT_PUBLIC_ATOM_MACHINES_URL || "";

/**
 * Shared score table on the site (GET top scores, POST a new score). Unset = scores are kept on
 * this device only. After the merge: "/api/atom-world/scores". Contract: docs/SCORES.md.
 */
export const SCORES_URL = process.env.NEXT_PUBLIC_ATOM_SCORES_URL || "";

/**
 * Booking requests (POST, contract in docs/BOOKING.md). Unset = no request form; the booking panel
 * then only offers the club's phone / WhatsApp / contact page. After the merge: "/api/atom-world/booking".
 */
export const BOOKING_URL = process.env.NEXT_PUBLIC_ATOM_BOOKING_URL || "";

/**
 * Tournaments and news from the site (GET, contract in docs/EVENTS.md). Unset = the events board
 * only links to the site's tournaments page. After the merge: "/api/atom-world/events".
 */
export const EVENTS_URL = process.env.NEXT_PUBLIC_ATOM_EVENTS_URL || "";
