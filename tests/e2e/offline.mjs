/**
 * Offline: first visit online → menu «ذخیره برای اجرا بدون اینترنت» → cut the network → reload →
 * the selector, the hall and a mini-game still work. Also checks the install manifest and that the
 * worker leaves the rest of the site alone. Needs a production server (the worker is off in dev).
 * Usage: BASE_URL=http://localhost:3000 node tests/e2e/offline.mjs
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS ?? "tests/e2e/shots";
mkdirSync(SHOTS, { recursive: true });
let failures = 0;
const check = (cond, msg) => {
  console.log(`${cond ? "ok" : "FAIL"} - ${msg}`);
  if (!cond) failures++;
};

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "fa-IR" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

const enterGame = async () => {
  await page.getByRole("button", { name: "شروع ماجراجویی" }).click({ timeout: 60000 });
  await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 180000 });
};

try {
  await page.goto(BASE + "/atom-world");
  await page.evaluate(() => {
    localStorage.setItem("atom-world:quality", "low");
    localStorage.setItem("atom-world:help-seen", "1");
  });
  await page.goto(BASE + "/atom-world?debug=1");
  const manifest = await page.evaluate(() => document.querySelector('link[rel="manifest"]')?.getAttribute("href"));
  check(manifest === "/atom-world/manifest.webmanifest", "page links the install manifest");
  let scope = null;
  for (let i = 0; i < 60 && !scope; i++) {
    scope = await page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      return r?.active ? r.scope : null;
    });
    if (!scope) await page.waitForTimeout(1000);
  }
  check(!!scope && scope.endsWith("/atom-world"), `worker scope is /atom-world only (${scope})`);
  const sw = await page.evaluate(async () => {
    const r = await fetch("/atom-world/sw.js");
    return r.headers.get("service-worker-allowed");
  });
  check(sw === "/atom-world", "worker is allowed to control /atom-world");

  await enterGame();
  await page.getByRole("button", { name: "منو" }).first().click();
  const save = page.getByRole("button", { name: /ذخیره برای اجرا بدون اینترنت/ });
  await save.waitFor({ timeout: 30000 });
  check(/مگابایت/.test(await save.innerText()), "save button shows the download size");
  await save.click();
  await page.getByText(/بدون اینترنت هم باز می‌شود/).waitFor({ timeout: 240000 });
  check(true, "saved for offline");
  await page.screenshot({ path: `${SHOTS}/offline-1-saved.png` });

  // ── no network
  await ctx.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "شروع ماجراجویی" }).waitFor({ timeout: 60000 });
  check(true, "offline: the page opens from the saved copy");
  await enterGame();
  check(true, "offline: the hall loads");
  await page.getByText(/اینترنت وصل نیست/).first().waitFor({ timeout: 10000 });
  check(true, "offline: the player is told the saved copy is running");
  await page.screenshot({ path: `${SHOTS}/offline-2-hall.png` });
  // a mini-game (its code arrives on demand online, so this proves it was saved)
  await page.getByRole("button", { name: "منو" }).first().click();
  await page.getByRole("button", { name: /بازی‌ها و خدمات/ }).click();
  await page.getByRole("listitem").filter({ hasText: "فوت‌پول" }).getByRole("button", { name: /مینی‌گیم/ }).click();
  await page.getByRole("button", { name: "شروع بازی" }).click();
  await page.waitForFunction(() => !!window.__atomMiniGame, null, { timeout: 30000 });
  check(true, "offline: a mini-game runs");
  await page.screenshot({ path: `${SHOTS}/offline-3-minigame.png` });
  // the RC zone (loaded after the hall) and the upper floor textures
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    const c = await caches.open(keys.find((k) => k.startsWith("atom-world-")));
    return { zone: !!(await c.match("/atom-world/textures/mural-excavator.webp")), upper: !!(await c.match("/atom-world/textures/sm/mural-upper-back.webp")) };
  });
  check(cached.zone && cached.upper, "offline copy includes the RC zone and upper-floor art");

  // the rest of the site is not served by the worker
  await ctx.setOffline(false);
  const other = await page.evaluate(async () => (await fetch("/", { cache: "no-store" })).status);
  check(other === 200, "other site pages are not intercepted");
} catch (e) {
  check(false, `flow: ${String(e).split("\n")[0]}`);
}
check(errors.length === 0, `no page errors${errors.length ? " → " + errors[0] : ""}`);
await browser.close();
if (failures) process.exit(1);
