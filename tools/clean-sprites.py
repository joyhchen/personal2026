#!/usr/bin/env python3
"""Remove faint background haze from sprite strips.

The flood-fill background removal in build-sprites.py leaves low-alpha
(roughly 30-170) dark pixels scattered across whole frame cells. Real
anti-aliased sprite edges always sit next to fully opaque pixels, so any
low-alpha pixel whose neighbourhood contains no opaque pixel is haze.

Runs in place over the character strips in public/assets/img/.
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

IMG = Path(__file__).resolve().parents[1] / "public" / "assets" / "img"

STRIPS = {
    "joy-idle.png": 5,
    "joy-walk.png": 11,
    "joy-jump.png": 13,
    "vendor-1.png": 5,
    "vendor-2.png": 5,
    "vendor-3.png": 5,
}

ALPHA_SOFT = 200   # below this a pixel is "suspect"
ALPHA_SOLID = 235  # a neighbour at/above this counts as sprite body
NEIGHBORHOOD = 2   # +/- pixels checked in x and y


def clean_cell(cell: Image.Image) -> tuple[Image.Image, int]:
    px = cell.load()
    w, h = cell.size
    removed = 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a >= ALPHA_SOFT:
                continue
            solid = False
            for dy in range(-NEIGHBORHOOD, NEIGHBORHOOD + 1):
                yy = y + dy
                if yy < 0 or yy >= h:
                    continue
                for dx in range(-NEIGHBORHOOD, NEIGHBORHOOD + 1):
                    xx = x + dx
                    if xx < 0 or xx >= w:
                        continue
                    if px[xx, yy][3] >= ALPHA_SOLID:
                        solid = True
                        break
                if solid:
                    break
            if not solid:
                px[x, y] = (r, g, b, 0)
                removed += 1
    return cell, removed


def main() -> None:
    for name, frames in STRIPS.items():
        path = IMG / name
        if not path.exists():
            print(f"skip {name} (missing)")
            continue
        im = Image.open(path).convert("RGBA")
        w, h = im.size
        cw = w // frames
        total = 0
        for i in range(frames):
            cell = im.crop((i * cw, 0, (i + 1) * cw, h))
            cell, removed = clean_cell(cell)
            im.paste(cell, (i * cw, 0))
            total += removed
        im.save(path)
        print(f"{name}: removed {total} haze px ({w}x{h}, {frames} frames)")


if __name__ == "__main__":
    sys.exit(main())
