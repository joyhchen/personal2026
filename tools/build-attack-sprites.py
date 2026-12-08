#!/usr/bin/env python3
"""Extract and clean Joy's 4-frame attack strip and magical wand VFX sprites.

Inputs (white-background JPGs in assets-raw/):
  - joy-attack-raw.jpg (720x360): 4 attack frames (facing left in source)
  - wand-vfx-raw.jpg   (540x360): crescent slash, starburst, 5 beam wands, mini wand

Outputs (transparent RGBA PNGs in public/assets/img/ + manifest.json entries):
  - joy-attack.png       (4-frame horizontal strip, facing right, body-centered)
  - vfx-slash-arc.png
  - vfx-starburst.png
  - vfx-wand-burst.png
  - vfx-wand-beam-h.png
  - vfx-wand-beam-du.png
  - vfx-wand-beam-dd.png
  - vfx-wand-beam-v.png
  - vfx-wand-mini.png
"""

from collections import deque
import json
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RAW = os.path.join(ROOT, "assets-raw")
OUT = os.path.join(ROOT, "public", "assets", "img")


def remove_white_bg_character(
    rgb: np.ndarray,
    bg_thresh: int = 236,
    fringe_iters: int = 2,
    extra_seeds: list[tuple[int, int]] | None = None,
) -> np.ndarray:
    """Remove exterior white background from a pixel-art character sprite.

    Uses border flood-fill (plus optional extra_seeds for enclosed gaps like
    between a character's arm and a surrounding slash arc) so interior white
    pixels (collar, socks, eye shines, orb highlights) stay 100% opaque. Then
    cleans JPEG white-fringe pixels on the immediate exterior boundary.
    """
    h, w, _ = rgb.shape
    r = rgb[:, :, 0].astype(np.float32)
    g = rgb[:, :, 1].astype(np.float32)
    b = rgb[:, :, 2].astype(np.float32)

    # Pure/near-white background pixels (all channels bright and low saturation)
    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    sat = max_c - min_c
    is_bg = (min_c >= bg_thresh) & (sat <= 24)

    # Flood fill from all image borders (+ any explicit enclosed gap seeds)
    outside = np.zeros((h, w), dtype=bool)
    dq = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg[y, x] and not outside[y, x]:
                outside[y, x] = True
                dq.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg[y, x] and not outside[y, x]:
                outside[y, x] = True
                dq.append((y, x))
    if extra_seeds:
        for sy, sx in extra_seeds:
            if 0 <= sy < h and 0 <= sx < w and is_bg[sy, sx] and not outside[sy, sx]:
                outside[sy, sx] = True
                dq.append((sy, sx))

    while dq:
        y, x = dq.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not outside[ny, nx] and is_bg[ny, nx]:
                outside[ny, nx] = True
                dq.append((ny, nx))

    # Also detect tiny enclosed white holes inside sparkles/loops that are pure white
    # (only if very bright and adjacent to pink magic, NOT inside black-outlined clothing)
    out = np.zeros((h, w, 4), dtype=np.float32)
    out[:, :, :3] = rgb.astype(np.float32)
    out[:, :, 3] = np.where(outside, 0.0, 255.0)

    # Clean outer fringe pixels bordering `outside`:
    # - Neutral/grayish light pixels (JPEG ringing around black outlines) -> transparent or darkened
    # - Pale pinkish glow pixels -> unmix against white background so they glow cleanly on dark BGs
    for _ in range(fringe_iters):
        alpha = out[:, :, 3]
        trans = alpha < 16
        # Dilate trans by 1 pixel (4-connected) to find boundary foreground pixels
        near_trans = np.zeros((h, w), dtype=bool)
        near_trans[1:, :] |= trans[:-1, :]
        near_trans[:-1, :] |= trans[1:, :]
        near_trans[:, 1:] |= trans[:, :-1]
        near_trans[:, :-1] |= trans[:, 1:]
        edge = (~trans) & near_trans

        er = out[:, :, 0]
        eg = out[:, :, 1]
        eb = out[:, :, 2]
        emin = np.minimum(np.minimum(er, eg), eb)
        emax = np.maximum(np.maximum(er, eg), eb)
        esat = emax - emin
        elum = 0.299 * er + 0.587 * eg + 0.114 * eb

        # 1) Pale neutral JPEG haze next to transparency -> kill cleanly
        haze = edge & (elum > 185) & (esat < 30)
        out[haze, 3] = 0.0

        # 2) Soft pink edge glow (e.g. slash trail & hair edge on white JPG):
        # Unmix C_obs = a * C_fg + (1 - a) * 255 for light pinkish edge pixels
        pink_glow = edge & (~haze) & (er > eg + 8) & (elum > 195)
        if pink_glow.any():
            # Estimate alpha from how far away from white it is
            dist = (255.0 - eg[pink_glow]) / 135.0
            a = np.clip(dist, 0.0, 1.0)
            # Recover pure pink foreground color
            safe_a = np.maximum(a, 0.08)
            for c in range(3):
                rec = (out[:, :, c][pink_glow] - (1.0 - a) * 255.0) / safe_a
                out[:, :, c][pink_glow] = np.clip(rec, 0.0, 255.0)
            out[:, :, 3][pink_glow] = np.where(a < 0.14, 0.0, np.clip(a * 255.0, 0.0, 255.0))

    # Zero RGB where fully transparent
    out[out[:, :, 3] < 8, :4] = 0.0
    return np.clip(np.round(out), 0, 255).astype(np.uint8)


