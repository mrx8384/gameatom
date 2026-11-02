/**
 * Gaming center (phase 13): reached by its real path from the street, loaded on demand, stations,
 * counter, chalkboard, map, and back to the street with the same character.
 * Usage: BASE_URL=http://localhost:3000 node tests/e2e/gaming-center.mjs  (needs a running server)
 */
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS ?? "tests/e2e/shots";
const QUALITY = process.env.QUALITY ?? "low";
const { mkdirSync } = await import("node:fs");
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await (await browser.newContext({ viewport: { width: 1366, height: 800 }, locale: "fa-IR" })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(m.text()));
const gcRequests = [];
page.on("request", (r) => r.url().includes("/envs/gaming-center/") && gcRequests.push(r.url()));

const check = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`ok - ${msg}`);
};
const hud = (text, timeout = 30000) => page.waitForFunction((t) => document.body.innerText.includes(t), text, { timeout }).then(() => true, () => false);
const place = (p, cam = {}) =>
  page.evaluate(
    ([p, cam]) => {
      const r = window.__atomWorld;
      Object.assign(r.player, p, { vy: 0 });
      Object.assign(r.camera, { snap: true }, cam);
    },
    [p, cam],
  );
const player = () => page.evaluate(() => ({ ...window.__atomWorld.player }));
const sceneHas = (name) => page.evaluate((n) => (window.__atomWorldScene?.getObjectByName(n)?.children.length ?? 0) > 0, name);

await page.goto(BASE + "/atom-world");
await page.evaluate((q) => localStorage.setItem("atom-world:quality", q), QUALITY);
await page.goto(BASE + "/atom-world?debug=1&keepQuality=1");
await page.getByRole("button", { name: /دختر اتم/ }).click();
await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
await page.waitForFunction(() => !!window.__atomWorld, null, { timeout: 30000 });
await page.waitForFunction(() => !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 60000 });
const gotIt = page.getByRole("button", { name: "متوجه شدم" });
if (await gotIt.isVisible().catch(() => false)) await gotIt.click();
await page.waitForTimeout(2500);

// ── on demand: nothing of the gaming center is downloaded at the start
check(!(await sceneHas("env:gaming-center")), "gaming-center scene is not loaded at the start");
check(
  await page
    .waitForFunction(() => ["visitor-street-heavy", "visitor-street-slim"].every((n) => window.__atomWorldScene?.getObjectByName(n)?.position.y < -0.5), null, { timeout: 15000 })
    .then(() => true, () => false),
  "a heavy and a slim passer-by walk on the sidewalk (also on low graphics)",
);
check(gcRequests.filter((u) => !u.includes("street-door-view")).length === 0, "no gaming-center wall art downloaded at the start");

// ── walk along the sidewalk to the door under the orange sign
const start = await player();
await place({ x: 9.25, z: start.z - 1.4, heading: Math.PI }, { yaw: 0, pitch: 0.22, distance: 4.2 });
check(await hud("پایین رفتن به گیم‌نت"), "prompt «پایین رفتن به گیم‌نت» at the street door");
await page.waitForFunction(() => (window.__atomWorldScene?.getObjectByName("env:gaming-center")?.children.length ?? 0) > 0, null, { timeout: 60000 });
check(true, "walking up to the door starts loading the gaming center");
await page.waitForTimeout(3000);
await page.screenshot({ path: `${SHOTS}/gc-01-street-door.png` });

await page.keyboard.down("KeyW");
const went = await page.waitForFunction(() => window.__atomWorld.player.x > 70, null, { timeout: 30000 }).then(() => true, () => false);
await page.keyboard.up("KeyW");
check(went, "walking into the door goes down to the gaming center");
check(await hud("راه‌پلهٔ گیم‌نت"), "HUD shows «راه‌پلهٔ گیم‌نت»");
check(!(await page.getByRole("button", { name: "شروع ماجراجویی" }).isVisible().catch(() => false)), "no character selection again (same character)");
await page.waitForTimeout(3000);
await page.screenshot({ path: `${SHOTS}/gc-02-stairs-top.png` });

