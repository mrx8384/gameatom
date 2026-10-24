import "server-only";

/** Shared bits of the online-room route handlers. */
export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

const STATUS: Record<string, number> = { "not-found": 404, full: 409, busy: 503, "bad-request": 400, forbidden: 403, rate: 429 };
export const errorStatus = (e: string) => STATUS[e] ?? 400;

/** Only same-origin pages may write (no cross-site posting into rooms). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients / same-origin navigations
  try {
    return new URL(origin).host === new URL(req.url).host || origin === `${req.headers.get("x-forwarded-proto") ?? "http"}://${req.headers.get("host")}`;
  } catch {
    return false;
  }
}

export async function readJson(req: Request, maxBytes = 64 * 1024): Promise<Record<string, unknown> | null> {
  const text = await req.text();
  if (text.length > maxBytes) return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const validCode = (c: string) => /^\d{5}$/.test(c);