def remove_white_bg_vfx(rgb: np.ndarray, has_solid_wand: bool = False) -> np.ndarray:
    """Remove white background from glowing pink magic VFX sprites.

    For pure magic VFX (slash arc, starburst): recovers smooth luminous pink alpha
    by unmixing against white, while preserving white-hot cores surrounded by pink!
    For beam wands (solid dark-outlined wand + glowing pink beam): uses border flood-fill
    + white-matte unmixing on exterior glow so wand interior highlights stay solid.
    """
    h, w, _ = rgb.shape
    r = rgb[:, :, 0].astype(np.float32)
    g = rgb[:, :, 1].astype(np.float32)
    b = rgb[:, :, 2].astype(np.float32)

    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    sat = max_c - min_c
    lum = 0.299 * r + 0.587 * g + 0.114 * b

    if has_solid_wand:
        # Start with character-style border flood-fill so solid crystal orb highlights stay intact
        rgba = remove_white_bg_character(rgb, bg_thresh=232, fringe_iters=3).astype(np.float32)
        # Additionally unmix any remaining pale-pink halo pixels near transparency
        for _ in range(2):
            trans = rgba[:, :, 3] < 20
            near = np.zeros((h, w), dtype=bool)
            near[1:, :] |= trans[:-1, :]
            near[:-1, :] |= trans[1:, :]
            near[:, 1:] |= trans[:, :-1]
            near[:, :-1] |= trans[:, 1:]
            edge = (~trans) & near
            er, eg, eb = rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2]
            elum = 0.299 * er + 0.587 * eg + 0.114 * eb
            esat = np.maximum(np.maximum(er, eg), eb) - np.minimum(np.minimum(er, eg), eb)
            haze = edge & (elum > 175) & (esat < 35)
            rgba[haze, 3] = 0.0
            pink_edge = edge & (~haze) & (er > eg + 6) & (elum > 185)
            if pink_edge.any():
                a = np.clip((255.0 - eg[pink_edge]) / 120.0, 0.0, 1.0)
                sa = np.maximum(a, 0.1)
                for c in range(3):
                    rec = (rgba[:, :, c][pink_edge] - (1.0 - a) * 255.0) / sa
                    rgba[:, :, c][pink_edge] = np.clip(rec, 0.0, 255.0)
                rgba[:, :, 3][pink_edge] = np.where(a < 0.12, 0.0, np.clip(a * 255.0, 0.0, 255.0))
        rgba[rgba[:, :, 3] < 8, :4] = 0.0
        return np.clip(np.round(rgba), 0, 255).astype(np.uint8)

    # Pure luminous VFX (slash arc & starburst):
    # 1. Flood-fill exterior pure white to distinguish exterior white from interior white-hot core!
    is_white = (min_c >= 240) & (sat <= 18)
    outside = np.zeros((h, w), dtype=bool)
    dq = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_white[y, x] and not outside[y, x]:
                outside[y, x] = True
                dq.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_white[y, x] and not outside[y, x]:
                outside[y, x] = True
                dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not outside[ny, nx] and is_white[ny, nx]:
                outside[ny, nx] = True
                dq.append((ny, nx))

    out = np.zeros((h, w, 4), dtype=np.float32)
    out[:, :, :3] = rgb.astype(np.float32)

    # Interior white-hot pixels (enclosed by pink glow, e.g. center of starburst or slash glint)
    interior_hot = (~outside) & (min_c >= 220)

    # Compute alpha for non-outside pixels:
    # Green channel drops fastest in pink/magenta magic (pink = high R, low G, med-high B)
    alpha = np.clip((255.0 - min_c) / 100.0, 0.0, 1.0)
    # Interior white-hot core stays fully opaque and pure bright white-pink!
    alpha = np.where(interior_hot, 1.0, alpha)
    alpha = np.where(outside, 0.0, alpha)
    # Kill faint JPEG noise specks
    alpha = np.where(alpha < 0.12, 0.0, alpha)

    # Unmix RGB against white for semi-transparent glow pixels so they glow pure hot-pink on dark BGs
    semi = (alpha > 0.0) & (alpha < 0.99) & (~interior_hot)
    if semi.any():
        a = alpha[semi]
        for c in range(3):
            rec = (out[:, :, c][semi] - (1.0 - a) * 255.0) / np.maximum(a, 0.18)
            out[:, :, c][semi] = np.clip(rec, 0.0, 255.0)

    # Keep interior bright core vivid luminous white-pink
    if interior_hot.any():
        out[:, :, 0][interior_hot] = 255.0
        out[:, :, 1][interior_hot] = np.clip(out[:, :, 1][interior_hot] + 18.0, 220.0, 255.0)
        out[:, :, 2][interior_hot] = np.clip(out[:, :, 2][interior_hot] + 10.0, 235.0, 255.0)

    out[:, :, 3] = np.clip(alpha * 255.0, 0.0, 255.0)
    out[out[:, :, 3] < 8, :4] = 0.0
    return np.clip(np.round(out), 0, 255).astype(np.uint8)


