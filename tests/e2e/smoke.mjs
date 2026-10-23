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
await page.evaluate(() => {
  const r = window.__atomWorld;
  r.camera.pitch = 0.15;
  r.camera.distance = 7;
});
await page.waitForTimeout(5000);
await page.screenshot({ path: `${SHOTS}/${tag}-3b-facade.png` });
await page.evaluate(() => {
  const r = window.__atomWorld;
  r.camera.pitch = 0.28;
  r.camera.distance = 4.6;
});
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

  // walk up the entrance steps into the hall
  check(after.y < -0.3, `starts on the sidewalk outside (y = ${after.y.toFixed(2)})`);
  await page.keyboard.down("KeyW");
  const entered = await page.waitForFunction(() => window.__atomWorld.player.z < 11.5 && window.__atomWorld.player.y > -0.01, null, { timeout: 180000 }).then(() => true, () => false);
  await page.keyboard.up("KeyW");
  check(entered, "walks up the steps and in through the doorway");
  await page.evaluate(() => {
    const r = window.__atomWorld;
    Object.assign(r.player, { x: 0.6, z: 7.1, y: 0 });
    r.camera.snap = true;
  });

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
check(await page.getByRole("button", { name: /روشن/ }).isVisible(), "menu has the sound setting");
check(await page.evaluate(() => window.__atomAudio?.ready === true), "sound is running after a user gesture");
// phase 4: list of games & services → show the foot-pool field on the map
await page.getByRole("button", { name: /بازی‌ها و خدمات مجموعه/ }).click();
const list = page.getByRole("dialog", { name: "بازی‌ها و خدمات مجموعه" });
await list.waitFor();
check((await list.getByRole("listitem").count()) >= 5, "list shows the club's games and services");
await page.waitForTimeout(1500);
await page.screenshot({ path: `${SHOTS}/${tag}-9b-list.png` });
await list.getByRole("listitem").filter({ hasText: "فوت‌پول" }).getByRole("button", { name: "نمایش روی نقشه" }).click();
await page.getByRole("dialog", { name: /نقشهٔ مجموعه — طبقهٔ دوم/ }).waitFor();
check(true, "«نمایش روی نقشه» opens the map on the machine's floor");
await page.waitForTimeout(1500);
await page.screenshot({ path: `${SHOTS}/${tag}-9c-map-focus.png` });
await page.getByRole("button", { name: "بستن" }).click();
// counter: info panel with a link to the online shop
await page.evaluate(() => {
  const r = window.__atomWorld;
  Object.assign(r.player, { x: 2.2, z: 3.1, y: 0, heading: Math.PI / 2 });
  r.camera.snap = true;
});
await page.waitForFunction(() => document.body.innerText.includes("پیشخوان و فروشگاه اتم"), null, { timeout: 30000 });
if (MOBILE) await page.getByRole("button", { name: "تعامل" }).click();
else await page.keyboard.press("KeyE");
const shopLink = page.getByRole("link", { name: /ورود به فروشگاه آنلاین اتم/ });
await shopLink.waitFor({ timeout: 10000 });
check((await shopLink.getAttribute("href")) === "/shop", "counter panel links to the site's shop");
await page.getByRole("button", { name: "بازگشت به بازی" }).click();
if (!MOBILE) await page.keyboard.press("Escape");
else await page.getByRole("button", { name: "منو" }).first().click();
await page.getByRole("dialog", { name: "منو" }).waitFor();
await page.getByRole("button", { name: /ادامهٔ بازی/ }).click();

// phase 2: climb the stairs (walk, no teleport) to the upper floor
if (!MOBILE) {
  await page.evaluate(() => {
    const r = window.__atomWorld;
    Object.assign(r.player, { x: 3.95, z: 1.0, y: 0, heading: Math.PI });
    r.camera.yaw = 0;
    r.camera.snap = true;
  });
  await page.keyboard.down("KeyW");
  const climbed = await page.waitForFunction(() => window.__atomWorld.player.y > 2.85, null, { timeout: 180000 }).then(() => true, () => false);
  await page.keyboard.up("KeyW");
  check(climbed, "stairs are climbable to the upper floor");
  await page.waitForFunction(() => document.body.innerText.includes("طبقهٔ دوم"), null, { timeout: 30000 });
  check(true, "HUD shows «طبقهٔ دوم»");
  await page.screenshot({ path: `${SHOTS}/${tag}-13-stairs-top.png` });
  await page.evaluate(() => {
    const r = window.__atomWorld;
    Object.assign(r.player, { x: -1.9, z: -8.6, y: 2.9, heading: Math.PI });
    r.camera.yaw = 0.3;
    r.camera.pitch = 0.3;
    r.camera.distance = 4.5;
    r.camera.snap = true;
  });
  await page.waitForFunction(() => document.body.innerText.includes("مشاهده زمین فوت‌پول"), null, { timeout: 30000 });
  check(true, "foot-pool field prompt on the upper floor");
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${SHOTS}/${tag}-14-upper-footpool.png` });
  await page.evaluate(() => {
    const r = window.__atomWorld;
    Object.assign(r.player, { x: 2.2, z: -6.6, y: 2.9, heading: Math.PI });
    r.camera.yaw = -0.5;
    r.camera.pitch = 0.25;
    r.camera.distance = 4;
    r.camera.snap = true;
  });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${SHOTS}/${tag}-15-upper-footballs.png` });

  // construction zone via the menu, and back through its exit
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /دنیای ماشین‌آلات راه‌سازی/ }).click();
  await page.waitForFunction(() => window.__atomWorld.player.x > 30, null, { timeout: 30000 });
  await page.waitForFunction(() => document.body.innerText.includes("معرفی بازی ماشین‌آلات راه‌سازی"), null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${SHOTS}/${tag}-16-zone.png` });
  await page.keyboard.press("KeyE");
  await page.getByRole("dialog", { name: /ماشین‌آلات راه‌سازی/ }).waitFor({ timeout: 10000 });
  check(true, "construction zone info panel opens");
  await page.getByRole("button", { name: "بازگشت به بازی" }).click();
  await page.evaluate(() => {
    const r = window.__atomWorld;
    r.camera.yaw = 0.9;
    r.camera.pitch = 0.55;
    r.camera.distance = 3.2;
  });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${SHOTS}/${tag}-17-zone-pit.png` });
  await page.evaluate(() => {
    const r = window.__atomWorld;
    Object.assign(r.player, { x: 43.4, z: 2.9 });
  });
  await page.waitForFunction(() => document.body.innerText.includes("بازگشت به سالن اصلی"), null, { timeout: 30000 });
  await page.keyboard.press("KeyE");
  await page.waitForFunction(() => window.__atomWorld.player.x < 10, null, { timeout: 30000 });
  check(true, "zone exit returns to the hall");
}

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
