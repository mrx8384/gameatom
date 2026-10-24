/**
 * World editor (/atom-world/admin): login, move an item on the plan, add station 7, change a
 * machine's tariff, a sign text and a wall painting, save — then check the 3D world uses all of it.
 * Usage: BASE_URL=… ADMIN_PASSWORD=… node tests/e2e/admin.mjs
 * (server started with ATOM_WORLD_ADMIN_PASSWORD and a fresh ATOM_WORLD_DATA_DIR)
 */
import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PASSWORD = process.env.ADMIN_PASSWORD ?? "test-password-123";
const SHOTS = process.env.SHOTS ?? "tests/e2e/shots";
const MOBILE = process.env.MOBILE === "1";
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const ctx = await browser.newContext(
  MOBILE ? { viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "fa-IR" } : { viewport: { width: 1366, height: 860 }, locale: "fa-IR" },
);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(m.text()));
const check = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`ok - ${msg}`);
};
const tag = MOBILE ? "admin-m" : "admin";

// ── API guards
const anon = await page.request.put(`${BASE}/api/atom-world/admin/world`, { data: { version: 1 } });
check(anon.status() === 401, "saving without login is refused (401)");
const cross = await page.request.put(`${BASE}/api/atom-world/admin/world`, { data: { version: 1 }, headers: { origin: "https://evil.example" } });
check(cross.status() === 403, "saving from another site is refused (403)");

// ── login
await page.goto(`${BASE}/atom-world/admin`);
await page.getByLabel("رمز مدیر").fill("wrong-password!!");
await page.getByRole("button", { name: "ورود" }).click();
check(await page.getByRole("alert").filter({ hasText: "رمز درست نیست" }).waitFor({ timeout: 10000 }).then(() => true, () => false), "a wrong password is rejected");
await page.getByLabel("رمز مدیر").fill(PASSWORD);
await page.getByRole("button", { name: "ورود" }).click();
await page.getByRole("heading", { name: "ویرایش دنیای سه‌بعدی اتم" }).waitFor({ timeout: 15000 });
await page.getByRole("button", { name: /ذخیره و انتشار/ }).waitFor();
check(true, "logs in with the manager password");
await page.waitForTimeout(800);
await page.screenshot({ path: `${SHOTS}/${tag}-1-layout.png` });

const axe1 = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
const bad1 = axe1.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
check(bad1.length === 0, `editor: no serious accessibility problems${bad1.length ? ": " + bad1.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(" ") + " " + (n.any[0]?.message ?? "")).join(" | ")}`).join(", ") : ""}`);

// ── move air-hockey table 1 by dragging it on the plan
const table = page.locator('[data-item="air-hockey-1"]');
const box = await table.boundingBox();
const sx = box.x + box.width / 2;
const sy = box.y + box.height / 2;
if (MOBILE) {
  // touch drag (pointer events)
  await table.dispatchEvent("pointerdown", { clientX: sx, clientY: sy, pointerId: 1, pointerType: "touch", isPrimary: true, bubbles: true });
  const svg = page.locator("svg[role=application]");
  for (let i = 1; i <= 6; i++) await svg.dispatchEvent("pointermove", { clientX: sx + i * 6, clientY: sy + i * 10, pointerId: 1, pointerType: "touch", bubbles: true });
  await svg.dispatchEvent("pointerup", { clientX: sx + 36, clientY: sy + 60, pointerId: 1, pointerType: "touch", bubbles: true });
} else {
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx + 30, sy + 50, { steps: 8 });
  await page.mouse.up();
}
check(await page.getByText("● تغییرات ذخیره‌نشده").isVisible(), "dragging a table marks the draft as changed");
check(await page.getByRole("heading", { name: "میز ایرهاکی" }).isVisible(), "the dragged table is selected in the side panel");
await page.getByRole("button", { name: "↻ ۹۰°" }).click();

// ── gaming center: add a station (number 7 suggested)
await page.getByLabel("بخش", { exact: true }).selectOption({ label: "گیم‌نت اتم" });
await page.getByLabel("افزودن وسیله").selectOption({ label: "سیستم (تلویزیون و کنسول)" });
check(await page.getByRole("heading", { name: /شمارهٔ ۷/ }).isVisible(), "a new station gets the first free number: 7");
const s7 = page.locator('[data-item^="add-gc-station-"]');
const s7box = await s7.boundingBox();
// place it against the free part of the west wall, next to station 8, screen towards the room
await page.getByLabel("چپ / راست (متر)").fill("75.55");
await page.getByLabel("جلو / عقب (متر)").fill("-5.6");
await page.getByRole("button", { name: "↺ ۹۰°" }).click();
check(s7box !== null, "the new station is on the plan");
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/${tag}-2-gc-station7.png` });