def crop_tight(rgba: np.ndarray, pad: int = 2) -> np.ndarray:
    mask = rgba[:, :, 3] > 12
    ys, xs = np.where(mask)
    if len(ys) == 0:
        return rgba
    y0 = max(0, int(ys.min()) - pad)
    y1 = min(rgba.shape[0], int(ys.max()) + 1 + pad)
    x0 = max(0, int(xs.min()) - pad)
    x1 = min(rgba.shape[1], int(xs.max()) + 1 + pad)
    return rgba[y0:y1, x0:x1]


def build_joy_attack():
    """Slice joy-attack-raw.jpg into a 4-frame right-facing uniform strip."""
    im = Image.open(os.path.join(RAW, "joy-attack-raw.jpg")).convert("RGB")
    # Crop off bottom 20px (y >= 340) which contains stray bottom-row artifact at y=358..359
    arr = np.array(im)[:340, :, :]
    h, w, _ = arr.shape

    # Build per-frame region masks using the exact verified seam corridors:
    # Seam 0/1: clean empty column x=191
    # Seam 1/2: x=365 for y<150, x=358 for 150<=y<225, x=345 for y>=225
    # Seam 2/3: x=536 for y<260, x=525 for y>=260
    yy, xx = np.mgrid[0:h, 0:w]
    s01 = np.full(h, 191)
    s12 = np.where(yy[:, 0] < 150, 365, np.where(yy[:, 0] < 225, 358, 345))
    s23 = np.where(yy[:, 0] < 260, 536, 525)

    masks = [
        xx < s01[:, None],
        (xx >= s01[:, None]) & (xx < s12[:, None]),
        (xx >= s12[:, None]) & (xx < s23[:, None]),
        xx >= s23[:, None],
    ]

    # Measured horizontal body centers (face/torso midpoint) in source coords (facing left)
    # so Joy's body stays anchored when flipping & animating!
    body_centers_src = [86, 276, 444, 626]

    frames_rgba = []
    foot_ys = []
    top_ys = []
    half_ws = []

    # Extra enclosed-pocket white background seeds (in source image coords (y, x))
    # Frame 2 has white background pockets enclosed inside the pink slash loop!
    frame_extra_seeds_src = [
        [],
        [],
        [
            (250, 380),  # large pocket inside left slash loop (between arm/wand and slash arc)
            (275, 385),  # lower part of same pocket
            (215, 376),  # upper pocket between left pigtail and slash arc
            (290, 412),  # pocket between wand handle and front leg
            (285, 455),  # pocket between legs inside slash loop
            (215, 505),  # pocket between right hair/pigtail and right slash arc
            (62, 480),   # pocket above head inside top slash curl
        ],
        [],
    ]

    for i, m in enumerate(masks):
        # Isolate this frame on a pure white canvas so flood-fill works cleanly from all edges
        sub_rgb = np.where(m[:, :, None], arr, 255).astype(np.uint8)
        # Tightly crop to active region with 6px white margin for border flood-fill
        ys_m, xs_m = np.where(m)
        x0 = max(0, int(xs_m.min()) - 4)
        x1 = min(w, int(xs_m.max()) + 4)
        # Pad 6px white border around slice
        crop = np.full((h + 12, (x1 - x0) + 12, 3), 255, dtype=np.uint8)
        crop[6 : 6 + h, 6 : 6 + (x1 - x0)] = sub_rgb[:, x0:x1]

        seeds = [(sy + 6, sx - x0 + 6) for sy, sx in frame_extra_seeds_src[i]]
        rgba = remove_white_bg_character(crop, bg_thresh=236, fringe_iters=2, extra_seeds=seeds)
        # Remove the 6px padding
        rgba = rgba[6 : 6 + h, 6 : 6 + (x1 - x0)]

        # Flip horizontally so Joy faces RIGHT (matching joy-idle.png!)
        rgba = rgba[:, ::-1, :].copy()

        # Where is body center in flipped coordinates?
        orig_cx = body_centers_src[i] - x0
        flipped_cx = (rgba.shape[1] - 1) - orig_cx

        # Find vertical & horizontal bounds of opaque pixels
        ys, xs = np.where(rgba[:, :, 3] > 20)
        f_top = int(ys.min())
        f_bot = int(ys.max())
        left_ext = int(np.ceil(flipped_cx - xs.min()))
        right_ext = int(np.ceil(xs.max() - flipped_cx))
        half_w = max(left_ext, right_ext)

        frames_rgba.append((rgba, flipped_cx, f_top, f_bot))
        foot_ys.append(f_bot)
        top_ys.append(f_top)
        half_ws.append(half_w)

    # Uniform cell dimensions:
    # - Horizontally centered on body center
    # - Ground-aligned: every frame's shoe bottom sits at cell_h - 1
    max_height = max(f_bot - f_top + 1 for _, _, f_top, f_bot in frames_rgba)
    cell_h = max_height + 4
    cell_w = (max(half_ws) + 4) * 2

    # Reference body height from Frame 0 (head top to shoe bottom) for exact 1:1 scale with joy-idle
    # Frame 0 has head top around top_ys[0] and shoes at foot_ys[0]
    body_h = foot_ys[0] - top_ys[0] + 1
    body_height_ratio = round(cell_h / body_h, 4)

    sheet = Image.new("RGBA", (cell_w * 4, cell_h), (0, 0, 0, 0))
    for i, (rgba, cx, f_top, f_bot) in enumerate(frames_rgba):
        sub = rgba[f_top : f_bot + 1, :, :]
        f_im = Image.fromarray(sub, "RGBA")
        # Place so flipped_cx lands at cell_w // 2, and f_bot lands at cell_h - 1
        px = i * cell_w + (cell_w // 2 - int(round(cx)))
        py = cell_h - (f_bot - f_top + 1)
        sheet.paste(f_im, (px, py), f_im)

    # Upscale 2x with NEAREST for crisp high-DPI pixel art matching joy-idle.png
    sheet_2x = sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST)
    out_path = os.path.join(OUT, "joy-attack.png")
    sheet_2x.save(out_path, optimize=True)

    print(
        f"wrote joy-attack.png {sheet_2x.width}x{sheet_2x.height} "
        f"(cell={cell_w*2}x{cell_h*2}, bodyH={body_h*2}, heightScale={body_height_ratio})"
    )
    return {
        "file": "joy-attack.png",
        "width": sheet_2x.width,
        "height": sheet_2x.height,
        "frames": 4,
        "cols": 4,
        "heightScale": body_height_ratio,
    }