// ── walk down the 14 steps (westwards) and through the stair door in the east wall, next to station 5
await page.evaluate(() => Object.assign(window.__atomWorld.camera, { yaw: Math.PI / 2, pitch: 0.2, distance: 3.2, snap: true }));
await page.keyboard.down("KeyW");
const down = await page.waitForFunction(() => window.__atomWorld.player.x < 84.4 && window.__atomWorld.player.y < 0.05, null, { timeout: 120000 }).then(() => true, () => false);
await page.keyboard.up("KeyW");
const bottom = await player();
check(down && bottom.z > 4.6 && bottom.z < 7, `walked down the stairs into the hall by station 5 (x ${bottom.x.toFixed(2)}, y ${bottom.y.toFixed(2)}, z ${bottom.z.toFixed(2)})`);
check(await hud("🎮 گیم‌نت"), "HUD shows «🎮 گیم‌نت»");
// the 3D models of the stations stand where their interaction points are (not only the data)
const modelAt = await page.evaluate(() => {
  const o = window.__atomWorldScene.getObjectByName("item:gc-station-5");
  if (!o) return null;
  o.updateWorldMatrix(true, false);
  const p = o.getWorldPosition(o.position.clone());
  return [p.x, p.z];
});
check(modelAt && Math.abs(modelAt[0] - 82.6) < 0.01 && Math.abs(modelAt[1] - 6.55) < 0.01, `station 5's model stands at its place (${modelAt?.map((v) => v.toFixed(2)).join(", ")})`);
// just inside the stair door, looking into the hall: the counter is on the right (owner)
await place({ x: 83.6, z: 5.6, y: 0, heading: -Math.PI / 2 }, { yaw: Math.PI / 2, pitch: 0.2, distance: 3.4 });
await page.waitForTimeout(4000);
await page.screenshot({ path: `${SHOTS}/gc-02b-enter-hall.png` });

// ── views
const views = [
  ["gc-03-hall-counter", { x: 81.5, z: -0.5, y: 0, heading: Math.PI }, { yaw: 0.25, pitch: 0.18, distance: 4.5 }],
  ["gc-04-west-murals", { x: 78.5, z: 2.0, y: 0, heading: -Math.PI / 2 }, { yaw: -Math.PI / 2 + Math.PI, pitch: 0.12, distance: 4.0 }],
  ["gc-05-east-castle-arch", { x: 82.0, z: 1.5, y: 0, heading: Math.PI / 2 }, { yaw: Math.PI / 2 + Math.PI + 0.35, pitch: 0.12, distance: 3.6 }],
  ["gc-06-stations-5-6", { x: 81.4, z: 3.6, y: 0, heading: 0 }, { yaw: Math.PI, pitch: 0.15, distance: 3.2 }],
  ["gc-07-train", { x: 77.5, z: -8.4, y: 0, heading: Math.PI }, { yaw: 0, pitch: 0.2, distance: 3.2 }],
];
for (const [name, p, cam] of views) {
  await place(p, cam);
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}
check(await hud("اتاق قطار"), "HUD names the train room");

// ── station 1 (PS5) and a PS4 station
await place({ x: 80.3, z: -2.95, y: 0, heading: Math.PI }, { yaw: 0, pitch: 0.25, distance: 3 });
check(await hud("سیستم ۱ (پلی‌استیشن ۵)"), "prompt for station 1 (PS5)");
await page.keyboard.press("KeyE");
await page.getByRole("dialog", { name: /پلی‌استیشن ۵/ }).waitFor({ timeout: 10000 });
check(true, "station 1 info panel opens");
await page.screenshot({ path: `${SHOTS}/gc-08-ps5-panel.png` });
check(await hud("تعرفهٔ این بازی هنوز در سایت ثبت نشده است"), "no invented price: tariff not registered yet");

