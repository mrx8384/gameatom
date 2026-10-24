/**
 * Download weight of /atom-world on a first visit (bytes on the wire, per step and per type).
 * Usage: BASE_URL=http://localhost:3000 node tests/e2e/weight.mjs   [JSON=1 for machine output]
 */
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: "block" });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Network.enable");
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
const urls = new Map();
const rows = [];
let step = "selector";
cdp.on("Network.responseReceived", (e) => urls.set(e.requestId, { url: e.response.url, type: e.type, mime: e.response.mimeType }));
cdp.on("Network.loadingFinished", (e) => {
  const u = urls.get(e.requestId);
  if (u && !u.url.startsWith("data:") && !u.url.startsWith("blob:")) rows.push({ step, ...u, bytes: e.encodedDataLength });
});
await page.goto(BASE + "/atom-world");
await page.evaluate(() => {
  localStorage.setItem("atom-world:quality", "low");
  localStorage.setItem("atom-world:help-seen", "1");
});
rows.length = 0;
await page.goto(BASE + "/atom-world?debug=1");
await page.getByRole("button", { name: "شروع ماجراجویی" }).waitFor();
await page.waitForTimeout(4000);
step = "game";
await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 180000 });
await page.waitForTimeout(6000);
step = "later";
await page.waitForTimeout(4000);

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const group = (u) => (u.url.includes("/_next/static/chunks") ? "js" : u.url.match(/\.(glb)$/) ? "model" : u.url.match(/\.(webp|png|jpe?g)$/) ? "image" : u.url.match(/\.(woff2?)$/) ? "font" : u.url.match(/\.(wasm|js)$/) ? "decoder/js" : u.type === "Document" ? "html" : u.type.toLowerCase());
const out = {};
for (const r of rows) {
  const k = `${r.step}:${group(r)}`;
  out[k] = (out[k] ?? 0) + r.bytes;
}
if (process.env.JSON) console.log(JSON.stringify({ out, rows: rows.map((r) => ({ step: r.step, url: r.url.replace(BASE, ""), bytes: r.bytes })) }));
else {
  for (const s of ["selector", "game", "later"]) {
    const total = rows.filter((r) => r.step === s).reduce((a, r) => a + r.bytes, 0);
    console.log(`${s}: ${kb(total)}  ` + Object.entries(out).filter(([k]) => k.startsWith(s)).map(([k, v]) => `${k.split(":")[1]} ${kb(v)}`).join(", "));
  }
  console.log("\nbiggest:");
  for (const r of [...rows].sort((a, b) => b.bytes - a.bytes).slice(0, 15)) console.log(`  ${kb(r.bytes).padStart(7)}  ${r.step.padEnd(8)} ${r.url.replace(BASE, "").slice(0, 90)}`);
}
await browser.close();
