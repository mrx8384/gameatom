/**
 * Smoke test: home → «ورود به دنیای سه‌بعدی اتم» → character selection → game; moves with the
 * keyboard, checks wall collision, the air-hockey interaction and the back-to-site link.
 * Usage: BASE_URL=http://localhost:3000 node tests/e2e/smoke.mjs  (needs a running server)
 * Screenshots go to $SHOTS (default ./tests/e2e/shots).
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS ?? "tests/e2e/shots";
const MOBILE = process.env.MOBILE === "1";
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const ctx = await browser.newContext(
  MOBILE
    ? { viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "fa-IR" }
    : { viewport: { width: 1366, height: 800 }, locale: "fa-IR" },
);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(m.text()));
page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
const tag = MOBILE ? "mobile" : "desktop";
const check = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`ok - ${msg}`);
};

await page.goto(BASE + "/");
await page.getByRole("link", { name: /ورود به دنیای سه‌بعدی اتم/ }).click();
await page.waitForURL(/\/atom-world/);
// low preset: the CI/sandbox browser renders on the CPU
await page.evaluate(() => localStorage.setItem("atom-world:quality", "low"));
await page.goto(BASE + "/atom-world?debug=1");
await page.getByRole("button", { name: "شروع ماجراجویی" }).waitFor();
await page.waitForTimeout(4000);
await page.screenshot({ path: `${SHOTS}/${tag}-1-select.png` });
await page.getByRole("button", { name: /دختر اتم/ }).click();
await page.waitForTimeout(600);
await page.screenshot({ path: `${SHOTS}/${tag}-2-select-girl.png` });
await page.getByRole("button", { name: /پسر اتم/ }).click();
await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
await page.waitForFunction(() => !!window.__atomWorld, null, { timeout: 30000 });
await page.waitForFunction(() => !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${SHOTS}/${tag}-3-spawn.png` });
const gotIt = page.getByRole("button", { name: "متوجه شدم" });
if (await gotIt.isVisible().catch(() => false)) await gotIt.click();

const pos = () => page.evaluate(() => ({ ...window.__atomWorld.player }));
const start = await pos();

if (!MOBILE) {
  // walk forward (into the hall)
  await page.keyboard.down("KeyW");
  await page.waitForFunction((z0) => window.__atomWorld.player.z < z0 - 1.2, start.z, { timeout: 60000 }).catch(() => {});
  await page.keyboard.up("KeyW");
  const after = await pos();
  check(after.z < start.z - 1, `W moves forward (z ${start.z.toFixed(2)} → ${after.z.toFixed(2)})`);
  await page.screenshot({ path: `${SHOTS}/${tag}-4-walk.png` });

  // run into the left wall: must stop at the wall
  await page.keyboard.down("ShiftLeft");
  await page.keyboard.down("KeyA");
  await page.waitForFunction(() => window.__atomWorld.player.x < -3.5, null, { timeout: 90000 }).catch(() => {});
  await page.waitForTimeout(3000);
  await page.keyboard.up("KeyA");
  await page.keyboard.up("ShiftLeft");
  const wall = await pos();
  check(wall.x < -3.5 && wall.x > -4.5 + 0.2, `wall collision stops the player at the wall (x = ${wall.x.toFixed(2)})`);
  await page.screenshot({ path: `${SHOTS}/${tag}-5-wall.png` });

  // jump
  await page.keyboard.press("Space");
  const jumped = await page.waitForFunction(() => window.__atomWorld.player.y > 0.3, null, { timeout: 30000 }).then(() => true, () => false);
  check(jumped, "Space jumps");
  await page.waitForFunction(() => window.__atomWorld.player.grounded, null, { timeout: 60000 });

  // go to an air-hockey table and interact
  await page.evaluate(() => {
    const p = window.__atomWorld.player;
    p.x = -1.3;
    p.z = 6.9;
    p.heading = Math.PI;
    window.__atomWorld.camera.yaw = 0;
  });
  // the controller owns its own body; nudge it by walking a bit
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(200);
  await page.keyboard.up("KeyW");
} else {
  // virtual joystick (left side): drag up = forward
  const vp = page.viewportSize();
  const jx = vp.width * 0.18;
  const jy = vp.height * 0.8;
  await page.mouse.move(jx, jy);
  await page.mouse.down();
  await page.mouse.move(jx, jy - 60, { steps: 4 });
  await page.waitForFunction((z0) => window.__atomWorld.player.z < z0 - 1, start.z, { timeout: 60000 }).catch(() => {});
  await page.mouse.up();
  const after = await pos();
  check(after.z < start.z - 1, `joystick moves forward (z ${start.z.toFixed(2)} → ${after.z.toFixed(2)})`);
  await page.evaluate(() => {
    const p = window.__atomWorld.player;
    p.x = -1.3;
    p.z = 6.9;
  });
}
await page.waitForFunction(() => document.body.innerText.includes("مشاهده بازی ایرهاکی"), null, { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500);
await page.screenshot({ path: `${SHOTS}/${tag}-6-near-table.png` });
const prompt = page.getByRole("button", { name: /مشاهده بازی ایرهاکی/ });
const hasPrompt = await prompt.isVisible().catch(() => false);
console.log(`info - interaction prompt visible: ${hasPrompt}`);
check(hasPrompt, "approaching the air-hockey table shows «🏒 مشاهده بازی ایرهاکی»");
if (MOBILE) await page.getByRole("button", { name: "تعامل" }).click();
else await page.keyboard.press("KeyE");
await page.getByRole("dialog", { name: /ایرهاکی/ }).waitFor({ timeout: 5000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOTS}/${tag}-7-panel.png` });
check(await page.getByText("تعرفهٔ این بازی هنوز در سایت ثبت نشده است").isVisible(), "panel shows no invented price");
await page.getByRole("button", { name: "بازگشت به بازی" }).click();

// map
await page.getByRole("button", { name: "باز کردن نقشهٔ بزرگ" }).click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/${tag}-8-map.png` });
await page.getByRole("button", { name: "بستن" }).click();

// menu (Esc on desktop)
if (!MOBILE) await page.keyboard.press("Escape");
else await page.getByRole("button", { name: "منو" }).first().click();
await page.getByRole("dialog", { name: "منو" }).waitFor();
await page.screenshot({ path: `${SHOTS}/${tag}-9-menu.png` });
await page.getByRole("button", { name: /ادامهٔ بازی/ }).click();

// camera overview screenshots
await page.evaluate(() => {
  const r = window.__atomWorld;
  r.player.x = 0;
  r.player.z = 9;
  r.camera.yaw = 0.35;
  r.camera.pitch = 0.45;
  r.camera.distance = 6.5;
});
await page.waitForTimeout(4000);
await page.screenshot({ path: `${SHOTS}/${tag}-10-overview.png` });
await page.evaluate(() => {
  const r = window.__atomWorld;
  r.player.x = 1.5;
  r.player.z = 2.5;
  r.camera.yaw = -0.9;
  r.camera.pitch = 0.25;
  r.camera.distance = 5;
});
await page.waitForTimeout(4000);
await page.screenshot({ path: `${SHOTS}/${tag}-11-stairs.png` });
await page.evaluate(() => {
  const r = window.__atomWorld;
  r.player.x = 0.5;
  r.player.z = 3.5;
  r.camera.yaw = Math.PI / 2 + 0.25;
  r.camera.pitch = 0.2;
  r.camera.distance = 5.5;
});
await page.waitForTimeout(4000);
await page.screenshot({ path: `${SHOTS}/${tag}-12-murals.png` });

// back to the site
await page.getByRole("link", { name: /بازگشت به سایت/ }).first().click();
await page.waitForURL((u) => !u.pathname.startsWith("/atom-world"));
check(true, "back-to-site link returns to the main site");

const relevant = errors.filter((e) => !/GPU stall|WebGL warning|Automatic fallback to software WebGL/i.test(e));
if (relevant.length) console.log("console errors:\n" + relevant.join("\n"));
check(relevant.length === 0, "no page errors");
await browser.close();
