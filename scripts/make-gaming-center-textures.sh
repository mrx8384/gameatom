#!/usr/bin/env bash
# Wall art of the gaming center, rectified from the owner's photos
# (public/atom-world/references/gaming-center). Corners are TL TR BR BL in photo pixels.
set -euo pipefail
cd "$(dirname "$0")/.."
R=public/atom-world/references/gaming-center
O=public/atom-world/envs/gaming-center
mkdir -p "$O"
rect() { python3 scripts/rectify-reference.py "$R/$1" "$O/$2.webp" "${@:3}"; }
rect 04-castle-carriage-mural-stations-3-4.jpg mural-castle 1024 448  92 8   1048 28  1056 392  100 405
rect 06-london-mural-room-stations-5-6.jpg mural-london   1024 560  298 0  962 72   962 420  300 450
rect 07-paris-mural-stations-10-12.jpg mural-paris    1024 512  352 88 1145 8   1145 430 352 440
rect 08-cafe-portrait-wall-stations-8-10.jpg wall-portraits 1024 384  72 2   1392 36  1392 520 72 520
rect 02-room-train-mural-tv.jpg mural-train 1024 448  0 346  585 520  585 715  0 790
rect 03-counter-shop-purple-shelves.jpg counter-shelves 768 416 568 232 985 238  985 462  568 462
rect 03-counter-shop-purple-shelves.jpg         controllers-wall 512 320 1218 228 1500 250 1500 432 1218 420
rect 11-air-conditioner-stone-wall-station-12.jpg stone-wall   512 384  2 292   612 300  612 716  2 716
rect 06-london-mural-room-stations-5-6.jpg      painting-paris 384 256  0 0     282 0    282 180  0 180
rect 07-paris-mural-stations-10-12.jpg          poster-deer    192 288  1160 50 1288 50  1288 238 1160 238
rect 14-entrance-door-stairs-from-street.jpg    street-door-view 384 768 96 0  660 0    655 1390 112 1390
# info-panel photos (plain resized copies of the owner's photos)
mkdir -p "$O/photos"
for f in 03-counter-shop-purple-shelves 10-long-view-paris-cafe-london 05-arch-chalkboard-stations-2-3 06-london-mural-room-stations-5-6 02-room-train-mural-tv 15-street-facade-sign; do
  python3 -c "import sys;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB');im.thumbnail((1024,1024));im.save(sys.argv[2],quality=72,method=6)" "$R/$f.jpg" "$O/photos/$f.webp"
done
