import "server-only";
import { json } from "./http";
import { adminEnabled, isPasswordAdmin, passwordLogin, passwordLogout } from "./passwordLogin";

export { adminEnabled, checkPassword, COOKIE, createToken, verifyToken } from "./passwordLogin";

/**
 * Login of the world editor in this repo: the manager password only (server/passwordLogin.ts).
 * On the main site this one file is replaced by the site's version (site ADMIN accounts, and the same
 * password when it is set there) — the routes only use `isAdmin` and the three `session*` handlers.
 */
export async function isAdmin(req: Request) {
  return isPasswordAdmin(req);
}

/** GET /api/atom-world/admin/session → { enabled, admin, password } */
export async function sessionGET(req: Request) {
  return json({ enabled: adminEnabled(), admin: await isAdmin(req), password: adminEnabled() });
}

export const sessionPOST = passwordLogin;

export async function sessionDELETE(req: Request) {
  return passwordLogout(req);
}
