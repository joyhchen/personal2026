#!/usr/bin/env python3
"""Remove the baked-in shopkeeper from merchant-stall.png.

The AI-generated stall art shipped with an NPC standing behind the counter.
The game draws a separate vendor sprite in front of the stall, so the baked
NPC has to go. The stall interior is fully transparent and the counter is a
straight horizontal band, so removal is:

1. Erase the NPC body (x 262-484, y 246-457): everything between the
   awning's bottom edge (~y 245) and the counter top highlight (~y 458).
   The right wooden post/brace (x >= 485) and the milk can (x < 262) are
   outside the window.
2. Rebuild the counter's top edge rows (y 446-456) across the window by
   horizontally interpolating between the clean edge pixels at x=261 and
   x=485, so the counter line stays continuous.
3. Erase the hair wisp sliver left of the window (x 250-262, y 305-355).
4. Erase remaining blue-dominant hair pixels around and just below the
   awning beam (y 222-256, x 325-460) with a blue-dominance test
   (b > r + 15, b > g + 6) so the red/white cloth and wood survive.

Run once; the patched asset is committed. Requires an unpatched original.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

IMG = Path(__file__).resolve().parents[1] / "public" / "assets" / "img" / "merchant-stall.png"


def main() -> None:
    im = Image.open(IMG).convert("RGBA")
    px = im.load()

    # 1. Erase the NPC body.
    for y in range(246, 457):
        for x in range(262, 484):
            if px[x, y][3] > 0:
                px[x, y] = (0, 0, 0, 0)

    # 2. Rebuild the counter top edge across the window.
    for y in range(446, 457):
        left = px[261, y]
        right = px[485, y]
        for x in range(262, 484):
            t = (x - 261) / (485 - 261)
            px[x, y] = tuple(round(left[i] + (right[i] - left[i]) * t) for i in range(4))

    # 3. Left hair wisp sliver.
    for y in range(305, 356):
        for x in range(250, 263):
            if px[x, y][3] > 0:
                px[x, y] = (0, 0, 0, 0)

    # 4. Blue hair remnants near the awning beam.
    for y in range(222, 257):
        for x in range(325, 461):
            r, g, b, a = px[x, y]
            if a > 0 and b > r + 15 and b > g + 6:
                px[x, y] = (0, 0, 0, 0)

    im.save(IMG)
    print(f"patched {IMG.name}")


if __name__ == "__main__":
    main()
