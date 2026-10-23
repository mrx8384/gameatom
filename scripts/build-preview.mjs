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
    // three's DRACOLoader builds default paths from import.meta.url (unused: we set our own path)
    "import.meta.url": "document.baseURI",
  },
  plugins: [relativePaths],
  logLevel: "warning",
});

const js = result.outputFiles.find((f) => f.path.endsWith(".js")).text.replace(/<\/script/gi, "<\\/script");
const css = result.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
const font = readFileSync(`${root}src/app/fonts/Vazirmatn-Variable.woff2`).toString("base64");

const html = `<title>دنیای سه‌بعدی اتم</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
@font-face{font-family:"Vazirmatn";src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900;font-display:swap}
:root{--bg:#050605;color-scheme:dark}
html,body{height:100%}
body{margin:0;background:var(--bg);color:#f6f7f5;font-family:"Vazirmatn",Tahoma,"Segoe UI",sans-serif}
${css}
</style>
<div id="atom-root" dir="rtl" lang="fa"></div>
${["boy", "girl"].map((c) => `<script type="application/octet-stream" id="glb-${c}">${readFileSync(`${root}public/atom-world/models/atom-${c}.glb`).toString("base64")}</script>`).join("\n")}
<script>${js}</script>
`;
writeFileSync(`${out}/index.html`, html);

const pub = `${root}public/atom-world`;
for (const dir of ["textures", "photos"]) cpSync(`${pub}/${dir}`, `${out}/atom-world/${dir}`, { recursive: true });
for (const c of ["boy", "girl"]) {
  mkdirSync(`${out}/atom-world/references/characters/${c}`, { recursive: true });
  cpSync(`${pub}/references/characters/${c}/${c}-thumb.webp`, `${out}/atom-world/references/characters/${c}/${c}-thumb.webp`);
}
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`);
