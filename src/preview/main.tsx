/**
 * Stand-alone preview entry (no Next.js server): renders ATOM World directly.
 * Built by scripts/build-preview.mjs into dist/preview/ for an online preview page.
 */
import { createRoot } from "react-dom/client";
import { AdminApp } from "../atom-world/admin/AdminApp";
import { AtomWorldApp } from "../atom-world/AtomWorldApp";
import { characters } from "../atom-world/data/characters";

/** The preview page embeds the character GLBs (base64 in <script type="application/octet-stream">). */
for (const c of Object.values(characters)) {
  const el = document.getElementById(`glb-${c.id}`);
  if (!el || !c.model) continue;
  const bin = atob(el.textContent!.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  c.model = { ...c.model, url: URL.createObjectURL(new Blob([bytes], { type: "model/gltf-binary" })) };
}

// "#admin": the world editor (saves on this device only — the preview has no server)
const root = createRoot(document.getElementById("atom-root")!);
const route = () => root.render(window.location.hash === "#admin" ? <AdminApp /> : <AtomWorldApp />);
window.addEventListener("hashchange", () => window.location.reload());
route();
