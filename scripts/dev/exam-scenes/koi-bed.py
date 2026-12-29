"""The koi pond's bed: Poly Haven's scan of river pebbles (Ganges River Pebbles, CC0), lit by a low sun and laid out
as one long strip. Needs numpy, scipy and pillow, and the scan's 2k jpg maps in a folder:
python3 scripts/dev/exam-scenes/koi-bed.py <folder>"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

SCAN = 2048
# the card is one unit tall; the scan is this many units wide
TILE = 4.3
WIDE, TALL, FINE = 9.3, 1.16, 400
# the strip runs aslant over the scan, so when it comes round again it crosses other stones
SLANT = np.radians(17.3)


def load(folder: str, name: str) -> np.ndarray:
    return np.asarray(Image.open(f"{folder}/ganges_river_pebbles_{name}_2k.jpg").convert("RGB"), dtype=np.float32) / 255


def main(folder: str) -> None:
    color, normal, ao, high = (load(folder, n) for n in ("diff", "nor_gl", "ao", "disp"))
    high = gaussian_filter(high[..., 0], 1.2, mode="wrap") * 95
    up = normal * 2 - 1
    # the sun stands upper left; a stone shades the ones behind it
    to_sun = np.array([-0.55, -0.42])
    rise = 0.78
    shade = np.zeros_like(high)
    for step in range(1, 44, 2):
        dx, dy = to_sun / np.linalg.norm(to_sun) * step
        there = np.roll(high, (-round(dy), -round(dx)), (0, 1))
        shade = np.maximum(shade, there - high - step * rise)
    lit = gaussian_filter(np.clip(1 - shade / 2.2, 0, 1), 0.9, mode="wrap")
    sun = np.array([to_sun[0], -to_sun[1], 0.72])
    sun /= np.linalg.norm(sun)
    face = np.clip((up * sun).sum(-1), 0, 1) * lit
    albedo = np.clip(color, 0, 1) ** 2.2
    light = (0.42 * ao[..., :1] ** 1.6) * np.array([0.86, 0.98, 1.12]) + 1.05 * face[..., None] * np.array([1.08, 1.0, 0.88])
    # wet stone is deeper in color
    gray = albedo.mean(-1, keepdims=True)
    out = np.clip(gray + (albedo - gray) * 1.35, 0, 1) * light

    y, x = np.mgrid[0 : TALL * FINE, 0 : WIDE * FINE] / FINE * SCAN / TILE
    u = x * np.cos(SLANT) - y * np.sin(SLANT) + 130
    v = x * np.sin(SLANT) + y * np.cos(SLANT) + 420
    strip = np.stack([map_coordinates(out[..., c], (v, u), order=1, mode="grid-wrap") for c in range(3)], -1)
    # even out broad light and dark, so the words' side and the clear side are alike
    broad = gaussian_filter(strip.mean(-1), 130, mode="nearest")[..., None]
    strip *= (broad.mean() / broad) ** 0.8
    strip = np.clip(strip / np.percentile(strip, 99.7), 0, 1) ** (1 / 2.2)
    picture = Image.fromarray((strip * 255).astype(np.uint8))
    to = Path("public/exam-scenes/koi")
    picture.resize((2048, round(2048 * TALL / WIDE)), Image.Resampling.LANCZOS).save(to / "bed.webp", quality=58, method=6)
    # a phone's card shows less of it
    small = picture.crop((0, 0, round(3.95 * FINE), picture.height))
    small.resize((900, round(900 * TALL / 3.95)), Image.Resampling.LANCZOS).save(to / "bed-small.webp", quality=58, method=6)


if __name__ == "__main__":
    main(sys.argv[1])
