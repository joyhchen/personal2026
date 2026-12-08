#!/usr/bin/env python3
"""Convert the brush-painted Joy/vendor strips into crisp pixel art at 2x res.

The Michona source (Hordana, CC0) is brush-painted with soft anti-aliased
edges, which looks blurry next to crisp 2D pixel art and goes soft
on high-DPI screens. Pipeline per strip:

  1. Area-average downscale to 1/PIXEL size (softens detail into flat tones).
  2. Snap alpha to fully opaque/transparent (hard 1-"pixel" outlines).
  3. Quantize colors to a small palette (retro RPG flat shading).
  4. Nearest-neighbor upscale back to 2x the original resolution, so each
     art "pixel" is a 2*PIXEL block of screen pixels (crisp on high DPI).

Run:  python3 tools/pixelate-joy.py [PIXEL]   (default PIXEL=2)
"""

import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(os.path.dirname(HERE), "public", "assets", "img")

STRIPS = [
    "joy-idle.png",
    "joy-walk.png",
    "joy-jump.png",
    "vendor-1.png",
    "vendor-2.png",
    "vendor-3.png",
]

ALPHA_SNAP = 128  # alpha >= this -> opaque, else transparent


def pixelate(path: str, px: int, colors: int) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    # Snap near-transparent haze before averaging so bg color doesn't bleed.
    a = np.array(im)
    alpha = a[:, :, 3]
    rgb = a[:, :, :3]
    # Kill faint pixels (alpha < 40) to avoid halo tinting the average.
    faint = alpha < 40
    rgb[faint] = 0
    alpha[faint] = 0
    im = Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")

    # 1. Downscale with area averaging.
    dw, dh = max(1, w // px), max(1, h // px)
    small = im.resize((dw, dh), Image.BOX)

    s = np.array(small)
    # 2. Hard alpha threshold -> crisp outlines.
    s[:, :, 3] = np.where(s[:, :, 3] >= ALPHA_SNAP, 255, 0)

    # 3. Quantize opaque pixels' colors to a small flat palette.
    mask = s[:, :, 3] > 0
    if mask.any():
        flat = s[:, :, :3][mask]
        med = np.median(flat, axis=0)
        # Quantize each channel toward median-weighted levels: simple
        # posterization via PIL adaptive palette on the opaque region.
        rgb_only = Image.fromarray(
            np.where(mask[:, :, None], s[:, :, :3], 255).astype(np.uint8), "RGB"
        )
        quant = rgb_only.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.Dither.NONE)
        qs = np.array(quant.convert("RGB"))
        s[:, :, :3] = np.where(mask[:, :, None], qs, s[:, :, :3])
        del med

    small = Image.fromarray(s, "RGBA")

    # 4. Nearest-neighbor upscale to 2x the ORIGINAL resolution.
    return small.resize((w * 2, h * 2), Image.NEAREST)


def main() -> None:
    px = int(sys.argv[1]) if len(sys.argv) > 1 else 2
    colors = 56
    manifest_path = os.path.join(IMG, "manifest.json")
    manifest = json.load(open(manifest_path))

    for name in STRIPS:
        src = os.path.join(IMG, name)
        out = pixelate(src, px, colors)
        # NOTE: no bbox crop — strips are fixed-cell animation sheets; every
        # dimension must scale by exactly 2x so frame cells stay aligned.
        out.save(src)
        entry = manifest[name]
        entry["width"], entry["height"] = out.size
        print(f"{name}: {out.size[0]}x{out.size[1]}")

    json.dump(manifest, open(manifest_path, "w"), indent=2)
    print("manifest.json updated")


if __name__ == "__main__":
    main()
