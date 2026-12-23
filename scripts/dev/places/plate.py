"""Turns a place's two renders (day and night, same camera) into the files the site draws (src/lib/places/plate.ts).

    python scripts/dev/places/plate.py <name> <day.exr> <night.exr> <eye> <pitch> <half> [day brightness] [night brightness]

Writes public/places/<name>/: day.webp, night.webp (light, without mist), depth.webp (red: how far every point is;
green: the same, smoothed, for the drifting view; blue: a mask of your own, from <mask.png> in $PLACE_MASK, for
instance where the water is), noise.webp and plate.json. PLACE_DUSK=1 keeps the night picture's own colours, for a
sunset or dusk; without it the eye's blue of moonlight is laid over them.
"""
import json
import os
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter, minimum_filter

NEAR, FAR = 2.0, 60000.0  # metres; plate.ts has the same two


def layers(path):
    every = {}
    for part in OpenEXR.File(path).parts:
        for key, channel in part.channels.items():
            every[f"{part.name() or ''}.{key}"] = channel.pixels

    def get(word):
        return next(v for k, v in every.items() if word in k and "Noisy" not in k)

    light = get("Combined")[..., :3].astype("f4")
    where = np.stack([get("Position." + a) for a in "XYZ"], -1).astype("f4")
    return light, where


def moonlit(c, sky):
    """What an eye sees by moonlight: hardly any colour, and blue."""
    grey = (c * [0.2, 0.55, 0.25]).sum(-1, keepdims=True)
    c = (grey * 0.72 + c * 0.28) * np.array([0.5, 0.72, 1.18])
    down = np.arange(len(c))[:, None, None] / len(c)
    return np.where(sky[..., None], c * (0.55 + 0.35 * np.clip(down * 2.2, 0, 1)), c)


def light_file(c, path):
    top = float(np.percentile(c, 99.9))
    q = np.sqrt(np.clip(c / top, 0, 1)) + np.random.default_rng(1).uniform(-0.5, 0.5, c.shape) / 255
    Image.fromarray((np.clip(q, 0, 1) * 255 + 0.5).astype("u1")).save(path, quality=94, method=6)
    return top


name, day, night = sys.argv[1:4]
eye, pitch, half = map(float, sys.argv[4:7])
bright = [*map(float, sys.argv[7:]), 1.3, 0.85][:2] if len(sys.argv) != 8 else [float(sys.argv[7]), 0.85]
out = f"public/places/{name}"
os.makedirs(out, exist_ok=True)
c, where = layers(day)
h, w = c.shape[:2]
sky = np.abs(where).sum(-1) < 1e-3
far = np.where(sky, FAR, np.linalg.norm(where - [0, 0, eye], axis=-1))
top = {"day": light_file(c * bright[0], f"{out}/day.webp")}
c, _ = layers(night)
top["night"] = light_file(c * bright[1] if os.environ.get("PLACE_DUSK") else moonlit(c * bright[1], sky), f"{out}/night.webp")
d = np.clip(np.log(np.maximum(far, NEAR) / NEAR) / np.log(FAR / NEAR), 0, 1)
soft = gaussian_filter(minimum_filter(d[::2, ::2], 13), 5).repeat(2, 0).repeat(2, 1)[:h, :w]
mask = np.zeros_like(d)
if os.environ.get("PLACE_MASK"):
    mask = np.asarray(Image.open(os.environ["PLACE_MASK"]).convert("L").resize((w, h)), "f4") / 255
Image.fromarray((np.stack([d, soft, mask], -1) * 255 + 0.5).astype("u1")).save(f"{out}/depth.webp", lossless=True, method=6)
r, n = np.random.default_rng(2), 0
for size, share in ((40, 1.0), (18, 0.55), (8, 0.3), (3.5, 0.16)):
    q = gaussian_filter(r.normal(size=(512, 512)), size, mode="wrap")
    n = n + share * q / q.std()
Image.fromarray((np.clip(0.5 + n / n.std() / 5.44, 0, 1) * 255).astype("u1")).save(f"{out}/noise.webp", lossless=True)
json.dump({"eye": eye, "pitch": pitch, "half": half, "width": w, "height": h, "top": top}, open(f"{out}/plate.json", "w"))
print({f: os.path.getsize(f"{out}/{f}") // 1000 for f in sorted(os.listdir(out))}, "KB")
