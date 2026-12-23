"""Readies a desert's two renders for places/plate.py, and runs it.

    python scripts/dev/deserts-plate.py <name> <folder with <name>-day.exr and <name>-night.exr> <eye> <pitch> <half> <day> <night> [stars] [lift]

The last ones are how bright each picture is, how many stars there are, and how far to open the day's deep shade (0 to 1,
as one does with a photograph taken against the light). The denoiser rubs out the finest sand, so
a share of the render's own grain is laid back; a moonlit night turns blue and nearly grey, as an eye sees it, and
gets fine stars in place of the photograph's blurred ones.
"""
import os
import subprocess
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import binary_dilation, gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
name, folder = sys.argv[1:3]
eye, pitch, half, by_day, by_night = map(float, sys.argv[3:8])
count = int(sys.argv[8]) if len(sys.argv) > 8 else 700
lift = float(sys.argv[9]) if len(sys.argv) > 9 else 0


def read(light):
    parts = OpenEXR.File(f"{folder}/{name}-{light}.exr").parts
    every = {f"{p.name() or ''}.{k}": c.pixels for p in parts for k, c in p.channels.items()}

    def get(word, noisy=False):
        return next((v for k, v in every.items() if word in k and ("Noisy" in k) == noisy), None)

    c = get("Combined")[..., :3].astype("f4")
    where = np.stack([get("Position." + a) for a in "XYZ"], -1).astype("f4")
    far = np.linalg.norm(where, axis=-1, keepdims=True)
    where = where * np.minimum(1, 50000 / np.maximum(far, 1))  # farther land would count as sky
    raw = get("Noisy Image", True)
    if raw is not None:
        raw = raw[..., :3].astype("f4")
        grey = lambda v: v.mean(-1, keepdims=True)
        grain = (grey(raw) + 1e-4) / (grey(c) + 1e-4)
        c = c * (1 + 0.28 * np.clip(grain - 1, -0.35, 0.35))
    return c, where


def write(light, c, where):
    channels = {"Combined": np.ascontiguousarray(c, "f4")}
    channels |= {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
    OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(f"{folder}/{light}.exr")


day, where = read("day")
if lift:
    grey = day.mean(-1, keepdims=True)
    day = day * np.clip(0.16 / by_day / (grey + 0.004), 1, 8) ** lift
write("both-day", day, where)
night, where = read("night")
h, w = night.shape[:2]
sky = np.abs(where).sum(-1) < 1e-3
if count:
    grey = (night * [0.2, 0.55, 0.25]).sum(-1, keepdims=True)
    night = (grey * 0.72 + night * 0.28) * np.array([0.5, 0.72, 1.18])
    deep = 0.55 + 0.35 * np.clip(np.arange(h)[:, None, None] / h * 2.2, 0, 1)
    # and the eye loses what lies in shadow: a steeper curve on the land
    level = np.median(grey[~sky]) * 1.25
    night = np.where(sky[..., None], night, night * np.clip(grey / level, 0.12, 1.5) ** 0.22)
    share = gaussian_filter(sky.astype("f4"), 9 * w / 1920) + 1e-4  # only sky counts, or the land would leave a rim on it
    smooth = np.stack([gaussian_filter(np.where(sky, night[..., k], 0), 9 * w / 1920) / share for k in range(3)], -1)
    # a night sky is never bright: where little of it shows it is the part near the ground, the palest
    pale = float(np.percentile((smooth * deep).mean(-1)[sky], 70)) * by_night
    deep = deep * min(1, 0.088 / pale)
    night = np.where(sky[..., None], np.minimum(night, smooth * 1.02) * deep, night)
    rim = binary_dilation(sky, iterations=2) & ~sky  # part land, part the sky as it was
    night = np.where(rim[..., None], np.minimum(night, smooth * deep), night)
    r = np.random.default_rng(list(name.encode()))  # every place under its own stars
    y, x = r.uniform(0, h * 0.7, count), r.uniform(0, w, count)
    power = 0.0075 * r.uniform(0.0015, 1, count) ** -0.80
    tint = np.stack([r.uniform(0.75, 1.1, count), np.ones(count), r.uniform(0.85, 1.25, count)], -1)
    stars, size = np.zeros((h, w, 3), "f4"), 0.58 * w / 1920
    np.add.at(stars, (y.astype(int), x.astype(int)), np.minimum(power, 0.7)[:, None] * tint)
    stars = np.stack([gaussian_filter(stars[..., k], size) for k in range(3)], -1) * (2 * np.pi * size**2 + 1)
    night = night + np.where(sky[..., None], stars * np.clip(1.3 - 2.0 * np.arange(h)[:, None, None] / h, 0, 1), 0) / by_night
write("both-night", night, where)
subprocess.run(
    [sys.executable, f"{HERE}/places/plate.py", name, f"{folder}/both-day.exr", f"{folder}/both-night.exr", *map(str, (eye, pitch, half, by_day, by_night))],
    env={**os.environ, "PLACE_DUSK": "1"},
    check=True,
)
# a place may weigh 2.5 MB, its four still pictures included: a field of flowers needs its night stored more tightly
kept = f"public/places/{name}/night.webp"
if os.path.getsize(kept) > 600_000:
    Image.open(kept).convert("RGB").save(kept, quality=88, method=6)
