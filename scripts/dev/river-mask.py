"""The river's own mask for scripts/dev/places/plate.py: white where water is, dark grey where leaves can stir.

    python scripts/dev/river-mask.py <day.exr> <mask.png>
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

layers = {k: c.pixels for p in OpenEXR.File(sys.argv[1]).parts for k, c in p.channels.items()}
get = lambda word: next(v for k, v in layers.items() if word in k and "Noisy" not in k)
water = (get("Object Index") > 0.5).astype("f4")
c = get("Combined").astype("f4")
green = c[..., 1] / np.maximum(c[..., 0], 1e-3) - 0.93  # rock is redder than anything that grows
leaf = np.clip(gaussian_filter(np.clip(green * 9, 0, 1) * (1 - water), 3) * 1.5, 0, 1)
sky = np.abs(get("Position.X")) + np.abs(get("Position.Y")) < 1e-3
leaf[gaussian_filter(sky.astype("f4"), 3) > 0.6] = 0
mask = np.where(water > 0, gaussian_filter(water, 1.2), 0.4 * leaf * (gaussian_filter(water, 2) < 0.02))
Image.fromarray((np.clip(mask, 0, 1) * 255 + 0.5).astype("u1")).save(sys.argv[2])
print("water", round(float(water.mean()), 3), "leaves", round(float((leaf > 0.3).mean()), 3))
