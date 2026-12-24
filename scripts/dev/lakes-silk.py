"""Lays the near water of a finished plate calm: where the waves were built too coarse they lie on it like scales.
Only the water (the mask), only close by, drawn out along the waves; the place's shader moves the light over it.

    python3 scripts/dev/lakes-silk.py island-lake .60     (from this height of the picture down, 0 the top)
"""
import sys

import cv2
import numpy as np
from PIL import Image

name, start = sys.argv[1], float(sys.argv[2])
folder = f"public/places/{name}/"
mask = np.asarray(Image.open(folder + "depth.webp").convert("RGB"), np.float32)[..., 2] / 255


def calm(picture):
    h, w = picture.shape[:2]
    water = np.clip(cv2.resize(mask, (w, h), interpolation=cv2.INTER_LINEAR) * 1.6 - 0.6, 0, 1)[..., None]
    down = np.clip((np.arange(h) / h - start) / (1 - start), 0, 1)[:, None, None]
    out, before = picture, picture
    steps = [(0.0, 0, 0), (0.12, 5, 1.2), (0.35, 14, 2.6), (0.70, 30, 5.0), (1.0, 46, 8.0)]
    for (low, *_), (high, across, along) in zip(steps, steps[1:]):
        size = (0, 0)
        k = w / 2560
        soft = cv2.GaussianBlur(picture * water, size, across * k, sigmaY=along * k)
        soft /= np.maximum(cv2.GaussianBlur(water, size, across * k, sigmaY=along * k), 1e-3)[..., None]
        part = np.clip((down - low) / (high - low), 0, 1)
        out = np.where(down > low, before * (1 - part) + soft * part, out)
        before = soft
    return picture * (1 - water) + out * water


for light in ("day", "night"):
    for size, quality in (("", 94 if light == "night" else 90), ("-small", 92 if light == "night" else 88)):
        file = f"{folder}{light}{size}.webp"
        still = np.asarray(Image.open(file).convert("RGB"), np.float32)
        silk = calm(still) + np.random.default_rng(7).normal(0, 0.7, still.shape)  # no bands in the soft water
        Image.fromarray(np.clip(silk + 0.5, 0, 255).astype("u1")).save(file, quality=quality, method=6, use_sharp_yuv=True)
print("calm:", name)
