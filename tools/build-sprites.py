#!/usr/bin/env python3
"""Build game sprite assets from downloaded open-license sprite sheets.

Sources (all free/open licenses, see CREDITS.md):
  - Michona the anime girl (Hordana, CC0) - idle / walk / jump strips
  - Vinish Magic Portal Loop (vinish.dev, CC-BY 4.0) - 8x8 frame sheet

Steps:
  1. Remove the flat background of each strip via border flood fill.
  2. Slice strips into per-frame cells, ground-aligned, uniform cell size.
  3. Recolor Joy's hair cyan -> pink; derive vendor variants by hue rotation.
  4. Emit manifest.json entries (frames, cell size) for the game loader.
"""

import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CAND = "/home/user/workspace/sprite-candidates"
OUT = os.path.join(os.path.dirname(HERE), "public", "assets", "img")


def remove_bg(im: Image.Image, tol: int = 8) -> Image.Image:
    """Flood-fill remove the flat border background color, keep interior."""
    rgb = np.array(im.convert("RGB")).astype(np.int16)
    h, w, _ = rgb.shape
    corners = [rgb[0, 0], rgb[0, w - 1], rgb[h - 1, 0], rgb[h - 1, w - 1]]
    bg = np.median(np.array(corners), axis=0)

    close = (
        (np.abs(rgb - bg) <= tol).all(axis=2)
        if False
        else (np.abs(rgb - bg).max(axis=2) <= tol)
    )
    # BFS from all border pixels that match the bg color
    from collections import deque

    visited = np.zeros((h, w), dtype=bool)
    outside = np.zeros((h, w), dtype=bool)
    dq = deque()
    for x in range(w):
        for y in (0, h - 1):
            if close[y, x] and not visited[y, x]:
                visited[y, x] = True
                outside[y, x] = True
                dq.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if close[y, x] and not visited[y, x]:
                visited[y, x] = True
                outside[y, x] = True
                dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and close[ny, nx]:
                visited[ny, nx] = True
                outside[ny, nx] = True
                dq.append((ny, nx))

    out = np.array(im.convert("RGBA")).copy()
    out[outside, 3] = 0
    return Image.fromarray(out)


def frame_runs(alpha: np.ndarray, min_gap: int = 2):
    """Find contiguous column runs that contain opaque pixels."""
    h, w = alpha.shape
    col_has = (alpha > 12).any(axis=0)
    runs = []
    x = 0
    while x < w:
        if col_has[x]:
            start = x
            while x < w and col_has[x]:
                x += 1
            runs.append((start, x))
        else:
            x += 1
    # drop noise runs
    runs = [r for r in runs if r[1] - r[0] >= 6]
    # merge runs separated by tiny gaps (e.g. thin blade tip)
    merged = []
    for r in runs:
        if merged and r[0] - merged[-1][1] < min_gap:
            merged[-1] = (merged[-1][0], r[1])
        else:
            merged.append(list(r))
            merged[-1] = tuple(merged[-1])
    return merged


def split_runs(runs, alpha, expected):
    """Split touching frames: cut the widest run at its sparsest interior column."""
    runs = [list(r) for r in runs]
    total = sum(r[1] - r[0] for r in runs)
    target = total / expected
    while len(runs) < expected:
        # widest run that is meaningfully larger than the target frame width
        runs.sort(key=lambda r: r[0])
        widest = max(runs, key=lambda r: r[1] - r[0])
        if widest[1] - widest[0] < target * 1.3:
            break  # cannot split further sensibly
        x0, x1 = widest
        density = (alpha[:, x0 + 8 : x1 - 8] > 12).sum(axis=0)
        cut = int(np.argmin(density)) + x0 + 8
        idx = runs.index(widest)
        runs[idx] = [x0, cut]
        runs.insert(idx + 1, [cut, x1])
    return [tuple(r) for r in runs]


