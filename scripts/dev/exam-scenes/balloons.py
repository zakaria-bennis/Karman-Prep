"""The balloons' plates: the island lake between its hills without its sky and without its water (the scene makes both),
and the skies of a dawn and a morning.

    python scripts/dev/places/assets.py 4k syferfontein_0d_clear_puresky industrial_sunset_02_puresky
    python scripts/dev/exam-scenes/balloons.py        (with numpy, pillow and the skies in $PLACE_ASSETS)
"""
from pathlib import Path

import numpy as np
from PIL import Image

import starlings
from plates import soften

TO = Path("public/exam-scenes/balloons")
TOP, FOOT = 0.30, 0.58
SKY = 238  # farther than this (0 to 255, the place's depth picture) is sky


def land(light: str) -> None:
    place = Path("public/places/island-lake")
    plate = Image.open(place / f"{light}.webp").convert("RGB")
    wide, tall = plate.size
    rows = slice(round(TOP * tall), round(FOOT * tall))
    form = Image.open(place / "depth.webp").convert("RGB")
    far, _, water = (np.asarray(c.resize(plate.size, Image.Resampling.BICUBIC), np.float32)[rows] for c in form.split())
    a = np.clip((SKY + 6 - far) / 12, 0, 1) * np.clip((170 - water) / 85, 0, 1)
    rgb = np.asarray(plate, np.float32)[rows]
    mass = (a > 0.85).astype(np.float32)
    color = rgb * mass[..., None]
    for radius in (2, 5, 12):  # behind the edges the land's own color goes on
        spread = np.stack([soften(color[..., c], radius) for c in range(3)], -1)
        m = soften(mass, radius)
        hole = (mass < 0.5) & (m > 0.004)
        color[hole], mass[hole] = spread[hole] / m[hole][:, None], 1
    out = Image.fromarray(np.dstack([color, a * 255]).clip(0, 255).astype(np.uint8))
    for name, w, quality in ((light, 2560, 72), (f"{light}-small", 1280, 74)):
        out.resize((w, round(out.height * w / wide)), Image.Resampling.LANCZOS).save(TO / f"{name}.webp", quality=quality, alpha_quality=80, method=6)
    print(light, out.size)


if __name__ == "__main__":
    TO.mkdir(parents=True, exist_ok=True)
    land("night")
    land("day")
    starlings.TO = TO
    starlings.sky("syferfontein_0d_clear_puresky", "sky-night", 14, 90, 24)
    starlings.sky("industrial_sunset_02_puresky", "sky-day", 60, 80, 20)