// ── phase 15: the controller challenge at station 1 (PS5) introduces the gaming center
await page.getByRole("button", { name: /مینی‌گیم کنسول گیم‌نت/ }).click();
// the station's console boots to its home screen (like a PS5 here: station 1)
await page.getByRole("listbox", { name: "بازی‌های این کنسول" }).waitFor({ timeout: 15000 });
check(await page.getByText("PS5 · سیستم ۱").isVisible(), "the console home screen of station 1 (PS5)");
await page.screenshot({ path: `${SHOTS}/gc-09b-console-home.png` });
await page.getByRole("option", { name: /چالش دستهٔ گیم‌نت/ }).click();
await page.getByRole("button", { name: "✕ شروع" }).click();
await page.getByRole("dialog", { name: /چالش دستهٔ گیم‌نت/ }).waitFor({ timeout: 15000 });
await page.getByRole("button", { name: "شروع بازی" }).click();
await page.waitForFunction(() => window.__atomMiniGame?.prompt, null, { timeout: 20000 });
check(await page.locator('[role="group"][aria-label="دستهٔ بازی"]').getByText("PS5").isVisible(), "a white PS5 controller at station 1");
const KEY = { triangle: "i", circle: "l", cross: "k", square: "j", up: "ArrowUp", right: "ArrowRight", down: "ArrowDown", left: "ArrowLeft" };
for (let i = 0; i < 6; i++) {
  const p = await page.waitForFunction(() => window.__atomMiniGame?.prompt, null, { timeout: 10000 }).then((h) => h.jsonValue());
  await page.keyboard.press(KEY[p]);
}
const mid = await page.evaluate(() => ({ hits: window.__atomMiniGame.hits, score: window.__atomMiniGame.score }));
check(mid.hits === 6 && mid.score > 60, `right buttons score (${mid.hits} hits, ${mid.score} points)`);
await page.screenshot({ path: `${SHOTS}/gc-10-controller-game.png` });
// a wrong button on the on-screen controller costs a life (until none are left)
for (let i = 0; i < 3; i++) {
  const p = await page.waitForFunction(() => window.__atomMiniGame?.prompt, null, { timeout: 10000 }).then((h) => h.jsonValue());
  await page.getByRole("button", { name: p === "circle" ? "ضربدر" : "دایره", exact: true }).dispatchEvent("pointerdown");
}
await page.getByText("جان‌ها تمام شد!").waitFor({ timeout: 10000 });
check(await page.getByText("این سیستم: سیستم ۱ — پلی‌استیشن ۵").isVisible(), "the result introduces this station (1, PS5)");
check(await page.getByText(/پلی‌استیشن ۴: سیستم‌های ۲، ۳، ۴، ۵، ۶، ۸/).isVisible(), "…and the gaming center's PS4 stations");
await page.screenshot({ path: `${SHOTS}/gc-11-controller-result.png` });

