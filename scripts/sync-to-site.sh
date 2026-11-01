#!/usr/bin/env bash
# Copies the 3D world from this repo into a checkout of the main site (mrx8384/gamenetsite).
# The site's own login file (src/atom-world/server/adminAuth.ts) is kept; everything else of the
# world is replaced. Afterwards run `pnpm check && pnpm build` in the site and commit there.
#
#   ./scripts/sync-to-site.sh /path/to/gamenetsite
set -euo pipefail
cd "$(dirname "$0")/.."
SITE="${1:?usage: sync-to-site.sh /path/to/gamenetsite}"
[[ -f "$SITE/src/lib/auth/dal.ts" ]] || { echo "not a gamenetsite checkout: $SITE" >&2; exit 1; }

keep="$(mktemp)"
cp "$SITE/src/atom-world/server/adminAuth.ts" "$keep"

rm -rf "$SITE/src/atom-world" "$SITE/src/app/api/atom-world" "$SITE/public/atom-world" "$SITE/tests/unit/atom-world"
mkdir -p "$SITE/src/app/atom-world/admin" "$SITE/tests/unit/atom-world"
cp -a src/atom-world "$SITE/src/"
cp "$keep" "$SITE/src/atom-world/server/adminAuth.ts" && rm -f "$keep"
# the site owns its /atom-world page (SEO metadata, show/hide switch): copied only when it does not exist yet
[[ -f "$SITE/src/app/atom-world/page.tsx" ]] || cp src/app/atom-world/page.tsx "$SITE/src/app/atom-world/page.tsx"
cp src/app/atom-world/admin/page.tsx "$SITE/src/app/atom-world/admin/page.tsx"
cp -a src/app/api/atom-world "$SITE/src/app/api/"
cp -a public/atom-world "$SITE/public/"
cp scripts/build-offline.mjs scripts/sw-template.js "$SITE/scripts/"

# unit tests: one folder deeper; the password-login tests do not apply on the site
cp tests/unit/*.ts "$SITE/tests/unit/atom-world/"
sed -i 's#"\.\./\.\./src/#"../../../src/#g; s#join(__dirname, "\.\./\.\./public")#join(__dirname, "../../../public")#' "$SITE"/tests/unit/atom-world/*.ts
node - "$SITE/tests/unit/atom-world/adminServer.test.ts" <<'EOF'
const fs = require("node:fs");
const p = process.argv[2];
let s = fs.readFileSync(p, "utf8");
s = s.replace(/^import \{[^}]*\} from "\.\.\/\.\.\/\.\.\/src\/atom-world\/server\/adminAuth";\n/m, "");
s = s.replace(/^const env = \{ ATOM_WORLD_ADMIN_PASSWORD[^\n]*\n\n/m, "");
const a = s.indexOf('describe("admin login"');
if (a >= 0) s = s.slice(0, a) + s.slice(s.indexOf("describe(", a + 10));
fs.writeFileSync(p, s);
EOF
# the site's own test of its login file
git -C "$SITE" checkout -- tests/unit/atom-world/siteAdminAuth.test.ts 2>/dev/null || true

echo "Synced into $SITE. Next: cd $SITE && pnpm check && pnpm build"
