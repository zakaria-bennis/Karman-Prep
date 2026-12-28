"""Develops a drawing to stand behind words: early haze that thickens with distance, light held back, color true but not
loud. What is near keeps its depth; the middle, where the rows meet the sky, grows pale and calm.

    python dev/quiet.py <in.exr> <out.jpg> [metres=150] [expose=1] [color=1.0]
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

path, to = sys.argv[1:3]
more = dict(a.split("=") for a in sys.argv[3:])
metres, expose, color = (float(more.get(k, v)) for k, v in (("metres", 150), ("expose", 1), ("color", 1.0)))
c, where, _ = camera.read(path)
h, w = c.shape[:2]
eye = np.array([0, 0, float(more.get("eye", 1.9))], "f4")
off = np.linalg.norm(where - eye, axis=-1)
sky = np.linalg.norm(where, axis=-1) < 1e-3
off = np.where(sky | ~np.isfinite(off), 1e5, off)
c = np.maximum(camera.develop(c), 0)
c = c * (0.20 * expose / np.median(c[~sky] @ camera.LUMA))
high = np.linspace(1, 0, h)[:, None]
# the sky is brighter than the land, as the eye sees it, its clouds soft and its blue clean
over = c[sky] @ camera.LUMA if sky.any() else np.ones(1)
level = 0.62 * float(more.get("sky", 1)) / np.median(over)
deep = np.array([0.40, 0.60, 0.86], "f4") * (0.55 + 0.45 * high[..., None]) + np.array([0.55, 0.32, 0.12], "f4") * (1 - high[..., None]) ** 2
c = np.where(sky[..., None], (c * level) ** 0.55 * 0.62 ** 0.45 * 0.60 + deep * 0.86, c)
thick = 1 - np.exp(-np.maximum(off - 9, 0) / metres)
thick = np.where(sky, 0.06 + 0.80 * np.exp(-(np.maximum(high - float(more.get("low", 0.5)), 0) / 0.17)), thick * 0.92)[..., None]
side = np.linspace(1, 0, w)[None, :, None] ** 1.5  # the sun stands on the left
air = np.array([0.80, 0.80, 0.80], "f4") * (1 - side) + np.array([1.05, 0.90, 0.74], "f4") * side
c = np.minimum(c, 3) * (1 - thick) + air * thick
c = c * (1 + c / 9) / (1 + c)  # a soft shoulder: nothing burns out
c = np.clip(c * 1.28, 0, 1) ** (1 / 2.2)
c = 0.5 + (c - 0.5) * 1.06
gray = (c @ camera.LUMA)[..., None]
c = np.clip(gray + (c - gray) * color, 0, 1)
Image.fromarray((c * 255 + 0.5).astype("u1")).save(to, quality=93)
print(to, "middle", round(float(np.median(gray)), 3))