def build_vfx_sprites():
    """Extract all 8 transparent VFX sprites from wand-vfx-raw.jpg."""
    im = Image.open(os.path.join(RAW, "wand-vfx-raw.jpg")).convert("RGB")
    arr = np.array(im)
    h, w, _ = arr.shape

    # (output_name, x0, y0, x1, y1, has_solid_wand, optional_exclude_fn)
    specs = [
        (
            "vfx-wand-burst.png",
            10, 0, 82, 220,
            True,
            lambda yy, xx: (xx > 66) & (yy > 200),  # exclude sparkle belonging to crescent slash
        ),
        (
            "vfx-wand-beam-du.png",
            84, 14, 250, 198,
            True,
            lambda yy, xx: (xx >= 198) & (yy >= 96),  # exclude left pommel of horizontal wand
        ),
        (
            "vfx-wand-beam-h.png",
            196, 94, 438, 152,
            True,
            lambda yy, xx: (xx <= 216) & (yy <= 105),  # exclude sparkle from diagonal-up wand
        ),
        (
            "vfx-wand-beam-dd.png",
            330, 154, 480, 336,
            True,
            lambda yy, xx: ((xx > 474) & (yy < 290)) | ((xx <= 340) & (yy >= 218)),  # exclude vertical & mini wands
        ),
        (
            "vfx-wand-beam-v.png",
            472, 80, 526, 360,
            True,
            lambda yy, xx: (xx <= 481) & (yy >= 300),  # exclude beam tip of diagonal-down wand
        ),
        (
            "vfx-slash-arc.png",
            8, 202, 148, 348,
            False,
            lambda yy, xx: (xx < 62) & (yy < 216),  # avoid bottom tip of upward wand
        ),
        ("vfx-starburst.png", 148, 204, 286, 336, False, None),
        ("vfx-wand-mini.png", 296, 220, 340, 328, True, None),
    ]

    entries = {}
    for name, x0, y0, x1, y1, has_wand, excl in specs:
        sub = arr[y0:y1, x0:x1].copy()
        if excl is not None:
            yy, xx = np.mgrid[y0:y1, x0:x1]
            sub[excl(yy, xx)] = 255

        # Pad 6px pure white border so border flood-fill reaches all sides
        ph, pw, _ = sub.shape
        padded = np.full((ph + 12, pw + 12, 3), 255, dtype=np.uint8)
        padded[6 : 6 + ph, 6 : 6 + pw] = sub

        rgba = remove_white_bg_vfx(padded, has_solid_wand=has_wand)
        rgba = rgba[6 : 6 + ph, 6 : 6 + pw]
        rgba = crop_tight(rgba, pad=2)

        # Upscale 2x NEAREST for crisp pixel art on Retina displays
        out_im = Image.fromarray(rgba, "RGBA")
        out_im = out_im.resize((out_im.width * 2, out_im.height * 2), Image.NEAREST)
        out_path = os.path.join(OUT, name)
        out_im.save(out_path, optimize=True)
        print(f"wrote {name} {out_im.width}x{out_im.height}")

        entries[name] = {
            "file": name,
            "width": out_im.width,
            "height": out_im.height,
        }

    return entries


