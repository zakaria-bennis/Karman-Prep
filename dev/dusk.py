"""Develops a drawing made with `night` to stand behind words after dark: deep blue air, the last warmth low on the left,
the flowers still pink but quiet.

    python dev/dusk.py <in.exr> <out.jpg> [metres=110] [expose=1]
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

path, to = sys.argv[1:3]
more = dict(a.split("=") for a in sys.argv[3:])
c, where, _ = camera.read(path)
h, w = c.shape[:2]
off = np.linalg.norm(where - np.array([0, 0, 1.9], "f4"), axis=-1)
sky = np.linalg.norm(where, axis=-1) < 1e-3
c = np.maximum(camera.develop(c), 0)
c = c * (0.045 * float(more.get("expose", 1)) / np.median(c[~sky] @ camera.LUMA)) * np.array([0.86, 0.90, 1.22], "f4")
high = np.linspace(1, 0, h)[:, None, None]
side = np.linspace(1, 0, w)[None, :, None]
low = np.clip((high - 0.45) / 0.55, 0, 1)  # 0 where the sky meets the land
air = np.array([0.020, 0.026, 0.085], "f4") * low + np.array([0.085, 0.062, 0.135], "f4") * (1 - low)
air = air + np.array([0.20, 0.085, 0.055], "f4") * (1 - low) ** 3 * side ** 1.4
rng = np.random.default_rng(7)
far = np.where(sky | ~np.isfinite(off), 1e5, off)
c = np.where((far > 170)[..., None], np.minimum(c, 0.05), c)  # no pale rim round the far trees
thick = (1 - np.exp(-np.maximum(far - 9, 0) / float(more.get("metres", 110))))[..., None]
c = np.where(sky[..., None], air, np.minimum(c, 2) * (1 - thick * 0.9) + air * thick * 0.9)
stars = np.zeros((h, w), "f4")  # small and few, fading toward the land
for _ in range(int(w * h / 9000)):
    y, x = int(rng.uniform(0, h * 0.42)), int(rng.uniform(0, w))
    stars[y, x] = rng.uniform(0.03, 0.30) ** 1.3 * (1 - y / (h * 0.45))
c = c + (stars * sky)[..., None] * np.array([0.9, 0.95, 1.1], "f4")
c = np.clip(c * (1 + c / 4) / (1 + c), 0, 1) ** (1 / 2.2)
Image.fromarray((np.clip(c + rng.normal(0, 0.002, c.shape), 0, 1) * 255 + 0.5).astype("u1")).save(to, quality=93)