// ── back to the console home (🏠) and switch to the other game: «شهر اتم»
await page.getByRole("button", { name: "🏠 بازی دیگر" }).click();
await page.getByRole("listbox", { name: "بازی‌های این کنسول" }).waitFor({ timeout: 15000 });
// the selected tile opens with one tap; another tile is selected first
const cityTile = page.getByRole("option", { name: /شهر اتم/ });
if ((await cityTile.getAttribute("aria-selected")) !== "true") await cityTile.click();
await cityTile.click();
await page.getByRole("dialog", { name: /شهر اتم/ }).waitFor({ timeout: 15000 });
check(await page.getByText("بدون خشونت").first().isVisible(), "Atom City says it is GTA-style without violence");
await page.getByRole("button", { name: "شروع بازی" }).click();
await page.waitForFunction(() => window.__atomMiniGame?.mission && window.__atomMiniGame.time > 0.2, null, { timeout: 20000 });
check(
  await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] canvas')].some((c) => !!c.getContext("webgl2"))),
  "Atom City is drawn in 3D (WebGL)",
);
// on foot, W walks where the camera looks (north at the start, towards the taxi)
const foot0 = await page.evaluate(() => window.__atomMiniGame.player.y);
await page.keyboard.down("KeyW");
await page.waitForFunction((y) => window.__atomMiniGame.player.y < y - 0.4, foot0, { timeout: 8000 }).catch(() => {});
await page.keyboard.up("KeyW");
check((await page.evaluate(() => window.__atomMiniGame.player.y)) < foot0 - 0.4, "W walks forward, the way the camera looks");
await page.screenshot({ path: `${SHOTS}/gc-12a-city-3d.png` });
await page.keyboard.press("KeyE");
check(await page.waitForFunction(() => window.__atomMiniGame.player.car !== null, null, { timeout: 5000 }).then(() => true, () => false), "E gets into the green ATOM taxi");
const y0 = await page.evaluate(() => window.__atomMiniGame.player.y);
await page.keyboard.down("KeyW");
// the software renderer of the test browser is slow (the game clamps long frames): wait for the distance, not a time
await page.waitForFunction((y) => window.__atomMiniGame.player.y < y - 3.5, y0, { timeout: 15000 }).catch(() => {});
await page.keyboard.up("KeyW");
const y1 = await page.evaluate(() => window.__atomMiniGame.player.y);
check(y1 < y0 - 3, `W drives the taxi (${(y0 - y1).toFixed(1)} m north)`);
await page.waitForTimeout(800);
await page.screenshot({ path: `${SHOTS}/gc-12-city-driving.png` });
// a fare: stop at the passenger, then at the destination (the test moves the taxi there)
for (const stage of ["pickup", "dest"]) {
  await page.evaluate((st) => {
    const s = window.__atomMiniGame;
    const car = s.cars.find((c) => c.id === s.player.car);
    const p = st === "pickup" ? s.mission.pickup : s.mission.dest;
    Object.assign(car, { x: p.x, y: p.y, speed: 0 });
  }, stage);
  // slow software renderer: wait for the game to notice the stop, not for a fixed time
  if (stage === "pickup") await page.waitForFunction(() => window.__atomMiniGame.mission?.stage !== "pickup", null, { timeout: 10000 }).catch(() => {});
  else await page.waitForFunction(() => window.__atomMiniGame.deliveries >= 1, null, { timeout: 10000 }).catch(() => {});
}
const city = await page.evaluate(() => ({ d: window.__atomMiniGame.deliveries, m: window.__atomMiniGame.money }));
check(city.d === 1 && city.m >= 40, `a fare is paid (${city.m})`);
await page.screenshot({ path: `${SHOTS}/gc-13-city-fare.png` });
await page.getByRole("button", { name: "صفحهٔ اصلی کنسول" }).click();
await page.getByRole("listbox", { name: "بازی‌های این کنسول" }).waitFor({ timeout: 15000 });
check(true, "🏠 in the title bar goes back to the console home");

// ── third console game: «فوتبال اتم» (3-on-3 futsal)
const ballTile = page.getByRole("option", { name: /فوتبال اتم/ });
if ((await ballTile.getAttribute("aria-selected")) !== "true") await ballTile.click();
await ballTile.click();
await page.getByRole("dialog", { name: /فوتبال اتم/ }).waitFor({ timeout: 15000 });
await page.getByRole("button", { name: "شروع بازی" }).click();
// playing as the girl: the boy walks in to play against her («رد کردن» skips the rest)
const rival = page.locator("[data-rival]");
await rival.waitFor({ timeout: 10000 });
check((await rival.getAttribute("data-rival")) === "boy" && (await page.getByText("پسر اتم آمد با شما بازی کند!").isVisible()), "rival is the boy when playing as the girl");
await page.waitForTimeout(2200);
await page.screenshot({ path: `${SHOTS}/gc-14a-rival.png` });
await page.getByRole("button", { name: "رد کردن" }).click();
await rival.waitFor({ state: "detached", timeout: 5000 });
await page.waitForFunction(() => window.__atomMiniGame?.players && window.__atomMiniGame.pause <= 0, null, { timeout: 20000 });
check(
  await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] canvas')].some((c) => !!c.getContext("webgl2"))),
  "Atom football is drawn in 3D (WebGL)",
);
const bx0 = await page.evaluate(() => window.__atomMiniGame.ball.x);
await page.keyboard.down("KeyD");
// the test browser's software WebGL is slow (the game clamps long frames): wait for the distance, not a time
await page.waitForFunction((x0) => window.__atomMiniGame.ball.x > x0 + 2.5, bx0, { timeout: 15000 }).catch(() => {});
await page.keyboard.up("KeyD");
const ball1 = await page.evaluate(() => ({ x: window.__atomMiniGame.ball.x, mine: window.__atomMiniGame.ball.owner === window.__atomMiniGame.controlled }));
check(ball1.x > bx0 + 2, `D dribbles the ball towards the right goal (${(ball1.x - bx0).toFixed(1)} m)`);
await page.screenshot({ path: `${SHOTS}/gc-14-football.png` });
// a shot from in front of the goal (the test puts the striker there and moves the keeper)
await page.evaluate(() => {
  const s = window.__atomMiniGame;
  const me = s.players[s.controlled];
  Object.assign(me, { x: 52, y: 18, face: 0, vx: 0, vy: 0 });
  Object.assign(s.ball, { owner: me.id, x: 53.4, y: 18 });
  for (const p of s.players) if (p.team === 1) Object.assign(p, { y: p.role === "gk" ? 30 : 4, x: 40 });
});
await page.keyboard.press("Space");
check(await page.waitForFunction(() => window.__atomMiniGame.score[0] === 1, null, { timeout: 5000 }).then(() => true, () => false), "Space shoots: goal for ATOM (1 – 0)");
check(await page.getByText("۱ – ۰").first().isVisible(), "the score shows in the title bar");
await page.getByRole("button", { name: "صفحهٔ اصلی کنسول" }).click();
await page.getByRole("listbox", { name: "بازی‌های این کنسول" }).waitFor({ timeout: 15000 });
check((await page.getByRole("option").count()) === 3, "the console has three games");
await page.getByRole("button", { name: "خروج از مینی‌گیم" }).click();
await place({ x: 82.6, z: 5.55, y: 0, heading: 0 }, { yaw: Math.PI, pitch: 0.25, distance: 3 });
check(await hud("سیستم پلی‌استیشن ۴"), "prompt for station 5 (PS4) opposite the counter");

