"""Puts fine stars into an open-land place's night and hands both renders to places/plate.py.

    python scripts/dev/meadows-plate.py <name> <day.exr> <night.exr> <eye> <pitch> <half> [day] [night] [stars] [land]

The night is turned blue and nearly grey, as an eye sees moonlight. `land`: how much brighter the land is than the sky.
"""
import os
import subprocess
import sys

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
name, day, night, eye, pitch, half = sys.argv[1:7]
given = [float(a) for a in sys.argv[7:]]
sun, moon, many, land = given + [1.3, 0.85, 1.0, 1.0][len(given) :]

every = {f"{p.name() or ''}.{k}": c.pixels for p in OpenEXR.File(night).parts for k, c in p.channels.items()}
get = lambda word: next(v for k, v in every.items() if word in k and "Noisy" not in k)  # noqa: E731
c, where = get("Combined")[..., :3].astype("f4"), np.stack([get("Position." + a) for a in "XYZ"], -1).astype("f4")
h, w = c.shape[:2]
sky = np.abs(where).sum(-1) < 1e-3
down = np.arange(h)[:, None, None] / h
grey = (c * [0.2, 0.55, 0.25]).sum(-1, keepdims=True)
c = (grey * 0.72 + c * 0.28) * np.array([0.5, 0.72, 1.18]) * moon
# moonlight has deep shadows, and pale flowers do not glow in it
lum = np.maximum(c.sum(-1, keepdims=True), 1e-6)
mid = np.median(lum[~sky]) if (~sky).any() else 1
c = np.where(sky[..., None], c, c * (np.minimum(lum / mid, 1) ** 0.18) / (1 + np.maximum(lum / mid - 3.5, 0) * 0.10))
c = np.where(sky[..., None], c * (0.55 + 0.35 * np.clip(down * 2.2, 0, 1)), c * land)

# very many faint stars and a few bright, fewer near the ground
r = np.random.default_rng(12)
n = int(4200 * many)
y, x = r.uniform(0, h * 0.75, n), r.uniform(0, w, n)
thick = gaussian_filter(r.normal(size=(h // 8 + 1, w // 8 + 1)), 14)  # they gather in some parts of the sky
keep = thick[(y / 8).astype(int), (x / 8).astype(int)] / thick.std() > r.normal(0, 1.1, n) - 0.3
y, x = y[keep], x[keep]
n = len(y)
power = np.minimum(0.007 * r.uniform(0.003, 1, n) ** -0.85, 0.6)
tint = np.stack([r.uniform(0.75, 1.1, n), np.ones(n), r.uniform(0.85, 1.25, n)], -1)
stars = np.zeros((h, w, 3), "f4")
np.add.at(stars, (y.astype(int), x.astype(int)), power[:, None] * tint)
size = 0.62 * w / 1920
stars = np.stack([gaussian_filter(stars[..., k], size) for k in range(3)], -1) * (2 * np.pi * size**2 + 1)
c = c + np.where(sky[..., None], stars * np.clip(1.4 - 2.0 * down, 0, 1), 0)

both = os.path.splitext(night)[0] + "-stars.exr"
channels = {"Combined": np.ascontiguousarray(c, "f4")} | {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(both)
subprocess.run([sys.executable, f"{HERE}/places/plate.py", name, day, both, eye, pitch, half, str(sun), "1"], env={**os.environ, "PLACE_DUSK": "1"}, check=True)
