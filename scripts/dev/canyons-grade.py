"""Small corrections to a finished canyon render, made in the render file itself, before scripts/dev/places/plate.py:
the leaves calmer and no two plants the same green, the shade a little cooler, and the rock's own fine grain given back
where the denoiser smoothed it away.

    python scripts/dev/canyons-grade.py <render.exr> <graded.exr> [calm .2] [cool .05] [grain .5]

It uses the surface colours the renderer stores beside the picture (the denoiser's albedo), so light stays as it fell.
"""
import sys

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter, map_coordinates

LUMA = np.array([0.2126, 0.7152, 0.0722], "f4")
calm, cool, grain = [float(v) for v in sys.argv[3:]] + [0.2, 0.08, 0.5][len(sys.argv) - 3 :]
file = OpenEXR.File(sys.argv[1])
every = {k: c for p in file.parts for k, c in p.channels.items()}
get = lambda word: next((c for k, c in every.items() if word in k), None)
picture = get("Combined")
c = picture.pixels[..., :3].astype("f4")
skin = get("Denoising Albedo").pixels.astype("f4")
where = np.stack([get("Position." + a).pixels for a in "XYZ"], -1).astype("f4")
water = get("Object Index").pixels > 0.5
land = (np.abs(where).sum(-1) > 1e-3) & ~water


def patches(size, seed):  # soft blotches fixed to the ground, about -1 to 1, `size` metres wide
    n = gaussian_filter(np.random.default_rng(seed).normal(size=(64, 64, 64)), 1, mode="wrap")
    return map_coordinates(n / n.std(), np.moveaxis(where / size, -1, 0), order=1, mode="grid-wrap") / 2


# the rock's own grain: what the surface has at a few dots' size, less what the picture kept of it
def fine(x):
    x = np.log(np.maximum(x @ LUMA, 1e-4))
    return x - gaussian_filter(x, 2.5)


leaf = np.clip((skin[..., 1] / np.maximum(skin[..., 0], 1e-3) - 1.02) * 8, 0, 1) * land
lost = np.clip(fine(skin) - fine(c), -0.35, 0.35) * (gaussian_filter(land.astype("f4"), 3) > 0.98) * (1 - leaf)
c = c * np.exp(grain * lost)[..., None]

gray = (c @ LUMA)[..., None]
one, two = patches(1.6, 3), patches(1.1, 5)
dye = np.stack([1.1 + 0.2 * one, 0.97 + 0.03 * one, 0.8 - 0.12 * one], -1) * (1 + 0.14 * two)[..., None]
green = np.maximum(gray + (c - gray) * (1 - calm), 0) * dye
c = c + (green - c) * leaf[..., None]

lit = gray[..., 0] / np.maximum(skin @ LUMA, 0.02)  # the light that fell, without the surface
shade = np.clip(1 - gaussian_filter(lit, 2) / np.percentile(lit[land], 70), 0, 1) * land
c = c * (1 + (shade * (1 - leaf))[..., None] * cool * np.array([-1.0, 0.0, 1.8], "f4"))

picture.pixels[..., :3] = c.astype(picture.pixels.dtype)
file.write(sys.argv[2])
print("leaves", round(float(leaf.mean()), 3), "shade", round(float(shade.mean()), 3), "grain", round(float(np.abs(lost).mean()), 3))