// ── chalkboard «برگزاری تورنومنت» opens the events panel
await place({ x: 84.1, z: -4.85, y: 0, heading: Math.PI / 2 }, { yaw: -Math.PI / 2, pitch: 0.2, distance: 3 });
check(await hud("تورنومنت‌ها و رویدادها"), "prompt at the tournament chalkboard");
await page.keyboard.press("KeyE");
await page.getByRole("dialog", { name: /تورنومنت/ }).waitFor({ timeout: 10000 });
check(true, "chalkboard opens the events panel");
await page.keyboard.press("Escape");
await page.waitForTimeout(500);

// ── map (big map dialog with the gaming-center plan, stations numbered)
const closeBtn = page.getByRole("button", { name: "بازگشت به بازی" });
if (await closeBtn.isVisible().catch(() => false)) await closeBtn.click();
await page.waitForTimeout(400);
await page.getByRole("button", { name: "نقشه", exact: true }).click();
const dialog = page.getByRole("dialog").filter({ has: page.locator('svg[aria-label*="گیم‌نت"]') });
check(await dialog.waitFor({ timeout: 10000 }).then(() => true, () => false), "big map shows the gaming-center plan");
check((await dialog.locator("svg text").allTextContents()).some((t) => t.includes("پیشخوان")), "map labels the counter");
await page.waitForTimeout(800);
await page.screenshot({ path: `${SHOTS}/gc-09-map.png` });
await dialog.getByRole("button", { name: "بستن" }).click();
await page.waitForTimeout(500);

// ── back up: walk into the street door at the top of the stairs
await place({ x: 92.3, z: 5.6, y: 2.52, heading: Math.PI / 2 }, { yaw: -Math.PI / 2, pitch: 0.2, distance: 2.5 });
await page.keyboard.down("KeyW");
const out = await page.waitForFunction(() => window.__atomWorld.player.x < 20, null, { timeout: 30000 }).then(() => true, () => false);
await page.keyboard.up("KeyW");
const street = await player();
check(out && street.y < -0.3, `walking out of the street door is back on the sidewalk (x ${street.x.toFixed(2)}, y ${street.y.toFixed(2)})`);
check(await hud("ورودی مجموعه"), "HUD shows «ورودی مجموعه»");
await page.waitForTimeout(1500);
const again = await player();
check(again.x < 20, "no bounce back into the gaming center");

check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
