"""A canyon place's own mask for scripts/dev/places/plate.py: white where water is (the object numbered 1), dark grey
where leaves near the eye can stir.

    python scripts/dev/canyons-mask.py <day.exr> <mask.png> <eye> [leaves within so many metres]
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

layers = {k: c.pixels for p in OpenEXR.File(sys.argv[1]).parts for k, c in p.channels.items()}
get = lambda word: next((v for k, v in layers.items() if word in k and "Noisy" not in k), None)
c, where = get("Combined"), np.stack([get("Position." + a) for a in "XYZ"], -1)
number = get("Object Index")
water = np.zeros(c.shape[:2], "f4") if number is None else (number > 0.5).astype("f4")
sky = np.abs(where).sum(-1) < 1e-3
far = np.where(sky, 1e9, np.linalg.norm(where - [0, 0, float(sys.argv[3])], axis=-1))
near = far < float(sys.argv[4]) if len(sys.argv) > 4 else ~sky
# rock is redder than anything that grows: asked of the surface itself, for light off water and leaves dyes the rock
skin = get("Denoising Albedo").astype("f4")
green = skin[..., 1] / np.maximum(skin[..., 0], 1e-3) - 1.02
leaf = np.clip(gaussian_filter(np.clip(green * 9, 0, 1) * (1 - water) * near, 3) * 1.5, 0, 1)
leaf[gaussian_filter(sky.astype("f4"), 3) > 0.75] = 0
mask = np.where(water > 0, gaussian_filter(water, 1.2), 0.4 * leaf * (gaussian_filter(water, 2) < 0.02))
Image.fromarray((np.clip(mask, 0, 1) * 255 + 0.5).astype("u1")).save(sys.argv[2])
print("water", round(float(water.mean()), 3), "leaves", round(float((leaf > 0.3).mean()), 3))
