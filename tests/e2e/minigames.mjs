/**
 * Mini-games + admin-panel data: opens the air-hockey and excavator mini-games from the world,
 * plays a little with mouse / keys / joysticks, forces the end of each round and checks the
 * result card; then loads machine info from a mocked site endpoint (?machinesUrl=) and checks
 * the info panel shows it. Usage: BASE_URL=http://localhost:3000 node tests/e2e/minigames.mjs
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

async function open(opts, query = "") {
  const ctx = await browser.newContext({ locale: "fa-IR", ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE + "/atom-world");
  await page.evaluate(() => {
    localStorage.setItem("atom-world:quality", "low");
    localStorage.setItem("atom-world:help-seen", "1");
    localStorage.removeItem("atom-world:best:construction-excavator");
  });
  await page.goto(BASE + "/atom-world?debug=1" + query);
  await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
  await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 120000 });
  return { ctx, page, errors };
}

async function openFromList(page, name) {
  await page.getByRole("button", { name: "منو" }).first().click();
  await page.getByRole("button", { name: /بازی‌ها و خدمات/ }).click();
  const item = page.getByRole("listitem").filter({ hasText: name });
  await item.getByRole("button", { name: /مینی‌گیم/ }).click();
}

const frameloop = (page) => page.evaluate(() => window.__atomWorldRenderer?.getContext?.() && document.querySelector("canvas") !== null);

const ONLY = process.env.ONLY ?? "";
const run = (k) => !ONLY || ONLY.split(",").includes(k);

// ── desktop: air hockey from the info panel
if (run("hockey")) {
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 720 } });
  await page.evaluate(() => {
    const r = window.__atomWorld;
    Object.assign(r.player, { x: -1.3, z: 6.9, y: 0, heading: Math.PI });
    r.camera.snap = true;
  });
  await page.getByRole("button", { name: /مشاهده بازی ایرهاکی/ }).click();
  await page.getByRole("dialog", { name: /ایرهاکی/ }).waitFor();
  await page.getByRole("button", { name: /مینی‌گیم ایرهاکی/ }).click();
  const dlg = page.getByRole("dialog", { name: "ایرهاکی" });
  await dlg.waitFor();
  check(await frameloop(page), "3D canvas still mounted (paused) under the mini-game");
  const res = await new AxeBuilder({ page }).disableRules(["region"]).analyze();
  const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  check(bad.length === 0, `mini-game intro accessibility${bad.length ? " → " + bad.map((v) => v.id).join(", ") : ""}`);
  await page.getByRole("button", { name: "سخت" }).click();
  await page.getByRole("button", { name: "شروع بازی" }).click();
  // against the computer: the other ATOM character (boy → girl) walks in first
  const rival = page.locator("[data-rival]");
  await rival.waitFor();
  check((await rival.getAttribute("data-rival")) === "girl", "rival is the girl when playing as the boy");
  check(await page.getByText("دختر اتم آمد با شما بازی کند!").isVisible(), "rival arrival text");
  await page.waitForTimeout(2300);
  await page.screenshot({ path: new URL("./shots/opponent-intro.png", import.meta.url).pathname });
  await rival.waitFor({ state: "detached", timeout: 8000 });
  check(true, "rival intro ends by itself");
  await page.waitForFunction(() => window.__atomMiniGame && !document.body.innerText.includes("شروع!"), null, { timeout: 30000 });
  await page.waitForTimeout(2600);
  const box = await page.locator("canvas").last().boundingBox();
  const before = await page.evaluate(() => ({ ...window.__atomMiniGame.player }));
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5);
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => ({ ...window.__atomMiniGame.player }));
  check(Math.hypot(after.x - before.x, after.y - before.y) > 0.05, "the mallet follows the mouse");
  check(await page.evaluate(() => window.__atomMiniGame.difficulty === "hard"), "difficulty choice is used");
  await page.screenshot({ path: `${SHOTS}/mg-hockey-desktop.png` });
  // pause with Esc, resume
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "ادامهٔ بازی" }).waitFor();
  const t0 = await page.evaluate(() => window.__atomMiniGame.elapsed);
  await page.waitForTimeout(1200);
  check((await page.evaluate(() => window.__atomMiniGame.elapsed)) === t0, "Esc pauses the match");
  await page.getByRole("button", { name: "ادامهٔ بازی" }).click();
  // force the winning goal
  await page.evaluate(() => {
    const s = window.__atomMiniGame;
    s.score.player = 4;
    s.pause = 0;
    s.ai.x = s.aiTarget.x = 0.4;
    s.aiThink = 99;
    Object.assign(s.puck, { x: 0, y: -0.8, vx: 0, vy: -4 });
  });
  await page.getByText("🏆 بردید!").waitFor({ timeout: 30000 });
  check(true, "winning shows the result card");
  await page.screenshot({ path: `${SHOTS}/mg-hockey-result.png` });
  await page.getByRole("button", { name: "بازگشت به دنیای اتم" }).click();
  await page.getByRole("dialog", { name: "ایرهاکی" }).waitFor({ state: "detached" });
  check(await page.evaluate(() => window.__atomWorld.player.x > -2), "back in the world after the mini-game");
  check(errors.length === 0, `desktop: no page errors${errors.length ? " → " + errors[0] : ""}`);
  await ctx.close();
}

// ── desktop: seated football on the FOOTBALLS table, upper floor (owner request 2026-11-15)
if (run("seated")) {
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 720 } });
  await openFromList(page, "FOOTBALLS");
  const dlg = page.getByRole("dialog", { name: "فوتبال نشسته" });
  await dlg.waitFor();
  await page.getByRole("button", { name: "آسان" }).click();
  await page.getByRole("button", { name: "شروع بازی" }).click();
  // against the computer: the rival walks in first
  await page.locator("[data-rival]").waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "رد کردن" }).click();
  await page.waitForFunction(() => window.__atomMiniGame?.me && window.__atomMiniGame.pause <= 0, null, { timeout: 30000 });
  const box = await page.locator("canvas").last().boundingBox();
  // the foot follows the mouse across the lane
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height * 0.8);
  await page.waitForFunction(() => window.__atomMiniGame.me.x > 0.08, null, { timeout: 8000 }).catch(() => {});
  check(await page.evaluate(() => window.__atomMiniGame.me.x > 0.08), "the foot slides after the mouse");
  // let the foot arrive under the mouse before the kick test
  await page.waitForFunction(() => Math.abs(window.__atomMiniGame.me.vx) < 0.01 && window.__atomMiniGame.me.x > 0.08, null, { timeout: 8000 }).catch(() => {});
  // a click kicks: put the ball in front of the foot (test), kick it up the lane
  const hits0 = await page.evaluate(() => {
    const s = window.__atomMiniGame;
    s.pause = 0; // in case a goal was just scored: no serve pause
    Object.assign(s.ball, { x: s.me.x, y: s.me.y - 0.16, vx: 0, vy: 0 });
    return s.events.hits;
  });
  await page.mouse.down();
  await page.mouse.up();
  // the ball is fast and bounces back within a moment: check the hit itself, not the speed later
  const kicked = await page.waitForFunction((h) => window.__atomMiniGame.kicks >= 1 && window.__atomMiniGame.events.hits > h, hits0, { timeout: 5000 }).then(() => true, () => false);
  check(kicked, "a click kicks the ball up the lane");
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/mg-seated-play.png` });
  // win the match (test: score 4, ball rolling into the far goal)
  await page.evaluate(() => {
    const s = window.__atomMiniGame;
    s.score.player = 4;
    s.pause = 0;
    s.ai.x = s.aiTarget = 0.38;
    s.aiThink = 99;
    Object.assign(s.ball, { x: -0.05, y: -0.72, vx: 0, vy: -1.5 });
  });
  await dlg.getByText("بردید! قهرمان میز FOOTBALLS 🏆").waitFor({ timeout: 20000 });
  check(true, "five goals win the match");
  check(await dlg.getByText("اولین برد فوتبال نشسته").isVisible(), "the first-win achievement shows on the result card");
  await page.screenshot({ path: `${SHOTS}/mg-seated-result.png` });
  await page.getByRole("button", { name: "بازگشت به دنیای اتم" }).click();
  check(errors.length === 0, `seated football: no page errors${errors.length ? " → " + errors[0] : ""}`);
  await ctx.close();
}

// ── desktop: face painting under the stairs, by the kids' carpet (owner requests 2026-10-28 / 10-29)
if (run("face")) {
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 720 } });
  await page.evaluate(() => {
    const r = window.__atomWorld;
    // on the kids' carpet, facing the face-painting table under the stairs
    Object.assign(r.player, { x: 2.85, z: -2.9, y: 0, heading: Math.PI / 2 });
    Object.assign(r.camera, { snap: true, yaw: -Math.PI / 2 + 0.5, pitch: 0.25, distance: 3.2 });
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/mg-face-table.png` });
  await page.getByRole("button", { name: /گریم صورت/ }).first().click();
  await page.getByRole("dialog", { name: /گریم صورت/ }).waitFor();
  await page.getByRole("button", { name: /مینی‌گیم گریم صورت/ }).click();
  const dlg = page.getByRole("dialog", { name: "گریم صورت" });
  await dlg.waitFor();
  check(!(await page.locator("[data-rival]").count()), "no rival walks in for face painting");
  await page.getByRole("button", { name: "شروع بازی" }).click();
  // after the 3-2-1: the first child's clock is running
  await page.waitForFunction(() => window.__atomMiniGame?.customers && window.__atomMiniGame.timeLeft < 54.5, null, { timeout: 30000 });
  // paint with the mouse: a stroke across the left cheek in yellow
  await page.getByRole("button", { name: "زرد" }).click();
  const box = await page.locator("canvas").last().boundingBox();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.62);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width * (0.4 + i * 0.01), box.y + box.height * 0.62, { steps: 2 });
  await page.mouse.up();
  const painted = await page.evaluate(() => window.__atomMiniGame.painted.reduce((a, v) => a + (v === 3 ? 1 : 0), 0));
  check(painted > 3, `the brush paints the face in the chosen colour (${painted} cells)`);
  await page.getByRole("button", { name: /از نو/ }).click();
  check(await page.evaluate(() => window.__atomMiniGame.painted.every((v) => v === 0)), "«از نو» cleans the face");
  // the three children: an exact copy for each (test helper), then «تمام شد»
  for (let k = 0; k < 3; k++) {
    await page.waitForFunction((k) => window.__atomMiniGame.index === k && window.__atomMiniGame.showing <= 0, k, { timeout: 15000 });
    await page.evaluate(() => window.__atomMiniGame.paintTarget());
    if (k === 0) await page.screenshot({ path: `${SHOTS}/mg-face-painted.png` });
    await page.getByRole("button", { name: /تمام شد/ }).click();
    if (k === 0) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${SHOTS}/mg-face-reaction.png` });
    }
  }
  await dlg.getByText("استاد گریم!").waitFor({ timeout: 20000 });
  check(true, "three perfect faces: «استاد گریم!» result");
  check(await dlg.getByText("۱۰۰٪ شبیه").first().isVisible(), "the result lists each child's likeness");
  await page.screenshot({ path: `${SHOTS}/mg-face-result.png` });
  await page.getByRole("button", { name: "بازگشت به دنیای اتم" }).click();
  check(errors.length === 0, `face painting: no page errors${errors.length ? " → " + errors[0] : ""}`);
  await ctx.close();
}

// ── desktop: excavator from the games list, keyboard
if (run("excavator")) {
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 720 } });
  await openFromList(page, "ماشین‌آلات");
  await page.getByRole("dialog", { name: /بیل مکانیکی/ }).waitFor();
  await page.getByRole("button", { name: "شروع بازی" }).click();
  await page.waitForFunction(() => window.__atomMiniGame && !document.body.innerText.includes("شروع!"), null, { timeout: 30000 });
  await page.waitForTimeout(2600);
  const b0 = await page.evaluate(() => ({ boom: window.__atomMiniGame.boom, x: window.__atomMiniGame.baseX }));
  await page.keyboard.down("ArrowUp");
  await page.keyboard.down("d");
  await page.waitForTimeout(3000);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.up("d");
  const b1 = await page.evaluate(() => ({ boom: window.__atomMiniGame.boom, x: window.__atomMiniGame.baseX }));
  check(b1.boom > b0.boom, "↑ raises the boom");
  check(b1.x > b0.x, "D drives the tracks");
  await page.keyboard.press("Space");
  await page.waitForTimeout(800);
  check(await page.evaluate(() => window.__atomMiniGame.facing === -1), "Space swings the cab towards the truck");
  // put a full bucket over the truck and dump it with →
  await page.evaluate(() => Object.assign(window.__atomMiniGame, { swingT: 1, facing: -1, baseX: 4.3, boom: 1.1, stick: -2.28, bucket: -1.96, load: 0.34 }));
  await page.keyboard.down("ArrowRight");
  await page.waitForFunction(() => window.__atomMiniGame.score > 10, null, { timeout: 60000 });
  await page.keyboard.up("ArrowRight");
  check(true, "dumping over the truck scores");
  await page.screenshot({ path: `${SHOTS}/mg-excavator-desktop.png` });
  await page.evaluate(() => (window.__atomMiniGame.timeLeft = 0.2));
  await page.getByText(/وقت تمام شد/).first().waitFor({ timeout: 30000 });
  check(await page.getByText(/رکورد جدید/).isVisible(), "a first score is saved as the record");
  await page.screenshot({ path: `${SHOTS}/mg-excavator-result.png` });
  await page.keyboard.press("Escape");
  await page.getByRole("dialog", { name: /بیل مکانیکی/ }).waitFor({ state: "detached" });
  check(errors.length === 0, `excavator: no page errors${errors.length ? " → " + errors[0] : ""}`);
  await ctx.close();
}

// ── desktop: foot-pool, score table, achievements
if (run("pool")) {
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 720 } });
  await openFromList(page, "فوت‌پول");
  await page.getByRole("dialog", { name: /فوت‌پول/ }).waitFor();
  await page.getByRole("button", { name: "شروع بازی" }).click();
  await page.waitForFunction(() => window.__atomMiniGame && !document.body.innerText.includes("شروع!"), null, { timeout: 30000 });
  await page.waitForTimeout(2600);
  const box = await page.locator("canvas").last().boundingBox();
  // a tap does not kick
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await page.waitForTimeout(500);
  check((await page.evaluate(() => window.__atomMiniGame.kicks)) === 0, "a tap does not kick");
  // drag back (to the left) and release → kick to the right
  const sx = box.x + box.width * 0.5;
  const sy = box.y + box.height * 0.5;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx - 60, sy, { steps: 4 });
  await page.mouse.move(sx - 120, sy, { steps: 4 });
  await page.screenshot({ path: `${SHOTS}/mg-pool-aim.png` });
  await page.mouse.up();
  await page.waitForTimeout(800);
  const k = await page.evaluate(() => ({ kicks: window.__atomMiniGame.kicks, x: window.__atomMiniGame.balls[0].x }));
  check(k.kicks === 1, "drag and release kicks the white ball");
  check(k.x > -1.2 + 0.05, "the kick goes opposite to the drag");
  await page.screenshot({ path: `${SHOTS}/mg-pool-desktop.png` });
  // finish the table
  await page.evaluate(() => {
    const s = window.__atomMiniGame;
    s.balls.forEach((b) => (b.vx = b.vy = 0));
    Object.assign(s, { pocketed: 8, kicks: 12, scratches: 0, score: 680, over: true, moving: false });
  });
  await page.getByText("🏆 میز پاک شد!").waitFor({ timeout: 30000 });
  check(await page.getByText(/دستاورد جدید: میز پاک/).isVisible(), "new achievement shown on the result card");
  await page.getByLabel("نام شما برای جدول امتیاز").fill("آزمون اتم");
  await page.getByRole("button", { name: "ثبت امتیاز" }).click();
  await page.getByText(/ثبت شد — رتبهٔ ۱/).waitFor();
  await page.locator("li", { hasText: "آزمون اتم" }).first().waitFor({ timeout: 10000 });
  check(true, "score appears in the table");
  await page.screenshot({ path: `${SHOTS}/mg-pool-result.png` });
  await page.getByRole("button", { name: "بازگشت به دنیای اتم" }).click();
  await page.getByRole("button", { name: "منو" }).first().click();
  await page.getByRole("button", { name: /امتیازها و دستاوردها/ }).click();
  await page.getByRole("tab", { name: /فوت‌پول/ }).click();
  await page.getByRole("tabpanel").getByText("آزمون اتم").waitFor({ timeout: 10000 });
  check(true, "scores panel lists the saved score");
  await page.getByRole("tab", { name: /دستاوردها/ }).click();
  check(await page.getByText("به‌دست آمده ✓").first().isVisible(), "achievements tab marks earned ones");
  const res = await new AxeBuilder({ page }).disableRules(["region"]).analyze();
  const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  check(bad.length === 0, `scores panel accessibility${bad.length ? " → " + bad.map((v) => v.id).join(", ") : ""}`);
  await page.screenshot({ path: `${SHOTS}/mg-scores-panel.png` });
  check(errors.length === 0, `pool: no page errors${errors.length ? " → " + errors[0] : ""}`);
  await ctx.close();
}

// ── phones: excavator joysticks (portrait + landscape), hockey touch
for (const vp of [
  { name: "portrait", viewport: { width: 390, height: 844 } },
  { name: "landscape", viewport: { width: 844, height: 390 } },
].filter(() => run("touch"))) {
  const { ctx, page, errors } = await open({ viewport: vp.viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await openFromList(page, "ماشین‌آلات");
  await page.getByRole("button", { name: "شروع بازی" }).click();
  await page.waitForFunction(() => window.__atomMiniGame && !document.body.innerText.includes("شروع!"), null, { timeout: 30000 });
  await page.waitForTimeout(2600);
  const sticks = page.getByRole("application");
  check((await sticks.count()) === 2, `${vp.name}: two joysticks`);
  const layout = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("[role=application], button, [role=application] ~ span, span:has(+ [role=application])")) {
      const r = el.getBoundingClientRect();
      if (r.width) out.push({ t: el.getAttribute("aria-label") || el.textContent, ok: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1, small: el.tagName !== "SPAN" && Math.min(r.width, r.height) < 40 });
    }
    return out;
  });
  const outside = layout.filter((l) => !l.ok);
  check(outside.length === 0, `${vp.name}: controls inside the screen${outside.length ? " → " + outside.map((o) => o.t).join(", ") : ""}`);
  const small = layout.filter((l) => l.small);
  check(small.length === 0, `${vp.name}: touch targets ≥ 40px${small.length ? " → " + small.map((o) => o.t).join(", ") : ""}`);
  // right stick up = boom up (drag with a touch-like pointer)
  const rs = await sticks.nth(1).boundingBox();
  const boom0 = await page.evaluate(() => window.__atomMiniGame.boom);
  const cx = rs.x + rs.width / 2;
  const cy = rs.y + rs.height / 2;
  await sticks.nth(1).dispatchEvent("pointerdown", { pointerId: 7, clientX: cx, clientY: cy, pointerType: "touch", isPrimary: true, buttons: 1 });
  await sticks.nth(1).dispatchEvent("pointermove", { pointerId: 7, clientX: cx, clientY: cy - rs.height / 2, pointerType: "touch", isPrimary: true, buttons: 1 });
  await page.waitForTimeout(2500);
  await sticks.nth(1).dispatchEvent("pointerup", { pointerId: 7, clientX: cx, clientY: cy, pointerType: "touch", isPrimary: true });
  check((await page.evaluate(() => window.__atomMiniGame.boom)) > boom0, `${vp.name}: right joystick up raises the boom`);
  await page.screenshot({ path: `${SHOTS}/mg-excavator-${vp.name}.png` });
  await page.getByRole("button", { name: "خروج از مینی‌گیم" }).click();
  // hockey on touch
  await openFromList(page, "ایرهاکی");
  await page.getByRole("button", { name: "شروع بازی" }).click();
  await page.waitForFunction(() => window.__atomMiniGame && !document.body.innerText.includes("شروع!"), null, { timeout: 30000 });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${SHOTS}/mg-hockey-${vp.name}.png` });
  await page.getByRole("button", { name: "خروج از مینی‌گیم" }).click();
  await openFromList(page, "فوت‌پول");
  await page.getByRole("button", { name: "شروع بازی" }).click();
  await page.waitForFunction(() => window.__atomMiniGame && !document.body.innerText.includes("شروع!"), null, { timeout: 30000 });
  await page.waitForTimeout(2600);
  const pc = await page.locator("canvas").last().boundingBox();
  const px = pc.x + pc.width / 2;
  const py = pc.y + pc.height / 2;
  const cv = page.locator("canvas").last();
  await cv.dispatchEvent("pointerdown", { pointerId: 9, clientX: px, clientY: py, pointerType: "touch", isPrimary: true, buttons: 1 });
  await cv.dispatchEvent("pointermove", { pointerId: 9, clientX: px, clientY: py + 90, pointerType: "touch", isPrimary: true, buttons: 1 });
  await cv.dispatchEvent("pointerup", { pointerId: 9, clientX: px, clientY: py + 90, pointerType: "touch", isPrimary: true });
  await page.waitForTimeout(600);
  check((await page.evaluate(() => window.__atomMiniGame.kicks)) === 1, `${vp.name}: foot-pool kick by touch drag`);
  await page.screenshot({ path: `${SHOTS}/mg-pool-${vp.name}.png` });
  check(errors.length === 0, `${vp.name}: no page errors${errors.length ? " → " + errors[0] : ""}`);
  await ctx.close();
}

// ── two players on one phone (air hockey: two fingers at once; foot-pool: turns)
if (run("twoplayer")) {
  const { ctx, page, errors } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await openFromList(page, "ایرهاکی");
  await page.getByRole("button", { name: /دونفره روی یک گوشی/ }).click();
  check(!(await page.getByRole("group", { name: "سطح حریف" }).count()), "2P hockey: no opponent level to choose");
  await page.getByRole("button", { name: "شروع بازی" }).click();
  await page.waitForFunction(() => window.__atomMiniGame?.twoPlayer && !document.body.innerText.includes("شروع!"), null, { timeout: 30000 });
  await page.waitForTimeout(2600);
  const cv = page.locator("canvas").last();
  const b = await cv.boundingBox();
  const touch = (type, id, x, y) => cv.dispatchEvent(type, { pointerId: id, clientX: b.x + x, clientY: b.y + y, pointerType: "touch", isPrimary: id === 1, buttons: type === "pointerup" ? 0 : 1 });
  // finger 1 on the bottom half, finger 2 on the top half, both moving at the same time
  await touch("pointerdown", 1, b.width * 0.5, b.height * 0.8);
  await touch("pointerdown", 2, b.width * 0.5, b.height * 0.2);
  await touch("pointermove", 1, b.width * 0.8, b.height * 0.75);
  await touch("pointermove", 2, b.width * 0.2, b.height * 0.25);
  await page.waitForTimeout(2500);
  const m = await page.evaluate(() => ({ p: { ...window.__atomMiniGame.player }, a: { ...window.__atomMiniGame.ai } }));
  check(m.p.x > 0.15 && m.p.y > 0, "2P hockey: bottom finger moves the green mallet");
  check(m.a.x < -0.15 && m.a.y < 0, "2P hockey: top finger moves the pink mallet at the same time");
  await touch("pointerup", 1, b.width * 0.8, b.height * 0.75);
  await touch("pointerup", 2, b.width * 0.2, b.height * 0.25);
  check(await page.getByText("بازیکن ۲ (صورتی)").first().isVisible(), "2P hockey: score bar names both players");
  await page.screenshot({ path: `${SHOTS}/mg-2p-hockey.png` });
  await page.evaluate(() => {
    const s = window.__atomMiniGame;
    s.score.player = 4;
    s.pause = 0;
    Object.assign(s.ai, { x: 0.4 });
    s.target2 = { x: 0.4, y: -0.8 };
    Object.assign(s.puck, { x: 0, y: -0.8, vx: 0, vy: -4 });
  });
  await page.getByText(/بازیکن ۱ \(سبز\) برد/).waitFor({ timeout: 30000 });
  check(!(await page.getByLabel("نام شما برای جدول امتیاز").count()), "2P hockey: result without the score table form");
  await page.screenshot({ path: `${SHOTS}/mg-2p-hockey-result.png` });
  await page.getByRole("button", { name: "بازگشت به دنیای اتم" }).click();

  await openFromList(page, "فوت‌پول");
  await page.getByRole("button", { name: /دونفره روی یک گوشی/ }).click();
  await page.getByRole("button", { name: "شروع بازی" }).click();
  await page.waitForFunction(() => window.__atomMiniGame?.players === 2 && !document.body.innerText.includes("شروع!"), null, { timeout: 30000 });
  await page.waitForTimeout(2600);
  check(await page.getByText("بازیکن ۱ (سبز)").first().isVisible(), "2P pool: shows whose turn it is");
  // end a kick that pocketed nothing → the turn passes
  await page.evaluate(() => Object.assign(window.__atomMiniGame, { moving: true, turnPockets: 0 }));
  await page.waitForFunction(() => window.__atomMiniGame.turn === 1, null, { timeout: 30000 });
  await page.getByText(/نوبت بازیکن ۲/).first().waitFor({ timeout: 10000 });
  check(true, "2P pool: a miss passes the turn to player 2");
  await page.screenshot({ path: `${SHOTS}/mg-2p-pool.png` });
  await page.evaluate(() => Object.assign(window.__atomMiniGame, { balls2: [3, 5], pocketed: 8, over: true, moving: false }));
  await page.getByText(/بازیکن ۲ \(صورتی\) برد/).waitFor({ timeout: 30000 });
  check(true, "2P pool: the player with more balls wins");
  await page.screenshot({ path: `${SHOTS}/mg-2p-pool-result.png` });
  check(errors.length === 0, `2P: no page errors${errors.length ? " → " + errors[0] : ""}`);
  await ctx.close();
}

// ── machine info from the site's admin panel (mocked endpoint)
if (run("admin")) {
  const ctxOpts = { viewport: { width: 1280, height: 720 } };
  const c2 = await browser.newContext({ locale: "fa-IR", ...ctxOpts });
  await c2.route((u) => u.pathname === "/mock-admin/machines.json", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ version: 1, machines: { "air-hockey": { price: "تعرفهٔ آزمایشی از پنل", description: "توضیح ویرایش‌شده در پنل مدیریت." }, "foot-pool": { listed: false } } }),
    }),
  );
  const page = await c2.newPage();
  await page.goto(BASE + "/atom-world");
  await page.evaluate(() => {
    localStorage.setItem("atom-world:quality", "low");
    localStorage.setItem("atom-world:help-seen", "1");
  });
  await page.goto(BASE + "/atom-world?debug=1&machinesUrl=/mock-admin/machines.json");
  await page.getByRole("button", { name: "شروع ماجراجویی" }).click({ timeout: 90000 });
  await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 120000 });
  await page.getByRole("button", { name: "منو" }).first().click();
  await page.getByRole("button", { name: /بازی‌ها و خدمات/ }).click();
  check(!(await page.getByRole("listitem").filter({ hasText: "فوت‌پول" }).count()), "an item hidden in the panel is not listed");
  await page.getByRole("listitem").filter({ hasText: "ایرهاکی" }).getByRole("button", { name: "اطلاعات" }).click();
  await page.getByText("تعرفهٔ آزمایشی از پنل").waitFor({ timeout: 10000 });
  check(await page.getByText("توضیح ویرایش‌شده در پنل مدیریت.").isVisible(), "info panel shows the tariff and description from the admin panel");
  await page.screenshot({ path: `${SHOTS}/mg-admin-data.png` });
  await c2.close();
}

await browser.close();
if (failures) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
