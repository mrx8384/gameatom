#!/usr/bin/env bash
# Re-creates the TEMPORARY mural / print textures from the reference photos (perspective-rectified).
# Replace the outputs with the original artwork files when the club provides them.
# Quad corners are TL TR BR BL pixel coordinates in the source photo.
set -euo pipefail
cd "$(dirname "$0")/.."
R=public/atom-world/references
T=public/atom-world/textures
py() { python3 -I scripts/rectify-reference.py "$@"; }
py $R/entrance/entrance-glass-white-sofas.jpg $T/mural-lamppost-man.webp 1024 1000 255 105 765 105 765 630 255 640
py $R/entrance/entrance-glass-white-sofas.jpg $T/mural-batman-joker.webp 800 800 872 168 1185 285 1185 617 872 630
py $R/ground-floor/air-hockey-left-wall.jpg $T/mural-woman-lamp.webp 1400 520 845 122 1440 244 1440 398 845 378
py $R/ground-floor/air-hockey-left-wall.jpg $T/air-hockey-side-panel.webp 1280 200 58 686 903 634 875 738 75 828
# phase 2: upper floor + construction zone
py $R/upper-floor/foot-pool-field-and-mural.jpg $T/mural-upper-back.webp 1600 330 0 0 1440 0 1440 290 0 290
py $R/upper-floor/footballs-tables-gray-sofa.jpg $T/mural-upper-dice.webp 900 530 700 35 1300 30 1300 380 700 380
py $R/upper-floor/footballs-tables-gray-sofa.jpg $T/mural-upper-cards.webp 600 420 0 55 400 55 400 330 0 330
py $R/construction-zone/construction-zone.jpg $T/mural-excavator.webp 900 560 480 0 925 0 925 275 480 275
