"""Packs what butterfly.py rendered into the pictures the scene "butterfly" loads, and cuts the soft wood behind it
from the site's own bluebell wood. From the repository:
  python scripts/dev/exam-scenes/butterfly-pack.py <work folder> <night|day>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path("public/exam-scenes/butterfly")
work, light = Path(sys.argv[1]), sys.argv[2]


def solid(im: Image.Image) -> Image.Image:
    """Lets the color run on under the clear part, so no dark line is mixed into an edge."""
    a = np.asarray(im.convert("RGBA"), np.float32) / 255
    rgb, cover = a[..., :3] * (a[..., 3:] > 0.02), (a[..., 3] > 0.02).astype(np.float32)
    for _ in range(10):
        total, mass = rgb * cover[..., None], cover.copy()
        for axis in (0, 1):
            for way in (1, -1):
                total = total + np.roll(rgb * cover[..., None], way, axis)
                mass = mass + np.roll(cover, way, axis)
        fill = (cover == 0) & (mass > 0)
        rgb[fill] = total[fill] / mass[fill][:, None]
        cover[fill] = 1
    return Image.fromarray((np.concatenate([rgb, a[..., 3:]], -1) * 255 + 0.5).astype(np.uint8), "RGBA")


def save(im: Image.Image, name: str, small: float, quality: int) -> None:
    im.save(OUT / f"{name}-{light}.webp", quality=quality, method=6, alpha_quality=85, exact=True)
    size = (round(im.width * small), round(im.height * small))
    im.resize(size, Image.Resampling.LANCZOS).save(OUT / f"{name}-{light}-small.webp", quality=quality, method=6, alpha_quality=80, exact=True)


save(solid(Image.open(work / f"twig-{light}.png")), "twig", 0.6, 74)
# the chrysalis in its three moments, side by side
shells = Image.new("RGBA", (288 * 3, 512))
for i, state in enumerate(("closed", "ready", "empty")):
    shells.paste(solid(Image.open(work / f"shell-{state}-{light}.png")), (288 * i, 0))
save(shells, "shell", 0.6, 80)


def lens(a: np.ndarray, reach: int) -> np.ndarray:
    """Every point becomes a disc, a little brighter at its rim, as a lens far out of focus draws it."""
    wide = np.pad(a, ((reach, reach), (reach, reach), (0, 0)))
    total, count = np.zeros_like(a), 0.0
    for y in range(-reach, reach + 1):
        for x in range(-reach, reach + 1):
            r = (x * x + y * y) ** 0.5 / reach
            if r <= 1:
                k = 1.0 + 0.7 * max(0.0, (r - 0.7) / 0.3)
                total += k * wide[reach + y : reach + y + a.shape[0], reach + x : reach + x + a.shape[1]]
                count += k
    return total / count


def place(name: str, gleam: float, more: float) -> np.ndarray:
    plate = Image.open(f"public/places/{name}/day.webp").convert("RGB").resize((960, 600), Image.Resampling.LANCZOS)
    flat = (np.asarray(plate, np.float32) / 255) ** 2.2
    return flat + more * np.clip(flat - gleam, 0, 1)


# by night the wood; by day a garden: light through leaves above, a meadow in flower below
wood = place("bluebell-wood", 0.35, 5.0)
if light == "day":
    bloom = place("flower-meadow", 0.22, 7.0)[395:585, 130:800]
    # poppies would be lost beside a monarch: these are turned to pink
    bloom = bloom @ np.array([[1.0, 0.10, 0.50], [0.0, 0.62, 0.05], [0.0, 0.0, 1.0]]) * 1.5
    leaves = place("jungle", 0.10, 5.0)[60:250, 130:800] * np.array([1.5, 1.5, 0.8])
    k = np.clip((np.arange(190) / 190 - 0.40) / 0.22, 0, 1)[:, None, None]
    strip = lens(leaves * 1.6 * (1 - k) + bloom * k, 10)
else:
    strip = lens(wood, 12)[70:260, 130:800]
strip = strip / np.percentile(strip, 99.7)
name = {"day": "garden", "night": "wood"}[light]
Image.fromarray((np.clip(strip, 0, 1) ** 0.5 * 255).astype(np.uint8)).save(OUT / f"{name}.webp", quality=84, method=6)

# a second twig, far out of focus: its shape goes soft, and wet spots on its leaves become discs of light
twig = Image.open(work / f"twig-{light}.png").convert("RGBA").resize((1600, 190), Image.Resampling.LANCZOS)
a = np.asarray(twig, np.float32) / 255
rgb = a[..., :3] ** 2.2
rgb = rgb * (0.7 + 4.0 * rgb.max(-1, keepdims=True))
rng = np.random.default_rng(3)
leafy = np.argwhere((a[..., 3] > 0.9) & (a[..., 1] > a[..., 0] * 1.1))
for y, x in leafy[rng.choice(len(leafy), 40, replace=False)]:
    rgb[y, x] += np.array([0.75, 1.0, 0.7]) * 6 + 110 * rng.random() ** 3
out = lens(np.concatenate([rgb * a[..., 3:], a[..., 3:]], -1), 20)
# stored as if solid: its color times its cover
out[..., :3] = np.clip(out[..., :3], 0, 1) ** 0.5
far = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), "RGBA").resize((600, 71), Image.Resampling.LANCZOS)
far.save(OUT / f"far-{light}.webp", quality=80, alpha_quality=70, method=6, exact=True)
for f in sorted(OUT.glob("*.webp")):
    print(f.name, f.stat().st_size // 1024, "KB")
