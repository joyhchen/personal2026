#!/usr/bin/env python3
"""Build crisp transparent pixel-art JoyChen name tag with polished blue-slime drips.

Starts from assets-raw/name-tag-raw.jpg, resamples at exact art-pixel grid
centers (keeping every dark navy outline razor-sharp), trims a clean 57px middle
band for a sleek rectangular MapleStory Label Ring aspect ratio, removes the
white background while keeping cyan & gold sparkles crisp, integrates glossy
blue-slime drips seamlessly melting off the outer edges with signature shiny
patches & translucent rim glow (matching slime-blue.png), and writes
public/assets/img/name-tag.png + updates manifest.json.
"""
from __future__ import annotations

import json
import os
from collections import deque

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "assets-raw", "name-tag-raw.jpg")
OUT_DIR = os.path.join(ROOT, "public", "assets", "img")
OUT_PNG = os.path.join(OUT_DIR, "name-tag.png")
MANIFEST = os.path.join(OUT_DIR, "manifest.json")

# Measured exact pixel-art cell pitch & anchor centers from name-tag-raw.jpg
PITCH = 5.73575
X_ANCHOR = 134.0  # center of left outer dark outline
Y_ANCHOR = 171.5  # center of top outer dark outline

# Exact glossy blue-slime palette sampled from public/assets/img/slime-blue.png
C_OUTLINE = np.array([11, 29, 77, 255], dtype=np.uint8)     # #0b1d4d dark navy outline
C_ROYAL   = np.array([8, 86, 218, 255], dtype=np.uint8)     # #0856da deep sapphire shadow
C_COBALT  = np.array([12, 118, 242, 255], dtype=np.uint8)   # #0c76f2 rich blue mid-shadow
C_AZURE   = np.array([25, 172, 255, 255], dtype=np.uint8)   # #19acff signature blue-slime azure
C_CYAN    = np.array([94, 232, 255, 255], dtype=np.uint8)   # #5ee8ff glossy icy cyan rim
C_BUBBLE  = np.array([172, 248, 255, 255], dtype=np.uint8)  # #acf8ff translucent gel reflection
C_SHINE   = np.array([255, 255, 255, 255], dtype=np.uint8)  # #ffffff specular shiny patch


def sample_pixel_grid(rgb: np.ndarray) -> tuple[np.ndarray, int, int]:
    """Sample each art-pixel cell at its exact center (preserving crisp 1px outlines)."""
    h, w, _ = rgb.shape
    x0_rem = X_ANCHOR % PITCH
    y0_rem = Y_ANCHOR % PITCH

    xs = []
    x = x0_rem
    while int(round(x)) < w:
        xs.append(int(round(x)))
        x += PITCH

    ys = []
    y = y0_rem
    while int(round(y)) < h:
        ys.append(int(round(y)))
        y += PITCH

    out = np.zeros((len(ys), len(xs), 3), dtype=np.uint8)
    for j, cy in enumerate(ys):
        y0, y1 = max(0, cy - 1), min(h, cy + 2)
        for i, cx in enumerate(xs):
            x0, x1 = max(0, cx - 1), min(w, cx + 2)
            patch = rgb[y0:y1, x0:x1]
            out[j, i] = np.median(patch.reshape(-1, 3), axis=0).astype(np.uint8)

    anchor_ix = int(round((X_ANCHOR - x0_rem) / PITCH))
    anchor_iy = int(round((Y_ANCHOR - y0_rem) / PITCH))
    return out, anchor_ix, anchor_iy


