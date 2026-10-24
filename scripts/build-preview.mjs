/**
 * Builds a stand-alone preview of ATOM World (no Next.js server) into dist/preview/:
 *   index.html  — one page with the game code and styles inline
 *   atom-world/ — models, textures, photos and thumbnails, loaded with relative URLs
 * Usage: node scripts/build-preview.mjs
 */
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = `${root}dist/preview`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// absolute site paths → relative, so the page works from any URL
const relativePaths = {
  name: "relative-asset-paths",
  setup(b) {
    b.onLoad({ filter: /src[\\/]atom-world[\\/].*\.(ts|tsx)$/ }, (args) => {
      let code = readFileSync(args.path, "utf8");
      code = code.replace(/(["'`])\/atom-world\//g, "$1./atom-world/");
      return { contents: code, loader: args.path.endsWith("x") ? "tsx" : "ts" };
    });
  },
};

const result = await build({
  entryPoints: [`${root}src/preview/main.tsx`],
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  write: false,
  outdir: out,
  jsx: "automatic",
  loader: { ".css": "local-css" },
  alias: { "next/link": `${root}src/preview/next-link-shim.tsx` },
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.NEXT_PUBLIC_ATOM_SITE_URL": '"#"',
    // the preview has no site behind it: built-in machine data only
    "process.env.NEXT_PUBLIC_ATOM_MACHINES_URL": '""',
    "process.env.NEXT_PUBLIC_ATOM_SCORES_URL": '""',
    // the preview is a single sandboxed page: no service worker
    "process.env.NEXT_PUBLIC_ATOM_OFFLINE": '"0"',
    // no server behind the preview: online rooms are hidden
    "process.env.NEXT_PUBLIC_ATOM_ONLINE": '"0"',
    "process.env.NEXT_PUBLIC_ATOM_BOOKING_URL": '""',
    "process.env.NEXT_PUBLIC_ATOM_EVENTS_URL": '""',
    // world editor without a server: changes are kept on the device (#admin)
    "process.env.NEXT_PUBLIC_ATOM_WORLD_URL": '""',
    "process.env.NEXT_PUBLIC_ATOM_WORLD_ADMIN": '"local"',
    // three's DRACOLoader builds default paths from import.meta.url (unused: we set our own path)
    "import.meta.url": "document.baseURI",
  },
  plugins: [relativePaths],
  logLevel: "warning",
});

// any process.env.* left in the bundle would crash the page in the browser (no Node there)
const leftover = result.outputFiles.find((f) => f.path.endsWith(".js")).text.match(/process\.env\.[A-Z_]+/g);
if (leftover) {
  console.error(`Undefined env vars in the preview bundle: ${[...new Set(leftover)].join(", ")} — add them to "define".`);
  process.exit(1);
}

const js = result.outputFiles.find((f) => f.path.endsWith(".js")).text.replace(/<\/script/gi, "<\\/script");
const css = result.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
const font = readFileSync(`${root}src/app/fonts/Vazirmatn-Variable.woff2`).toString("base64");

// a real document (standards mode): in quirks mode class names are case-insensitive and the
// minified CSS-module names (e.g. "ne" / "Ne") would clash
const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<title>دنیای سه‌بعدی اتم</title>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="claude:viewport-fit-sides" content="cover">
<style>
@font-face{font-family:"Vazirmatn";src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900;font-display:swap}
:root{--bg:#050605;color-scheme:dark}
html,body{height:100%}
body{margin:0;background:var(--bg);color:#f6f7f5;font-family:"Vazirmatn",Tahoma,"Segoe UI",sans-serif}
${css}
</style>
</head>
<body>
<div id="atom-root" dir="rtl" lang="fa"><div id="atom-boot" style="position:fixed;inset:0;display:grid;place-items:center;text-align:center;padding:24px;line-height:1.9">در حال بارگذاری دنیای اتم…</div></div>
<script>
// shows start-up errors on screen instead of a black page (preview only)
window.addEventListener("error", function (e) {
  var b = document.getElementById("atom-boot") || document.getElementById("atom-root");
  if (b && !document.querySelector("#atom-root canvas, #atom-root button")) b.textContent = "خطا در اجرای پیش‌نمایش: " + (e.message || e);
});
</script>
${["boy", "girl"].map((c) => `<script type="application/octet-stream" id="glb-${c}">${readFileSync(`${root}public/atom-world/models/atom-${c}.glb`).toString("base64")}</script>`).join("\n")}
<script>${js}</script>
</body>
</html>
`;
writeFileSync(`${out}/index.html`, html);

const pub = `${root}public/atom-world`;
for (const dir of ["textures", "photos", "envs"]) cpSync(`${pub}/${dir}`, `${out}/atom-world/${dir}`, { recursive: true });
for (const c of ["boy", "girl"]) {
  mkdirSync(`${out}/atom-world/references/characters/${c}`, { recursive: true });
  cpSync(`${pub}/references/characters/${c}/${c}-thumb.webp`, `${out}/atom-world/references/characters/${c}/${c}-thumb.webp`);
}
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`);