def slice_strip(im: Image.Image, expected: int):
    """Split strip into `expected` ground-aligned uniform cells."""
    arr = np.array(im)
    alpha = arr[:, :, 3]
    runs = frame_runs(alpha)
    if len(runs) != expected:
        print(f"  ! found {len(runs)} runs, expected {expected}; splitting touching frames")
        runs = split_runs(runs, alpha, expected)
        print(f"  ! now {len(runs)} runs")

    # per-frame vertical extents
    tops, bottoms = [], []
    for x0, x1 in runs:
        sub = alpha[:, x0:x1]
        rows = np.where((sub > 12).any(axis=1))[0]
        tops.append(int(rows.min()))
        bottoms.append(int(rows.max()))
    top = min(tops)
    bottom = max(bottoms)

    cell_h = bottom - top + 2
    cell_w = max(x1 - x0 for x0, x1 in runs) + 2

    sheet = Image.new("RGBA", (cell_w * len(runs), cell_h), (0, 0, 0, 0))
    for i, (x0, x1) in enumerate(runs):
        sub = arr[top : bottom + 1, x0:x1]
        frame = Image.fromarray(sub)
        # ground-align: anchor bottom center of cell
        px = (cell_w - frame.width) // 2
        py = cell_h - frame.height
        sheet.paste(frame, (i * cell_w + px, py))

    return sheet, len(runs)


def hue_shift(im: Image.Image, offset: int, lo: int, hi: int) -> Image.Image:
    """Shift hues in [lo, hi] (PIL HSV 0-255) by `offset` degrees*255/360."""
    alpha = im.split()[3]
    hsv = im.convert("RGB").convert("HSV")
    h, s, v = hsv.split()
    lookup = []
    for x in range(256):
        if lo <= x <= hi:
            lookup.append((x + offset) % 256)
        else:
            lookup.append(x)
    h = h.point(lookup)
    out = Image.merge("HSV", (h, s, v)).convert("RGB")
    out.putalpha(alpha)
    return out


def main():
    manifest = {}

    def record(name, im, frames=None, cols=None):
        path = os.path.join(OUT, name)
        im.save(path, optimize=True)
        entry = {"file": name, "width": im.width, "height": im.height}
        if frames:
            entry["frames"] = frames
        if cols:
            entry["cols"] = cols
        manifest[name] = entry
        print(f"  wrote {name} {im.width}x{im.height} frames={frames} cols={cols}")

    # --- Joy character strips (pink hair) ---
    for src, expected, out_name in [
        ("girl-idle.png", 5, "joy-idle.png"),
        ("girl-walk.png", 11, "joy-walk.png"),
        ("anime-girl-13jump.png", 13, "joy-jump.png"),
    ]:
        print(f"processing {src} -> {out_name}")
        im = Image.open(os.path.join(CAND, src))
        im = remove_bg(im)
        sheet, n = slice_strip(im, expected)
        # cyan hair -> pink (PIL hue ~127 -> ~234)
        sheet = hue_shift(sheet, 107, 100, 155)
        record(out_name, sheet, frames=n)

    # --- Vendor variants (from the idle strip, hue-rotated) ---
    base = Image.open(os.path.join(OUT, "joy-idle.png"))
    for i, off in enumerate([42, 150, 215], start=1):
        v = hue_shift(base, off, 1, 254)
        record(f"vendor-{i}.png", v, frames=5)

    # --- Portal (8x8 x 64 frames) ---
    portal = Image.open(os.path.join(CAND, "portal-512.png")).convert("RGBA")
    record("portal.png", portal, frames=64, cols=8)

    # merge into the existing manifest, replacing stale entries
    manifest_path = os.path.join(OUT, "manifest.json")
    full = {}
    if os.path.exists(manifest_path):
        with open(manifest_path) as f:
            full = json.load(f)
    stale = [k for k in full if k == "joy-character.png"]
    for k in stale:
        del full[k]
    full.update(manifest)
    with open(manifest_path, "w") as f:
        json.dump(full, f, indent=2)
    print("manifest updated:", len(full), "entries")


if __name__ == "__main__":
    main()