def extract_clean_rgba(rgb: np.ndarray) -> np.ndarray:
    """Remove solid white outer background while preserving crisp sparkles & interior."""
    h, w, _ = rgb.shape
    r = rgb[:, :, 0].astype(np.float32)
    g = rgb[:, :, 1].astype(np.float32)
    b = rgb[:, :, 2].astype(np.float32)

    dist_white = np.sqrt((255.0 - r) ** 2 + (255.0 - g) ** 2 + (255.0 - b) ** 2)
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)

    is_bg_cand = (dist_white < 24.0) & (chroma < 16.0)

    bg = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg_cand[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_cand[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and is_bg_cand[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[:, :, :3] = rgb
    rgba[:, :, 3] = np.where(bg, 0, 255)

    alpha = rgba[:, :, 3]
    has_bg_nbr = np.zeros((h, w), dtype=bool)
    has_bg_nbr[1:, :] |= alpha[:-1, :] == 0
    has_bg_nbr[:-1, :] |= alpha[1:, :] == 0
    has_bg_nbr[:, 1:] |= alpha[:, :-1] == 0
    has_bg_nbr[:, :-1] |= alpha[:, 1:] == 0
    faint_fringe = (alpha > 0) & has_bg_nbr & (dist_white < 38.0) & (chroma < 20.0)
    rgba[faint_fringe, 3] = 0

    return rgba


def boost_exterior_sparkles(rgba: np.ndarray, frame_box: tuple[int, int, int, int]) -> None:
    """Make pale exterior 4-point sparkles vivid gold & bright cyan so they pop on any floor."""
    x0, y0, x1, y1 = frame_box
    h, w, _ = rgba.shape
    for y in range(h):
        for x in range(w):
            if x0 <= x <= x1 and y0 <= y <= y1:
                continue
            r, g, b, a = rgba[y, x]
            if a == 0:
                continue
            lum = (int(r) + int(g) + int(b)) / 3.0
            if r > b + 10:
                if lum > 235:
                    rgba[y, x] = (255, 253, 224, 255)
                elif lum > 205:
                    rgba[y, x] = (255, 222, 92, 255)
                else:
                    rgba[y, x] = (242, 178, 36, 255)
            elif b > r + 8:
                if lum > 235:
                    rgba[y, x] = (238, 253, 255, 255)
                elif lum > 195:
                    rgba[y, x] = (106, 232, 255, 255)
                else:
                    rgba[y, x] = (24, 174, 255, 255)


def compute_edge_distances(mask: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Compute exact 4-directional pixel distances inside a boolean mask."""
    h, w = mask.shape
    du = np.zeros((h, w), dtype=np.int32)
    dd = np.zeros((h, w), dtype=np.int32)
    dl = np.zeros((h, w), dtype=np.int32)
    dr = np.zeros((h, w), dtype=np.int32)

    for y in range(1, h):
        du[y] = np.where(mask[y], du[y - 1] + 1, 0)
    for y in range(h - 2, -1, -1):
        dd[y] = np.where(mask[y], dd[y + 1] + 1, 0)
    for x in range(1, w):
        dl[:, x] = np.where(mask[:, x], dl[:, x - 1] + 1, 0)
    for x in range(w - 2, -1, -1):
        dr[:, x] = np.where(mask[:, x], dr[:, x + 1] + 1, 0)
    return du, dd, dl, dr


def paint_polished_slime(
    canvas: np.ndarray,
    mask: np.ndarray,
    shines: list[tuple[float, float, float, float, float]],
    bubbles: list[tuple[float, float, float, float]],
    seamless_top_y: int | None = None,
    seamless_top_xrange: tuple[int, int] | None = None,
) -> None:
    """Render a smooth, glossy blue-slime shape with translucent rim & specular patches.

    When seamless_top_y is given, pixels along the top attachment seam melt
    directly into the blue nameplate rail without drawing a harsh dark outline
    cutting across the rail.
    Each shine is (cx, cy, rx, ry, angle_deg).
    Each bubble is (cx, cy, rx, ry) for subtle translucent gel bounce-light spots.
    """
    h, w, _ = canvas.shape
    if not np.any(mask):
        return

    # 1px crisp dark navy outline around exposed silhouette
    dilated = mask.copy()
    dilated[1:, :] |= mask[:-1, :]
    dilated[:-1, :] |= mask[1:, :]
    dilated[:, 1:] |= mask[:, :-1]
    dilated[:, :-1] |= mask[:, 1:]
    outline = dilated & (~mask)

    # Suppress outline along the seamless attachment edge so slime melts organically off the rail
    if seamless_top_y is not None:
        ys_grid, xs_grid = np.mgrid[0:h, 0:w]
        seam = ys_grid <= seamless_top_y
        if seamless_top_xrange is not None:
            seam &= (xs_grid >= seamless_top_xrange[0]) & (xs_grid <= seamless_top_xrange[1])
        outline &= ~seam

    du, dd, dl, dr = compute_edge_distances(mask)

    # Paint crisp dark navy outline
    canvas[outline] = C_OUTLINE

    # Paint multi-stop glossy jelly-slime shading (light from upper-left like slime-blue.png!)
    by, bx = np.where(mask)
    for y, x in zip(by, bx):
        u, d, l, r = int(du[y, x]), int(dd[y, x]), int(dl[y, x]), int(dr[y, x])
        # Seamless top fade: treat top edge as open into the rail if seamless_top_y is set
        in_seam = seamless_top_y is not None and y <= seamless_top_y + 1

        # Default glossy azure body
        col = C_AZURE

        # Soft royal/cobalt depth along right side & inner shadow curve
        if r <= 1:
            col = C_ROYAL
        elif r == 2 and l >= 2:
            col = C_COBALT
        elif d == 2 and l >= 3 and r >= 2:
            col = C_COBALT

        # Luminous icy-cyan gel highlight along left edge & upper crest
        if (l <= 1 and r >= 2) or (u <= 1 and not in_seam and r >= 2):
            col = C_CYAN
        elif l == 2 and u <= 3 and not in_seam and r >= 3:
            col = C_CYAN

        # Signature slime-blue translucent cyan rim glow right along the bottom belly!
        if d == 1 and r >= 2 and l >= 1:
            col = C_CYAN
        if d == 1 and l >= 2 and r >= 3 and u >= 3:
            col = C_BUBBLE

        # Soft blend right at the seamless attachment top row so it merges into the blue rail
        if in_seam and l >= 2 and r >= 2:
            col = C_AZURE if l > 3 else C_CYAN

        canvas[y, x] = col

    # Paint subtle translucent pale-aqua gel reflection ovals (like slime-blue.png bottom sheen)
    for bx_c, by_c, brx, bry in bubbles:
        for y in range(max(0, int(by_c - bry - 1)), min(h, int(by_c + bry + 2))):
            for x in range(max(0, int(bx_c - brx - 1)), min(w, int(bx_c + brx + 2))):
                if not mask[y, x]:
                    continue
                if ((x - bx_c) / brx) ** 2 + ((y - by_c) / bry) ** 2 <= 1.0:
                    # Keep 1px cushion away from right shadow edge
                    if dr[y, x] >= 2 and dl[y, x] >= 1:
                        canvas[y, x] = C_BUBBLE

    # Paint signature pure-white glossy oval specular patches (cushioned inside the gel!)
    for sx, sy, srx, sry, ang_deg in shines:
        rad = np.deg2rad(ang_deg)
        ca, sa = float(np.cos(rad)), float(np.sin(rad))
        for y in range(max(0, int(sy - max(srx, sry) - 2)), min(h, int(sy + max(srx, sry) + 3))):
            for x in range(max(0, int(sx - max(srx, sry) - 2)), min(w, int(sx + max(srx, sry) + 3))):
                if not mask[y, x]:
                    continue
                # Cushion shine so it never harshly collides with bottom/right dark outline
                if dd[y, x] <= 1 or dr[y, x] <= 1:
                    continue
                dx = (x - sx) * ca + (y - sy) * sa
                dy = -(x - sx) * sa + (y - sy) * ca
                if (dx / srx) ** 2 + (dy / sry) ** 2 <= 1.0:
                    canvas[y, x] = C_SHINE


def make_drip_mask(
    h: int,
    w: int,
    base_y: float,
    x_start: float,
    x_end: float,
    drips: list[tuple[float, float, float, float]],
    top_arch: float = 0.0,
    is_bottom_edge: bool = False,
) -> np.ndarray:
    """Build a smooth surface-tension liquid mask along a horizontal edge.

    Both ends taper gracefully to rounded liquid tips (no boxy side edges).
    Each drip is (cx, length, neck_half_w, bulb_r).
    """
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)

    profile = np.full(w, base_y - 10.0, dtype=np.float32)
    top_y = np.full(w, base_y + 10.0, dtype=np.float32)

    span = max(1.0, x_end - x_start)
    for x in range(w):
        if x_start <= x <= x_end:
            t = (x - x_start) / span
            # Smooth elliptical arch tapering cleanly to 0 thickness at both ends!
            arch = float(np.sqrt(max(0.0, 4.0 * t * (1.0 - t))))
            if is_bottom_edge:
                # Thin sleek film hugging the bottom outer edge & tapering seamlessly at ends
                top_y[x] = base_y + 0.4 - arch * 2.8
                profile[x] = base_y + 0.2 + (arch ** 0.8) * 1.9
            else:
                # Glossy jelly cap draping over the top outer rail with smooth rounded ends
                top_y[x] = base_y + 0.6 - (arch ** 0.75) * (2.2 + top_arch)
                profile[x] = base_y + 0.4 + (arch ** 0.85) * 2.4

    # Add smooth concave surface-tension meniscus fillets for each hanging drip
    for cx, length, neck_hw, bulb_r in drips:
        dx = np.arange(w, dtype=np.float32) - cx
        fillet_w = neck_hw * 2.5
        fillet = np.exp(-0.5 * (dx / fillet_w) ** 2) * min(5.2, length * 0.46)
        in_span = (np.arange(w) >= x_start + 2) & (np.arange(w) <= x_end - 2)
        profile = np.where(in_span, np.maximum(profile, base_y + 0.8 + fillet), profile)

    mask = (xs >= x_start) & (xs <= x_end) & (ys >= top_y[np.newaxis, :]) & (ys <= profile[np.newaxis, :])

    # Add smooth tapered necks + plump teardrop bulbs for each drip
    for cx, length, neck_hw, bulb_r in drips:
        tip_y = base_y + length
        bulb_cy = tip_y - bulb_r * 0.75
        neck_top = base_y
        neck_bot = bulb_cy
        in_neck_y = (ys >= neck_top) & (ys <= neck_bot)
        t_y = np.clip((ys - neck_top) / max(1.0, neck_bot - neck_top), 0.0, 1.0)
        half_w = neck_hw * (1.42 * (1.0 - t_y) ** 1.65 + 0.70 + 0.35 * t_y ** 2)
        mask |= in_neck_y & (np.abs(xs - cx) <= half_w)

        d2 = ((xs - cx) / bulb_r) ** 2 + ((ys - bulb_cy) / (bulb_r * 1.12)) ** 2
        mask |= d2 <= 1.0

    return mask


def tint_interior_panel(canvas: np.ndarray, fx0: int, fy0: int, fx1: int, fy1: int) -> None:
    """Darken the pale-aqua center window into a rich glossy blue-slime sapphire panel.

    Flood-fills strictly inside the inner dark outline from the dead center so
    beveled corner brackets & gold trim stay 100% untouched. Gives crisp white
    "JoyChen" text effortless contrast while keeping the vibrant blue-slime look.
    """
    h, w, _ = canvas.shape
    cx = (fx0 + fx1) // 2
    cy = (fy0 + fy1) // 2

    # Identify pale-aqua interior pixels connected to the dead center
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque([(cy, cx)])
    visited[cy, cx] = True
    panel = np.zeros((h, w), dtype=bool)

    while q:
        y, x = q.popleft()
        r, g, b, a = [int(v) for v in canvas[y, x]]
        # Pale-aqua interior has high brightness & strong blue/cyan component, never dark outline or gold
        if a > 0 and b > 190 and g > 175 and (b - r) < 130 and r > 110:
            panel[y, x] = True
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if fy0 < ny < fy1 and fx0 < nx < fx1 and not visited[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    ys, xs = np.where(panel)
    if len(ys) == 0:
        return
    py0, py1 = int(ys.min()), int(ys.max())
    px0, px1 = int(xs.min()), int(xs.max())
    ph = max(1, py1 - py0)
    pw = max(1, px1 - px0)

    for y, x in zip(ys, xs):
        ty = (y - py0) / ph        # 0 at top -> 1 at bottom
        tx = abs((x - (px0 + px1) / 2.0) / (pw / 2.0))  # 0 at center -> 1 at sides

        # Rich vibrant glossy blue-slime sapphire-azure gradient:
        # Brighter electric azure at top, deepening gently into rich royal sapphire for crisp white text!
        r_top, g_top, b_top = 26.0, 146.0, 242.0   # #1a92f2 vivid azure
        r_mid, g_mid, b_mid = 14.0, 92.0, 206.0    # #0e5cce rich sapphire-azure
        r_bot, g_bot, b_bot = 10.0, 68.0, 174.0    # #0a44ae deep royal blue

        if ty < 0.45:
            u = ty / 0.45
            rr = r_top * (1 - u) + r_mid * u
            gg = g_top * (1 - u) + g_mid * u
            bb = b_top * (1 - u) + b_mid * u
        else:
            u = (ty - 0.45) / 0.55
            rr = r_mid * (1 - u) + r_bot * u
            gg = g_mid * (1 - u) + g_bot * u
            bb = b_mid * (1 - u) + b_bot * u

        # Subtle luminous inner vignette (slightly deeper toward outer corners, glowing slightly at top)
        edge_dim = 1.0 - 0.12 * (tx ** 2)
        rr *= edge_dim
        gg *= edge_dim
        bb *= (0.94 + 0.06 * edge_dim)

        # Delicate 1px glossy icy-cyan top bevel highlight & soft bottom bounce rim inside the glass
        if y == py0:
            rr, gg, bb = 92.0, 218.0, 255.0
        elif y == py0 + 1:
            rr = rr * 0.55 + 84.0 * 0.45
            gg = gg * 0.55 + 210.0 * 0.45
            bb = bb * 0.55 + 255.0 * 0.45
        elif y == py1:
            rr = min(255.0, rr + 16.0)
            gg = min(255.0, gg + 38.0)
            bb = min(255.0, bb + 44.0)

        canvas[y, x] = (
            int(np.clip(round(rr), 0, 255)),
            int(np.clip(round(gg), 0, 255)),
            int(np.clip(round(bb), 0, 255)),
            255,
        )


def main() -> None:
    im = Image.open(RAW).convert("RGB")
    raw = np.array(im)

    # 1. Cleanly remove 57px middle band (y=355..412) for a crisp rectangular ~3:1 ratio
    spliced = np.concatenate([raw[:355], raw[412:]], axis=0)

    # 2. Sample at exact art-pixel centers -> razor-sharp dark navy outlines!
    native_rgb, fx0, fy0 = sample_pixel_grid(spliced)
    nat_h, nat_w, _ = native_rgb.shape
    fx1 = fx0 + 193  # outer right dark outline
    fy1 = fy0 + 64   # outer bottom dark outline
    print(f"native grid: {nat_w}x{nat_h}, outer frame: x={fx0}..{fx1}, y={fy0}..{fy1}")

    # 3. Transparent background extraction + vibrant exterior sparkles
    rgba = extract_clean_rgba(native_rgb)
    boost_exterior_sparkles(rgba, (fx0 - 2, fy0 - 2, fx1 + 2, fy1 + 2))

    # Give bottom space for dripping slime + detached teardrop
    pad_bottom = 14
    canvas = np.zeros((nat_h + pad_bottom, nat_w, 4), dtype=np.uint8)
    canvas[:nat_h, :, :] = rgba
    ch, cw, _ = canvas.shape

    # Deepen the pale-aqua center into a glossy blue-slime sapphire window so white text pops!
    tint_interior_panel(canvas, fx0, fy0, fx1, fy1)

    # 4. Polished glossy blue-slime hugging the OUTER EDGES & CORNERS!
    #
    # 4a. TOP-LEFT EDGE: Glossy slime cap draped smoothly over the top-left rail
    #     right beside the corner sapphire bracket, with 1 sleek glossy drip
    #     sliding gracefully onto the upper blue rail (never intruding on the text!).
    tl_x0 = fx0 + 20
    tl_x1 = fx0 + 66
    tl_mask = make_drip_mask(
        ch,
        cw,
        base_y=fy0 + 2.5,
        x_start=tl_x0,
        x_end=tl_x1,
        drips=[
            (fx0 + 36, 8.5, 2.5, 3.3),   # sleek teardrop sliding down the top rail
            (fx0 + 52, 5.2, 2.0, 2.4),   # cute small secondary bead
        ],
        top_arch=3.2,
    )
    paint_polished_slime(
        canvas,
        tl_mask,
        shines=[
            (fx0 + 34, fy0 - 0.2, 4.2, 1.2, -8),   # long glossy top-left specular crescent
            (fx0 + 47, fy0 + 0.0, 2.0, 0.9, -4),   # secondary glint
            (fx0 + 35, fy0 + 8.0, 1.0, 1.3, -15),  # shine on drip cheek
        ],
        bubbles=[
            (fx0 + 56, fy0 + 2.5, 2.2, 1.1),
        ],
    )

    # 4b. TOP-RIGHT EDGE: Delicate asymmetric glossy blue-slime crest hugging the
    #     outer top-right rail right beside the right sapphire corner bracket!
    tr_x0 = fx1 - 54
    tr_x1 = fx1 - 21
    tr_mask = make_drip_mask(
        ch,
        cw,
        base_y=fy0 + 2.2,
        x_start=tr_x0,
        x_end=tr_x1,
        drips=[
            (fx1 - 33, 6.2, 2.1, 2.6),
        ],
        top_arch=2.4,
    )
    paint_polished_slime(
        canvas,
        tr_mask,
        shines=[
            (fx1 - 38, fy0 - 0.1, 3.2, 1.0, -6),
            (fx1 - 34, fy0 + 5.6, 0.9, 1.1, -10),
        ],
        bubbles=[],
    )

    # 4c. BOTTOM-LEFT OUTER EDGE: Seamlessly melts RIGHT OUT OF the bottom blue rail!
    #     Notice seamless_top_y = fy1 - 3 so there is NO harsh black horizontal cut
    #     across the frame — the shiny blue frame literally melts into glossy slime drips!
    #     Positioned cleanly along fx0+22..fx0+68 (right next to the corner gem, leaving
    #     the golden sparkle below left-corner & center filigree sparkling freely!).
    bl_x0 = fx0 + 23
    bl_x1 = fx0 + 70
    bl_mask = make_drip_mask(
        ch,
        cw,
        base_y=fy1 - 0.5,
        x_start=bl_x0,
        x_end=bl_x1,
        drips=[
            (fx0 + 35, 6.2, 1.9, 2.5),    # cute outer bead near left corner
            (fx0 + 51, 13.8, 2.4, 3.7),   # graceful hero teardrop drip
        ],
        is_bottom_edge=True,
    )
    paint_polished_slime(
        canvas,
        bl_mask,
        shines=[
            (fx0 + 34.0, fy1 + 2.4, 0.9, 1.1, -12),
            (fx0 + 49.6, fy1 + 9.2, 1.2, 1.8, -14),  # glossy left-cheek specular on teardrop
            (fx0 + 43.0, fy1 - 0.6, 2.8, 0.8, -4),   # sheen along the melting rim
        ],
        bubbles=[
            (fx0 + 52.2, fy1 + 11.2, 1.3, 1.0),
        ],
        seamless_top_y=fy1 - 1,
        seamless_top_xrange=(bl_x0 - 1, bl_x1 + 1),
    )

    # Cute dainty falling glossy slime droplet right beneath the hero teardrop!
    ys, xs = np.mgrid[0:ch, 0:cw].astype(np.float32)
    dx_d = xs - (fx0 + 51)
    dy_d = ys - (fy1 + 20.0)
    # Crisp teardrop formula (narrower top tip, plump glossy bottom)
    t_tip = np.clip((dy_d + 3.2) / 5.5, 0.0, 1.0)
    rad_d = 0.6 + 2.2 * np.sin(t_tip * np.pi * 0.85)
    drop_mask = (dy_d >= -3.2) & (dy_d <= 2.6) & (np.abs(dx_d) <= rad_d)
    paint_polished_slime(
        canvas,
        drop_mask,
        shines=[(fx0 + 50.2, fy1 + 19.6, 0.8, 1.1, -12)],
        bubbles=[],
    )

    # 4d. BOTTOM-RIGHT OUTER EDGE: Seamlessly melts off the bottom-right outer rail!
    br_x0 = fx1 - 70
    br_x1 = fx1 - 23
    br_mask = make_drip_mask(
        ch,
        cw,
        base_y=fy1 - 0.5,
        x_start=br_x0,
        x_end=br_x1,
        drips=[
            (fx1 - 52, 11.5, 2.2, 3.3),   # sleek teardrop drip
            (fx1 - 35, 5.8, 1.9, 2.4),    # cute outer bead near right corner
        ],
        is_bottom_edge=True,
    )
    paint_polished_slime(
        canvas,
        br_mask,
        shines=[
            (fx1 - 53.3, fy1 + 7.2, 1.1, 1.6, -14),
            (fx1 - 36.0, fy1 + 2.1, 0.9, 1.0, -10),
            (fx1 - 44.0, fy1 - 0.6, 2.8, 0.8, -4),
        ],
        bubbles=[
            (fx1 - 51.0, fy1 + 9.0, 1.2, 1.0),
        ],
        seamless_top_y=fy1 - 1,
        seamless_top_xrange=(br_x0 - 1, br_x1 + 1),
    )

    # 5. Tight crop with 2px padding & 3x NEAREST upscale
    ys_nz, xs_nz = np.where(canvas[:, :, 3] > 0)
    y0c = max(0, int(ys_nz.min()) - 2)
    y1c = min(canvas.shape[0], int(ys_nz.max()) + 3)
    x0c = max(0, int(xs_nz.min()) - 2)
    x1c = min(canvas.shape[1], int(xs_nz.max()) + 3)
    cropped = canvas[y0c:y1c, x0c:x1c]

    text_cx = ((fx0 + fx1) / 2.0 - x0c) / cropped.shape[1]
    text_cy = ((fy0 + fy1) / 2.0 - y0c) / cropped.shape[0]
    print(f"cropped native: {cropped.shape[1]}x{cropped.shape[0]}, text center norm: ({text_cx:.4f}, {text_cy:.4f})")

    out_im = Image.fromarray(cropped, "RGBA")
    scale = 3
    out_3x = out_im.resize((out_im.width * scale, out_im.height * scale), Image.Resampling.NEAREST)
    out_3x.save(OUT_PNG, optimize=True)
    print(f"wrote {OUT_PNG} {out_3x.width}x{out_3x.height}")

    with open(MANIFEST, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    manifest["name-tag.png"] = {
        "file": "name-tag.png",
        "width": out_3x.width,
        "height": out_3x.height,
        "bbox": {
            "x": 0,
            "y": 0,
            "w": out_3x.width,
            "h": out_3x.height,
        },
    }
    with open(MANIFEST, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")
    print("updated manifest.json")


if __name__ == "__main__":
    main()
