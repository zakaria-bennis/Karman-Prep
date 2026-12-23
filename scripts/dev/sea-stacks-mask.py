"""Where the sea stacks' picture is water, for places/plate.py: white on the sea, half white on the film of water over the
sand, black elsewhere.

    python scripts/dev/sea-stacks-mask.py /tmp/stacks/sea-stacks-day.exr /tmp/stacks/mask.png
    PLACE_MASK=/tmp/stacks/mask.png python scripts/dev/deserts-plate.py sea-stacks /tmp/stacks 1.9 3.2 27 1.2 0.8
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

layers = {f"{p.name() or ''}.{k}": c.pixels for p in OpenEXR.File(sys.argv[1]).parts for k, c in p.channels.items()}


def get(word):
    return next(np.asarray(v) for k, v in layers.items() if word in k and "Noisy" not in k)


x, y, z = (get("Position." + a) for a in "XYZ")
sea = (get("Object Index") > 0.5).astype("f4")
out = y - (17.5 + 0.10 * x + 1.5 * np.sin(x * 0.11 + 1.0))  # as in the scene
sand = (sea < 0.5) & (np.abs(z) < 0.5) & (y > 1) & (y < 60)
film = np.where(sand, np.clip((1.28 + out / 17 - 0.35) * 1.6, 0, 1), 0)
rows = len(sea)
mask = np.maximum(gaussian_filter(sea, 1.0), 0.5 * gaussian_filter(film, rows / 200))
# nothing that stands in the water may be pulled about with it
still = gaussian_filter(((sea < 0.5) & ~sand).astype("f4"), rows / 600)
Image.fromarray((np.clip(mask * (1 - np.clip(still * 1.6, 0, 1)), 0, 1) * 255).astype("u1")).save(sys.argv[2])
print("sea", round(float(sea.mean()), 3), "film", round(float((film > 0.3).mean()), 3))
