import { chromium } from "playwright-core";
const [S, spec] = [process.argv[2], JSON.parse(process.argv[3])];
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 600 }, locale: "fa-IR" })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto((process.env.BASE ?? "http://localhost:3000") + "/atom-world");
await page.evaluate(() => { localStorage.setItem("atom-world:quality", "low"); localStorage.setItem("atom-world:help-seen", "1"); });
await page.goto((process.env.BASE ?? "http://localhost:3000") + "/atom-world?debug=1");
await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 120000 });
for (const [name, p, cam, wait, keys] of spec) {
  await page.evaluate(([p, cam]) => { const r = window.__atomWorld; Object.assign(r.player, p, { vy: 0 }); Object.assign(r.camera, { snap: true }, cam); }, [p, cam]);
  await page.waitForTimeout(wait ?? 900);
  if (keys) { await page.keyboard.down(keys[0]); await page.waitForTimeout(keys[1]); await page.keyboard.up(keys[0]); await page.waitForTimeout(400); }
  const pl = await page.evaluate(() => { const p = window.__atomWorld.player; return `x ${p.x.toFixed(2)} y ${p.y.toFixed(2)} z ${p.z.toFixed(2)}`; });
  console.log(name, pl);
  await page.screenshot({ path: `${S}/${name}.png` });
}
console.log("errors", errors.length);
await browser.close();
