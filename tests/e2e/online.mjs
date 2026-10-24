/**
 * Online play between two phones (two browser contexts) through this server's room relay, plus the
 * booking panel with mocked site data. Needs a production or dev server with the API routes.
 * Usage: BASE_URL=http://localhost:3000 node tests/e2e/online.mjs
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

async function phone(name, query = "") {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "fa-IR", serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE + "/atom-world");
  await page.evaluate((n) => {
    localStorage.setItem("atom-world:quality", "low");
    localStorage.setItem("atom-world:help-seen", "1");
    localStorage.setItem("atom-world:player-name", n);
  }, name);
  await page.goto(BASE + "/atom-world?debug=1" + query);
  await page.getByRole("button", { name: "شروع ماجراجویی" }).click({ timeout: 60000 });
  await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 180000 });
  return { ctx, page, errors };
}

async function openGame(page, title) {
  await page.getByRole("button", { name: "منو" }).first().click();
  await page.getByRole("button", { name: /بازی‌ها و خدمات/ }).click();
  await page.getByRole("listitem").filter({ hasText: title }).getByRole("button", { name: /مینی‌گیم/ }).click();
}

const started = (page) => page.waitForFunction(() => window.__atomMiniGame && !document.body.innerText.includes("شروع!"), null, { timeout: 60000 });

const ONLY = process.env.ONLY ?? "";
const run = (k) => !ONLY || ONLY.split(",").includes(k);

// ── foot-pool online
if (run("pool")) {
  const A = await phone("آرش");
  const B = await phone("بهار");
  try {
    await openGame(A.page, "فوت‌پول");
    await A.page.getByRole("button", { name: /آنلاین با دوست/ }).click({ timeout: 15000 });
    check(true, "online mode is offered when the room server is there");
    await A.page.getByRole("button", { name: /ساخت اتاق/ }).click();
    const code = (await A.page.locator("[dir=ltr]").filter({ hasText: /^\d{5}$/ }).first().innerText()).trim();
    check(/^\d{5}$/.test(code), `room code shown (${code})`);
    await A.page.screenshot({ path: `${SHOTS}/online-1-room.png` });

    await openGame(B.page, "فوت‌پول");
    await B.page.getByRole("button", { name: /آنلاین با دوست/ }).click();
    await B.page.getByPlaceholder("۵ رقم").fill(code.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d])); // typed with Persian digits
    await B.page.getByRole("button", { name: "ورود", exact: true }).click();
    await B.page.getByText(/به اتاق آرش وصل شدید/).waitFor({ timeout: 20000 });
    await A.page.getByText(/بهار وارد اتاق شد/).waitFor({ timeout: 20000 });
    check(true, "both phones see each other");
    await A.page.getByRole("button", { name: "شروع بازی" }).click();
    await Promise.all([started(A.page), started(B.page)]);
    check(true, "the host's start starts both phones");
    await A.page.waitForTimeout(2500);
    check(await B.page.getByText(/نوبت/).first().isVisible(), "the guest sees whose turn it is");
    // the guest cannot kick out of turn
    const cvB = B.page.locator("canvas").last();
    const bb = await cvB.boundingBox();
    await cvB.dispatchEvent("pointerdown", { pointerId: 5, clientX: bb.x + bb.width / 2, clientY: bb.y + bb.height / 2, pointerType: "touch", isPrimary: true, buttons: 1 });
    await cvB.dispatchEvent("pointerup", { pointerId: 5, clientX: bb.x + bb.width / 2, clientY: bb.y + bb.height / 2 + 90, pointerType: "touch", isPrimary: true });
    check((await B.page.evaluate(() => window.__atomMiniGame.kicks)) === 0, "the guest cannot kick on the host's turn");
    // the host kicks (drag down → kick up the screen)
    const cvA = A.page.locator("canvas").last();
    const ab = await cvA.boundingBox();
    await cvA.dispatchEvent("pointerdown", { pointerId: 6, clientX: ab.x + ab.width / 2, clientY: ab.y + ab.height / 2, pointerType: "touch", isPrimary: true, buttons: 1 });
    await cvA.dispatchEvent("pointermove", { pointerId: 6, clientX: ab.x + ab.width / 2, clientY: ab.y + ab.height / 2 + 100, pointerType: "touch", isPrimary: true, buttons: 1 });
    await A.page.waitForTimeout(800);
    await cvA.dispatchEvent("pointerup", { pointerId: 6, clientX: ab.x + ab.width / 2, clientY: ab.y + ab.height / 2 + 100, pointerType: "touch", isPrimary: true });
    const cue0 = await B.page.evaluate(() => window.__atomMiniGame.balls[0].x);
    await B.page.waitForFunction((x0) => Math.abs(window.__atomMiniGame.balls[0].x - x0) > 0.2, cue0, { timeout: 60000 });
    check(true, "the guest sees the host's kick move the balls");
    await B.page.screenshot({ path: `${SHOTS}/online-2-guest-view.png` });
    // when the host's balls stop, both phones agree on the result and the turn
    await A.page.waitForFunction(() => !window.__atomMiniGame.moving, null, { timeout: 240000 });
    await B.page.waitForFunction(() => window.__atomMiniGame.turn === (window.__atomMiniGame.balls2[0] > 0 ? 0 : 1), null, { timeout: 30000 });
    const [sa, sb] = await Promise.all([A.page, B.page].map((p) => p.evaluate(() => ({ turn: window.__atomMiniGame.turn, b: window.__atomMiniGame.balls.map((x) => [x.x.toFixed(3), x.y.toFixed(3), x.inPocket]) }))));
    check(JSON.stringify(sa) === JSON.stringify(sb), "after the kick both phones have the same table and turn");
    // finish: the host's phone ends the game, the guest gets the same result
    await A.page.evaluate(() => {
      const s = window.__atomMiniGame;
      Object.assign(s, { balls2: [5, 3], pocketed: 8, over: true, moving: false });
    });
    await A.page.getByText("🏆 شما بردید!").waitFor({ timeout: 30000 });
    check(true, "host's result");
    check(errors(A, B), "foot-pool online: no page errors");
  } catch (e) {
    check(false, `foot-pool online flow: ${String(e).split("\n")[0]}`);
  }
  await A.ctx.close();
  await B.ctx.close();
}

function errors(...phones) {
  const all = phones.flatMap((p) => p.errors);
  if (all.length) console.log("   ", all[0]);
  return all.length === 0;
}

// ── air hockey online
if (run("hockey")) {
  const A = await phone("آرش");
  const B = await phone("بهار");
  try {
    await openGame(A.page, "ایرهاکی");
    await A.page.getByRole("button", { name: /آنلاین با دوست/ }).click({ timeout: 15000 });
    await A.page.getByRole("button", { name: /ساخت اتاق/ }).click();
    const code = (await A.page.locator("[dir=ltr]").filter({ hasText: /^\d{5}$/ }).first().innerText()).trim();
    // the friend opens the invite link
    await B.page.goto(`${BASE}/atom-world?debug=1&room=${code}&game=air-hockey`);
    await B.page.getByRole("button", { name: "شروع ماجراجویی" }).click({ timeout: 60000 });
    await B.page.getByPlaceholder("۵ رقم").waitFor({ timeout: 180000 });
    check((await B.page.getByPlaceholder("۵ رقم").inputValue()) === code, "invite link opens the lobby with the code filled in");
    await B.page.getByRole("button", { name: "ورود", exact: true }).click();
    await A.page.getByText(/بهار وارد اتاق شد/).waitFor({ timeout: 20000 });
    await A.page.getByRole("button", { name: "شروع بازی" }).click();
    await Promise.all([started(A.page), started(B.page)]);
    await A.page.waitForTimeout(2500);
    // the guest's finger moves the pink mallet on the host's table
    const cv = B.page.locator("canvas").last();
    const b = await cv.boundingBox();
    await cv.dispatchEvent("pointerdown", { pointerId: 3, clientX: b.x + b.width * 0.8, clientY: b.y + b.height * 0.8, pointerType: "touch", isPrimary: true, buttons: 1 });
    await cv.dispatchEvent("pointermove", { pointerId: 3, clientX: b.x + b.width * 0.85, clientY: b.y + b.height * 0.75, pointerType: "touch", isPrimary: true, buttons: 1 });
    // the guest's table is turned around: bottom-right on the guest = top-left on the host
    await A.page.waitForFunction(() => window.__atomMiniGame.ai.x < -0.15 && window.__atomMiniGame.ai.y < 0, null, { timeout: 30000 });
    check(true, "the guest's finger drives the pink mallet on the host's phone (table turned around)");
    // the host's puck reaches the guest
    await A.page.evaluate(() => Object.assign(window.__atomMiniGame.puck, { x: 0.3, y: 0.2, vx: 0, vy: 0 }));
    await B.page.waitForFunction(() => Math.abs(window.__atomMiniGame.puck.x - 0.3) < 0.05, null, { timeout: 30000 });
    check(true, "the guest sees the host's puck");
    await B.page.screenshot({ path: `${SHOTS}/online-3-hockey-guest.png` });
    await A.page.evaluate(() => {
      const s = window.__atomMiniGame;
      s.score.ai = 4;
      s.pause = 0;
      Object.assign(s.player, { x: 0.4 });
      s.target = { x: 0.4, y: 0.8 };
      Object.assign(s.puck, { x: 0, y: 0.8, vx: 0, vy: 4 });
    });
    await B.page.getByText("🏆 شما بردید!").waitFor({ timeout: 60000 });
    await A.page.getByText(/بهار برد/).waitFor({ timeout: 30000 });
    check(true, "both phones show the right winner");
    check(errors(A, B), "air hockey online: no page errors");
  } catch (e) {
    check(false, `air hockey online flow: ${String(e).split("\n")[0]}`);
  }
  await A.ctx.close();
  await B.ctx.close();
}

// ── booking panel with the club's data (mocked site endpoints)
if (run("booking")) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "fa-IR", serviceWorkers: "block" });
  let booked = null;
  await ctx.route((u) => u.pathname === "/mock-site/machines.json", (r) =>
    r.fulfill({ contentType: "application/json", body: JSON.stringify({ version: 1, machines: {}, club: { phone: "021-12345678", whatsapp: "https://wa.me/989120000000", hours: "شنبه تا پنجشنبه، ۱۴ تا ۲۳" } }) }),
  );
  await ctx.route((u) => u.pathname === "/mock-site/booking", async (r) => {
    booked = JSON.parse(r.request().postData() ?? "{}");
    await r.fulfill({ contentType: "application/json", body: "{\"ok\":true}" });
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto(BASE + "/atom-world");
  await page.evaluate(() => {
    localStorage.setItem("atom-world:quality", "low");
    localStorage.setItem("atom-world:help-seen", "1");
  });
  await page.goto(BASE + "/atom-world?debug=1&machinesUrl=/mock-site/machines.json&bookingUrl=/mock-site/booking");
  await page.getByRole("button", { name: "شروع ماجراجویی" }).click({ timeout: 60000 });
  await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 180000 });
  await page.getByRole("button", { name: "منو" }).first().click();
  await page.getByRole("button", { name: /ساعت کاری و رزرو/ }).click();
  await page.getByText("شنبه تا پنجشنبه، ۱۴ تا ۲۳").waitFor({ timeout: 10000 });
  check(true, "booking: opening hours from the site");
  check((await page.getByRole("link", { name: /تماس/ }).first().getAttribute("href")) === "tel:02112345678", "booking: call button with the club's number");
  await page.getByRole("button", { name: "ارسال درخواست رزرو" }).click();
  check(await page.getByText(/شمارهٔ موبایل معتبر نیست/).isVisible(), "booking: the form checks the phone number");
  const form = page.getByRole("dialog", { name: /ساعت کاری و رزرو/ });
  await form.locator("input[type=time]").fill("18:30");
  await form.locator("input[autocomplete=name]").fill("مریم");
  await form.locator("input[autocomplete=tel]").fill("۰۹۱۲ ۱۲۳ ۴۵۶۷");
  await page.getByRole("button", { name: "ارسال درخواست رزرو" }).click();
  await page.getByText(/درخواست شما ثبت شد/).waitFor({ timeout: 10000 });
  check(booked?.phone === "09121234567" && booked?.time === "18:30" && booked?.version === 1, "booking: request sent with a cleaned phone number");
  await page.screenshot({ path: `${SHOTS}/booking-sent.png` });
  check(errs.length === 0, `booking: no page errors${errs.length ? " → " + errs[0] : ""}`);
  await ctx.close();
}

// ── tournaments & events board (mocked site endpoint)
if (run("events")) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "fa-IR", serviceWorkers: "block" });
  const soon = new Date(Date.now() + 3 * 86400_000).toISOString();
  await ctx.route((u) => u.pathname === "/mock-site/events.json", (r) =>
    r.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        version: 1,
        tournaments: [
          { slug: "fc-cup", name: "جام آزمایشی FC", game: "EA FC", platform: "PS5", format: "SINGLE_ELIMINATION", status: "REGISTRATION", startsAt: soon, participantCount: 6, maxParticipants: 16, organizerName: "آتم گیم کلاب", prize: "جایزهٔ آزمایشی" },
          { slug: "old-cup", name: "لغوشده", game: "x", platform: null, format: "ROUND_ROBIN", status: "CANCELLED", startsAt: soon, participantCount: 0, maxParticipants: null, organizerName: "x", prize: null },
        ],
        news: [{ slug: "rc-opening", title: "خبر آزمایشی بخش RC", excerpt: null, publishedAt: soon }],
      }),
    }),
  );
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto(BASE + "/atom-world");
  await page.evaluate(() => {
    localStorage.setItem("atom-world:quality", "low");
    localStorage.setItem("atom-world:help-seen", "1");
  });
  await page.goto(BASE + "/atom-world?debug=1&eventsUrl=/mock-site/events.json");
  await page.getByRole("button", { name: "شروع ماجراجویی" }).click({ timeout: 60000 });
  await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 180000 });
  await page.getByText(/ثبت‌نام تورنومنت «جام آزمایشی FC» باز است/).waitFor({ timeout: 30000 });
  check(true, "events: notice about open registration");
  // walk up to the hologram board
  await page.evaluate(() => {
    const r = window.__atomWorld;
    Object.assign(r.player, { x: 1.6, z: 7.4, y: 0, heading: Math.PI * 0.9 });
    r.camera.yaw = Math.PI * 1.9;
    r.camera.snap = true;
  });
  await page.getByRole("button", { name: /تورنومنت‌ها و رویدادها/ }).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOTS}/events-board.png` });
  await page.getByRole("button", { name: /تورنومنت‌ها و رویدادها/ }).first().click();
  const dlg = page.getByRole("dialog", { name: /تورنومنت‌ها و رویدادها/ });
  await dlg.waitFor();
  check(await dlg.getByText("جام آزمایشی FC").isVisible(), "events: tournament from the site in the list");
  check(!(await dlg.getByText("لغوشده", { exact: true }).count()), "events: cancelled tournaments are not shown");
  check((await dlg.getByRole("link", { name: /ثبت‌نام در سایت/ }).getAttribute("href")).endsWith("/tournaments/fc-cup"), "events: sign-up link to the site's tournament page");
  check(await dlg.getByText("خبر آزمایشی بخش RC").isVisible(), "events: news from the site");
  await page.waitForTimeout(3000);
  check(await dlg.isVisible(), "events: the panel stays open");
  await page.screenshot({ path: `${SHOTS}/events-panel.png` });
  check(errs.length === 0, `events: no page errors${errs.length ? " → " + errs[0] : ""}`);
  await ctx.close();
}

await browser.close();
if (failures) process.exit(1);
