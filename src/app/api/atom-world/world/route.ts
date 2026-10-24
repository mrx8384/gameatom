import { readConfig } from "@/atom-world/server/worldStore";

/** GET: the manager's world config (item places, wall art, texts, machine info). Public, read-only. */
export async function GET() {
  const cfg = await readConfig();
  // always revalidated: a save in the editor shows up on the next visit
  return Response.json(cfg, { headers: { "cache-control": "no-cache", "x-content-type-options": "nosniff" } });
}
