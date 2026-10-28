import { chromium } from "playwright-core";
const S = process.argv[2];
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 600 }, locale: "fa-IR" })).newPage();
await page.goto("http://localhost:3000/atom-world");
await page.evaluate(() => { localStorage.setItem("atom-world:quality", "low"); localStorage.setItem("atom-world:help-seen", "1"); });
await page.goto("http://localhost:3000/atom-world?debug=1");
await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 120000 });
const pos = () => page.evaluate(() => { const p = window.__atomWorld.player; return [p.x, p.y, p.z].map((v) => v.toFixed(2)).join(" "); });
for (const [key, x, z] of [["KeyW", -2, -10.5], ["KeyS", -2, -11.5], ["KeyA", -2, -11], ["KeyD", -2, -11], ["KeyW", -3.8, -12.4], ["KeyD", -0.2, -12.4]]) {
  await page.evaluate(([x, z]) => { const r = window.__atomWorld; Object.assign(r.player, { x, y: 3.35, z, heading: Math.PI, vy: 0 }); Object.assign(r.camera, { snap: true, yaw: 0, pitch: 0.3, distance: 4 }); }, [x, z]);
  await page.waitForTimeout(500);
  await page.keyboard.down(key);
  const track = [];
  for (let i = 0; i < 16; i++) { await page.waitForTimeout(150); track.push(await pos()); }
  await page.keyboard.up(key);
  console.log(key, x, z, "->", track.filter((_, i) => i % 3 === 0 || i === 15).join(" | "));
}
await page.screenshot({ path: `${S}/fp-jump.png` });
await browser.close();
