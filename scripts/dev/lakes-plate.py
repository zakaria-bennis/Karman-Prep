"""Puts a lake's renders together and hands them to places/plate.py.

    python scripts/dev/lakes-plate.py <name> <folder> eye=2.7 pitch=4.6 half=33 [day=1.55] [night=0.62] [lights=0.42]
                                      [stars=1] [dusk=1] [level=0] [soften=0] [calm=0]

The folder holds day.exr and night.exr, and lights.exr if northern lights are laid over the night. A moonlit night is
turned blue and nearly grey, as an eye sees it (`dusk=1` leaves the night its own colours); lights keep theirs. Fine
stars are added to the dark of the sky. The water (at height `level`) becomes the mask. `soften`
holds back the brightest parts of the night, such as a sunset sky, for dark mode; `calm` does it by day, for a low sun in
the picture, whose glare would leave too few steps for everything else.
"""
import os
import subprocess
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
name, folder = sys.argv[1:3]
s = {"day": 1.55, "night": 0.62, "lights": 0.42, "stars": 1, "dusk": 0, "level": 0, "soften": 0, "calm": 0} | {k: float(v) for k, v in (a.split("=") for a in sys.argv[3:])}


def read(name):
    parts = OpenEXR.File(f"{folder}/{name}.exr").parts
    every = {f"{p.name() or ''}.{k}": c.pixels for p in parts for k, c in p.channels.items()}
    get = lambda word: next(v for k, v in every.items() if word in k and "Noisy" not in k)  # noqa: E731
    return get("Combined")[..., :3].astype("f4"), np.stack([get("Position." + a) for a in "XYZ"], -1).astype("f4")


night, where = read("night")
h, w = night.shape[:2]
sky = np.abs(where).sum(-1) < 1e-3
lights = np.zeros_like(night)
if os.path.exists(f"{folder}/lights.exr"):
    lights = np.maximum(read("lights")[0] * s["lights"], 0)
    lights = lights * 0.7 + 0.3 * lights.mean(-1, keepdims=True)
    # what they fall on is lifted a little, as a long exposure would
    far_land = (where[..., 1] > 300) & (where[..., 2] > 0.01)
    lights *= np.where(far_land, 2.6, 1)[..., None]

# stars: very many faint, a few bright, none in the bright part of the lights
r = np.random.default_rng(12)
stars = np.zeros((h, w, 3), "f4")
n = 1500
y, x = r.uniform(0, h * 0.6, n), r.uniform(0, w, n)
power = 0.022 * r.uniform(0.02, 1, n) ** -0.75 * s["stars"]
tint = np.stack([r.uniform(0.75, 1.1, n), np.ones(n), r.uniform(0.85, 1.25, n)], -1)
np.add.at(stars, (y.astype(int), x.astype(int)), np.minimum(power, 0.5)[:, None] * tint)
size = 0.62 * w / 1920
stars = np.stack([gaussian_filter(stars[..., k], size) for k in range(3)], -1) * (2 * np.pi * size**2 + 1)
low = np.clip(1.5 - 1.6 * np.arange(h)[:, None, None] / h, 0, 1)
lights += np.where(sky[..., None], stars * low * np.exp(-lights.sum(-1, keepdims=True) * 5), 0)

if s["dusk"]:
    both = night * s["night"] + lights
else:
    grey = (night * [0.2, 0.55, 0.25]).sum(-1, keepdims=True)
    both = (grey * 0.72 + night * 0.28) * np.array([0.5, 0.72, 1.18]) * s["night"] + lights
both = both / (1 + s["soften"] * (both * [0.25, 0.55, 0.2]).sum(-1, keepdims=True))


def write(name, light, where):
    channels = {"Combined": np.ascontiguousarray(light, "f4")}
    channels |= {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
    OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(f"{folder}/{name}.exr")


write("both", both, where)

day, spot = read("day")
bright = day @ np.array([[0.25], [0.55], [0.2]])
if s["calm"]:  # and toward cream, since a film burns a low sun to pale warmth, never to yellow
    cream = np.clip((bright - 0.35) / 1.2, 0, 1) * (day[..., 2:] < bright)
    day = day + (bright * [1.09, 0.985, 0.86] - day) * cream * (2 - cream)
write("calm", day / (1 + s["calm"] * bright), spot)
water = (np.abs(spot[..., 2] - s["level"]) < 0.004) & (spot[..., 1] > 1)
Image.fromarray((gaussian_filter(water.astype("f4"), 0.8) * 255).astype("u1")).save(f"{folder}/water.png")
subprocess.run(
    [sys.executable, "-B", f"{HERE}/places/plate.py", name, f"{folder}/calm.exr", f"{folder}/both.exr", *(str(s[k]) for k in ("eye", "pitch", "half", "day")), "1"],
    env={**os.environ, "PLACE_MASK": f"{folder}/water.png", "PLACE_DUSK": "1"},
    check=True,
)
