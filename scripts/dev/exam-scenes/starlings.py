"""The starlings' pictures: the far shore with its bare trees, cut from the site's frost meadow, and two real skies.

    python scripts/dev/places/assets.py 4k syferfontein_0d_clear_puresky industrial_sunset_puresky
    python scripts/dev/exam-scenes/starlings.py

With numpy, pillow and the skies in $PLACE_ASSETS. Writes public/exam-scenes/starlings/.
"""
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hdri  # noqa: E402
from plates import soften  # noqa: E402

TO = Path("public/exam-scenes/starlings")
SKIES = Path(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
TOP, FOOT = 560, 872  # the rows of the place's 1600 that hold the trees; its meadow ends where the water begins
MOUNTAINS = 184  # what is farther than this (0 to 255, the place's depth picture) is not part of the shore


def shore() -> None:
    place = Path("public/places/frost-meadow")
    plate = Image.open(place / "day.webp").convert("RGB")
    wide, _ = plate.size
    depth = Image.open(place / "depth.webp").convert("RGB").getchannel(0).resize(plate.size, Image.Resampling.BICUBIC)
    rgb = np.asarray(plate, np.float32)[TOP:FOOT]
    near = np.asarray(depth, np.float32)[TOP:FOOT]
    a = np.clip((MOUNTAINS + 14 - near) / 28, 0, 1)
    # behind the edges the trees' own color goes on
    solid = (a > 0.8).astype(np.float32)
    color, mass = rgb * solid[..., None], solid.copy()
    for radius in (2, 5, 12):
        spread = np.stack([soften(color[..., c], radius) for c in range(3)], -1)
        m = soften(mass, radius)
        hole = (mass < 0.5) & (m > 0.004)
        color[hole], mass[hole] = spread[hole] / m[hole][:, None], 1
    out = Image.fromarray(np.dstack([color, a * 255]).clip(0, 255).astype(np.uint8))
    for name, w in (("shore", 2048), ("shore-small", 1280)):
        out.resize((w, round(out.height * w / wide)), Image.Resampling.LANCZOS).save(TO / f"{name}.webp", quality=66, alpha_quality=80, method=6)


def sky(asset: str, name: str, yaw: float, across: float, high: float) -> None:
    """The sky over the horizon: `across` degrees wide, `high` tall, its light as a square root."""
    light = hdri.read(SKIES / asset / f"{asset}.hdr")
    rows, columns = light.shape[:2]
    up = (1 - (np.arange(256) + 0.5) / 256) * high
    left = ((np.arange(1024) + 0.5) / 1024 - 0.5) * across + yaw
    y = np.clip((0.5 - up / 180) * rows - 0.5, 0, rows - 1.001)
    x = ((left / 360 + 0.5) % 1) * columns - 0.5
    j, i = np.floor(y).astype(int), np.floor(x).astype(int)
    v, u = (y - j)[:, None, None], (x - i)[None, :, None]
    at = lambda r, c: light[np.ix_(r, c % columns)]  # noqa: E731
    seen = (at(j, i) * (1 - u) + at(j, i + 1) * u) * (1 - v) + (at(j + 1, i) * (1 - u) + at(j + 1, i + 1) * u) * v
    # bright parts bend toward white instead of being cut off
    seen = seen / np.percentile(seen.max(-1), 97)
    seen = seen / (1 + 0.35 * seen)
    dots = np.random.default_rng(3).uniform(-0.5, 0.5, seen.shape) / 255
    picture = Image.fromarray(((np.sqrt(seen.clip(0, 1)) + dots).clip(0, 1) * 255 + 0.5).astype(np.uint8))
    picture.save(TO / f"{name}.webp", quality=88, method=6)
    print(name, (TO / f"{name}.webp").stat().st_size)


if __name__ == "__main__":
    TO.mkdir(parents=True, exist_ok=True)
    shore()
    sky("syferfontein_0d_clear_puresky", "sky-night", 28, 110, 21)
    sky("industrial_sunset_puresky", "sky-day", -14, 100, 17)
