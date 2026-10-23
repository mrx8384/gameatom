/**
 * Exports the ATOM characters as rigged, animated GLB files into public/atom-world/models/.
 * Needs the dev server (the exporter runs in the browser, at /atom-world/model-lab):
 *   pnpm dev            # in another terminal
 *   BASE_URL=http://localhost:3000 node scripts/export-characters.mjs
 */
import { execFileSync } from "node:child_process";
import { renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

mkdirSync(new URL("../tests/fixtures/", import.meta.url), { recursive: true });

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.error("page error:", String(e)));
await page.goto(`${BASE}/atom-world/model-lab`);
await page.waitForFunction(() => typeof window.__atomExport === "function", null, { timeout: 120000 });
for (const id of ["boy", "girl"]) {
  const b64 = await page.evaluate((c) => window.__atomExport(c), id);
  const buf = Buffer.from(b64, "base64");
  const out = new URL(`../public/atom-world/models/atom-${id}.glb`, import.meta.url);
  const raw = new URL(`../public/atom-world/models/atom-${id}.raw.glb`, import.meta.url);
  writeFileSync(raw, buf);
  // compress: Meshopt geometry + quantisation, WebP textures (decoders are self-hosted / bundled)
  execFileSync(
    "npx",
    ["-y", "@gltf-transform/cli@4.2.1", "optimize", fileURLToPath(raw), fileURLToPath(out), "--compress", "meshopt", "--texture-compress", "webp", "--texture-size", "512", "--simplify", "false", "--instance", "false", "--join", "false"],
    { stdio: "inherit" },
  );
  renameSync(raw, new URL(`../tests/fixtures/atom-${id}.raw.glb`, import.meta.url));
  console.log(`atom-${id}.glb  raw ${(buf.length / 1024).toFixed(0)} KB → optimised`);
}
await browser.close();
