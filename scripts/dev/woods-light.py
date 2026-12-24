"""Saves a wood's two lights again after plate.py, straight from the renders and as sharp as 2.5 MB a place allows:
under trees most of the picture is dark, and plate.py's quality smooths the bark and the ferns away there.

    python scripts/dev/woods-light.py <name> <day.exr> <night.exr> <day brightness> <night brightness> [KB for each]
"""
import io
import json
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import maximum_filter, median_filter

name, day, night = sys.argv[1:4]
bright = float(sys.argv[4]), float(sys.argv[5])
most = int(sys.argv[6]) * 1000 if len(sys.argv) > 6 else 850_000
folder = f"public/places/{name}"


def layers(path):
    found = {f"{p.name()}.{k}": c.pixels for p in OpenEXR.File(path).parts for k, c in p.channels.items()}
    where = np.stack([next(v for k, v in found.items() if k.endswith("Position." + a)) for a in "XYZ"], -1)
    return next(v for k, v in found.items() if "Combined" in k and "Noisy" not in k)[..., :3].astype("f4"), np.abs(where).sum(-1) < 1e-3


def moonlit(c, sky):  # plate.py's own: hardly any colour, and blue
    grey = (c * [0.2, 0.55, 0.25]).sum(-1, keepdims=True)
    c = (grey * 0.72 + c * 0.28) * np.array([0.5, 0.72, 1.18])
    down = np.arange(len(c))[:, None, None] / len(c)
    return np.where(sky[..., None], c * (0.55 + 0.35 * np.clip(down * 2.2, 0, 1)), c)


info = json.load(open(f"{folder}/plate.json"))
for light, path, much in (("day", day, bright[0]), ("night", night, bright[1])):
    c, sky = layers(path)
    # a dot far brighter than all of its neighbours is the renderer's noise, not light
    level = c.mean(-1)
    ring = np.ones((3, 3), bool)
    ring[1, 1] = False
    odd = level > 1.6 * np.maximum(maximum_filter(level, footprint=ring), 1e-4)
    odd |= level > 5 * np.maximum(median_filter(level, 5), 2e-3)
    calm = np.stack([median_filter(c[..., k], 3) for k in range(3)], -1)
    c = np.where(odd[..., None], calm, c) * much
    if light == "night":
        c = moonlit(c, sky)
    top = info["top"][light] = float(np.percentile(c, 99.7))
    q = np.sqrt(np.clip(c / top, 0, 1)) + np.random.default_rng(1).uniform(-0.5, 0.5, c.shape) / 255
    img = Image.fromarray((np.clip(q, 0, 1) * 255 + 0.5).astype("u1"))
    for quality in (100, 99, 98, 97, 96, 95, 93, 91, 88, 85, 82, 79, 76):
        file = io.BytesIO()
        img.save(file, "WEBP", quality=quality, method=6, use_sharp_yuv=True)
        if file.tell() <= most:
            break
    open(f"{folder}/{light}.webp", "wb").write(file.getvalue())
    print(light, "quality", quality, file.tell() // 1000, "KB")
json.dump(info, open(f"{folder}/plate.json", "w"))
