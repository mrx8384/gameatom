import { adminEnabled, checkPassword, clearCookie, createToken, isAdmin, sessionCookie } from "@/atom-world/server/adminAuth";
import { allow, clientIp, json, readJson, sameOrigin } from "@/atom-world/server/http";

/** GET → { enabled, admin }: is the editor switched on here, and is this browser logged in. */
export function GET(req: Request) {
  return json({ enabled: adminEnabled(), admin: isAdmin(req) });
}

/** POST { password } → logs in (HttpOnly cookie, 12 hours). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  if (!adminEnabled()) return json({ error: "disabled" }, 503);
  // password guessing: a few tries a minute per address
  if (!allow(`admin-login:${clientIp(req)}`, 5)) return json({ error: "rate" }, 429);
  const body = await readJson(req, 2048);
  if (!body || !checkPassword(body.password)) return json({ error: "wrong-password" }, 401);
  const res = json({ admin: true });
  res.headers.append("set-cookie", sessionCookie(req, createToken()));
  return res;
}

/** DELETE → logs out. */
export function DELETE(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const res = json({ admin: false });
  res.headers.append("set-cookie", clearCookie(req));
  return res;
}
