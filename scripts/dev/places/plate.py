"""Turns a place's two renders (day and night, same camera) into the files the site draws (src/lib/places/plate.ts).

    python scripts/dev/places/plate.py <name> <day.exr> <night.exr> <eye> <pitch> <half> [day brightness] [night brightness]

Writes public/places/<name>/: day.webp and night.webp (light, without mist, through camera.py), the same two 1920 wide
for phones (day-small, night-small), depth.webp (red: how far every point is; green: the same, smoothed, for the
drifting view; blue: a mask of your own, from <mask.png> in $PLACE_MASK, for instance where the water is), noise.webp
and plate.json.

The night: render it with a clear film (scene_kit.render(..., clear=True)) and say where on Earth it is, in
PLACE_STARS="<latitude>:<facing, degrees from north by east>:<sidereal hour, 0 to 24>[:<moonlit>[:<moon>]]"; the stars that
really stand there are laid behind the land, clean at every leaf (camera.night_sky says what the last two do). PLACE_DUSK=1
keeps the picture's own colours, for a sunset or dusk; without it camera.by_moon makes it a photograph taken by moonlight.

"-" in place of a render keeps that light as it was packed before, so the two can be drawn on different days or machines. The
distances come from the day's render, or the kept ones stay; run sky.py again only for the light that is new.
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, minimum_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import camera  # noqa: E402

NEAR, FAR = 2.0, 60000.0  # metres; plate.ts has the same two


SMALL = 1920  # a phone's picture, and the depth: distance needs no more


GOOD = dict(zip(("day", "night"), map(int, os.environ.get("PLACE_QUALITY", "90 94").split())))  # as high as the files' limit allows
KNEE, WHITE = 1.4, 3.0  # light below the first is left alone; none goes over the second, which the page shows as white


def held(c):
    """The files hold light as shares of the brightest: a gap of sky a hundred times brighter than the wood round it left
    the leaves 20 steps of 255, and packing rubbed their veins away. So white is held to what the page can show."""
    most = np.maximum(c.max(-1, keepdims=True), 1e-6)
    over = 1 - np.exp(-np.maximum(most - KNEE, 0) / (WHITE - KNEE))
    return c * np.where(most > KNEE, KNEE + (WHITE - KNEE) * over, most) / most


def light_file(c, name, stars=False):
    c = held(camera.develop(c, 0.22 if name == "day" else 0))
    top = float(max(np.percentile(c, 99.9), 1.0 if stars else 0.05))  # room for the bright stars, where there are any
    q = np.sqrt(np.clip(c / top, 0, 1)) + np.random.default_rng(1).uniform(-0.5, 0.5, c.shape) / 255
    whole = Image.fromarray((np.clip(q, 0, 1) * 255 + 0.5).astype("u1"))
    whole.save(f"{out}/{name}.webp", quality=GOOD[name], method=6, use_sharp_yuv=True)
    whole.resize((SMALL, round(SMALL * c.shape[0] / c.shape[1])), Image.LANCZOS).save(f"{out}/{name}-small.webp", quality=92 if name == "night" else 88, method=6, use_sharp_yuv=True)
    return top


name, day, night = sys.argv[1:4]
eye, pitch, half = map(float, sys.argv[4:7])
bright = [*map(float, sys.argv[7:]), 1.3, 0.85][:2] if len(sys.argv) != 8 else [float(sys.argv[7]), 0.85]
out = f"public/places/{name}"
os.makedirs(out, exist_ok=True)
kept = json.load(open(f"{out}/plate.json")) if "-" in (day, night) else {}
top = dict(kept.get("top", {}))
if day != "-":
    c, where, _ = camera.read(day)
    h, w = c.shape[:2]
    top["day"] = light_file(c * bright[0], "day")
if night != "-":
    c, _, land = camera.read(night)
    h, w = c.shape[:2]
    c = c * bright[1] if os.environ.get("PLACE_DUSK") else camera.by_moon(c * bright[1])
    if land is not None:
        sky = camera.night_sky(w, h, pitch, half, *map(float, os.environ["PLACE_STARS"].split(":")))
        c = c + (1 - land[..., None]) * sky
    top["night"] = light_file(c, "night", land is not None)
info = {"eye": eye, "pitch": pitch, "half": half, "width": w, "height": h, "top": top, "camera": 2}
info |= {"clouds": kept["clouds"]} if "clouds" in kept else {}
json.dump(info, open(f"{out}/plate.json", "w"))
if day == "-":
    sys.exit(print({f: os.path.getsize(f"{out}/{f}") // 1000 for f in sorted(os.listdir(out))}, "KB"))
sky = np.abs(where).sum(-1) < 1e-3
far = np.where(sky, FAR, np.linalg.norm(where - [0, 0, eye], axis=-1))
if w > SMALL:  # the nearest dot, never a mix of near and far
    y, x = (np.arange(round(SMALL * h / w)) * w / SMALL).astype(int), (np.arange(SMALL) * w / SMALL).astype(int)
    far = far[y][:, x]
d = np.clip(np.log(np.maximum(far, NEAR) / NEAR) / np.log(FAR / NEAR), 0, 1)
soft = gaussian_filter(minimum_filter(d[::2, ::2], 13), 5).repeat(2, 0).repeat(2, 1)[: d.shape[0], : d.shape[1]]
mask = np.zeros_like(d)
if os.environ.get("PLACE_MASK"):
    mask = np.asarray(Image.open(os.environ["PLACE_MASK"]).convert("L").resize(d.shape[::-1]), "f4") / 255
Image.fromarray((np.stack([d, soft, mask], -1) * 255 + 0.5).astype("u1")).save(f"{out}/depth.webp", lossless=True, method=6)
r, n = np.random.default_rng(2), 0
for size, share in ((40, 1.0), (18, 0.55), (8, 0.3), (3.5, 0.16)):
    q = gaussian_filter(r.normal(size=(512, 512)), size, mode="wrap")
    n = n + share * q / q.std()
Image.fromarray((np.clip(0.5 + n / n.std() / 5.44, 0, 1) * 255).astype("u1")).save(f"{out}/noise.webp", lossless=True)
print({f: os.path.getsize(f"{out}/{f}") // 1000 for f in sorted(os.listdir(out))}, "KB")
