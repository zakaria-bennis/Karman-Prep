"""Puts the lake's three renders together (lake-scene.py) and hands them to places/plate.py.

    python scripts/dev/lake-plate.py <folder with day.exr night.exr lights.exr> [moonlight] [northern lights]

plate.py turns the night blue and nearly grey, as moonlight looks. The northern lights keep their own colour, so
they are laid over the night here already turned the opposite way. Fine stars are added to the dark of the sky.
"""
import os
import subprocess
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
folder = sys.argv[1]
moon, glow = [*map(float, sys.argv[2:4]), 0.42, 0.42][:2] if len(sys.argv) != 3 else (float(sys.argv[2]), 0.42)
NIGHT = 0.85  # plate.py's brightness for the night


def read(name):
    parts = OpenEXR.File(f"{folder}/{name}.exr").parts
    every = {f"{p.name() or ''}.{k}": c.pixels for p in parts for k, c in p.channels.items()}
    get = lambda word: next(v for k, v in every.items() if word in k and "Noisy" not in k)
    return get("Combined")[..., :3].astype("f4"), np.stack([get("Position." + a) for a in "XYZ"], -1).astype("f4")


night, where = read("night")
lights, _ = read("lights")
h, w = night.shape[:2]
sky = np.abs(where).sum(-1) < 1e-3
lights = np.maximum(lights * glow, 0)
lights = lights * 0.7 + 0.3 * lights.mean(-1, keepdims=True)

# what they fall on is lifted a little, as a long exposure would
far_land = (where[..., 1] > 300) & (where[..., 2] > 0.01)
lights *= np.where(far_land, 2.6, 1)[..., None]

# stars: very many faint, a few bright, none in the bright part of the lights
r = np.random.default_rng(12)
stars = np.zeros((h, w, 3), "f4")
n = 1500
y, x = r.uniform(0, h * 0.6, n), r.uniform(0, w, n)
power = 0.022 * r.uniform(0.02, 1, n) ** -0.75
tint = np.stack([r.uniform(0.75, 1.1, n), np.ones(n), r.uniform(0.85, 1.25, n)], -1)
np.add.at(stars, (y.astype(int), x.astype(int)), np.minimum(power, 0.5)[:, None] * tint)
size = 0.62 * w / 1920
stars = np.stack([gaussian_filter(stars[..., k], size) for k in range(3)], -1) * (2 * np.pi * size**2 + 1)
low = np.clip(1.5 - 1.6 * np.arange(h)[:, None, None] / h, 0, 1)
lights += np.where(sky[..., None], stars * low * np.exp(-lights.sum(-1, keepdims=True) * 5), 0)

# plate.py's moonlit(), undone for what is added
grey = np.array([0.2, 0.55, 0.25])
turn = (0.28 * np.eye(3) + 0.72 * np.ones((3, 1)) * grey) * np.array([0.5, 0.72, 1.18])[:, None]
down = np.arange(h)[:, None, None] / h
fade = np.where(sky[..., None], 0.55 + 0.35 * np.clip(down * 2.2, 0, 1), 1)
# (its darker sky is undone too: it has a hard edge, which would leave a pale rim along the ridges)
both = night * moon / fade + (lights / fade) @ np.linalg.inv(turn).T / NIGHT
channels = {"Combined": np.ascontiguousarray(both, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(f"{folder}/both.exr")

day, spot = read("day")
water = (np.abs(spot[..., 2]) < 0.004) & (spot[..., 1] > 4)
Image.fromarray((gaussian_filter(water.astype("f4"), 0.8) * 255).astype("u1")).save(f"{folder}/water.png")
subprocess.run(
    [sys.executable, f"{HERE}/places/plate.py", "lake", f"{folder}/day.exr", f"{folder}/both.exr", "2.7", "4.6", "33", "1.55", str(NIGHT)],
    env={**os.environ, "PLACE_MASK": f"{folder}/water.png"},
    check=True,
)
