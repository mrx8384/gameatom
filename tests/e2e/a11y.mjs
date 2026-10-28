/**
 * Accessibility (phase 12): reduced motion from the device setting, keyboard-only play (focus stays
 * in dialogs, Esc closes and gives focus back, camera and map keys), large text on a small phone,
 * screen-reader announcements, and axe on every panel.
 * Usage: BASE_URL=http://localhost:3000 node tests/e2e/a11y.mjs
 */
import AxeBuilder from "@axe-core/playwright";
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

async function enter(opts) {
  const ctx = await browser.newContext({ locale: "fa-IR", serviceWorkers: "block", ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE + "/atom-world");
  await page.evaluate(() => {
    localStorage.setItem("atom-world:quality", "low");
    localStorage.setItem("atom-world:help-seen", "1");
  });
  await page.goto(BASE + "/atom-world?debug=1");
  await page.getByRole("button", { name: "شروع ماجراجویی" }).click({ timeout: 60000 });
  await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 180000 });
  return { ctx, page, errors };
}

async function axe(page, label) {
  const res = await new AxeBuilder({ page }).disableRules(["region"]).analyze();
  const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  check(bad.length === 0, `axe: ${label}${bad.length ? " → " + bad.map((v) => `${v.id}(${v.nodes.length})`).join(", ") : ""}`);
}

const inDialog = (page) => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));

// ── keyboard only, desktop, device asks for reduced motion
{
  const { ctx, page, errors } = await enter({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  check((await page.locator("[data-reduced-motion=true]").count()) === 1, "reduced motion follows the device setting");
  const yaw0 = await page.evaluate(() => window.__atomWorld.camera.yaw);
  await page.keyboard.down("Period");
  // the test browser draws only a few frames a second right after loading (software WebGL): wait for the turn
  await page.waitForFunction((y) => window.__atomWorld.camera.yaw !== y, yaw0, { timeout: 8000 }).catch(() => {});
  await page.keyboard.up("Period");
  const yaw1 = await page.evaluate(() => window.__atomWorld.camera.yaw);
  check(yaw1 !== yaw0, `keyboard turns the camera ( . ) (${yaw0.toFixed(3)} → ${yaw1.toFixed(3)})`);

  // menu with Esc: focus inside, Tab never leaves, Esc closes
  await page.keyboard.press("Escape");
  await page.getByRole("dialog", { name: "منو" }).waitFor();
  check(await inDialog(page), "menu: focus moves into the dialog");
  let escaped = false;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    if (!(await inDialog(page))) escaped = true;
  }
  check(!escaped, "menu: Tab stays inside the dialog");
  for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+Tab");
  check(await inDialog(page), "menu: Shift+Tab stays inside too");
  check((await page.getByRole("button", { name: /کاهش حرکت/ }).getAttribute("aria-pressed")) === "true", "menu shows «کاهش حرکت» on");
  await axe(page, "menu");
  // each panel from the menu, by keyboard
  for (const [btn, dlg] of [
    [/بازی‌ها و خدمات/, /بازی‌ها و خدمات مجموعه/],
    [/امتیازها و دستاوردها/, /امتیازها و دستاوردها/],
    [/تورنومنت‌ها و رویدادها/, /تورنومنت‌ها و رویدادها/],
    [/ساعت کاری و رزرو/, /ساعت کاری و رزرو/],
  ]) {
    await page.getByRole("button", { name: "منو" }).first().waitFor();
    if (!(await page.getByRole("dialog", { name: "منو" }).count())) await page.keyboard.press("Escape");
    const b = page.getByRole("button", { name: btn }).first();
    await b.focus();
    await page.keyboard.press("Enter");
    const d = page.getByRole("dialog", { name: dlg });
    await d.waitFor({ timeout: 10000 });
    check(await inDialog(page), `${dlg.source}: focus inside`);
    await axe(page, dlg.source);
    await page.keyboard.press("Escape");
    await d.waitFor({ state: "detached", timeout: 10000 });
  }
  // big map with M
  await page.keyboard.press("KeyM");
  await page.getByRole("dialog", { name: /نقشهٔ مجموعه/ }).waitFor({ timeout: 10000 });
  check(true, "M opens the big map");
  await axe(page, "big map");
  await page.keyboard.press("Escape");
  // info panel near the air hockey + screen-reader announcement
  await page.evaluate(() => {
    const r = window.__atomWorld;
    Object.assign(r.player, { x: -1.3, z: 6.9, y: 0, heading: Math.PI });
    r.camera.snap = true;
  });
  await page.waitForFunction(() => [...document.querySelectorAll('[role="status"]')].some((n) => n.textContent.includes("نزدیک شماست")), null, { timeout: 30000 });
  check(true, "screen readers hear what is nearby");
  const opener = page.getByRole("button", { name: /مشاهده بازی ایرهاکی/ });
  await opener.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog", { name: /ایرهاکی/ }).waitFor();
  await axe(page, "info panel");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog", { name: /ایرهاکی/ }).waitFor({ state: "detached" });
  check(await page.evaluate(() => document.activeElement?.textContent?.includes("ایرهاکی") ?? false), "closing gives focus back to the button that opened it");
  // mini-game intro
  await page.getByRole("button", { name: /مشاهده بازی ایرهاکی/ }).click();
  await page.getByRole("button", { name: /مینی‌گیم ایرهاکی/ }).click();
  await page.getByRole("dialog", { name: "ایرهاکی" }).waitFor();
  check(await inDialog(page), "mini-game: focus inside");
  await axe(page, "mini-game intro");
  check(errors.length === 0, `keyboard run: no page errors${errors.length ? " → " + errors[0] : ""}`);
  await ctx.close();
}

// ── largest text on a small phone
{
  const { ctx, page, errors } = await enter({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  check((await page.locator("[data-reduced-motion=true]").count()) === 0, "normal motion when the device does not ask");
  await page.getByRole("button", { name: "منو" }).first().click();
  const before = await page.getByRole("button", { name: /ادامهٔ بازی/ }).evaluate((b) => parseFloat(getComputedStyle(b).fontSize));
  await page.getByRole("button", { name: "متن خیلی بزرگ" }).click();
  const after = await page.getByRole("button", { name: /ادامهٔ بازی/ }).evaluate((b) => parseFloat(getComputedStyle(b).fontSize));
  check(after > before * 1.2, `text grows (${before}px → ${after}px)`);
  const layout = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, vw: innerWidth }));
  check(layout.scroll <= layout.vw + 1, "no sideways scrolling with the largest text");
  await page.screenshot({ path: `${SHOTS}/a11y-large-text-menu.png` });
  await page.getByRole("button", { name: /کاهش حرکت/ }).click();
  check((await page.locator("[data-reduced-motion=true]").count()) === 1, "«کاهش حرکت» can be switched on in the menu");
  await page.reload();
  await page.getByRole("button", { name: "شروع ماجراجویی" }).waitFor({ timeout: 60000 });
  check((await page.evaluate(() => document.documentElement.style.fontSize)) === "130%" && (await page.locator("[data-reduced-motion=true]").count()) === 1, "both settings are remembered");
  await axe(page, "selector with large text");
  check(errors.length === 0, `large text: no page errors${errors.length ? " → " + errors[0] : ""}`);
  await ctx.close();
}

await browser.close();
if (failures) process.exit(1);
