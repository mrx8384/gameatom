/**
 * Stand-alone preview (dist/preview, built by scripts/build-preview.mjs) on a phone, inside a
 * sandboxed iframe like the artifact host: page opens without errors, layout is in standards mode,
 * selector → game → excavator mini-game work. Serves the files itself on a free port.
 * Usage: node scripts/build-preview.mjs && node tests/e2e/preview.mjs
 */
import { createReadStream, existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";

const DIR = new URL("../../dist/preview/", import.meta.url).pathname;
const SHOTS = process.env.SHOTS ?? "tests/e2e/shots";
mkdirSync(SHOTS, { recursive: true });
const TYPES = { ".html": "text/html; charset=utf-8", ".webp": "image/webp", ".js": "text/javascript" };
const FRAME = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe sandbox="allow-scripts allow-same-origin" src="index.html"></iframe>`;

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path === "/frame.html") return res.end(FRAME);
  const file = normalize(join(DIR, path === "/" ? "index.html" : path));
  if (!file.startsWith(DIR) || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
}).listen(0);
const BASE = `http://localhost:${server.address().port}`;

let failures = 0;
const check = (cond, msg) => {
  console.log(`${cond ? "ok" : "FAIL"} - ${msg}`);
  if (!cond) failures++;
};

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "fa-IR" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
try {
  await page.goto(`${BASE}/frame.html`);
  const f = () => page.frames()[1];
  const start = f().getByRole("button", { name: "شروع ماجراجویی" });
  await start.waitFor({ timeout: 60000 });
  check(await f().evaluate(() => document.compatMode === "CSS1Compat"), "standards mode (no class-name clashes)");
  check(await f().evaluate(() => innerWidth <= 400), "mobile viewport width");
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${SHOTS}/preview-1-select.png` });
  await start.click({ timeout: 20000 });
  check(true, "start button is clickable");
  await f().waitForFunction(() => !document.body.innerText.includes("در حال بارگذاری سالن") && document.querySelector("canvas"), null, { timeout: 180000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${SHOTS}/preview-2-game.png` });
  await f().getByRole("button", { name: "منو" }).first().click();
  await f().getByRole("button", { name: /بازی‌ها و خدمات/ }).click();
  await f().getByRole("listitem").filter({ hasText: "ماشین‌آلات" }).getByRole("button", { name: /مینی‌گیم/ }).click();
  await f().getByRole("button", { name: "شروع بازی" }).click();
  await f().getByRole("application").first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${SHOTS}/preview-3-minigame.png` });
  check(true, "excavator mini-game opens");
} catch (e) {
  check(false, `flow: ${String(e).split("\n")[0]}`);
}
// ── world editor of the preview (saved on the device): rename the street entrance, see it in the HUD
try {
  const f = () => page.frameLocator("iframe");
  // fresh page: start the game, open the menu
  await page.goto(`${BASE}/frame.html`);
  await f().getByRole("button", { name: "شروع ماجراجویی" }).click({ timeout: 60000 });
  await f().locator("canvas").waitFor({ timeout: 180000 });
  const gotIt = f().getByRole("button", { name: "متوجه شدم" });
  if (await gotIt.isVisible().catch(() => false)) await gotIt.click();
  await f().getByRole("button", { name: "منو" }).first().click();
  await f().getByRole("button", { name: /ویرایشگر دنیا/ }).click();
  await f().getByRole("heading", { name: "ویرایش دنیای سه‌بعدی اتم" }).waitFor({ timeout: 30000 });
  check(await f().getByText("تغییرات فقط روی همین دستگاه ذخیره می‌شود").isVisible(), "preview editor opens (device-only mode)");
  await page.screenshot({ path: `${SHOTS}/preview-4-editor.png` });
  await f().getByRole("tab", { name: /نوشته‌ها/ }).click();
  await f().getByLabel("نام بخش: ورودی مجموعه").fill("ورودی اتم (آزمایش)");
  await f().getByRole("button", { name: /ذخیره و انتشار/ }).click();
  await f().getByText("ذخیره شد (فقط روی همین دستگاه).").waitFor({ timeout: 10000 });
  check(true, "preview editor saves on the device");
  await f().getByRole("button", { name: /دیدن در دنیا/ }).click();
  await f().getByRole("button", { name: "شروع ماجراجویی" }).click({ timeout: 60000 });
  const seen = await f().getByText("ورودی اتم (آزمایش)").first().waitFor({ timeout: 180000 }).then(() => true, () => false);
  check(seen, "the world shows the change made in the preview editor");
  await page.screenshot({ path: `${SHOTS}/preview-5-after-edit.png` });
} catch (e) {
  check(false, `editor flow: ${String(e).split("\n")[0]}`);
}
check(errors.length === 0, `no page errors${errors.length ? " → " + errors[0] : ""}`);
await browser.close();
server.close();
if (failures) process.exit(1);
