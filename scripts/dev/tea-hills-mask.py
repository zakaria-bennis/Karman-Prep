"""How much mist lies before every dot of the tea hills, from the exact distances of the drawing: the packed ones go in steps of
four in a hundred, and four judges out of four saw those steps as streaks in the mist (December 26). scene.ts lets it drift.

    python scripts/dev/tea-hills-mask.py /tmp/day.exr /tmp/mist.png       then plate.py with PLACE_MASK=/tmp/mist.png
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

EYE, TOP, SOFT, THICK, START = 45.0, -131.0, 17.0, 0.0024, 330.0  # metres; mist below TOP, seen from the foot of the camera
_, where, _ = camera.read(sys.argv[1])
h, w = where.shape[:2]
y, x = (np.arange(round(1920 * h / w)) * w / 1920).astype(int), (np.arange(1920) * w / 1920).astype(int)
where = where[y][:, x].astype("f8")  # the same dots as plate.py keeps for the distances
sky = np.abs(where).sum(-1) < 1e-3
far = np.linalg.norm(where - [0, 0, EYE], axis=-1)
to = (where - [0, 0, EYE]) / np.maximum(far, 1)[..., None]
r = np.random.default_rng(4)
banks = [(lambda n: n / n.std())(gaussian_filter(r.normal(size=(512, 512)), s, mode="wrap")) for s in (22, 9)]
lot = np.zeros(far.shape)
N = 60
longer = np.maximum(far / START, 1) ** (1 / N)
a = np.full(far.shape, START)
for _ in range(N):
    b = a * longer
    mid = (a + b) / 2
    p = [to[..., 1] * mid / 16000 * 512, to[..., 0] * mid / 9000 * 512]
    top = TOP + 10 * map_coordinates(banks[0], p, order=1, mode="grid-wrap") + 2 * map_coordinates(banks[1], p, order=1, mode="grid-wrap")
    lot += THICK * (b - a) / (1 + np.exp(np.clip((EYE + to[..., 2] * mid - top) / SOFT, -40, 40)))
    a = b
much = np.where(sky, 0, 1 - np.exp(-lot))
much = np.where(far > 2500, maximum_filter(much, 3), much)  # the rim of a far hill is part sky: it lies in the mist too, or it shows as dark specks
print("mist, percentiles", np.percentile(much[~sky], (10, 50, 75, 90, 99)).round(2))
Image.fromarray(np.clip(much * 255 + r.uniform(0, 1, much.shape), 0, 255).astype("u1")).save(sys.argv[2])
