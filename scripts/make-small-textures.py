"""Half-size WebP copies of the wall-art textures for the «low» graphics preset.

Usage: python3 scripts/make-small-textures.py   (writes public/atom-world/textures/sm/*.webp)
Low-end phones download about half the image data and use less GPU memory.
"""
from pathlib import Path

from PIL import Image

src = Path(__file__).resolve().parent.parent / "public/atom-world/textures"
out = src / "sm"
out.mkdir(exist_ok=True)
for f in sorted(src.glob("*.webp")):
    im = Image.open(f)
    if max(im.size) <= 512:
        continue
    w, h = im.size
    im.resize((max(1, w // 2), max(1, h // 2)), Image.LANCZOS).save(out / f.name, "WEBP", quality=72, method=6)
    print(f"{f.name}: {f.stat().st_size // 1024} KB → {(out / f.name).stat().st_size // 1024} KB")
