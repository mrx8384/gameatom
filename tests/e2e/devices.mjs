/**
 * Device matrix: layout + accessibility checks on common screen sizes.
 * For each profile: selector and in-game HUD fit the screen (no horizontal scroll, buttons inside the
 * viewport, touch targets ≥ 40 px on touch devices), RTL is set, and axe finds no serious/critical
 * issues on the selector, menu and info panel. Screenshots go to $SHOTS.
 * Usage: BASE_URL=http://localhost:3000 node tests/e2e/devices.mjs
 */
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS ?? "tests/e2e/shots";
mkdirSync(SHOTS, { recursive: true });

const DEVICES = [
  { name: "small-android", viewport: { width: 360, height: 740 }, touch: true, dpr: 2 },
  { name: "iphone", viewport: { width: 390, height: 844 }, touch: true, dpr: 3 },
  { name: "phone-landscape", viewport: { width: 844, height: 390 }, touch: true, dpr: 3 },
  { name: "tablet", viewport: { width: 1024, height: 768 }, touch: true, dpr: 2 },
  { name: "laptop", viewport: { width: 1280, height: 720 }, touch: false, dpr: 1 },
  { name: "desktop-fhd", viewport: { width: 1920, height: 1080 }, touch: false, dpr: 1 },
];

let failures = 0;
const check = (cond, msg) => {
  console.log(`${cond ? "ok" : "FAIL"} - ${msg}`);
  if (!cond) failures++;
};

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

async function layout(page, label, touch) {
  const r = await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const out = [];
    for (const el of document.querySelectorAll("button, a")) {
      const b = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (b.width === 0 || st.visibility === "hidden" || st.display === "none") continue;
      out.push({ t: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30), x0: b.left, x1: b.right, y0: b.top, y1: b.bottom, w: b.width, h: b.height });
    }
    return { vw, vh, scroll: document.documentElement.scrollWidth, dir: document.documentElement.dir, items: out };
  });
  check(r.scroll <= r.vw + 1, `${label}: no horizontal scroll (${r.scroll} ≤ ${r.vw})`);
  check(r.dir === "rtl", `${label}: page is right-to-left`);
  const outside = r.items.filter((i) => i.x0 < -1 || i.x1 > r.vw + 1 || i.y0 < -1 || i.y1 > r.vh + 1);
  check(outside.length === 0, `${label}: all buttons inside the screen${outside.length ? " → " + outside.map((o) => o.t).join(", ") : ""}`);
  if (touch) {
    const small = r.items.filter((i) => Math.min(i.w, i.h) < 40);
    check(small.length === 0, `${label}: touch targets ≥ 40px${small.length ? " → " + small.map((o) => `${o.t}(${Math.round(o.w)}×${Math.round(o.h)})`).join(", ") : ""}`);
  }
}

async function axe(page, label) {
  const res = await new AxeBuilder({ page }).disableRules(["region"]).analyze();
  const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  check(bad.length === 0, `${label}: accessibility (axe serious/critical)${bad.length ? " → " + bad.map((v) => `${v.id}: ${v.nodes.length}`).join(", ") : ""}`);
}

for (const d of DEVICES) {
  const ctx = await browser.newContext({ viewport: d.viewport, deviceScaleFactor: d.dpr, isMobile: d.touch && d.viewport.width < 900, hasTouch: d.touch, locale: "fa-IR" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE + "/atom-world");
  await page.evaluate(() => {
    localStorage.setItem("atom-world:quality", "low");
    localStorage.setItem("atom-world:help-seen", "1");
  });
  await page.goto(BASE + "/atom-world?debug=1");
  await page.getByRole("button", { name: "شروع ماجراجویی" }).waitFor();
  await page.waitForTimeout(3000);
  await layout(page, `${d.name} selector`, d.touch);
  await axe(page, `${d.name} selector`);
  await page.screenshot({ path: `${SHOTS}/dev-${d.name}-1-select.png` });

  await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
  await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 120000 });
  await page.evaluate(() => {
    const r = window.__atomWorld;
    Object.assign(r.player, { x: -1.3, z: 6.9, y: 0, heading: Math.PI });
    r.camera.snap = true;
  });
  await page.waitForTimeout(3000);
  await layout(page, `${d.name} game`, d.touch);
  await page.screenshot({ path: `${SHOTS}/dev-${d.name}-2-game.png` });

  await page.getByRole("button", { name: "منو" }).first().click();
  await page.getByRole("dialog", { name: "منو" }).waitFor();
  await page.waitForTimeout(500);
  await axe(page, `${d.name} menu`);
  await page.getByRole("button", { name: /ادامهٔ بازی/ }).click();

  await page.getByRole("button", { name: /مشاهده بازی ایرهاکی/ }).click();
  await page.getByRole("dialog", { name: /ایرهاکی/ }).waitFor();
  await page.waitForTimeout(800);
  await layout(page, `${d.name} info panel`, d.touch);
  await axe(page, `${d.name} info panel`);
  await page.screenshot({ path: `${SHOTS}/dev-${d.name}-3-panel.png` });
  check(errors.length === 0, `${d.name}: no page errors${errors.length ? " → " + errors[0] : ""}`);
  await ctx.close();
}
await browser.close();
if (failures) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