// ── machine tariff
await page.getByRole("tab", { name: /بازی‌ها و خدمات/ }).click();
const ps4 = page.locator("section").filter({ has: page.getByRole("heading", { name: /پلی‌استیشن ۴/ }) });
await ps4.getByLabel("تعرفه").fill("ساعتی ۶۰ هزار تومان (تست)");
check(true, "tariff typed for the PS4 stations");

// ── sign text
await page.getByRole("tab", { name: /نوشته‌ها/ }).click();
await page.getByLabel("متن تختهٔ گچی").fill("جام زمستانهٔ اتم");
await page.getByLabel(/نام بخش: 🎮 گیم‌نت$/).fill("🎮 گیم‌نت اتم");

// ── wall painting upload
await page.getByRole("tab", { name: /نقاشی‌ها/ }).click();
const castle = page
  .locator("div")
  .filter({ has: page.getByText("نقاشی قصر و کالسکه (سیستم ۳ و ۴)", { exact: true }) })
  .filter({ has: page.locator('input[type="file"]') })
  .last();
await castle.locator('input[type="file"]').setInputFiles("public/atom-world/envs/gaming-center/painting-paris.webp");
const uploaded = await castle.getByRole("button", { name: "↩ تصویر اصلی" }).waitFor({ timeout: 20000 }).then(() => true, () => false);
check(uploaded, "a new image for the castle mural is uploaded");
await page.screenshot({ path: `${SHOTS}/${tag}-3-art.png` });

// ── save
await page.getByRole("button", { name: /ذخیره و انتشار/ }).click();
check(await page.getByText("ذخیره و منتشر شد").waitFor({ timeout: 15000 }).then(() => true, () => false), "save & publish");
const cfg = await (await page.request.get(`${BASE}/api/atom-world/world`)).json();
const moved = cfg.items["air-hockey-1"];
check(moved && typeof moved.x === "number" && moved.rotY !== undefined, `the table's new place is published (x ${moved?.x}, z ${moved?.z})`);
const added = cfg.added.find((a) => a.kind === "gc-station");
check(added && added.number === 7 && added.x === 75.55 && added.z === -5.6 && Math.abs(added.rotY - Math.PI / 2) < 0.01, "station 7 is published (place and turn)");
check(cfg.machines["gc-ps4"]?.price === "ساعتی ۶۰ هزار تومان (تست)", "the tariff is published");
check(cfg.texts["gc-chalkboard-title"] === "جام زمستانهٔ اتم", "the chalkboard text is published");
const art = cfg.art["gc-castle"];
check(/^\/api\/atom-world\/media\/[a-f0-9]{64}\.webp$/.test(art ?? ""), "the castle mural points at the uploaded image");
const img = await page.request.get(`${BASE}${art}`);
check(img.status() === 200 && img.headers()["content-type"] === "image/webp" && img.headers()["x-content-type-options"] === "nosniff", "the uploaded image is served safely");

// ── versions
await page.getByRole("tab", { name: /نسخه‌ها/ }).click();
await page.getByText("هنوز نسخهٔ قبلی‌ای نیست.").or(page.getByRole("button", { name: "↩ بازگرداندن" }).first()).waitFor({ timeout: 10000 });
check(true, "versions tab");

