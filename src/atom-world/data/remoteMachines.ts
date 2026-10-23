import { MACHINES_URL } from "../config";
import { ACHIEVEMENTS, rewardStore } from "../minigames/achievements";
import { type MachineInfo, machineStore, machines } from "./machines";

/**
 * Machine info edited in the site's admin panel, merged over the built-in data.
 *
 * The site serves (GET, JSON, contract version 1):
 *   { "version": 1, "machines": { "<machine id>": { "name"?, "description"?, "price"?, "photos"?, "listed"? } } }
 * Only known machine ids and these fields are used; everything is length-checked. An empty or
 * missing price means «not registered» — the world never makes a tariff up.
 */
export type MachineOverride = Partial<Pick<MachineInfo, "name" | "description" | "price" | "photos" | "listed">>;

const LIMITS = { name: 80, description: 1500, price: 160, alt: 140, photos: 8 };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);

/** Same-site path ("/media/x.webp") or https URL; anything else (javascript:, //host, data:) is dropped. */
export function safePhotoSrc(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (s.length === 0 || s.length > 500) return null;
  if (s.startsWith("/") && !s.startsWith("//") && !s.includes("\\")) return s;
  try {
    const u = new URL(s);
    return u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

/** Validates the site's JSON. Returns only the overrides that are safe to apply. */
export function parseMachineOverrides(json: unknown): Record<string, MachineOverride> {
  const out: Record<string, MachineOverride> = {};
  if (!json || typeof json !== "object") return out;
  const root = json as { version?: unknown; machines?: unknown };
  if (root.version !== 1 || !root.machines || typeof root.machines !== "object") return out;
  for (const [id, raw] of Object.entries(root.machines as Record<string, unknown>)) {
    if (!Object.hasOwn(machines, id) || !raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const o: MachineOverride = {};
    const name = str(r.name, LIMITS.name);
    if (name) o.name = name;
    const description = str(r.description, LIMITS.description);
    if (description) o.description = description;
    if (r.price === null) o.price = null;
    else if (typeof r.price === "string") o.price = str(r.price, LIMITS.price) || null;
    if (Array.isArray(r.photos)) {
      const photos = r.photos
        .map((p) => {
          if (!p || typeof p !== "object") return null;
          const src = safePhotoSrc((p as { src?: unknown }).src);
          if (!src) return null;
          return { src, alt: str((p as { alt?: unknown }).alt, LIMITS.alt) ?? "" };
        })
        .filter((p): p is { src: string; alt: string } => p !== null)
        .slice(0, LIMITS.photos);
      if (photos.length) o.photos = photos;
    }
    if (typeof r.listed === "boolean") o.listed = r.listed;
    out[id] = o;
  }
  return out;
}

/**
 * Prizes the club attaches to achievements: `"rewards": { "<achievement id>": "متن جایزه" }` next
 * to `machines` in the same JSON. Unknown ids are ignored, text ≤ 120 characters.
 */
export function parseRewards(json: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!json || typeof json !== "object" || (json as { version?: unknown }).version !== 1) return out;
  const r = (json as { rewards?: unknown }).rewards;
  if (!r || typeof r !== "object") return out;
  for (const a of ACHIEVEMENTS) {
    const v = str((r as Record<string, unknown>)[a.id], 120);
    if (v) out[a.id] = v;
  }
  return out;
}

export function mergeMachines(base: Record<string, MachineInfo>, overrides: Record<string, MachineOverride>) {
  const out: Record<string, MachineInfo> = { ...base };
  for (const [id, o] of Object.entries(overrides)) {
    if (out[id]) out[id] = { ...out[id], ...o };
  }
  return out;
}

let loaded: string | null = null;

/** Fetches the admin-panel data once per page load; on any failure the built-in data stays. */
export async function loadRemoteMachines(url: string = remoteUrl(), timeoutMs = 6000) {
  if (!url || loaded === url) return false;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: "application/json" }, credentials: "omit" });
    if (!res.ok) return false;
    const json: unknown = await res.json();
    machineStore.set({ byId: mergeMachines(machines, parseMachineOverrides(json)) });
    rewardStore.set({ byId: parseRewards(json) });
    loaded = url;
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

/** Configured endpoint; with ?debug=1 a same-site `?machinesUrl=/path` can override it (tests). */
function remoteUrl() {
  if (typeof window === "undefined") return MACHINES_URL;
  const q = new URLSearchParams(window.location.search);
  const dbg = q.has("debug") ? q.get("machinesUrl") : null;
  if (dbg && dbg.startsWith("/") && !dbg.startsWith("//")) return dbg;
  return MACHINES_URL;
}
