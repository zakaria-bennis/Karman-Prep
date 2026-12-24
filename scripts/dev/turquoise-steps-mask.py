"""The turquoise steps' own maps, after scripts/dev/places/plate.py: where the water falls, and how long each drop in the
picture has been falling when it is there, so that the page can let it fall as fast as it really does.

    python scripts/dev/turquoise-steps-mask.py mask <day.exr> <mask.png>     (before plate.py; PLACE_MASK=<mask.png>)
    python scripts/dev/turquoise-steps-mask.py falls <day.exr>               (after it: green and blue of noise.webp)

The mask: 1 for the lakes, .4 for leaves near by. noise.webp keeps its red; green is the time since the lip, in 2 s; blue
is how much of the place is falling water.
"""
import os
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

todo, exr = sys.argv[1:3]
layers = {k: c.pixels for p in OpenEXR.File(exr).parts for k, c in p.channels.items()}
get = lambda word: next((v for k, v in layers.items() if word in k and "Noisy" not in k), None)
c, where, number = get("Combined").astype("f4"), np.stack([get("Position." + a) for a in "XYZ"], -1), get("Object Index")
fall, lake = number > 1.5, (number > 0.5) & (number < 1.5)

if todo == "mask":
    far = np.linalg.norm(where - [0, 0, 10.5], axis=-1)
    green = np.clip((c[..., 1] / np.maximum(c[..., 0], 1e-3) - 0.93) * 9, 0, 1) * (far < 110) * (far > 1) * ~lake * ~fall
    wet = lake.astype("f4")
    mask = np.where(wet > 0, gaussian_filter(wet, 1.0), 0.4 * np.clip(gaussian_filter(green, 3) * 1.5, 0, 1) * (gaussian_filter(wet, 2) < 0.02))
    Image.fromarray((np.clip(mask, 0, 1) * 255 + 0.5).astype("u1")).save(sys.argv[3])
    print("lakes", round(float(lake.mean()), 3), "falls", round(float(fall.mean()), 3))
else:
    dams = np.load(exr + ".falls.npz")["falls"][:, 2:]
    y = where[..., 1]
    mid = (dams[:, 0].min() + dams[:, 0].max()) / 2
    lip = np.where(y < mid, dams[dams[:, 0] < mid][0, 1], dams[dams[:, 0] > mid][0, 1])
    since = np.sqrt(2 * np.clip(lip - where[..., 2], 0, None) / 9.81)
    # between the threads the time runs on smoothly, so nothing jumps where one covers another
    _, (i, j) = distance_transform_edt(~fall, return_indices=True)
    since = gaussian_filter(since[i, j], 1.5)
    path = "public/places/turquoise-steps/noise.webp"
    red = np.asarray(Image.open(path).convert("RGB"))[..., 0]
    if red.shape == (512, 512):
        red = np.asarray(Image.fromarray(np.tile(red, (3, 3))).resize((2880, 2880), Image.BICUBIC))[960:1920, 960:1920]
    size = (960, 960)
    small = lambda a: np.asarray(Image.fromarray(a.astype("f4")).resize(size, Image.BOX))
    much = np.clip(gaussian_filter(fall.astype("f4"), 0.8) * 1.3, 0, 1)
    maps = np.stack([red / 255, np.clip(small(since) / 2, 0, 1), np.clip(small(much), 0, 1)], -1)
    maps[..., 1] *= maps[..., 2] > 0.01
    maps[..., 2] = np.round(maps[..., 2] * 32) / 32
    Image.fromarray((maps * 255 + 0.5).astype("u1")).save(path, lossless=True, method=6)
    print("noise.webp", os.path.getsize(path) // 1000, "KB")
