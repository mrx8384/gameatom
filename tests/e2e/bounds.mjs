/**
 * The player stays in the world (owner report 2026-10-28): a jump on the upper-floor foot-pool field used to put the
 * head into the ceiling and throw the player out of the building; the machines room is reached through the wooden
 * door at the back of the ground floor and left through its own door. Run against a started server (BASE_URL).
 */
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS ?? "tests/e2e/shots";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await (await browser.newContext({ viewport: { width: 1100, height: 700 }, locale: "fa-IR" })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const check = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`ok - ${msg}`);
};
await page.goto(BASE + "/atom-world");
await page.evaluate(() => {
  localStorage.setItem("atom-world:quality", "low");
  localStorage.setItem("atom-world:help-seen", "1");
});
await page.goto(BASE + "/atom-world?debug=1");
await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 120000 });
const place = (p, cam = {}) =>
  page.evaluate(([p, cam]) => {
    const r = window.__atomWorld;
    Object.assign(r.player, p, { vy: 0 });
    Object.assign(r.camera, { snap: true }, cam);
  }, [p, cam]);
const player = () => page.evaluate(() => ({ ...window.__atomWorld.player }));
const env = () => page.evaluate(() => window.__atomWorld.env ?? null);

// ── jumping on the foot-pool field (head reaches the ceiling) keeps you on the field
await place({ x: -2, y: 3.35, z: -11, heading: Math.PI }, { yaw: 0, pitch: 0.3, distance: 4 });
await page.waitForTimeout(600);
for (let i = 0; i < 3; i++) {
  await page.keyboard.press("Space");
  await page.waitForTimeout(1300);
}
let p = await player();
check(Math.abs(p.x + 2) < 0.6 && Math.abs(p.z + 11) < 0.6 && p.y > 3, `jumps on the foot-pool field stay on it (x ${p.x.toFixed(2)}, y ${p.y.toFixed(2)}, z ${p.z.toFixed(2)})`);
await page.screenshot({ path: `${SHOTS}/bounds-1-foot-pool-jump.png` });

// ── found outside the building (old glitch): brought back to the street start
await place({ x: 7, y: 0, z: 0, heading: 0 });
await page.waitForTimeout(800);
p = await player();
check(Math.abs(p.x) < 12 && p.z > 13.3 && p.y < -0.3, `a player outside the building is brought back to the sidewalk (x ${p.x.toFixed(2)}, z ${p.z.toFixed(2)})`);

// ── walking past the end of the sidewalk is not possible
await place({ x: 11.4, y: -0.68, z: 15, heading: Math.PI / 2 }, { yaw: -Math.PI / 2, pitch: 0.2, distance: 3 });
await page.keyboard.down("KeyW");
await page.waitForTimeout(1500);
await page.keyboard.up("KeyW");
p = await player();
check(p.x < 12, `the end of the sidewalk stops the player (x ${p.x.toFixed(2)})`);

// ── the wooden door at the back of the ground floor leads to the machines room
await place({ x: 1.6, y: 0, z: -11.2, heading: Math.PI }, { yaw: 0, pitch: 0.25, distance: 3.5 });
await page.waitForTimeout(700);
await page.screenshot({ path: `${SHOTS}/bounds-2-zone-door.png` });
check(await page.getByText("ورود به ماشین‌آلات راه‌سازی").first().isVisible(), "prompt «ورود به ماشین‌آلات راه‌سازی» at the back door");
await page.keyboard.down("KeyW");
const inZone = await page.waitForFunction(() => window.__atomWorld.player.x > 30, null, { timeout: 15000 }).then(() => true, () => false);
await page.keyboard.up("KeyW");
check(inZone, "walking into the back door goes to the machines room");
await page.waitForTimeout(1500);
await page.screenshot({ path: `${SHOTS}/bounds-3-zone.png` });
// jumping in the low room keeps you inside
await page.keyboard.press("Space");
await page.waitForTimeout(1300);
p = await player();
check(p.x > 37.8 && p.x < 44.2 && p.z > -3 && p.z < 4.2, `a jump in the machines room stays inside (x ${p.x.toFixed(2)}, z ${p.z.toFixed(2)})`);
// and its door leads back next to the hall's back door
await page.evaluate(() => {
  const r = window.__atomWorld;
  Object.assign(r.player, { x: 43.4, z: 2.6, heading: 0, vy: 0 });
  Object.assign(r.camera, { snap: true, yaw: Math.PI }); // W walks the way the camera looks: towards the door
});
await page.waitForTimeout(400);
await page.keyboard.down("KeyW");
const back = await page.waitForFunction(() => window.__atomWorld.player.x < 10, null, { timeout: 15000 }).then(() => true, () => false);
await page.keyboard.up("KeyW");
p = await player();
check(back && Math.abs(p.x - 1.6) < 1 && p.z < -10, `the room's door leads back to the hall's back door (x ${p.x.toFixed(2)}, z ${p.z.toFixed(2)})`);
await page.waitForTimeout(1500);
p = await player();
check(p.x < 10, "no bounce back into the machines room");
check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
