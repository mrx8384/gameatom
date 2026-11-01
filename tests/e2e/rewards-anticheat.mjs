/**
 * Rewards against cheating (owner 2026-11-01), run against the MAIN SITE (BASE_URL, default :3100):
 * visitors without an account play each game once; a logged-in round needs the site's start token,
 * real time and plausible numbers, and is counted once. LOGIN / PASSWORD: a test account of that site
 * (the account part is skipped without them).
 */
import { chromium } from "playwright-core";
const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const SHOTS = process.env.SHOTS ?? "tests/e2e/shots";
const LOGIN = process.env.LOGIN;
const PASSWORD = process.env.PASSWORD;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const check = (c, m) => { if (!c) throw new Error("FAIL: " + m); console.log("ok - " + m); };
const errors = [];
const enterWorld = async (page) => {
  await page.goto(BASE + "/atom-world");
  await page.evaluate(() => { localStorage.setItem("atom-world:quality", "low"); localStorage.setItem("atom-world:help-seen", "1"); });
  await page.goto(BASE + "/atom-world?debug=1");
  await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
  await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 120000 });
};
const openHockey = async (page) => {
  await page.evaluate(() => { const r = window.__atomWorld; Object.assign(r.player, { x: -1.3, z: 6.9, y: 0, heading: Math.PI }); r.camera.snap = true; });
  await page.getByRole("button", { name: /مشاهده بازی ایرهاکی/ }).click();
  await page.getByRole("button", { name: /مینی‌گیم ایرهاکی/ }).click();
  await page.getByRole("dialog", { name: "ایرهاکی" }).waitFor();
};
const playAndWin = async (page, waitMs = 0) => {
  await page.getByRole("button", { name: "شروع بازی" }).click();
  await page.locator("[data-rival]").waitFor({ timeout: 10000 }).catch(() => {});
  if (await page.getByRole("button", { name: "رد کردن" }).isVisible().catch(() => false)) await page.getByRole("button", { name: "رد کردن" }).click();
  await page.waitForFunction(() => window.__atomMiniGame?.score && window.__atomMiniGame.elapsed > 0.3, null, { timeout: 30000 });
  if (waitMs) await page.waitForTimeout(waitMs);
  await page.evaluate(() => { const s = window.__atomMiniGame; s.score.player = 4; s.pause = 0; s.ai.x = s.aiTarget.x = 0.4; s.aiThink = 99; Object.assign(s.puck, { x: 0, y: -0.8, vx: 0, vy: -4 }); });
  await page.getByText("🏆 بردید!").waitFor({ timeout: 30000 });
};

// ── a visitor without an account: one round of air hockey, then «log in»
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "fa-IR" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await enterWorld(page);
  await openHockey(page);
  check(await page.getByText(/بدون حساب کاربری: ۱ بار دیگر/).waitFor({ timeout: 10000 }).then(() => true, () => false), "guest intro: «1 more time without an account»");
  await playAndWin(page);
  check(await page.getByRole("link", { name: "ورود / ثبت‌نام" }).isVisible(), "guest result card: login instead of «دوباره»");
  check(!(await page.getByRole("button", { name: "دوباره", exact: true }).isVisible().catch(() => false)), "no «دوباره» for the guest");
  await page.screenshot({ path: `${SHOTS}/guest-result.png` });
  await page.getByRole("button", { name: "بازگشت به دنیای اتم" }).click();
  await openHockey(page);
  check(!(await page.getByRole("button", { name: "شروع بازی" }).isVisible().catch(() => false)), "guest second time: no «شروع بازی»");
  check(await page.getByText(/برای بازی دوباره/).waitFor({ timeout: 10000 }).then(() => true, () => false), "guest second time: asked to log in");
  check((await page.getByRole("link", { name: "ورود / ثبت‌نام" }).getAttribute("href")).startsWith("/login"), "the login link goes to the site's login");
  await page.screenshot({ path: `${SHOTS}/guest-locked.png` });
  await page.getByRole("button", { name: "بازگشت به دنیای اتم" }).click();
  // another game is still allowed once
  await page.evaluate(() => { const r = window.__atomWorld; Object.assign(r.player, { x: 3.2, z: -3.1, y: 0, heading: Math.PI / 2 }); r.camera.snap = true; });
  await page.getByRole("button", { name: /گریم صورت/ }).first().click();
  await page.getByRole("button", { name: /مینی‌گیم گریم صورت/ }).click();
  check(await page.getByRole("button", { name: "شروع بازی" }).isVisible(), "the limit is per game: face painting can still be played");
  await ctx.close();
}

// ── a logged-in player
if (LOGIN && PASSWORD) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "fa-IR" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE + "/login?next=/atom-world");
  await page.locator('input[autocomplete="username"]').first().fill(LOGIN);
  await page.locator('input[type="password"]').first().fill(PASSWORD);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL((u) => u.pathname === "/atom-world", { timeout: 30000 });
  const post = (path, data) => page.request.post(BASE + "/api/game-rewards" + path, { data, headers: { origin: BASE } });
  const win = { won: true, hard: true, goals: 5, against: 0, seconds: 20 };
  const r0 = await post("/round", { game: "air-hockey", stats: win, seconds: 20 });
  check(r0.status() === 400, "a round without a start token is refused");
  const t1 = (await (await post("/start", { game: "air-hockey" })).json()).token;
  check(typeof t1 === "string", "the site gives a round token at the start");
  check((await post("/round", { token: t1, game: "air-hockey", stats: win, seconds: 20 })).status() === 422, "«I won» right after the start is refused (too fast)");
  check((await post("/round", { token: t1, game: "gc-city", stats: {}, seconds: 20 })).status() === 400, "a token is only good for its own game");
  await page.waitForTimeout(16000);
  const ok1 = await post("/round", { token: t1, game: "air-hockey", stats: { ...win, seconds: 17 }, seconds: 17 });
  check(ok1.status() === 200, "the same round after a real 16 s counts");
  check((await post("/round", { token: t1, game: "air-hockey", stats: win, seconds: 17 })).status() === 409, "a round token works only once");
  // in the world: no guest limit, the round is reported with its token and earns points
  await enterWorld(page);
  await openHockey(page);
  check(!(await page.getByText(/بدون حساب کاربری/).isVisible().catch(() => false)), "logged in: no guest limit note");
  await playAndWin(page, 16000);
  await page.getByText(/⭐/).first().waitFor({ timeout: 10000 });
  const line = await page.getByText(/⭐/).first().innerText();
  check(/امتیاز/.test(line), `logged in: the round is counted on the account (${line.trim().slice(0, 80)})`);
  check(await page.getByRole("button", { name: "دوباره", exact: true }).isVisible(), "logged in: «دوباره» is there");
  await page.screenshot({ path: `${SHOTS}/account-result.png` });
  await ctx.close();
}
check(errors.length === 0, "no page errors " + errors.join(" | ").slice(0, 200));
await browser.close();