// ── the 3D world uses the published config
const requested = [];
page.on("request", (r) => r.url().includes("/api/atom-world/media/") && requested.push(r.url()));
await page.evaluate(() => localStorage.setItem("atom-world:quality", "low"));
await page.goto(`${BASE}/atom-world?debug=1&keepQuality=1`);
await page.getByRole("button", { name: /دختر اتم/ }).click();
await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
await page.waitForFunction(() => !!window.__atomWorld, null, { timeout: 30000 });
await page.waitForFunction(() => !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 60000 });
const gotIt = page.getByRole("button", { name: "متوجه شدم" });
if (await gotIt.isVisible().catch(() => false)) await gotIt.click();
const inter = await page.evaluate(() => window.__atomWorld.interactables.map((i) => ({ id: i.id, m: i.machineId, p: i.position })));
const t1 = inter.find((i) => i.id === "air-hockey-1");
check(Math.abs(t1.p[0] - moved.x) < 0.01 && Math.abs(t1.p[2] - moved.z) < 0.01, "the world puts air-hockey table 1 at its new place");
const st7 = inter.find((i) => i.id === added.id);
check(st7 && st7.m === "gc-ps4", "station 7 exists in the world as a PS4 station");

// walk up to station 7 in the gaming center (the scene loads on demand)
await page.getByRole("button", { name: "منو", exact: true }).first().click();
await page.getByRole("button", { name: /گیم‌نت/ }).click();
await page.waitForFunction(() => window.__atomWorld.player.x > 70, null, { timeout: 30000 });
check(await page.waitForFunction(() => document.body.innerText.includes("گیم‌نت اتم"), null, { timeout: 30000 }).then(() => true, () => false), "the renamed place shows in the HUD");
await page.evaluate((p) => {
  const r = window.__atomWorld;
  Object.assign(r.player, { x: p[0] + 0.2, z: p[2], y: 0, vy: 0, heading: -Math.PI / 2 });
  Object.assign(r.camera, { yaw: Math.PI / 2, pitch: 0.2, distance: 3, snap: true });
}, st7.p);
check(await page.waitForFunction(() => document.body.innerText.includes("سیستم پلی‌استیشن ۴"), null, { timeout: 30000 }).then(() => true, () => false), "station 7 has its prompt");
if (MOBILE) await page.getByRole("button", { name: /تعامل/ }).dispatchEvent("pointerdown");
else await page.keyboard.press("KeyE");
check(await page.getByText("ساعتی ۶۰ هزار تومان (تست)").waitFor({ timeout: 10000 }).then(() => true, () => false), "its info panel shows the new tariff");
await page.screenshot({ path: `${SHOTS}/${tag}-4-world-station7.png` });
await page.getByRole("button", { name: "بازگشت به بازی" }).click();
await page.waitForFunction(() => !!window.__atomWorldScene?.getObjectByName("env:gaming-center"), null, { timeout: 30000 });
await page.waitForTimeout(2500);
check(requested.some((u) => u.includes(art)), "the world loads the uploaded castle image");
await page.evaluate(() => {
  const r = window.__atomWorld;
  Object.assign(r.player, { x: 82.0, z: 1.5, y: 0, vy: 0, heading: Math.PI / 2 });
  Object.assign(r.camera, { yaw: Math.PI / 2 + Math.PI + 0.35, pitch: 0.12, distance: 3.6, snap: true });
});
await page.waitForTimeout(4000);
await page.screenshot({ path: `${SHOTS}/${tag}-5-world-castle.png` });

// ── logout
await page.goto(`${BASE}/atom-world/admin`);
await page.getByRole("button", { name: "خروج" }).click();
await page.getByLabel("رمز مدیر").waitFor({ timeout: 10000 });
const after = await page.request.put(`${BASE}/api/atom-world/admin/world`, { data: { version: 1 } });
check(after.status() === 401, "after logout saving is refused");

check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
