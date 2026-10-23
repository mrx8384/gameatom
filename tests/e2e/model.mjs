/**
 * Phase-3 pipeline test: loads a real rigged, animated GLB as the character (the "Xbot" sample from
 * the three.js examples, downloaded on demand, served only inside this test) through the debug override,
 * checks it is skinned and animates while walking, then checks a missing GLB falls back to the
 * temporary model without breaking the game.
 * Usage: BASE_URL=http://localhost:3000 node tests/e2e/model.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS ?? "tests/e2e/shots";
mkdirSync(SHOTS, { recursive: true });
// Xbot is a Mixamo character shipped with the three.js examples: downloaded for the test only, never committed.
const fixture = new URL("../fixtures/Xbot.glb", import.meta.url);
if (!existsSync(fixture)) {
  mkdirSync(new URL("../fixtures/", import.meta.url), { recursive: true });
  const res = await fetch("https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/Xbot.glb");
  if (!res.ok) throw new Error(`could not download the test model (${res.status})`);
  writeFileSync(fixture, Buffer.from(await res.arrayBuffer()));
}
const glb = readFileSync(fixture);
const check = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`ok - ${msg}`);
};

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

async function open(query) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.route("**/__test__/xbot.glb", (r) => r.fulfill({ body: glb, contentType: "model/gltf-binary" }));
  const page = await ctx.newPage();
  const errors = [];
  const warnings = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "warning" && warnings.push(m.text()));
  await page.goto(BASE + "/atom-world");
  await page.evaluate(() => {
    localStorage.setItem("atom-world:quality", "low");
    localStorage.setItem("atom-world:help-seen", "1");
  });
  await page.goto(`${BASE}/atom-world?debug=1&${query}`);
  await page.getByRole("button", { name: "شروع ماجراجویی" }).click();
  await page.waitForFunction(() => !!window.__atomWorld && !document.body.innerText.includes("در حال بارگذاری سالن"), null, { timeout: 90000 });
  return { page, errors, warnings, ctx };
}

const skinnedInfo = (page) =>
  page.evaluate(() => {
    let skinned = 0;
    let toon = 0;
    let boneSig = "";
    window.__atomWorldScene.traverse((o) => {
      if (o.isSkinnedMesh) {
        skinned++;
        const b = o.skeleton.bones[10];
        boneSig = b ? `${b.quaternion.x.toFixed(4)},${b.quaternion.y.toFixed(4)}` : "";
      }
      if (o.name === "toon-character") toon++;
    });
    return { skinned, toon, boneSig };
  });

// 1) real GLB
{
  const { page, errors, ctx } = await open("testModel=/__test__/xbot.glb&testClips=idle:idle,walk:walk,run:run&testSpeed=walk:1.4,run:4&testHeight=1.7");
  await page.waitForFunction(() => {
    let n = 0;
    window.__atomWorldScene.traverse((o) => o.isSkinnedMesh && n++);
    return n > 0;
  }, null, { timeout: 90000 });
  const a = await skinnedInfo(page);
  check(a.skinned > 0, `rigged GLB loaded as the character (${a.skinned} skinned meshes)`);
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(4000);
  const b = await skinnedInfo(page);
  await page.screenshot({ path: `${SHOTS}/model-1-xbot-walk.png` });
  await page.keyboard.up("KeyW");
  check(a.boneSig !== b.boneSig, "skeleton animates (clips play through the mixer)");
  check(errors.length === 0, "no page errors with the GLB character");
  await ctx.close();
}

// 2) missing GLB → temporary model
{
  const { page, errors, warnings, ctx } = await open("testModel=/__test__/missing.glb&testClips=idle:idle");
  await page.waitForFunction(() => {
    let n = 0;
    window.__atomWorldScene.traverse((o) => o.name === "toon-character" && n++);
    return n > 0;
  }, null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  const c = await skinnedInfo(page);
  check(c.toon > 0 && c.skinned === 0, "missing GLB falls back to the temporary model");
  check(warnings.some((w) => w.includes("could not load character model")), "a clear warning is logged");
  if (errors.length) console.log("page errors:", errors.join("\n").slice(0, 1500));
  check(errors.length === 0, "no page errors on fallback");
  await ctx.close();
}
await browser.close();