def build_chat_bubble():
    """Extract transparent pixel-art ribbon chat bubble from chat-bubble-raw.jpg."""
    raw_path = os.path.join(RAW, "chat-bubble-raw.jpg")
    if not os.path.exists(raw_path):
        return None
    im = Image.open(raw_path).convert("RGB")
    arr = np.array(im)
    h, w, _ = arr.shape
    padded = np.full((h + 12, w + 12, 3), 255, dtype=np.uint8)
    padded[6 : 6 + h, 6 : 6 + w] = arr

    rgba = remove_white_bg_character(padded, bg_thresh=238, fringe_iters=2)
    rgba = rgba[6 : 6 + h, 6 : 6 + w]
    rgba = crop_tight(rgba, pad=2)

    out_im = Image.fromarray(rgba, "RGBA")
    out_2x = out_im.resize((out_im.width * 2, out_im.height * 2), Image.NEAREST)
    out_path = os.path.join(OUT, "chat-bubble.png")
    out_2x.save(out_path, optimize=True)
    print(f"wrote chat-bubble.png {out_2x.width}x{out_2x.height}")
    return {"file": "chat-bubble.png", "width": out_2x.width, "height": out_2x.height}


def _fit_square_icon(im: Image.Image, size: int = 64, pad: int = 4) -> Image.Image:
    """Center an RGBA sprite crisply inside a square icon canvas."""
    inner = size - pad * 2
    scale = min(inner / im.width, inner / im.height)
    nw = max(1, int(round(im.width * scale)))
    nh = max(1, int(round(im.height * scale)))
    resized = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(resized, ((size - nw) // 2, (size - nh) // 2))
    return canvas


def _draw_pixel_potion(primary: tuple, bright: tuple, dark: tuple, size: int = 64) -> Image.Image:
    """Draw a crisp 16x16 pixel-art glass potion bottle, scaled 4x NEAREST."""
    grid = [
        "......OOOO......",
        ".....OCCCCO.....",
        ".....OCCCCO.....",
        "......OOOO......",
        ".....OGGGGO.....",
        "......OGGO......",
        "....OOOGGOOO....",
        "...OGGGGGGGGO...",
        "..OGGWWPPPPPGO..",
        "..OGWWPPPPPPDO..",
        "..OGWPPPPPPPDO..",
        "..OGPPPPPPPPDO..",
        "..OGPPPPPPDDDO..",
        "...OGPPDDDDGO...",
        "....OOOOOOOO....",
        "................",
    ]
    pal = {
        ".": (0, 0, 0, 0),
        "O": (32, 16, 44, 255),
        "C": (196, 134, 78, 255),
        "G": (218, 234, 255, 255),
        "W": bright,
        "P": primary,
        "D": dark,
    }
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = im.load()
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            px[x, y] = pal[ch]
    return im.resize((size, size), Image.NEAREST)


def build_hotbar_icons():
    """Generate crisp 64x64 square skill & potion icons for the bottom HUD hotbar."""
    icons = {}

    # 1. Slash icon: crescent arc flipped so the leading edge sweeps right
    slash_src = Image.open(os.path.join(OUT, "vfx-slash-arc.png")).convert("RGBA")
    slash_icon = _fit_square_icon(slash_src.transpose(Image.FLIP_LEFT_RIGHT), 64, pad=4)
    slash_icon.save(os.path.join(OUT, "icon-slash.png"), optimize=True)
    icons["icon-slash.png"] = {"file": "icon-slash.png", "width": 64, "height": 64}

    # 2. Beam icon: diagonal glowing beam wand fits a 1:1 skill slot cleanly
    beam_src = Image.open(os.path.join(OUT, "vfx-wand-beam-du.png")).convert("RGBA")
    beam_icon = _fit_square_icon(beam_src, 64, pad=3)
    beam_icon.save(os.path.join(OUT, "icon-beam.png"), optimize=True)
    icons["icon-beam.png"] = {"file": "icon-beam.png", "width": 64, "height": 64}

    # 3. Nova icon: vibrant pink starburst with subtle mini-wand core
    sb_src = Image.open(os.path.join(OUT, "vfx-starburst.png")).convert("RGBA")
    nova_icon = _fit_square_icon(sb_src, 64, pad=2)
    nova_icon.save(os.path.join(OUT, "icon-nova.png"), optimize=True)
    icons["icon-nova.png"] = {"file": "icon-nova.png", "width": 64, "height": 64}

    # 4 & 5. Matching pixel-art Red & Blue Potions
    hp_icon = _draw_pixel_potion(
        primary=(245, 58, 92, 255),
        bright=(255, 206, 218, 255),
        dark=(166, 20, 52, 255),
    )
    hp_icon.save(os.path.join(OUT, "icon-hp.png"), optimize=True)
    icons["icon-hp.png"] = {"file": "icon-hp.png", "width": 64, "height": 64}

    mp_icon = _draw_pixel_potion(
        primary=(62, 168, 255, 255),
        bright=(212, 244, 255, 255),
        dark=(28, 84, 186, 255),
    )
    mp_icon.save(os.path.join(OUT, "icon-mp.png"), optimize=True)
    icons["icon-mp.png"] = {"file": "icon-mp.png", "width": 64, "height": 64}

    print("wrote 5 hotbar icons (64x64)")
    return icons


def main():
    manifest_path = os.path.join(OUT, "manifest.json")
    with open(manifest_path) as f:
        manifest = json.load(f)

    manifest["joy-attack.png"] = build_joy_attack()
    manifest.update(build_vfx_sprites())
    bubble_entry = build_chat_bubble()
    if bubble_entry:
        manifest["chat-bubble.png"] = bubble_entry
    manifest.update(build_hotbar_icons())

    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=2)
    print(f"manifest.json updated ({len(manifest)} entries)")


if __name__ == "__main__":
    main()
